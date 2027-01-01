import { decodeHitMask, sampleHitMask, type HitMask } from '@shared/domain/hitmask'
import hitmasksJson from '../../assets/characters/xuying/hitmasks.json'
import { resolveCharacterAsset } from './assets'

interface HitMaskFile {
  grid: number
  masks: Record<string, string>
}

const maskFile = hitmasksJson as HitMaskFile

/** 资源 URL -> 轮廓蒙版（按需解码并缓存） */
const rawMasksByUrl = new Map<string, string>()
const maskCache = new Map<string, HitMask | null>()

for (const [relativePath, hex] of Object.entries(maskFile.masks)) {
  try {
    rawMasksByUrl.set(resolveCharacterAsset(relativePath), hex)
  } catch {
    // 资源未被打包时忽略，命中检测会退回整块可点
  }
}

/**
 * 取某张立绘的轮廓蒙版；没有对应蒙版时返回 null。
 * 首次命中时才解码十六进制位图。
 */
export function getHitMaskByUrl(imageUrl: string): HitMask | null {
  const cached = maskCache.get(imageUrl)
  if (cached !== undefined) {
    return cached
  }
  const hex = rawMasksByUrl.get(imageUrl)
  const mask = hex === undefined ? null : decodeHitMask(hex, maskFile.grid)
  maskCache.set(imageUrl, mask)
  return mask
}

/**
 * 判断立绘上归一化坐标 (u, v) 是否在角色轮廓内。
 * 没有蒙版时保守地视为命中（整张立绘可交互）。
 */
export function isPointOnPetContour(imageUrl: string, u: number, v: number): boolean {
  const mask = getHitMaskByUrl(imageUrl)
  if (!mask) {
    return true
  }
  return sampleHitMask(mask, u, v)
}
