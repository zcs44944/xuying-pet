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
