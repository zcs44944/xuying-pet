import { app, BrowserWindow } from 'electron'
import { APP_ID } from '@shared/constants'
import { registerIpcHandlers } from './ipc'
import { createTray } from './tray'
import { createPetWindow, showPetWindow } from './windows/pet-window'

const gotSingleInstanceLock = app.requestSingleInstanceLock()

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showPetWindow()
  })

  void app.whenReady().then(() => {
    app.setAppUserModelId(APP_ID)
    registerIpcHandlers()
    createPetWindow()
    createTray()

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
}
