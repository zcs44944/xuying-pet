import { resolveCharacterAsset, xuyingManifest } from '@/core/character/assets'

/** 取服装对应的立绘 URL；清单缺少或资源缺失时返回 null */
export function getCostumeImageUrl(costumeId: string): string | null {
  const costume = xuyingManifest.costumes[costumeId]
  if (!costume) {
    return null
  }
  try {
    return resolveCharacterAsset(costume.image)
  } catch {
    return null
  }
}
