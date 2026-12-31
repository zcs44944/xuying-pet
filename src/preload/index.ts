import { contextBridge, ipcRenderer } from 'electron'
import type { XuyingApi } from '@shared/ipc/api'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { AppInfo } from '@shared/types/app'
import type { FeedOutcome, PetProfile, PetSnapshot } from '@shared/types/pet'
import type { PetPosition, PetWindowState } from '@shared/types/pet-window'
import type { TrayState } from '@shared/types/tray'

/**
 * 暴露给渲染进程的最小 API 集合。
 * 只转发白名单通道，禁止暴露 ipcRenderer 原始对象。
 */
const api: XuyingApi = {
  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.appGetInfo) as Promise<AppInfo>,
  petWindow: {
    getState: () => ipcRenderer.invoke(IPC_CHANNELS.petWindowGetState) as Promise<PetWindowState>,
    move: (x, y) => {
      ipcRenderer.send(IPC_CHANNELS.petWindowMove, { x, y })
    },
    commitPosition: (x, y, snap = false) =>
      ipcRenderer.invoke(IPC_CHANNELS.petWindowCommitPosition, {
        x,
        y,
        snap,
      }) as Promise<PetPosition>,
    setAlwaysOnTop: (value) =>
      ipcRenderer.invoke(IPC_CHANNELS.petWindowSetAlwaysOnTop, value) as Promise<boolean>,
  },
  tray: {
    setState: (state: TrayState) =>
      ipcRenderer.invoke(IPC_CHANNELS.traySetState, state) as Promise<TrayState>,
  },
  pet: {
    getSnapshot: () => ipcRenderer.invoke(IPC_CHANNELS.petGetSnapshot) as Promise<PetSnapshot>,
    feed: (itemId) => ipcRenderer.invoke(IPC_CHANNELS.petFeed, { itemId }) as Promise<FeedOutcome>,
    interact: () => ipcRenderer.invoke(IPC_CHANNELS.petInteract) as Promise<PetSnapshot>,
    setCostume: (costumeId) =>
      ipcRenderer.invoke(IPC_CHANNELS.petSetCostume, { costumeId }) as Promise<PetProfile>,
  },
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('xuying', api)
} else {
  // 仅作兜底：正常配置下 contextIsolation 始终开启
  ;(globalThis as unknown as { xuying: XuyingApi }).xuying = api
}
