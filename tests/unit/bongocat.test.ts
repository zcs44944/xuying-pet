import { describe, expect, it } from 'vitest'
import {
  BONGO_KEY_COLS,
  BONGO_KEY_COUNT,
  BONGO_REACTION_PROFILES,
  BONGO_REST_COOLDOWN_MS,
  BONGO_REST_INTERVAL_MS,
  isFastTyping,
  pickBongoKeys,
  shouldRemindRest,
} from '@shared/domain/bongocat'

describe('BONGO_REACTION_PROFILES', () => {
  it('灵敏度越高，快速输入所需次数越少、鼠标反应越积极', () => {
    expect(BONGO_REACTION_PROFILES.low.keyCountForFast).toBeGreaterThan(
      BONGO_REACTION_PROFILES.normal.keyCountForFast,
    )
    expect(BONGO_REACTION_PROFILES.normal.keyCountForFast).toBeGreaterThan(
      BONGO_REACTION_PROFILES.high.keyCountForFast,
    )
    expect(BONGO_REACTION_PROFILES.low.mouseMinGapMs).toBeGreaterThan(
      BONGO_REACTION_PROFILES.normal.mouseMinGapMs,
    )
    expect(BONGO_REACTION_PROFILES.high.mouseMinGapMs).toBe(0)
  })
})

describe('isFastTyping', () => {
  it.each([
    ['low', 11, false],
    ['low', 12, true],
    ['normal', 7, false],
    ['normal', 8, true],
    ['high', 4, false],
    ['high', 5, true],
  ] as const)('灵敏度 %s 在 %s 次时快速输入为 %s', (sensitivity, count, expected) => {
    expect(isFastTyping(count, sensitivity)).toBe(expected)
  })
})

describe('shouldRemindRest', () => {
  it('连续专注未满 45 分钟不提醒', () => {
    expect(shouldRemindRest(0, BONGO_REST_INTERVAL_MS - 1, Number.NEGATIVE_INFINITY)).toBe(false)
  })

  it('连续专注满 45 分钟且从未提醒过时提醒', () => {
    expect(shouldRemindRest(0, BONGO_REST_INTERVAL_MS, Number.NEGATIVE_INFINITY)).toBe(true)
  })

  it('提醒后冷却期内不会重复提醒', () => {
    const lastRemindAt = BONGO_REST_INTERVAL_MS
    expect(shouldRemindRest(0, lastRemindAt + 60_000, lastRemindAt)).toBe(false)
  })

  it('冷却结束且新一轮专注满 45 分钟后再次提醒', () => {
    const lastRemindAt = BONGO_REST_INTERVAL_MS
    const restartedAt = lastRemindAt
    // 冷却期（60 分钟）内即使新一轮专注已满 45 分钟也不会提醒
    expect(shouldRemindRest(restartedAt, restartedAt + BONGO_REST_INTERVAL_MS, lastRemindAt)).toBe(
      false,
    )
    expect(shouldRemindRest(restartedAt, lastRemindAt + BONGO_REST_COOLDOWN_MS, lastRemindAt)).toBe(
      true,
    )
  })
})

describe('pickBongoKeys', () => {
  it('同一个 seed 总是得到同一组键，且不重复、不越界', () => {
    const first = pickBongoKeys(7, 2, 'left')
    expect(pickBongoKeys(7, 2, 'left')).toEqual(first)
    expect(first).toHaveLength(2)
    expect(new Set(first).size).toBe(2)
    for (const key of first) {
      expect(key).toBeGreaterThanOrEqual(0)
      expect(key).toBeLessThan(BONGO_KEY_COUNT)
    }
  })

  it('左手区只落在左 5 列、右手区只落在右 5 列', () => {
    const left = pickBongoKeys(42, 15, 'left')
    const right = pickBongoKeys(42, 15, 'right')
    expect(left).toHaveLength(15)
    expect(right).toHaveLength(15)
    expect(left.every((key) => key % BONGO_KEY_COLS < BONGO_KEY_COLS / 2)).toBe(true)
    expect(right.every((key) => key % BONGO_KEY_COLS >= BONGO_KEY_COLS / 2)).toBe(true)
  })

  it('不同脉冲序号会按不同组合按键，数量超出可选范围时自动收敛', () => {
    const first = pickBongoKeys(1, 1, 'right')
    const second = pickBongoKeys(2, 1, 'right')
    expect(first).not.toEqual(second)
    expect(pickBongoKeys(3, 99, 'left')).toHaveLength(15)
    expect(pickBongoKeys(3, 0, 'left')).toHaveLength(1)
  })
})
