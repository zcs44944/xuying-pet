import type {
  FeedItemDefinition,
  FeedDelta,
  FeedOutcome,
  FeedReaction,
  MoodLevel,
  PetStatus,
} from '@shared/types/pet'
import type { DecaySpeed } from '@shared/types/settings'

const HOUR_MS = 3_600_000

/** 状态项取值范围 */
export const STATUS_MIN = 0
export const STATUS_MAX = 100

/** 饱腹达到该值后拒绝继续投喂 */
export const FULLNESS_LIMIT = 90

/** 饥饿判定阈值：饱腹低于该值视为饥饿 */
export const FULLNESS_LOW_THRESHOLD = 20

/** 疲惫判定阈值：精力低于该值视为疲惫 */
export const ENERGY_LOW_THRESHOLD = 20

/** 离线结算最多追溯的时长（小时），避免长期未启动导致数值直接归零 */
export const MAX_OFFLINE_HOURS = 24

/** 心情低落阈值：低于该值时投喂"最爱"额外恢复心情 */
export const FAVORITE_LOW_MOOD_THRESHOLD = 40

/** 投喂最爱的食物在心情低落时的额外心情加成 */
export const FAVORITE_EXTRA_MOOD = 5

/** 连续投喂触发打趣的次数 */
export const FEED_TEASE_COUNT = 3

/** 点击互动单次恢复的心情值 */
export const INTERACT_MOOD_GAIN = 0.5

/** 点击互动恢复心情的冷却时间（毫秒） */
export const INTERACT_COOLDOWN_MS = 60_000

/** 每日首次启动的心情加成 */
export const DAILY_BONUS_MOOD = 5

/** 每小时数值变化速率（设计初值） */
export const STATUS_DECAY = {
  /** 饱腹每小时下降（白天） */
  fullnessPerHour: 3,
  /** 饱腹每小时下降（夜间睡眠时段） */
  fullnessNightFactor: 0.6,
  /** 精力每小时下降（白天） */
  energyPerHour: 2,
  /** 精力每小时恢复（夜间睡眠时段） */
  energyRecoverPerHourNight: 5,
  /** 心情每小时下降（基础） */
  moodPerHour: 1.2,
  /** 夜间睡眠时段心情衰减系数 */
  nightMoodFactor: 0.5,
  /** 饥饿状态心情衰减系数 */
  hungerMoodFactor: 2,
  /** 疲惫状态额外心情衰减（每小时） */
  tiredExtraMoodPerHour: 0.6,
} as const

/** 衰减速度档位 -> 倍率（作用于饱腹 / 精力衰减与心情衰减） */
export const DECAY_SPEED_MULTIPLIER: Record<DecaySpeed, number> = {
  slow: 0.6,
  normal: 1,
  fast: 1.6,
}

/** 各心情区间的展示文案 */
export const MOOD_LEVEL_META: Record<MoodLevel, { label: string; emoji: string }> = {
  happy: { label: '开心', emoji: '😊' },
  content: { label: '愉快', emoji: '🙂' },
  normal: { label: '普通', emoji: '😐' },
  wronged: { label: '委屈', emoji: '🥺' },
  angry: { label: '生气', emoji: '😠' },
}

/** 保留两位小数 */
function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/** 裁剪到 0~100 并保留两位小数 */
export function clampStatusValue(value: number): number {
  return round2(Math.min(STATUS_MAX, Math.max(STATUS_MIN, value)))
}

/** 本地小时是否属于夜间睡眠时段（23:00 ~ 07:00） */
export function isNightHour(hour: number): boolean {
  return hour >= 23 || hour < 7
}

/**
 * 把心情数值映射到心情区间。
 *
 * 区间：80~100 开心、60~79 愉快、40~59 普通、20~39 委屈、0~19 生气。
 */
export function getMoodLevel(mood: number): MoodLevel {
  if (mood >= 80) {
    return 'happy'
  }
  if (mood >= 60) {
    return 'content'
  }
  if (mood >= 40) {
    return 'normal'
  }
  if (mood >= 20) {
    return 'wronged'
  }
  return 'angry'
}

export interface StatusTickOptions {
  /** 衰减倍率（来自配置中心的"心情 / 喂养"设置），默认 1 */
  decayMultiplier?: number
}

/**
 * 结算从上次结算时间到 `now` 之间的状态衰减 / 恢复。
 *
 * 规则：
 * - 按不超过 1 小时的分段累加，段内按本地小时判断昼夜；
 * - 夜间心情衰减减半、精力恢复、饱腹下降变慢；
 * - 饥饿（饱腹 < 20）时心情衰减加倍，疲惫（精力 < 20）时额外衰减；
 * - `decayMultiplier` 只放大 / 缩小衰减项，不影响夜间精力恢复；
 * - 离线最多追溯 {@link MAX_OFFLINE_HOURS} 小时，`lastTickAt` 直接对齐到 `now`。
 */
export function applyStatusTick(
  status: PetStatus,
  now: number,
  options: StatusTickOptions = {},
): PetStatus {
  if (now <= status.lastTickAt) {
    return status
  }
  const decay = options.decayMultiplier ?? 1
  const end = Math.min(now, status.lastTickAt + MAX_OFFLINE_HOURS * HOUR_MS)
  let { mood, energy, fullness } = status
  let cursor = status.lastTickAt

  while (cursor < end) {
    const stepEnd = Math.min(end, cursor + HOUR_MS)
    const hours = (stepEnd - cursor) / HOUR_MS
    const isNight = isNightHour(new Date(stepEnd).getHours())
    const isHungry = fullness < FULLNESS_LOW_THRESHOLD
    const isTired = energy < ENERGY_LOW_THRESHOLD

    const moodRate =
      (STATUS_DECAY.moodPerHour *
        (isNight ? STATUS_DECAY.nightMoodFactor : 1) *
        (isHungry ? STATUS_DECAY.hungerMoodFactor : 1) +
        (isTired ? STATUS_DECAY.tiredExtraMoodPerHour : 0)) *
      decay

    const fullnessRate =
      STATUS_DECAY.fullnessPerHour * (isNight ? STATUS_DECAY.fullnessNightFactor : 1) * decay
    const energyRate = isNight
      ? STATUS_DECAY.energyRecoverPerHourNight
      : -STATUS_DECAY.energyPerHour * decay

    fullness = clampStatusValue(fullness - fullnessRate * hours)
    energy = clampStatusValue(energy + energyRate * hours)
    mood = clampStatusValue(mood - moodRate * hours)
    cursor = stepEnd
  }

  return {
    mood,
    energy,
    fullness,
    lastTickAt: now,
    updatedAt: now,
  }
}

export interface FeedOptions extends StatusTickOptions {
  /** 包含本次在内的近期连续投喂次数（用于触发打趣台词） */
  consecutiveFeedCount?: number
  /** 饱腹达到该值后拒绝投喂，默认 {@link FULLNESS_LIMIT} */
  fullnessLimit?: number
}

/**
 * 投喂一次：先结算衰减，再判断是否吃得下，最后叠加饱腹 / 心情 / 精力增量。
 *
 * - 饱腹 ≥ `options.fullnessLimit`（默认 {@link FULLNESS_LIMIT}）时拒绝投喂（`reaction = 'full'`）；
 * - 心情低于 {@link FAVORITE_LOW_MOOD_THRESHOLD} 时投喂最爱额外恢复心情（`reaction = 'favorite'`）；
 * - 连续投喂达到 {@link FEED_TEASE_COUNT} 次时反馈为打趣（`reaction = 'tease'`）。
 */
export function applyFeeding(
  status: PetStatus,
  item: FeedItemDefinition,
  now: number,
  options: FeedOptions = {},
): FeedOutcome {
  const ticked = applyStatusTick(status, now, options)
  const fullnessLimit = options.fullnessLimit ?? FULLNESS_LIMIT

  if (ticked.fullness >= fullnessLimit) {
    return {
      accepted: false,
      reaction: 'full',
      status: ticked,
      moodLevel: getMoodLevel(ticked.mood),
      delta: { fullness: 0, mood: 0, energy: 0 },
    }
  }

  const favoriteBonus =
    item.favorite === true && ticked.mood < FAVORITE_LOW_MOOD_THRESHOLD ? FAVORITE_EXTRA_MOOD : 0

  const nextFullness = clampStatusValue(ticked.fullness + item.fullness)
  const nextMood = clampStatusValue(ticked.mood + item.mood + favoriteBonus)
  const nextEnergy = clampStatusValue(ticked.energy + item.energy)

  let reaction: FeedReaction = 'ok'
  if (favoriteBonus > 0) {
    reaction = 'favorite'
  }
  if ((options.consecutiveFeedCount ?? 0) >= FEED_TEASE_COUNT) {
    reaction = 'tease'
  }

  const delta: FeedDelta = {
    fullness: round2(nextFullness - ticked.fullness),
    mood: round2(nextMood - ticked.mood),
    energy: round2(nextEnergy - ticked.energy),
  }

  return {
    accepted: true,
    reaction,
    status: {
      mood: nextMood,
      energy: nextEnergy,
      fullness: nextFullness,
      lastTickAt: now,
      updatedAt: now,
    },
    moodLevel: getMoodLevel(nextMood),
    delta,
  }
}

/** 叠加一次心情恢复（点击互动 / 每日首次启动等），返回新的状态 */
export function applyMoodGain(status: PetStatus, gain: number, now: number): PetStatus {
  return {
    ...status,
    mood: clampStatusValue(status.mood + gain),
    updatedAt: now,
  }
}
