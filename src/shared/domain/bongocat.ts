import {
  BONGO_KEYS,
  DEFAULT_BONGO_KEYS,
  type BongoKeyName,
  type BongoMouseButton,
  type BongoSensitivity,
} from '@shared/types/bongocat'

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

/**
 * 需要点亮的键盘按键：libuiohook 按键码（与 uiohook-napi 的 `UiohookKey` 一致）→ 键名。
 * 只登记 Q / W / E / R / A / S / D / F 八个键，其余按键码一律不识别、不传出。
 */
const BONGO_KEYCODES: Readonly<Record<number, BongoKeyName>> = {
  16: 'q',
  17: 'w',
  18: 'e',
  19: 'r',
  30: 'a',
  31: 's',
  32: 'd',
  33: 'f',
}

/**
 * 规范化要显示的键帽列表：过滤非法 / 重复项，按固定顺序（Q W E R A S D F）排列；
 * 空列表或缺失时回退到默认的 W A S D。
 */
export function normalizeBongoKeys(input: readonly unknown[] | undefined | null): BongoKeyName[] {
  if (!Array.isArray(input)) {
    return [...DEFAULT_BONGO_KEYS]
  }
  const picked = BONGO_KEYS.filter((key) => input.includes(key))
  return picked.length > 0 ? [...picked] : [...DEFAULT_BONGO_KEYS]
}

/**
 * 把 libuiohook 按键码映射为键鼠场景里需要点亮的键名。
 *
 * @returns Q / W / E / R / A / S / D / F 之一；其它任何按键（含修饰键、数字键等）返回 null，只计数
 */
export function resolveBongoKey(keycode: number | undefined): BongoKeyName | null {
  if (keycode === undefined) {
    return null
  }
  return BONGO_KEYCODES[keycode] ?? null
}

/**
 * 把 libuiohook 鼠标键编码映射为需要点亮的鼠标键。
 * libuiohook 约定：1 = 左键、2 = 右键、3 = 中键、4/5 = 侧键。
 *
 * @returns `left` / `right` / `middle`；侧键等其它键返回 null，只计数
 */
export function resolveBongoMouseButton(button: number | undefined): BongoMouseButton | null {
  if (button === 1) {
    return 'left'
  }
  if (button === 2) {
    return 'right'
  }
  if (button === 3) {
    return 'middle'
  }
  return null
}
