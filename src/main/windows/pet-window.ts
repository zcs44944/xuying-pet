import { join } from 'node:path'
import { BrowserWindow, screen, shell } from 'electron'
import { is } from '@electron-toolkit/utils'
import { APP_NAME, DEFAULT_PET_WINDOW } from '@shared/constants'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { PetPosition } from '@shared/types/pet-window'
import type { AppearanceSettings } from '@shared/types/settings'
import { patchPetWindowState, readPetWindowState } from '../services/window-state'
import { getResourcePath } from '../utils/paths'

/** 距屏幕工作区边缘多近时触发贴边吸附（px） */
const EDGE_SNAP_PX = 24

/** 首次启动时与屏幕边缘的留白（px） */
const DEFAULT_MARGIN_PX = 24

let petWindow: BrowserWindow | null = null

/** 当前鼠标是否穿透窗口（true 表示只有转发 mousemove，不接收点击） */
let mouseThrough = true

/** 获取当前存活的桌宠窗口（可能为 null） */
export function getPetWindow(): BrowserWindow | null {
  return petWindow && !petWindow.isDestroyed() ? petWindow : null
}

/**
 * 把坐标限制在最近显示器的工作区内，保证窗口不会跑出屏幕。
 *
 * @returns 约束后的整数坐标
 */
export function clampToWorkArea(x: number, y: number, width: number, height: number): PetPosition {
  const center = { x: Math.round(x + width / 2), y: Math.round(y + height / 2) }
  const area = screen.getDisplayNearestPoint(center).workArea
  return {
    x: Math.round(Math.min(Math.max(x, area.x), area.x + area.width - width)),
    y: Math.round(Math.min(Math.max(y, area.y), area.y + area.height - height)),
  }
}

/**
 * 靠近工作区任一边缘（阈值 EDGE_SNAP_PX）时吸附到该边缘。
 */
function snapToEdge(x: number, y: number, width: number, height: number): PetPosition {
  const center = { x: Math.round(x + width / 2), y: Math.round(y + height / 2) }
  const area = screen.getDisplayNearestPoint(center).workArea
  let nextX = x
  let nextY = y

  if (Math.abs(x - area.x) <= EDGE_SNAP_PX) {
    nextX = area.x
  } else if (Math.abs(x + width - (area.x + area.width)) <= EDGE_SNAP_PX) {
    nextX = area.x + area.width - width
  }
  if (Math.abs(y - area.y) <= EDGE_SNAP_PX) {
    nextY = area.y
  } else if (Math.abs(y + height - (area.y + area.height)) <= EDGE_SNAP_PX) {
    nextY = area.y + area.height - height
  }
  return { x: Math.round(nextX), y: Math.round(nextY) }
}

/**
 * 计算窗口初始位置：优先恢复上次保存的位置（并保证在屏幕内），否则放在主屏右下角。
 */
function resolveInitialPosition(width: number, height: number): PetPosition {
  const saved = readPetWindowState()
  if (saved.x !== null && saved.y !== null) {
    return clampToWorkArea(saved.x, saved.y, width, height)
  }
  const area = screen.getPrimaryDisplay().workArea
  return {
    x: area.x + area.width - width - DEFAULT_MARGIN_PX,
    y: area.y + area.height - height - DEFAULT_MARGIN_PX,
  }
}

/**
 * 创建桌宠透明悬浮窗口。
 * 已存在时直接返回现有窗口。
 */
export function createPetWindow(): BrowserWindow {
  const existing = getPetWindow()
  if (existing) {
    return existing
  }

  const { width, height } = DEFAULT_PET_WINDOW
  const position = resolveInitialPosition(width, height)
  const { alwaysOnTop } = readPetWindowState()

  const win = new BrowserWindow({
    width,
    height,
    x: position.x,
    y: position.y,
    show: true,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop,
    autoHideMenuBar: true,
    icon: getResourcePath('icon.ico'),
    title: APP_NAME,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  })

  petWindow = win
  win.setAlwaysOnTop(alwaysOnTop, 'floating')
  // 初始为穿透状态：渲染层检测到指针悬停在轮廓 / 气泡 / 菜单上时再切回可点击
  mouseThrough = true
  win.setIgnoreMouseEvents(true, { forward: true })

  win.on('closed', () => {
    petWindow = null
    mouseThrough = true
  })

  // 外部链接只允许用系统浏览器打开
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  // 禁止渲染进程自行跳转页面
  win.webContents.on('will-navigate', (event) => {
    event.preventDefault()
  })

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedUrl) => {
    console.error('[pet-window] 页面加载失败', errorCode, errorDescription, validatedUrl)
  })

  win.webContents.on('render-process-gone', (_event, details) => {
    console.error('[pet-window] 渲染进程异常退出', details.reason)
  })

  const devServerUrl = process.env.ELECTRON_RENDERER_URL
  if (is.dev && devServerUrl) {
    void win.loadURL(`${devServerUrl}/pet.html`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/pet.html'))
  }

  return win
}

/**
 * 拖动过程中移动窗口（不做边界裁剪，保证跟手；松手时再统一裁剪吸附）。
 */
export function movePetWindowTo(x: number, y: number): void {
  const win = getPetWindow()
  if (!win) {
    return
  }
  win.setPosition(Math.round(x), Math.round(y))
}

/**
 * 提交拖动结果：裁剪到工作区 → 可选贴边吸附 → 移动窗口 → 持久化。
 *
 * @returns 最终落点坐标
 */
export function commitPetWindowPosition(x: number, y: number, snap: boolean): PetPosition {
  const win = getPetWindow()
  if (!win) {
    return { x: Math.round(x), y: Math.round(y) }
  }
  const size = win.getSize()
  const width = size[0] ?? DEFAULT_PET_WINDOW.width
  const height = size[1] ?? DEFAULT_PET_WINDOW.height
  const clamped = clampToWorkArea(x, y, width, height)
  const finalPosition = snap ? snapToEdge(clamped.x, clamped.y, width, height) : clamped
  win.setPosition(finalPosition.x, finalPosition.y)
  patchPetWindowState({ x: finalPosition.x, y: finalPosition.y })
  return finalPosition
}

/** 设置桌宠窗口是否置顶（并持久化） */
export function setPetAlwaysOnTop(value: boolean): boolean {
  const win = getPetWindow()
  win?.setAlwaysOnTop(value, 'floating')
  patchPetWindowState({ alwaysOnTop: value })
  return value
}

/** 显示桌宠窗口（不存在则创建） */
export function showPetWindow(): void {
  const win = getPetWindow() ?? createPetWindow()
  if (!win.isVisible()) {
    win.show()
  }
  win.focus()
}

/** 隐藏桌宠窗口（不销毁，托盘可再次唤出） */
export function hidePetWindow(): void {
  setPetMouseThrough(true)
  getPetWindow()?.hide()
}

/**
 * 设置鼠标是否穿透桌宠窗口。
 * 穿透时保留 `forward: true`：桌面照常收到点击，同时渲染层仍能收到 mousemove
 * 用于判断指针是否移动到小颖的轮廓 / 气泡上，再切回可点击。
 */
export function setPetMouseThrough(through: boolean): void {
  const win = getPetWindow()
  if (!win) {
    return
  }
  mouseThrough = through
  win.setIgnoreMouseEvents(through, { forward: true })
}

/** 当前桌宠窗口是否处于鼠标穿透状态 */
export function isPetMouseThrough(): boolean {
  return mouseThrough
}

/**
 * 应用外观设置：不透明度直接作用于窗口；缩放通过 IPC 推给渲染层用 CSS transform 完成。
 *
 * 注意：这里刻意不改变窗口尺寸、位置，也不调用 `webContents.setZoomFactor`
 * （Chromium 的页面缩放按同源共享，会把设置窗口一起缩放；窗口逐帧 resize 也会抖动）。
 */
export function applyPetAppearance(appearance: AppearanceSettings): void {
  const win = getPetWindow()
  if (!win || win.isDestroyed()) {
    return
  }
  win.setOpacity(appearance.opacity)
  sendToPetWindow(IPC_CHANNELS.petWindowAppearance, appearance)
}

/** 把桌宠窗口重置到主屏工作区右下角（保持当前尺寸） */
export function resetPetWindowPosition(): PetPosition {
  const win = getPetWindow()
  if (!win) {
    return { x: 0, y: 0 }
  }
  const size = win.getSize()
  const width = size[0] ?? DEFAULT_PET_WINDOW.width
  const height = size[1] ?? DEFAULT_PET_WINDOW.height
  const area = screen.getPrimaryDisplay().workArea
  const position: PetPosition = {
    x: area.x + area.width - width - DEFAULT_MARGIN_PX,
    y: area.y + area.height - height - DEFAULT_MARGIN_PX,
  }
  win.setPosition(position.x, position.y)
  patchPetWindowState(position)
  // 通知渲染进程同步拖动基准坐标
  sendToPetWindow(IPC_CHANNELS.petWindowMoved, position)
  return position
}

/** 向桌宠窗口推送主进程事件（窗口不存在或已销毁时忽略） */
export function sendToPetWindow(channel: string, payload: unknown): void {
  const win = getPetWindow()
  if (win && !win.webContents.isDestroyed()) {
    win.webContents.send(channel, payload)
  }
}
