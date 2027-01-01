import type { CostumeRecord, Season, WardrobeSnapshot } from '@shared/types/costume'

/** 各季节的推荐顺序（靠前的优先；只包含已解锁的服装） */
export const SEASON_PREFERENCE: Record<Season, readonly string[]> = {
  spring: ['floral', 'tennis', 'sailor', 'daily', 'maid', 'yellow', 'sporty'],
  summer: ['yellow', 'camisole', 'yukata', 'sporty', 'tennis', 'daily', 'floral', 'maid'],
  autumn: ['sunflower', 'hoodie', 'tennis', 'daily', 'maid', 'floral', 'yellow', 'sporty'],
  winter: ['winter', 'hoodie', 'daily', 'maid', 'floral', 'tennis', 'yellow', 'sporty'],
}

/**
 * 按月份（0~11，与 `Date.getMonth()` 一致）判断季节。
 * 3~5 月春、6~8 月夏、9~11 月秋、12~2 月冬。
 */
export function getSeasonByMonth(month: number): Season {
  if (month >= 2 && month <= 4) {
    return 'spring'
  }
  if (month >= 5 && month <= 7) {
    return 'summer'
  }
  if (month >= 8 && month <= 10) {
    return 'autumn'
  }
  return 'winter'
}

/**
 * 计算本季推荐服装：按 {@link SEASON_PREFERENCE} 顺序取第一套已解锁的服装；
 * 若偏好列表都不可用，则回退到第一套已解锁服装；没有已解锁服装时返回 null。
 */
export function getRecommendedCostume(
  season: Season,
  costumes: readonly Pick<CostumeRecord, 'id' | 'unlocked'>[],
): string | null {
  const availableIds = costumes.filter((costume) => costume.unlocked).map((costume) => costume.id)
  if (availableIds.length === 0) {
    return null
  }
  const preferred = SEASON_PREFERENCE[season].find((id) => availableIds.includes(id))
  return preferred ?? availableIds[0] ?? null
}

/**
 * 从可用服装中随机挑一套与当前不同的服装。
 * 若只有当前这一套可选，则返回当前服装；没有可用服装时返回 null。
 *
 * @param random 随机数发生器，便于测试注入
 */
export function pickRandomCostume(
  availableIds: readonly string[],
  currentId: string | null,
  random: () => number = Math.random,
): string | null {
  if (availableIds.length === 0) {
    return null
  }
  const candidates = availableIds.filter((id) => id !== currentId)
  const pool = candidates.length > 0 ? candidates : availableIds
  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length))
  return pool[index] ?? null
}

/** 组装衣柜快照（按时间计算季节与本季推荐） */
export function buildWardrobeSnapshot(
  costumes: CostumeRecord[],
  currentCostumeId: string,
  date: Date,
): WardrobeSnapshot {
  const season = getSeasonByMonth(date.getMonth())
  return {
    season,
    currentCostumeId,
    recommendedCostumeId: getRecommendedCostume(season, costumes),
    costumes,
  }
}
