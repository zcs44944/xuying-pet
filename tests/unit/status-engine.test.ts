import { describe, expect, it } from 'vitest'
import { FEED_ITEMS, getFeedItem, listFeedItems } from '@shared/data/feed-items'
import {
  applyFeeding,
  applyMoodGain,
  applyStatusTick,
  clampStatusValue,
  getMoodLevel,
  isNightHour,
} from '@shared/domain/status-engine'
import type { PetStatus } from '@shared/types/pet'

const HOUR_MS = 3_600_000

/** 构造本地时间 2026-01-15 指定时刻的时间戳 */
function localTime(hour: number, minute = 0): number {
  return new Date(2026, 0, 15, hour, minute, 0, 0).getTime()
}

function makeStatus(patch: Partial<PetStatus> = {}): PetStatus {
  return {
    mood: 80,
    energy: 90,
    fullness: 50,
    lastTickAt: localTime(10),
    updatedAt: localTime(10),
    ...patch,
  }
}

describe('getMoodLevel', () => {
  it.each([
    [100, 'happy'],
    [80, 'happy'],
    [79.99, 'content'],
    [60, 'content'],
    [59, 'normal'],
    [40, 'normal'],
    [39, 'wronged'],
    [20, 'wronged'],
    [19.99, 'angry'],
    [0, 'angry'],
  ] as const)('心情 %s -> %s', (mood, expected) => {
    expect(getMoodLevel(mood)).toBe(expected)
  })
})

describe('isNightHour', () => {
  it.each([
    [23, true],
    [0, true],
    [6, true],
    [7, false],
    [12, false],
    [22, false],
  ] as const)('%s 点是否夜间 -> %s', (hour, expected) => {
    expect(isNightHour(hour)).toBe(expected)
  })
})

describe('clampStatusValue', () => {
  it('裁剪到 0~100 并保留两位小数', () => {
    expect(clampStatusValue(120)).toBe(100)
    expect(clampStatusValue(-5)).toBe(0)
    expect(clampStatusValue(33.333)).toBe(33.33)
  })
})

describe('applyStatusTick', () => {
  it('时间未推进时原样返回', () => {
    const status = makeStatus()
    expect(applyStatusTick(status, status.lastTickAt)).toBe(status)
    expect(applyStatusTick(status, status.lastTickAt - 1000)).toBe(status)
  })

  it('白天一小时：饱腹 -3、精力 -2、心情 -1.2', () => {
    const start = localTime(10)
    const next = applyStatusTick(makeStatus({ lastTickAt: start }), start + HOUR_MS)
    expect(next.fullness).toBe(47)
    expect(next.energy).toBe(88)
    expect(next.mood).toBe(78.8)
    expect(next.lastTickAt).toBe(start + HOUR_MS)
    expect(next.updatedAt).toBe(start + HOUR_MS)
  })

  it('夜间一小时：心情衰减减半、精力恢复、饱腹下降变慢', () => {
    const start = localTime(23)
    const next = applyStatusTick(makeStatus({ lastTickAt: start }), start + HOUR_MS)
    expect(next.fullness).toBe(48.2)
    expect(next.energy).toBe(95)
    expect(next.mood).toBe(79.4)
  })

  it('饥饿时心情衰减加倍', () => {
    const start = localTime(10)
    const next = applyStatusTick(makeStatus({ fullness: 10, lastTickAt: start }), start + HOUR_MS)
    expect(next.fullness).toBe(7)
    expect(next.mood).toBe(77.6)
  })

  it('疲惫时心情额外衰减', () => {
    const start = localTime(10)
    const next = applyStatusTick(makeStatus({ energy: 10, lastTickAt: start }), start + HOUR_MS)
    expect(next.energy).toBe(8)
    expect(next.mood).toBe(78.2)
  })

  it('离线结算最多追溯 24 小时', () => {
    const start = localTime(10)
    const hourLater = applyStatusTick(makeStatus({ lastTickAt: start }), start + 24 * HOUR_MS)
    const twoDaysLater = applyStatusTick(makeStatus({ lastTickAt: start }), start + 48 * HOUR_MS)
    expect(twoDaysLater.fullness).toBe(hourLater.fullness)
    expect(twoDaysLater.energy).toBe(hourLater.energy)
    expect(twoDaysLater.mood).toBe(hourLater.mood)
    expect(hourLater.lastTickAt).toBe(start + 24 * HOUR_MS)
    expect(twoDaysLater.lastTickAt).toBe(start + 48 * HOUR_MS)
  })

  it('数值始终限制在 0~100', () => {
    const start = localTime(10)
    const next = applyStatusTick(
      makeStatus({ mood: 0.5, energy: 0, fullness: 0, lastTickAt: start }),
      start + HOUR_MS,
    )
    expect(next.mood).toBe(0)
    expect(next.energy).toBe(0)
    expect(next.fullness).toBe(0)
  })
})

describe('applyFeeding', () => {
  it('饱腹达到 90 时拒绝投喂', () => {
    const item = getFeedItem('strawberry')
    if (!item) {
      throw new Error('测试数据缺失')
    }
    const now = localTime(10)
    const outcome = applyFeeding(makeStatus({ fullness: 92, lastTickAt: now }), item, now)
    expect(outcome.accepted).toBe(false)
    expect(outcome.reaction).toBe('full')
    expect(outcome.delta).toEqual({ fullness: 0, mood: 0, energy: 0 })
    expect(outcome.status.fullness).toBe(92)
  })

  it('普通投喂叠加三项增量', () => {
    const item = getFeedItem('strawberry')
    if (!item) {
      throw new Error('测试数据缺失')
    }
    const now = localTime(10)
    const outcome = applyFeeding(
      makeStatus({ mood: 60, energy: 50, fullness: 30, lastTickAt: now }),
      item,
      now,
    )
    expect(outcome.accepted).toBe(true)
    expect(outcome.reaction).toBe('ok')
    expect(outcome.status.fullness).toBe(40)
    expect(outcome.status.mood).toBe(68)
    expect(outcome.status.energy).toBe(51)
    expect(outcome.delta).toEqual({ fullness: 10, mood: 8, energy: 1 })
  })

  it('心情低落时投喂最爱的饮品额外恢复心情', () => {
    const item = getFeedItem('bubble-tea')
    if (!item) {
      throw new Error('测试数据缺失')
    }
    const now = localTime(10)
    const outcome = applyFeeding(makeStatus({ mood: 30, fullness: 20, lastTickAt: now }), item, now)
    expect(outcome.accepted).toBe(true)
    expect(outcome.reaction).toBe('favorite')
    expect(outcome.status.mood).toBe(43)
    expect(outcome.delta.mood).toBe(13)
  })

  it('心情较好时最爱不加成', () => {
    const item = getFeedItem('bubble-tea')
    if (!item) {
      throw new Error('测试数据缺失')
    }
    const now = localTime(10)
    const outcome = applyFeeding(makeStatus({ mood: 60, fullness: 20, lastTickAt: now }), item, now)
    expect(outcome.reaction).toBe('ok')
    expect(outcome.status.mood).toBe(68)
  })

  it('连续投喂达到阈值时反馈为打趣', () => {
    const item = getFeedItem('strawberry')
    if (!item) {
      throw new Error('测试数据缺失')
    }
    const now = localTime(10)
    const outcome = applyFeeding(makeStatus({ fullness: 20, lastTickAt: now }), item, now, {
      consecutiveFeedCount: 3,
    })
    expect(outcome.accepted).toBe(true)
    expect(outcome.reaction).toBe('tease')
    expect(outcome.status.fullness).toBe(30)
  })

  it('数值封顶时增量按实际变化计算', () => {
    const item = getFeedItem('cake')
    if (!item) {
      throw new Error('测试数据缺失')
    }
    const now = localTime(10)
    const outcome = applyFeeding(
      makeStatus({ mood: 98, energy: 99, fullness: 80, lastTickAt: now }),
      item,
      now,
    )
    expect(outcome.status.mood).toBe(100)
    expect(outcome.status.energy).toBe(100)
    expect(outcome.delta.mood).toBe(2)
    expect(outcome.delta.energy).toBe(1)
  })
})

describe('衰减倍率与自定义饱腹阈值', () => {
  it('slow / fast 倍率缩放衰减，但夜间精力恢复不受影响', () => {
    const start = localTime(10)
    const base = makeStatus({ lastTickAt: start })
    const slow = applyStatusTick(base, start + HOUR_MS, { decayMultiplier: 0.6 })
    expect(slow.fullness).toBe(48.2)
    expect(slow.energy).toBe(88.8)
    expect(slow.mood).toBe(79.28)

    const fast = applyStatusTick(base, start + HOUR_MS, { decayMultiplier: 1.6 })
    expect(fast.fullness).toBe(45.2)
    expect(fast.energy).toBe(86.8)
    expect(fast.mood).toBe(78.08)

    const nightStart = localTime(23)
    const night = applyStatusTick(makeStatus({ lastTickAt: nightStart }), nightStart + HOUR_MS, {
      decayMultiplier: 0.5,
    })
    expect(night.energy).toBe(95)
    expect(night.mood).toBe(79.7)
    expect(night.fullness).toBe(49.1)
  })

  it('自定义饱腹阈值生效', () => {
    const item = getFeedItem('strawberry')
    if (!item) {
      throw new Error('测试数据缺失')
    }
    const now = localTime(10)
    const rejected = applyFeeding(makeStatus({ fullness: 85, lastTickAt: now }), item, now, {
      fullnessLimit: 80,
    })
    expect(rejected.accepted).toBe(false)
    expect(rejected.reaction).toBe('full')

    const accepted = applyFeeding(makeStatus({ fullness: 70, lastTickAt: now }), item, now, {
      fullnessLimit: 80,
    })
    expect(accepted.accepted).toBe(true)
    expect(accepted.status.fullness).toBe(80)
  })
})

describe('applyMoodGain', () => {
  it('叠加心情并裁剪上限', () => {
    expect(applyMoodGain(makeStatus({ mood: 50 }), 5, 123).mood).toBe(55)
    expect(applyMoodGain(makeStatus({ mood: 98 }), 5, 123).mood).toBe(100)
    expect(applyMoodGain(makeStatus({ mood: 50 }), 5, 123).updatedAt).toBe(123)
  })
})

describe('喂食目录数据', () => {
  it('包含 6 种饮品与 8 种食物且 id 不重复', () => {
    expect(listFeedItems('drink')).toHaveLength(6)
    expect(listFeedItems('food')).toHaveLength(8)
    const ids = new Set(FEED_ITEMS.map((item) => item.id))
    expect(ids.size).toBe(FEED_ITEMS.length)
  })

  it('物品动作与类型一致，且至少包含一个最爱', () => {
    for (const item of FEED_ITEMS) {
      expect(item.action).toBe(item.type === 'drink' ? 'drink' : 'eat')
      expect(item.fullness).toBeGreaterThan(0)
      expect(item.mood).toBeGreaterThan(0)
    }
    expect(FEED_ITEMS.some((item) => item.favorite === true)).toBe(true)
  })

  it('未知 id 返回 undefined', () => {
    expect(getFeedItem('not-exists')).toBeUndefined()
  })
})
