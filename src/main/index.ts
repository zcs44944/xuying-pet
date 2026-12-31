import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { APP_ID } from '@shared/constants'
import { registerIpcHandlers } from './ipc'
import { closeServices, getSettingsService, initServices } from './services'
import { createTray } from './tray'
import { applyPetAppearance, createPetWindow, showPetWindow } from './windows/pet-window'

const gotSingleInstanceLock = app.requestSingleInstanceLock()

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showPetWindow()
  })

  void app.whenReady().then(async () => {
    app.setAppUserModelId(APP_ID)
    // 先打开数据库，保证 IPC 注册后即可读写状态
    await initServices(join(app.getPath('userData'), 'xuying-pet.db'))
    registerIpcHandlers()
    createPetWindow()
    applyPetAppearance(getSettingsService().getAppearance())
    createTray()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createPetWindow()
      }
    })
  })

  app.on('will-quit', () => {
    closeServices()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
}
