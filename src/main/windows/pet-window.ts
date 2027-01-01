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

/** 拖动跟随光标的轮询间隔（毫秒，约 60fps） */
const DRAG_FOLLOW_INTERVAL_MS = 16

/** 首次启动时与屏幕边缘的留白（px） */
const DEFAULT_MARGIN_PX = 24

let petWindow: BrowserWindow | null = null

/** 当前鼠标是否穿透窗口（true 表示只有转发 mousemove，不接收点击） */
let mouseThrough = true

/** 拖动会话：按下瞬间光标相对窗口左上角的偏移（DIP），以及跟随光标的定时器 */
let dragOffset: { x: number; y: number } | null = null
let dragTimer: ReturnType<typeof setInterval> | null = null

/**
 * 桌宠窗口的固定尺寸（创建时记录一次，之后所有移动都带同一宽高）。
 * 高 DPI 下每次带当前 `getBounds()` 去 `setBounds` 会因 DIP 取整产生累积误差，
 * 宽高逐帧变大；固定为创建时的尺寸后窗口在拖动中严格保持大小不变。
 */
let fixedWindowSize: { width: number; height: number } | null = null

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

  const createdBounds = win.getBounds()
  fixedWindowSize = { width: createdBounds.width, height: createdBounds.height }

  win.on('closed', () => {
    stopPetWindowDrag()
    fixedWindowSize = null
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

/** 停止拖动跟随并清空抓取偏移 */
function stopPetWindowDrag(): void {
  if (dragTimer !== null) {
    clearInterval(dragTimer)
    dragTimer = null
  }
  dragOffset = null
}

/**
 * 把窗口移动到指定位置，同时显式带上当前宽高。
 *
 * 注意：不要用 `win.setPosition(x, y)`——在 Windows 高 DPI（如 125%）下，Electron 每次
 * `setPosition` 都会因为 DIP 取整把窗口宽高各放大 1px 左右；拖动时逐帧调用会让窗口
 * 越拖越大，右下角锚定的桌宠和快捷菜单看起来就一路「跑远」。改为每次用固定宽高的
 * `setBounds` 移动，窗口尺寸保持不变。
 */
function movePetWindow(win: BrowserWindow, x: number, y: number): void {
  const size = fixedWindowSize ?? win.getBounds()
  win.setBounds({
    x: Math.round(x),
    y: Math.round(y),
    width: size.width,
    height: size.height,
  })
}

/**
 * 准备拖动：左键按下的瞬间记录光标相对窗口左上角的偏移（不移动窗口）。
 * 必须在按下的那一刻记录，若等移动超过阈值再记录，按下点到阈值点之间的位移会被吃掉，
 * 松手后窗口会比光标偏移几像素到几十像素。
 */
export function armPetWindowDrag(): void {
  const win = getPetWindow()
  if (!win) {
    return
  }
  stopPetWindowDrag()
  const cursor = screen.getCursorScreenPoint()
  const bounds = win.getBounds()
  dragOffset = {
    x: cursor.x - bounds.x,
    y: cursor.y - bounds.y,
  }
}

/**
 * 开始拖动窗口：确认超过拖动阈值后，由主进程按「光标屏幕坐标 - 按下瞬间偏移」每帧
 * 定位窗口（`setBounds` 固定尺寸移动，不会把窗口拖大）。若此前没有 arm，则按当前
 * 光标与窗口位置临时计算偏移。
 *
 * 之所以放在主进程用 `screen.getCursorScreenPoint()` 跟随，而不是在渲染层用
 * `event.screenX` 累加位移：窗口被移动后，Chromium 转发的 `screenX` 可能随窗口位置
 * 变化而反向偏移，形成「窗口越移、差值越大」的正反馈，表现为长按左键时桌宠一路往
 * 右下角跑。主进程直接读取系统光标坐标，位置只由光标决定，拖动时抓取点不会漂移。
 *
 * @returns 是否成功开始（窗口不存在时返回 false）
 */
export function startPetWindowDrag(): boolean {
  const win = getPetWindow()
  if (!win) {
    return false
  }
  if (!dragOffset) {
    const cursor = screen.getCursorScreenPoint()
    const bounds = win.getBounds()
    dragOffset = {
      x: cursor.x - bounds.x,
      y: cursor.y - bounds.y,
    }
  }
  if (dragTimer !== null) {
    clearInterval(dragTimer)
  }
  const follow = (): void => {
    const current = getPetWindow()
    const offset = dragOffset
    if (!current || !offset) {
      stopPetWindowDrag()
      return
    }
    const point = screen.getCursorScreenPoint()
    const nextX = Math.round(point.x - offset.x)
    const nextY = Math.round(point.y - offset.y)
    const currentBounds = current.getBounds()
    if (nextX !== currentBounds.x || nextY !== currentBounds.y) {
      movePetWindow(current, nextX, nextY)
    }
  }
  follow()
  dragTimer = setInterval(follow, DRAG_FOLLOW_INTERVAL_MS)
  return true
}

/**
 * 结束拖动：停止跟随光标，并把当前窗口位置裁剪到工作区、按需贴边吸附后持久化。
 *
 * @returns 最终落点坐标
 */
export function endPetWindowDrag(snap: boolean): PetPosition {
  stopPetWindowDrag()
  const win = getPetWindow()
  if (!win) {
    return { x: 0, y: 0 }
  }
  const position = win.getPosition()
  return commitPetWindowPosition(position[0] ?? 0, position[1] ?? 0, snap)
}

/** 取消拖动：停止跟随光标，不改变窗口位置（如点击未达到拖动阈值或拖动被中断） */
export function cancelPetWindowDrag(): void {
  stopPetWindowDrag()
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
  const size = fixedWindowSize ?? win.getBounds()
  const width = size.width
  const height = size.height
  const clamped = clampToWorkArea(x, y, width, height)
  const finalPosition = snap ? snapToEdge(clamped.x, clamped.y, width, height) : clamped
  movePetWindow(win, finalPosition.x, finalPosition.y)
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
  stopPetWindowDrag()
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
  const size = fixedWindowSize ?? win.getBounds()
  const width = size.width
  const height = size.height
  const area = screen.getPrimaryDisplay().workArea
  const position: PetPosition = {
    x: area.x + area.width - width - DEFAULT_MARGIN_PX,
    y: area.y + area.height - height - DEFAULT_MARGIN_PX,
  }
  movePetWindow(win, position.x, position.y)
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
