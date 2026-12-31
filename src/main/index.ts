import { join } from 'node:path'
import { app, BrowserWindow, shell } from 'electron'
import { is } from '@electron-toolkit/utils'
import { APP_ID, DEFAULT_PET_WINDOW } from '@shared/constants'
import { registerIpcHandlers } from './ipc'

let petWindow: BrowserWindow | null = null

/**
 * 创建桌宠窗口（当前阶段为普通窗口，透明悬浮能力在 M2 实现）。
 */
function createPetWindow(): void {
  petWindow = new BrowserWindow({
    width: DEFAULT_PET_WINDOW.width,
    height: DEFAULT_PET_WINDOW.height,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  petWindow.on('ready-to-show', () => {
    petWindow?.show()
  })

  petWindow.on('closed', () => {
    petWindow = null
  })

  // 外部链接只允许用系统浏览器打开
  petWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  const devServerUrl = process.env.ELECTRON_RENDERER_URL
  if (is.dev && devServerUrl) {
    void petWindow.loadURL(`${devServerUrl}/pet.html`)
  } else {
    void petWindow.loadFile(join(__dirname, '../renderer/pet.html'))
  }
}

void app.whenReady().then(() => {
  app.setAppUserModelId(APP_ID)
  registerIpcHandlers()
  createPetWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createPetWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
