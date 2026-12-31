import { describe, expect, it } from 'vitest'
import { clamp, lerp } from '@shared/utils/number'

describe('clamp', () => {
  it('区间内的值保持不变', () => {
    expect(clamp(50, 0, 100)).toBe(50)
  })

  it('超过上界时截断到上界', () => {
    expect(clamp(120, 0, 100)).toBe(100)
  })

  it('低于下界时截断到下界', () => {
    expect(clamp(-5, 0, 100)).toBe(0)
  })

  it('min 大于 max 时抛出 RangeError', () => {
    expect(() => clamp(1, 10, 0)).toThrow(RangeError)
  })
})

describe('lerp', () => {
  it('progress 为 0 时返回起点', () => {
    expect(lerp(10, 20, 0)).toBe(10)
  })

  it('progress 为 1 时返回终点', () => {
    expect(lerp(10, 20, 1)).toBe(20)
  })

  it('progress 越界时按边界截断', () => {
    expect(lerp(10, 20, 1.5)).toBe(20)
    expect(lerp(10, 20, -1)).toBe(10)
  })
})
