import { characterManifestSchema } from '@shared/schemas'
import type { CharacterManifest } from '@shared/types/character'
import manifestJson from '../../assets/characters/xuying/manifest.json'

/** 与 import.meta.glob 的匹配前缀保持一致 */
const ASSET_BASE = '../../assets/characters/xuying/'

const assetModules = import.meta.glob<string>(
  [
    '../../assets/characters/xuying/actions/**/*.png',
    '../../assets/characters/xuying/costumes/**/*.png',
  ],
  { eager: true, query: '?url', import: 'default' },
)

const assetUrlByPath = new Map<string, string>()
for (const [modulePath, url] of Object.entries(assetModules)) {
  assetUrlByPath.set(modulePath.slice(ASSET_BASE.length), url)
}

/** 经 Zod 校验后的默认角色清单 */
export const xuyingManifest: CharacterManifest = characterManifestSchema.parse(manifestJson)

/**
 * 把清单中的相对路径（如 `actions/idle/001.png`）解析为打包后的资源 URL。
 *
 * @throws 资源不存在时抛出错误
 */
export function resolveCharacterAsset(relativePath: string): string {
  const url = assetUrlByPath.get(relativePath)
  if (!url) {
    throw new Error(`角色资源不存在: ${relativePath}`)
  }
  return url
}
