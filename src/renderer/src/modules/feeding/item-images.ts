/** 与 import.meta.glob 的匹配前缀保持一致 */
const ITEMS_BASE = '../../assets/characters/xuying/items/'

const itemModules = import.meta.glob<string>('../../assets/characters/xuying/items/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

const itemUrlById = new Map<string, string>()
for (const [modulePath, url] of Object.entries(itemModules)) {
  // modulePath 形如 ../../assets/characters/xuying/items/food/hotpot.png
  const relative = modulePath.slice(ITEMS_BASE.length) // food/hotpot.png
  const id = relative
    .replace(/\.png$/, '')
    .split('/')
    .pop()
  if (id) {
    itemUrlById.set(id, url)
  }
}

/** 读取喂食物品的贴纸 URL；物品没有素材图时返回 null */
export function getFeedItemImageUrl(itemId: string): string | null {
  return itemUrlById.get(itemId) ?? null
}
