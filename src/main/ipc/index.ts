import { app, ipcMain } from 'electron'
import { APP_NAME, APP_NAME_EN } from '@shared/constants'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { AppInfo } from '@shared/types/app'

/**
 * 注册全部 IPC 处理器。
 * 约定：处理器只做参数校验与转发，不写业务规则。
 */
export function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.appGetInfo, (): AppInfo => {
    return {
      name: APP_NAME,
      nameEn: APP_NAME_EN,
      version: app.getVersion(),
      platform: process.platform,
      electronVersion: process.versions.electron,
      chromeVersion: process.versions.chrome,
      nodeVersion: process.versions.node,
    }
  })
}
