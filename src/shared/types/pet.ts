import type { TeaseLevel } from './settings'

/** 心情区间（由低到高） */
export const MOOD_LEVELS = ['angry', 'wronged', 'normal', 'content', 'happy'] as const

export type MoodLevel = (typeof MOOD_LEVELS)[number]

/** 喂食物品类型 */
export const FEED_ITEM_TYPES = ['drink', 'food'] as const

export type FeedItemType = (typeof FEED_ITEM_TYPES)[number]

/** 进食对应的角色动作名 */
export type FeedAction = 'drink' | 'eat'

/** 喂食物品定义（目录数据，非库存） */
export interface FeedItemDefinition {
  /** 物品 id（kebab-case） */
  id: string
  type: FeedItemType
  name: string
  emoji: string
  /** 投喂时播放的动作 */
  action: FeedAction
  /** 饱腹度增量 */
  fullness: number
  /** 心情增量 */
  mood: number
  /** 精力增量 */
  energy: number
  /** 是否为小颖的最爱：心情低落时额外恢复心情 */
  favorite?: boolean
}

/** 桌宠三状态（0~100，保留两位小数） */
export interface PetStatus {
  mood: number
  energy: number
  fullness: number
  /** 上次结算时间（Unix 毫秒时间戳） */
  lastTickAt: number
  /** 最后更新时间（Unix 毫秒时间戳） */
  updatedAt: number
}

/** 桌宠基础资料 */
export interface PetProfile {
  id: string
  name: string
  ownerName: string
  /** 生日 YYYY-MM-DD，可为空 */
  birthday: string | null
  currentCostume: string
  createdAt: number
  updatedAt: number
}

/** 喂食反馈类型 */
export const FEED_REACTIONS = ['ok', 'favorite', 'tease', 'full'] as const

export type FeedReaction = (typeof FEED_REACTIONS)[number]

/** 本次喂食实际产生的状态变化（已考虑上限裁剪） */
export interface FeedDelta {
  fullness: number
  mood: number
  energy: number
}

/** 单次喂食结果 */
export interface FeedOutcome {
  /** 是否被接受（饱腹过高会被拒绝） */
  accepted: boolean
  reaction: FeedReaction
  status: PetStatus
  moodLevel: MoodLevel
  delta: FeedDelta
}

/** 状态快照（IPC 返回给渲染进程） */
export interface PetSnapshot {
  profile: PetProfile
  status: PetStatus
  moodLevel: MoodLevel
  /** 当前吐槽强度（来自心情养成设置） */
  teaseLevel: TeaseLevel
}

/** 恢复心情的互动来源记录 */
export const PET_EVENT_TYPES = {
  randomEventCompleted: 'random-event:completed',
  dailyBonus: 'daily:bonus',
  interacted: 'pet:interacted',
  feeding: 'feeding',
  feedingRejected: 'feeding:rejected',
  costumeChanged: 'costume:changed',
} as const
