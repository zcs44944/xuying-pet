import { join } from 'node:path'
import { BrowserWindow, shell } from 'electron'
import { is } from '@electron-toolkit/utils'
import { APP_NAME } from '@shared/constants'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import { getResourcePath } from '../utils/paths'

/** 换装间窗口尺寸 */
const WARDROBE_WINDOW = {
  width: 920,
  height: 640,
  minWidth: 860,
  minHeight: 580,
} as const

let wardrobeWindow: BrowserWindow | null = null

/** 获取当前存活的换装间窗口（可能为 null） */
export function getWardrobeWindow(): BrowserWindow | null {
  return wardrobeWindow && !wardrobeWindow.isDestroyed() ? wardrobeWindow : null
}

/**
 * 创建换装间窗口（独立窗口，无边框 + 自定义标题栏）。
 * 已存在时直接返回现有窗口。
 */
export function createWardrobeWindow(): BrowserWindow {
  const existing = getWardrobeWindow()
  if (existing) {
    return existing
  }

  const win = new BrowserWindow({
    width: WARDROBE_WINDOW.width,
    height: WARDROBE_WINDOW.height,
    minWidth: WARDROBE_WINDOW.minWidth,
    minHeight: WARDROBE_WINDOW.minHeight,
    show: true,
    frame: false,
    // 透明背景 + 渲染层圆角容器，窗口四角呈可爱的圆角（Win10/11 均一致）
    transparent: true,
    backgroundColor: '#00000000',
    resizable: true,
    maximizable: true,
    fullscreenable: false,
    autoHideMenuBar: true,
    title: `${APP_NAME} · 换装间`,
    icon: getResourcePath('icon.ico'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  wardrobeWindow = win

  win.on('maximize', () => {
    win.webContents.send(IPC_CHANNELS.windowMaximizedChanged, true)
  })
  win.on('unmaximize', () => {
    win.webContents.send(IPC_CHANNELS.windowMaximizedChanged, false)
  })

  win.on('closed', () => {
    wardrobeWindow = null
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
    console.error('[wardrobe-window] 页面加载失败', errorCode, errorDescription, validatedUrl)
  })

  win.webContents.on('render-process-gone', (_event, details) => {
    console.error('[wardrobe-window] 渲染进程异常退出', details.reason)
  })

  const devServerUrl = process.env.ELECTRON_RENDERER_URL
  if (is.dev && devServerUrl) {
    void win.loadURL(`${devServerUrl}/wardrobe.html`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/wardrobe.html'))
  }

  return win
}

/** 显示换装间窗口（不存在则创建） */
export function showWardrobeWindow(): void {
  const win = getWardrobeWindow() ?? createWardrobeWindow()
  if (win.isMinimized()) {
    win.restore()
  }
  win.show()
  win.focus()
}

/** 关闭换装间窗口 */
export function closeWardrobeWindow(): void {
  getWardrobeWindow()?.close()
}
