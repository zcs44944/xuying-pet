import { getFeedItem } from '@shared/data/feed-items'
import {
  applyFeeding,
  applyMoodGain,
  applyStatusTick,
  DAILY_BONUS_MOOD,
  DECAY_SPEED_MULTIPLIER,
  getMoodLevel,
  INTERACT_COOLDOWN_MS,
  INTERACT_MOOD_GAIN,
} from '@shared/domain/status-engine'
import {
  PET_EVENT_TYPES,
  type FeedOutcome,
  type PetSnapshot,
  type PetStatus,
} from '@shared/types/pet'
import { DEFAULT_PET_TUNING, type PetTuningSettings } from '@shared/types/settings'
import type { AppDatabase } from './database/database'
import { PetEventsRepository } from './database/repositories/pet-events.repository'
import { PetInventoryRepository } from './database/repositories/pet-inventory.repository'
import { PetProfileRepository } from './database/repositories/pet-profile.repository'
import { PetStatusRepository } from './database/repositories/pet-status.repository'

/** 连续投喂判定窗口（毫秒）：窗口内累计投喂次数达到阈值触发打趣 */
const FEED_TEASE_WINDOW_MS = 10 * 60_000

export interface PetServiceOptions {
  /** 时钟注入（便于测试） */
  clock?: () => number
  /** 心情 / 喂养参数提供者（来自配置中心），缺省使用默认值 */
  tuning?: () => PetTuningSettings
}

/**
 * 桌宠状态服务（主进程，状态唯一来源）。
 *
 * 负责：状态惰性结算（读取时按时间衰减 / 恢复）、投喂、点击互动恢复、服装持久化、
 * 每日首次启动心情加成；所有变更写入 SQLite 并记录事件流水。
 */
export class PetService {
  private readonly db: AppDatabase
  private readonly profileRepo: PetProfileRepository
  private readonly statusRepo: PetStatusRepository
  private readonly inventoryRepo: PetInventoryRepository
  private readonly eventsRepo: PetEventsRepository
  private readonly clock: () => number
  private readonly tuning: () => PetTuningSettings
  /** 近期已接受的投喂时间戳（升序），用于判断连续投喂 */
  private readonly feedTimestamps: number[] = []
  private lastInteractAt = Number.NEGATIVE_INFINITY

  constructor(db: AppDatabase, options: PetServiceOptions = {}) {
    this.db = db
    this.profileRepo = new PetProfileRepository(db)
    this.statusRepo = new PetStatusRepository(db)
    this.inventoryRepo = new PetInventoryRepository(db)
    this.eventsRepo = new PetEventsRepository(db)
    this.clock = options.clock ?? (() => Date.now())
    this.tuning = options.tuning ?? (() => DEFAULT_PET_TUNING)
    this.applyDailyBonus()
  }

  /** 读取状态快照（顺带结算到当前时间的衰减） */
  getSnapshot(): PetSnapshot {
    const now = this.clock()
    return this.buildSnapshot(this.settleStatus(now))
  }

  /**
   * 投喂一次。
   *
   * @throws 物品 id 不存在时抛出异常（IPC 层已用 Zod 校验）
   */
  feed(itemId: string): FeedOutcome {
    const item = getFeedItem(itemId)
    if (!item) {
      throw new Error(`未知的喂食物品: ${itemId}`)
    }
    const now = this.clock()
    this.pruneFeedHistory(now)
    const tuning = this.tuning()
    const outcome = applyFeeding(this.statusRepo.get(), item, now, {
      consecutiveFeedCount: this.feedTimestamps.length + 1,
      decayMultiplier: DECAY_SPEED_MULTIPLIER[tuning.decaySpeed],
      fullnessLimit: tuning.fullnessLimit,
    })

    this.db.transaction(() => {
      this.statusRepo.save(outcome.status)
      if (outcome.accepted) {
        this.inventoryRepo.recordUsage(item.id, item.type, now)
        this.eventsRepo.append(
          `${PET_EVENT_TYPES.feeding}:${item.action}`,
          { itemId: item.id, reaction: outcome.reaction, delta: outcome.delta },
          now,
        )
      } else {
        this.eventsRepo.append(
          PET_EVENT_TYPES.feedingRejected,
          { itemId: item.id, reason: 'full' },
          now,
        )
      }
    })

    if (outcome.accepted) {
      this.feedTimestamps.push(now)
    }
    return outcome
  }

  /**
   * 点击互动：恢复少量心情（带冷却，冷却期内不计入）。
   */
  interact(): PetSnapshot {
    const now = this.clock()
    const settled = this.settleStatus(now)
    if (now - this.lastInteractAt < INTERACT_COOLDOWN_MS) {
      return this.buildSnapshot(settled)
    }
    this.lastInteractAt = now
    const next = applyMoodGain(settled, INTERACT_MOOD_GAIN, now)
    this.db.transaction(() => {
      this.statusRepo.save(next)
      this.eventsRepo.append(PET_EVENT_TYPES.interacted, { gain: INTERACT_MOOD_GAIN }, now)
    })
    return this.buildSnapshot(next)
  }

  /** 奖励心情（随机事件完成等），返回最新快照 */
  rewardMood(amount: number, reason: string): PetSnapshot {
    const now = this.clock()
    const settled = this.settleStatus(now)
    const next = applyMoodGain(settled, amount, now)
    this.db.transaction(() => {
      this.statusRepo.save(next)
      this.eventsRepo.append(PET_EVENT_TYPES.randomEventCompleted, { amount, reason }, now)
    })
    return this.buildSnapshot(next)
  }

  /** 结算当前状态；有变化时落库 */
  private settleStatus(now: number): PetStatus {
    const current = this.statusRepo.get()
    const settled = applyStatusTick(current, now, {
      decayMultiplier: DECAY_SPEED_MULTIPLIER[this.tuning().decaySpeed],
    })
    if (settled !== current) {
      this.statusRepo.save(settled)
    }
    return settled
  }

  private buildSnapshot(status: PetStatus): PetSnapshot {
    return {
      profile: this.profileRepo.get(),
      status,
      moodLevel: getMoodLevel(status.mood),
      teaseLevel: this.tuning().teaseLevel,
    }
  }

  /** 每日首次启动：加成一次心情（以事件流水判断当天是否已发放） */
  private applyDailyBonus(): void {
    const now = this.clock()
    const startOfDay = new Date(now)
    startOfDay.setHours(0, 0, 0, 0)
    if (this.eventsRepo.countSince(PET_EVENT_TYPES.dailyBonus, startOfDay.getTime()) > 0) {
      return
    }
    const settled = applyStatusTick(this.statusRepo.get(), now, {
      decayMultiplier: DECAY_SPEED_MULTIPLIER[this.tuning().decaySpeed],
    })
    const next = applyMoodGain(settled, DAILY_BONUS_MOOD, now)
    this.db.transaction(() => {
      this.statusRepo.save(next)
      this.eventsRepo.append(PET_EVENT_TYPES.dailyBonus, { gain: DAILY_BONUS_MOOD }, now)
    })
  }

  /** 清理超出连续投喂窗口的历史记录 */
  private pruneFeedHistory(now: number): void {
    while (
      this.feedTimestamps.length > 0 &&
      now - (this.feedTimestamps[0] ?? 0) > FEED_TEASE_WINDOW_MS
    ) {
      this.feedTimestamps.shift()
    }
  }
}
