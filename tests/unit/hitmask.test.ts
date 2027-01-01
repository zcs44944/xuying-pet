import { describe, expect, it } from 'vitest'
import { decodeHitMask, sampleHitMask } from '@shared/domain/hitmask'

describe('hitmask 轮廓蒙版', () => {
  it('按行优先、小端位序解码并采样命中格', () => {
    // grid=4 时共 16 位：命中 (row=0,col=1) 与 (row=2,col=3) -> 字节 0x02、0x08
    const mask = decodeHitMask('0208', 4)
    expect(mask.bits).toHaveLength(2)
    expect(sampleHitMask(mask, 0.3, 0.1)).toBe(true)
    expect(sampleHitMask(mask, 0.9, 0.6)).toBe(true)
    expect(sampleHitMask(mask, 0.1, 0.1)).toBe(false)
    expect(sampleHitMask(mask, 0.9, 0.9)).toBe(false)
  })

  it('越界或非有限坐标一律不命中', () => {
    const mask = decodeHitMask('ffffffff', 4)
    expect(sampleHitMask(mask, -0.01, 0.5)).toBe(false)
    expect(sampleHitMask(mask, 0.5, 1.01)).toBe(false)
    expect(sampleHitMask(mask, Number.NaN, 0.5)).toBe(false)
  })

  it('十六进制长度不足时缺失的位按 0 处理', () => {
    const mask = decodeHitMask('ff', 4)
    expect(sampleHitMask(mask, 0.1, 0.1)).toBe(true)
    expect(sampleHitMask(mask, 0.9, 0.9)).toBe(false)
  })
})
