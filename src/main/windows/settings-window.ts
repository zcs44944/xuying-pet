import { join } from 'node:path'
import { BrowserWindow, shell } from 'electron'
import { is } from '@electron-toolkit/utils'
import { APP_NAME } from '@shared/constants'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import { getResourcePath } from '../utils/paths'

/** 配置中心窗口尺寸 */
const SETTINGS_WINDOW = {
  width: 980,
  height: 700,
  minWidth: 920,
  minHeight: 640,
} as const

let settingsWindow: BrowserWindow | null = null

/** 获取当前存活的配置中心窗口（可能为 null） */
export function getSettingsWindow(): BrowserWindow | null {
  return settingsWindow && !settingsWindow.isDestroyed() ? settingsWindow : null
}

/**
 * 创建配置中心窗口（独立窗口，无边框 + 自定义标题栏）。
 * 已存在时直接返回现有窗口。
 */
export function createSettingsWindow(): BrowserWindow {
  const existing = getSettingsWindow()
  if (existing) {
    return existing
  }

  const win = new BrowserWindow({
    width: SETTINGS_WINDOW.width,
    height: SETTINGS_WINDOW.height,
    minWidth: SETTINGS_WINDOW.minWidth,
    minHeight: SETTINGS_WINDOW.minHeight,
    show: true,
    frame: false,
    // 透明背景 + 渲染层圆角容器，窗口四角呈可爱的圆角（Win10/11 均一致）
    transparent: true,
    backgroundColor: '#00000000',
    resizable: true,
    maximizable: true,
    fullscreenable: false,
    autoHideMenuBar: true,
    title: `${APP_NAME} · 配置中心`,
    icon: getResourcePath('icon.ico'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  settingsWindow = win

  win.on('maximize', () => {
    win.webContents.send(IPC_CHANNELS.windowMaximizedChanged, true)
  })
  win.on('unmaximize', () => {
    win.webContents.send(IPC_CHANNELS.windowMaximizedChanged, false)
  })

  win.on('closed', () => {
    settingsWindow = null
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
    console.error('[settings-window] 页面加载失败', errorCode, errorDescription, validatedUrl)
  })

  win.webContents.on('render-process-gone', (_event, details) => {
    console.error('[settings-window] 渲染进程异常退出', details.reason)
  })

  const devServerUrl = process.env.ELECTRON_RENDERER_URL
  if (is.dev && devServerUrl) {
    void win.loadURL(`${devServerUrl}/settings.html`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/settings.html'))
  }

  return win
}

/** 显示配置中心窗口（不存在则创建） */
export function showSettingsWindow(): void {
  const win = getSettingsWindow() ?? createSettingsWindow()
  if (win.isMinimized()) {
    win.restore()
  }
  win.show()
  win.focus()
}

/** 关闭配置中心窗口 */
export function closeSettingsWindow(): void {
  getSettingsWindow()?.close()
}
