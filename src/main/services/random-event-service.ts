import {
  createDailyEventState,
  findRandomEvent,
  matchesRandomEventTrigger,
  type RandomEventActivity,
  type RandomEventState,
} from '@shared/domain/random-events'
import { localDateKey } from '@shared/domain/reminder'
import type { ReminderMessage } from '@shared/types/reminder'
import type { PetService } from './pet-service'
import type { SettingsService } from './settings-service'

export interface RandomEventServiceOptions {
  clock?: () => number
}

/**
 * 随机事件服务（主进程）：
 * - 每天按日期确定性地抽取 1~2 个小愿望（想喝奶茶、想听歌、想换新衣服…）；
 * - 到了设定的发布小时尚未发布时，主动说一句引导用户完成；
 * - 用户完成对应行为（喂食指定食物 / 听歌 / 换装 / 聊天）后给予心情奖励；
 * - 状态持久化在 `user_settings`（key: random-events），跨天自动重置。
 */
export class RandomEventService {
  private readonly settingsService: SettingsService
  private readonly petService: PetService
  private readonly deliver: (message: ReminderMessage) => void
  private readonly clock: () => number

  constructor(
    settingsService: SettingsService,
    petService: PetService,
    deliver: (message: ReminderMessage) => void,
    options: RandomEventServiceOptions = {},
  ) {
    this.settingsService = settingsService
    this.petService = petService
    this.deliver = deliver
    this.clock = options.clock ?? (() => Date.now())
  }

  /** 读取当天事件状态；跨天自动重置并保存 */
  getTodayState(now = this.clock()): RandomEventState {
    const date = localDateKey(new Date(now))
    const stored = this.settingsService.getRandomEvents()
    if (stored.date === date && stored.events.length > 0) {
      return stored
    }
    const fresh = createDailyEventState(date)
    this.settingsService.saveRandomEvents(fresh)
    return fresh
  }

  /** 到了发布时间的未发布事件主动说一句（每个事件每天只发布一次） */
  tick(now = this.clock()): void {
    const state = this.getTodayState(now)
    const hour = new Date(now).getHours()
    let changed = false
    for (const item of state.events) {
      if (item.announced || item.completed) {
        continue
      }
      const definition = findRandomEvent(item.id)
      if (!definition || hour < definition.announceHour) {
        continue
      }
      item.announced = true
      changed = true
      this.deliver({
        kind: 'random-event',
        text: `${definition.text} ${definition.hint}`,
        action: definition.action,
      })
    }
    if (changed) {
      this.settingsService.saveRandomEvents(state)
    }
  }

  /**
   * 上报用户行为：若命中当天已发布且未完成的事件，则标记完成并奖励心情。
   *
   * @returns 完成时的反馈消息；未命中返回 null
   */
  reportActivity(activity: RandomEventActivity, now = this.clock()): ReminderMessage | null {
    const state = this.getTodayState(now)
    let completed: ReminderMessage | null = null
    for (const item of state.events) {
      if (!item.announced || item.completed) {
        continue
      }
      const definition = findRandomEvent(item.id)
      if (!definition || !matchesRandomEventTrigger(definition, activity)) {
        continue
      }
      item.completed = true
      this.petService.rewardMood(definition.reward, `random-event:${definition.id}`)
      completed = {
        kind: 'random-event',
        text: `${definition.completedText} 心情 +${definition.reward}`,
        action: 'happy',
      }
      this.deliver(completed)
      break
    }
    if (completed) {
      this.settingsService.saveRandomEvents(state)
    }
    return completed
  }
}
