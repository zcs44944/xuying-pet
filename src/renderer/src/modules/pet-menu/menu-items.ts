/** 快捷菜单项 id */
export type PetMenuItemId =
  'feed' | 'drink' | 'costume' | 'music' | 'game' | 'weather' | 'chat' | 'settings'

export interface PetMenuItem {
  id: PetMenuItemId
  icon: string
  label: string
  /** 功能是否已落地；未落地的项在菜单里显式标注"soon"且不可用 */
  available: boolean
}

/** 桌宠快捷交互菜单（右键 / 双击打开） */
export const PET_MENU_ITEMS: readonly PetMenuItem[] = [
  { id: 'feed', icon: '🍚', label: '喂食', available: false },
  { id: 'drink', icon: '🥤', label: '饮料', available: false },
  { id: 'costume', icon: '👗', label: '换装', available: true },
  { id: 'music', icon: '🎵', label: '音乐', available: true },
  { id: 'game', icon: '🎮', label: '游戏', available: false },
  { id: 'weather', icon: '🌤️', label: '天气', available: false },
  { id: 'chat', icon: '💬', label: '聊天', available: true },
  { id: 'settings', icon: '⚙️', label: '设置', available: false },
]
