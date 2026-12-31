import { describe, expect, it } from 'vitest'
import {
  SEASON_PREFERENCE,
  buildWardrobeSnapshot,
  getRecommendedCostume,
  getSeasonByMonth,
  pickRandomCostume,
} from '@shared/domain/costume'
import type { CostumeRecord } from '@shared/types/costume'

function makeCostumes(
  patch: Partial<Record<string, Partial<CostumeRecord>>> = {},
): CostumeRecord[] {
  const base: CostumeRecord[] = [
    {
      id: 'daily',
      name: '日常',
      category: 'daily',
      season: null,
      unlocked: true,
      favorite: false,
      wearCount: 0,
      lastWornAt: null,
      sortOrder: 0,
    },
    {
      id: 'maid',
      name: '女仆',
      category: 'special',
      season: null,
      unlocked: true,
      favorite: false,
      wearCount: 0,
      lastWornAt: null,
      sortOrder: 1,
    },
    {
      id: 'floral',
      name: '碎花裙',
      category: 'season',
      season: 'spring',
      unlocked: true,
      favorite: false,
      wearCount: 0,
      lastWornAt: null,
      sortOrder: 2,
    },
    {
      id: 'sporty',
      name: '运动',
      category: 'season',
      season: 'summer',
      unlocked: true,
      favorite: false,
      wearCount: 0,
      lastWornAt: null,
      sortOrder: 3,
    },
  ]
  return base.map((costume) => ({ ...costume, ...patch[costume.id] }))
}

describe('getSeasonByMonth', () => {
  it.each([
    [0, 'winter'],
    [1, 'winter'],
    [2, 'spring'],
    [4, 'spring'],
    [5, 'summer'],
    [7, 'summer'],
    [8, 'autumn'],
    [10, 'autumn'],
    [11, 'winter'],
  ] as const)('%s 月 -> %s', (month, expected) => {
    expect(getSeasonByMonth(month)).toBe(expected)
  })
})

describe('SEASON_PREFERENCE', () => {
  it('四个季节都有推荐顺序且都包含日常款兜底', () => {
    for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
      expect(SEASON_PREFERENCE[season].length).toBeGreaterThan(0)
      expect(SEASON_PREFERENCE[season]).toContain('daily')
    }
  })
})

describe('getRecommendedCostume', () => {
  const costumes = makeCostumes()
  const picks = costumes.map((costume) => ({ id: costume.id, unlocked: costume.unlocked }))

  it.each([
    ['spring', 'floral'],
    ['summer', 'sporty'],
    ['autumn', 'daily'],
    ['winter', 'daily'],
  ] as const)('%s 推荐 %s', (season, expected) => {
    expect(getRecommendedCostume(season, picks)).toBe(expected)
  })

  it('推荐款未解锁时顺延到下一顺位', () => {
    const locked = makeCostumes({ floral: { unlocked: false } }).map((costume) => ({
      id: costume.id,
      unlocked: costume.unlocked,
    }))
    expect(getRecommendedCostume('spring', locked)).toBe('daily')
  })

  it('偏好列表都不可用时回退到第一套已解锁服装', () => {
    const only = [{ id: 'custom', unlocked: true }]
    expect(getRecommendedCostume('spring', only)).toBe('custom')
  })

  it('没有已解锁服装时返回 null', () => {
    expect(getRecommendedCostume('spring', [{ id: 'daily', unlocked: false }])).toBeNull()
  })
})

describe('pickRandomCostume', () => {
  it('随机结果永远避开当前服装', () => {
    const ids = ['daily', 'maid', 'floral', 'sporty']
    expect(pickRandomCostume(ids, 'daily', () => 0)).toBe('maid')
    expect(pickRandomCostume(ids, 'daily', () => 0.9999)).toBe('sporty')
    for (let index = 0; index < 20; index += 1) {
      expect(pickRandomCostume(ids, 'floral')).not.toBe('floral')
    }
  })

  it('只有当前服装可选时返回当前服装', () => {
    expect(pickRandomCostume(['daily'], 'daily', () => 0)).toBe('daily')
  })

  it('当前服装不在可选列表时也能正常挑选', () => {
    expect(pickRandomCostume(['maid', 'floral'], 'daily', () => 0)).toBe('maid')
  })

  it('没有可选服装时返回 null', () => {
    expect(pickRandomCostume([], 'daily')).toBeNull()
  })
})

describe('buildWardrobeSnapshot', () => {
  it('按时间计算季节与本季推荐', () => {
    const costumes = makeCostumes()
    const springDate = new Date(2027, 3, 1, 10, 0, 0)
    const snapshot = buildWardrobeSnapshot(costumes, 'daily', springDate)
    expect(snapshot.season).toBe('spring')
    expect(snapshot.currentCostumeId).toBe('daily')
    expect(snapshot.recommendedCostumeId).toBe('floral')
    expect(snapshot.costumes).toHaveLength(4)

    const summerSnapshot = buildWardrobeSnapshot(costumes, 'daily', new Date(2027, 6, 15))
    expect(summerSnapshot.season).toBe('summer')
    expect(summerSnapshot.recommendedCostumeId).toBe('sporty')
  })
})
