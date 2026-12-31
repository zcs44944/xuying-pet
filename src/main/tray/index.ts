import { app, Menu, Tray, nativeImage } from 'electron'
import type { TrayState } from '@shared/types/tray'
import { getBongoCatController } from '../services'
import { readPetWindowState } from '../services/window-state'
import { getResourcePath } from '../utils/paths'
import { hidePetWindow, setPetAlwaysOnTop, showPetWindow } from '../windows/pet-window'
import { showSettingsWindow } from '../windows/settings-window'
import { showWardrobeWindow } from '../windows/wardrobe-window'

/** 不同托盘状态对应的悬停提示 */
const TRAY_TOOLTIPS: Record<TrayState, string> = {
  normal: '小颖桌宠',
  sleep: '小颖 · 睡觉中',
  happy: '小颖 · 很开心',
  angry: '小颖 · 生气了',
  sad: '小颖 · 有点委屈',
  hidden: '小颖 · 后台待命中',
}

let tray: Tray | null = null
let currentState: TrayState = 'normal'

/** 读取当前托盘图标状态 */
export function getTrayState(): TrayState {
  return currentState
}

/**
 * 切换托盘图标状态（同时更新图标与悬停提示）。
 *
 * @param state 目标状态
 * @returns 实际生效的状态
 */
export function setTrayState(state: TrayState): TrayState {
  currentState = state
  if (tray) {
    tray.setImage(nativeImage.createFromPath(getResourcePath(`tray/tray-${state}.png`)))
    tray.setToolTip(TRAY_TOOLTIPS[state])
  }
  return state
}

/** 重建托盘右键菜单（用于同步置顶勾选状态） */
export function refreshTrayMenu(): void {
  if (!tray) {
    return
  }
  const { alwaysOnTop } = readPetWindowState()
  const menu = Menu.buildFromTemplate([
    {
      label: '显示小颖',
      click: () => {
        showPetWindow()
        setTrayState('normal')
      },
    },
    {
      label: '隐藏小颖',
      click: () => {
        hidePetWindow()
        setTrayState('hidden')
      },
    },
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
    {
      label: 'BongoCat 键鼠跟随',
      type: 'checkbox',
      checked: getBongoCatController().getState().settings.enabled,
      click: (item) => {
        const controller = getBongoCatController()
        // 未确认隐私说明时不能直接开启：打开配置中心让用户先阅读说明
        if (item.checked && !controller.getState().settings.privacyAcknowledged) {
          showSettingsWindow()
          refreshTrayMenu()
          return
        }
        try {
          controller.setEnabled(item.checked)
        } catch (error) {
          console.error('[tray] 切换 BongoCat 失败', error)
        }
        refreshTrayMenu()
      },
    },
    {
      label: '换装间…',
      click: () => {
        showWardrobeWindow()
      },
    },
    {
      label: '配置中心…',
      click: () => {
        showSettingsWindow()
      },
    },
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
 * 通过右键菜单控制桌宠显示 / 隐藏、置顶与退出；图标随状态切换。
 */
export function createTray(): void {
  if (tray) {
    return
  }
  tray = new Tray(nativeImage.createFromPath(getResourcePath(`tray/tray-${currentState}.png`)))
  tray.setToolTip(TRAY_TOOLTIPS[currentState])
  refreshTrayMenu()
}

/** 销毁托盘（应用退出时调用） */
export function destroyTray(): void {
  tray?.destroy()
  tray = null
}
