import { describe, expect, it } from 'vitest'
import {
  BONGO_REACTION_PROFILES,
  BONGO_REST_COOLDOWN_MS,
  BONGO_REST_INTERVAL_MS,
  isFastTyping,
  resolveBongoKey,
  resolveBongoMouseButton,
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

describe('resolveBongoKey', () => {
  it('只识别 W / A / S / D 四个键的 libuiohook 按键码', () => {
    expect(resolveBongoKey(17)).toBe('w')
    expect(resolveBongoKey(30)).toBe('a')
    expect(resolveBongoKey(31)).toBe('s')
    expect(resolveBongoKey(32)).toBe('d')
  })

  it('其它按键与缺省值一律返回 null（不识别、不点亮）', () => {
    const others = [1, 14, 15, 28, 29, 42, 44, 45, 46, 47, 56, 57, 3667, undefined]
    for (const code of others) {
      expect(resolveBongoKey(code)).toBeNull()
    }
  })
})

describe('resolveBongoMouseButton', () => {
  it('区分左键（1）、右键（2）与中键（3）', () => {
    expect(resolveBongoMouseButton(1)).toBe('left')
    expect(resolveBongoMouseButton(2)).toBe('right')
    expect(resolveBongoMouseButton(3)).toBe('middle')
  })

  it('侧键与缺省值返回 null', () => {
    for (const button of [0, 4, 5, undefined]) {
      expect(resolveBongoMouseButton(button)).toBeNull()
    }
  })
})
