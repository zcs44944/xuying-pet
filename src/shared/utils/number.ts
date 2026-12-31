/**
 * 将数值限制在 [min, max] 区间内。
 *
 * @param value 原始数值
 * @param min 下界
 * @param max 上界
 * @returns 截断后的数值
 */
export function clamp(value: number, min: number, max: number): number {
  if (min > max) {
    throw new RangeError(`clamp: min (${min}) 不能大于 max (${max})`)
  }
  return Math.min(Math.max(value, min), max)
}

/**
 * 线性插值。
 *
 * @param from 起点
 * @param to 终点
 * @param ratio 进度 0~1（越界会被截断）
 */
export function lerp(from: number, to: number, ratio: number): number {
  return from + (to - from) * clamp(ratio, 0, 1)
}
