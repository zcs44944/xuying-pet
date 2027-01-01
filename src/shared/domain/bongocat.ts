import type { BongoSensitivity } from '@shared/types/bongocat'

/** 各灵敏度档位的反应参数 */
export interface BongoReactionProfile {
  /** 判定"快速连续输入"的统计时间窗口（毫秒） */
  keyWindowMs: number
  /** 窗口内按键次数达到该值视为快速连续输入 */
  keyCountForFast: number
  /** 鼠标移动反应的最小间隔（毫秒），低灵敏度更"淡定" */
  mouseMinGapMs: number
}

/** 灵敏度档位 -> 反应参数 */
export const BONGO_REACTION_PROFILES: Record<BongoSensitivity, BongoReactionProfile> = {
  low: { keyWindowMs: 800, keyCountForFast: 12, mouseMinGapMs: 180 },
  normal: { keyWindowMs: 1000, keyCountForFast: 8, mouseMinGapMs: 90 },
  high: { keyWindowMs: 1200, keyCountForFast: 5, mouseMinGapMs: 0 },
}

/**
 * 判断是否处于"快速连续输入"状态。
 *
 * @param keyCountInWindow 最近统计窗口内的按键总次数
 * @param sensitivity 灵敏度档位
 */
export function isFastTyping(keyCountInWindow: number, sensitivity: BongoSensitivity): boolean {
  return keyCountInWindow >= BONGO_REACTION_PROFILES[sensitivity].keyCountForFast
}

/** 连续专注多久后提醒休息（45 分钟） */
export const BONGO_REST_INTERVAL_MS = 45 * 60_000

/** 两次休息提醒之间的最小间隔（60 分钟） */
export const BONGO_REST_COOLDOWN_MS = 60 * 60_000

/**
 * 判断是否应该发出"起来休息一下"的提醒。
 *
 * @param workStartedAt 本轮连续活动的起始时间
 * @param now 当前时间
 * @param lastRemindAt 上次提醒时间（从未提醒传 `Number.NEGATIVE_INFINITY`）
 */
export function shouldRemindRest(
  workStartedAt: number,
  now: number,
  lastRemindAt: number,
): boolean {
  return (
    now - workStartedAt >= BONGO_REST_INTERVAL_MS && now - lastRemindAt >= BONGO_REST_COOLDOWN_MS
  )
}

/** 键鼠道具里键盘的布局：3 行 × 10 列 */
export const BONGO_KEY_ROWS = 3
export const BONGO_KEY_COLS = 10
/** 键盘按键总数 */
export const BONGO_KEY_COUNT = BONGO_KEY_ROWS * BONGO_KEY_COLS

/** 敲击时落在键盘左半边还是右半边（左右手交替） */
export type BongoKeySide = 'left' | 'right'

/** 可复现的伪随机数发生器（mulberry32），同一个 seed 总是给出同一组按键 */
function createRandom(seed: number): () => number {
  let state = (Math.imul(Math.trunc(seed), 0x9e3779b1) ^ 0x85ebca6b) >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296
  }
}

/**
 * 为一次键盘输入脉冲挑出被按下的按键下标（左 / 右半区各 5 列）。
 *
 * @param seed 脉冲序号（同一次敲击的多次渲染得到同一组键，避免闪烁）
 * @param count 需要按下的键数（1 ~ 15）
 * @param side 左手区 / 右手区
 * @returns 升序排列且不重复的按键下标
 */
export function pickBongoKeys(seed: number, count: number, side: BongoKeySide): number[] {
  const random = createRandom(seed)
  const candidates: number[] = []
  const firstColumn = side === 'left' ? 0 : BONGO_KEY_COLS / 2
  for (let row = 0; row < BONGO_KEY_ROWS; row += 1) {
    for (let column = firstColumn; column < firstColumn + BONGO_KEY_COLS / 2; column += 1) {
      candidates.push(row * BONGO_KEY_COLS + column)
    }
  }
  const wanted = Math.min(Math.max(1, Math.trunc(count)), candidates.length)
  const picked: number[] = []
  for (let index = 0; index < wanted; index += 1) {
    const choice = Math.floor(random() * candidates.length)
    const [key] = candidates.splice(choice, 1)
    if (key !== undefined) {
      picked.push(key)
    }
  }
  return picked.sort((left, right) => left - right)
}
