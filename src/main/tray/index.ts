import { app, Menu, Tray, nativeImage } from 'electron'
import { readPetWindowState } from '../services/window-state'
import { getResourcePath } from '../utils/paths'
import { hidePetWindow, setPetAlwaysOnTop, showPetWindow } from '../windows/pet-window'

let tray: Tray | null = null

/** 重建托盘右键菜单（用于同步置顶勾选状态） */
export function refreshTrayMenu(): void {
  if (!tray) {
    return
  }
  const { alwaysOnTop } = readPetWindowState()
  const menu = Menu.buildFromTemplate([
    { label: '显示小颖', click: () => showPetWindow() },
    { label: '隐藏小颖', click: () => hidePetWindow() },
    { type: 'separator' },
    {
      label: '窗口置顶',
      type: 'checkbox',
      checked: alwaysOnTop,
      click: (item) => {
        setPetAlwaysOnTop(item.checked)
        refreshTrayMenu()
      },
    },
    { label: '打开配置中心（开发中）', enabled: false },
    { type: 'separator' },
    {
      label: '退出小颖桌宠',
      click: () => app.quit(),
    },
  ])
  tray.setContextMenu(menu)
}

/**
 * 创建系统托盘。
 * 通过右键菜单控制桌宠显示 / 隐藏、置顶与退出。
 */
export function createTray(): void {
  if (tray) {
    return
  }
  const icon = nativeImage.createFromPath(getResourcePath('tray.png'))
  tray = new Tray(icon)
  tray.setToolTip('小颖桌宠')
  refreshTrayMenu()
}

/** 销毁托盘（应用退出时调用） */
export function destroyTray(): void {
  tray?.destroy()
  tray = null
}
