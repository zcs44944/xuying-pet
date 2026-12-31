import { contextBridge, ipcRenderer } from 'electron'
import type { XuyingApi } from '@shared/ipc/api'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { AppInfo } from '@shared/types/app'

/**
 * 暴露给渲染进程的最小 API 集合。
 * 只转发白名单通道，禁止暴露 ipcRenderer 原始对象。
 */
const api: XuyingApi = {
  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.appGetInfo) as Promise<AppInfo>,
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('xuying', api)
} else {
  // 仅作兜底：正常配置下 contextIsolation 始终开启
  ;(globalThis as unknown as { xuying: XuyingApi }).xuying = api
}
