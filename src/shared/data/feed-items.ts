import type { FeedItemDefinition, FeedItemType } from '@shared/types/pet'

/**
 * 喂食目录：6 种饮品 + 8 种食物。
 * 数值为设计初值（单次投喂的增量），后续可在配置中心调整。
 */
const FEED_ITEM_DEFINITIONS = [
  // ---------- 饮品 ----------
  {
    id: 'bubble-tea',
    type: 'drink',
    name: '珍珠奶茶',
    emoji: '🧋',
    action: 'drink',
    fullness: 12,
    mood: 8,
    energy: 6,
    favorite: true,
  },
  {
    id: 'strawberry-milkshake',
    type: 'drink',
    name: '草莓奶昔',
    emoji: '🥤',
    action: 'drink',
    fullness: 15,
    mood: 9,
    energy: 4,
  },
  {
    id: 'americano',
    type: 'drink',
    name: '美式咖啡',
    emoji: '☕',
    action: 'drink',
    fullness: 3,
    mood: 3,
    energy: 12,
  },
  {
    id: 'hot-milk',
    type: 'drink',
    name: '热牛奶',
    emoji: '🥛',
    action: 'drink',
    fullness: 10,
    mood: 6,
    energy: 8,
  },
  {
    id: 'juice',
    type: 'drink',
    name: '果汁',
    emoji: '🧃',
    action: 'drink',
    fullness: 8,
    mood: 5,
    energy: 5,
  },
  {
    id: 'lemon-tea',
    type: 'drink',
    name: '柠檬茶',
    emoji: '🍋',
    action: 'drink',
    fullness: 6,
    mood: 4,
    energy: 4,
  },

  // ---------- 食物 ----------
  {
    id: 'hotpot',
    type: 'food',
    name: '火锅',
    emoji: '🍲',
    action: 'eat',
    fullness: 45,
    mood: 15,
    energy: 5,
    favorite: true,
  },
  {
    id: 'bbq',
    type: 'food',
    name: '烤肉',
    emoji: '🍖',
    action: 'eat',
    fullness: 40,
    mood: 13,
    energy: 4,
  },
  {
    id: 'cake',
    type: 'food',
    name: '蛋糕',
    emoji: '🍰',
    action: 'eat',
    fullness: 25,
    mood: 12,
    energy: 2,
    favorite: true,
  },
  {
    id: 'strawberry',
    type: 'food',
    name: '草莓',
    emoji: '🍓',
    action: 'eat',
    fullness: 10,
    mood: 8,
    energy: 1,
    favorite: true,
  },
  {
    id: 'fries',
    type: 'food',
    name: '薯条',
    emoji: '🍟',
    action: 'eat',
    fullness: 22,
    mood: 7,
    energy: 2,
  },
  {
    id: 'fried-chicken',
    type: 'food',
    name: '炸鸡',
    emoji: '🍗',
    action: 'eat',
    fullness: 35,
    mood: 11,
    energy: 3,
  },
  {
    id: 'xiaolongbao',
    type: 'food',
    name: '小笼包',
    emoji: '🥟',
    action: 'eat',
    fullness: 28,
    mood: 10,
    energy: 3,
  },
  {
    id: 'ice-cream',
    type: 'food',
    name: '冰淇淋',
    emoji: '🍦',
    action: 'eat',
    fullness: 15,
    mood: 10,
    energy: 1,
    favorite: true,
  },
] as const satisfies readonly FeedItemDefinition[]

/** 喂食物品 id 联合类型 */
export type FeedItemId = (typeof FEED_ITEM_DEFINITIONS)[number]['id']

/** 喂食目录（对外统一为 FeedItemDefinition 列表，便于遍历可选项字段） */
export const FEED_ITEMS: readonly FeedItemDefinition[] = FEED_ITEM_DEFINITIONS

/** 全部喂食物品 id 元组（用于 Zod 枚举校验） */
export const FEED_ITEM_IDS = FEED_ITEM_DEFINITIONS.map((item) => item.id) as [
  FeedItemId,
  ...FeedItemId[],
]

const FEED_ITEM_MAP: ReadonlyMap<string, FeedItemDefinition> = new Map(
  FEED_ITEMS.map((item) => [item.id, item]),
)

/** 按 id 查询喂食物品，不存在返回 undefined */
export function getFeedItem(itemId: string): FeedItemDefinition | undefined {
  return FEED_ITEM_MAP.get(itemId)
}

/** 按类型列出喂食物品 */
export function listFeedItems(type: FeedItemType): readonly FeedItemDefinition[] {
  return FEED_ITEMS.filter((item) => item.type === type)
}
