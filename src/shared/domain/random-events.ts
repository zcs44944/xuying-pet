import type { ActionName } from '@shared/types/character'

/** 随机事件的完成触发条件 */
export type RandomEventTrigger =
  { kind: 'feed'; itemId: string } | { kind: 'music' } | { kind: 'costume' } | { kind: 'chat' }

/** 用户行为（用于匹配随机事件完成条件） */
export type RandomEventActivityKind = 'feed' | 'music' | 'costume' | 'chat'

export interface RandomEventActivity {
  kind: RandomEventActivityKind
  /** 仅 kind = feed 时有效 */
  itemId?: string
}

/** 随机事件定义 */
export interface RandomEventDefinition {
  id: string
  /** 发布时的想望（前半句） */
  text: string
  /** 引导用户怎么完成 */
  hint: string
  /** 完成后的反馈 */
  completedText: string
  /** 完成奖励的心情值 */
  reward: number
  /** 发布时的伴随动作 */
  action: ActionName
  /** 当天几点之后才可能发布（0~23） */
  announceHour: number
  trigger: RandomEventTrigger
}

/** 随机事件目录（每天从中确定性地抽取 1~2 个） */
export const RANDOM_EVENTS: readonly RandomEventDefinition[] = [
  {
    id: 'milk-tea',
    text: '今天突然好想喝奶茶…',
    hint: '喂我喝一杯珍珠奶茶好不好？',
    completedText: '哇，是珍珠奶茶！今天被治愈啦～',
    reward: 4,
    action: 'surprised',
    announceHour: 10,
    trigger: { kind: 'feed', itemId: 'bubble-tea' },
  },
  {
    id: 'hotpot',
    text: '今天好想吃火锅呀！',
    hint: '要不今晚安排一顿火锅？',
    completedText: '火锅！！太幸福了吧～',
    reward: 5,
    action: 'happy',
    announceHour: 17,
    trigger: { kind: 'feed', itemId: 'hotpot' },
  },
  {
    id: 'strawberry',
    text: '想吃甜甜的草莓了…',
    hint: '喂我吃颗草莓吧？',
    completedText: '草莓好甜！谢谢投喂～',
    reward: 3,
    action: 'happy',
    announceHour: 15,
    trigger: { kind: 'feed', itemId: 'strawberry' },
  },
  {
    id: 'music',
    text: '今天想听歌～',
    hint: '点菜单里的「音乐」陪我摇一会儿？',
    completedText: '跟着音乐晃起来真开心～',
    reward: 3,
    action: 'music',
    announceHour: 11,
    trigger: { kind: 'music' },
  },
  {
    id: 'new-costume',
    text: '今天想换套新衣服！',
    hint: '去换装间给我挑一身吧？',
    completedText: '新衣服真好看！转个圈给你看～',
    reward: 3,
    action: 'happy',
    announceHour: 12,
    trigger: { kind: 'costume' },
  },
  {
    id: 'chat',
    text: '有点无聊，想和你聊聊天…',
    hint: '点菜单里的「聊天」陪我说说话吧？',
    completedText: '和你聊天最开心啦～',
    reward: 2,
    action: 'wave',
    announceHour: 14,
    trigger: { kind: 'chat' },
  },
]

/** 随机事件状态项（存于 user_settings key: random-events） */
export interface RandomEventStateItem {
  id: string
  announced: boolean
  completed: boolean
}

/** 当天的随机事件状态 */
export interface RandomEventState {
  /** YYYY-MM-DD（本地日期），跨天会自动重置 */
  date: string
  events: RandomEventStateItem[]
}

function hashString(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** 可复现的伪随机数发生器（mulberry32） */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 按日期确定性地抽取当天 1~2 个随机事件（同一天多次调用结果一致） */
export function pickDailyEvents(dateStr: string): RandomEventDefinition[] {
  const random = createSeededRandom(hashString(dateStr))
  const count = random() < 0.5 ? 2 : 1
  const pool = [...RANDOM_EVENTS]
  const picked: RandomEventDefinition[] = []
  for (let index = 0; index < count && pool.length > 0; index += 1) {
    const pickIndex = Math.floor(random() * pool.length)
    const [definition] = pool.splice(pickIndex, 1)
    if (definition) {
      picked.push(definition)
    }
  }
  return picked
}

/** 生成某天的初始随机事件状态 */
export function createDailyEventState(dateStr: string): RandomEventState {
  return {
    date: dateStr,
    events: pickDailyEvents(dateStr).map((definition) => ({
      id: definition.id,
      announced: false,
      completed: false,
    })),
  }
}

/** 按 id 查找随机事件定义 */
export function findRandomEvent(id: string): RandomEventDefinition | undefined {
  return RANDOM_EVENTS.find((definition) => definition.id === id)
}

/** 判断用户行为是否满足某随机事件的完成条件 */
export function matchesRandomEventTrigger(
  definition: RandomEventDefinition,
  activity: RandomEventActivity,
): boolean {
  if (definition.trigger.kind !== activity.kind) {
    return false
  }
  if (definition.trigger.kind === 'feed') {
    return definition.trigger.itemId === activity.itemId
  }
  return true
}
