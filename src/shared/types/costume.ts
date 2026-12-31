/** 季节（由低到高按自然年顺序） */
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const

export type Season = (typeof SEASONS)[number]

/** 季节展示文案 */
export const SEASON_META: Record<Season, { label: string; emoji: string }> = {
  spring: { label: '春季', emoji: '🌸' },
  summer: { label: '夏季', emoji: '☀️' },
  autumn: { label: '秋季', emoji: '🍁' },
  winter: { label: '冬季', emoji: '❄️' },
}

/** 服装分类 */
export const COSTUME_CATEGORIES = ['daily', 'season', 'festival', 'special'] as const

export type CostumeCategory = (typeof COSTUME_CATEGORIES)[number]

/** 服装分类展示文案 */
export const COSTUME_CATEGORY_LABELS: Record<CostumeCategory, string> = {
  daily: '日常',
  season: '季节限定',
  festival: '节日限定',
  special: '特别款',
}

/** 服装记录（对应 pet_costumes 表） */
export interface CostumeRecord {
  id: string
  name: string
  category: CostumeCategory
  /** 适合季节；null 表示四季通用 */
  season: Season | null
  /** 是否已解锁（未解锁的服装不参与随机换装与推荐） */
  unlocked: boolean
  /** 是否收藏 */
  favorite: boolean
  /** 累计穿着次数 */
  wearCount: number
  /** 最近穿着时间（Unix 毫秒），从未穿过为 null */
  lastWornAt: number | null
  sortOrder: number
}

/** 衣柜快照（IPC 返回给渲染进程） */
export interface WardrobeSnapshot {
  /** 当前季节 */
  season: Season
  /** 当前穿着的服装 id */
  currentCostumeId: string
  /** 本季推荐服装 id（无可推荐时为 null） */
  recommendedCostumeId: string | null
  /** 全部服装（按 sortOrder 排序） */
  costumes: CostumeRecord[]
}
