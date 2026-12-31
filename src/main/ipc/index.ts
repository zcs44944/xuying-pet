import { app, ipcMain } from 'electron'
import { APP_NAME, APP_NAME_EN } from '@shared/constants'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import {
  alwaysOnTopSchema,
  commitPetPositionSchema,
  costumeRequestSchema,
  feedRequestSchema,
  movePetWindowSchema,
  trayStateSchema,
} from '@shared/schemas'
import type { AppInfo } from '@shared/types/app'
import type { WardrobeSnapshot } from '@shared/types/costume'
import type { FeedOutcome, PetSnapshot } from '@shared/types/pet'
import type { PetPosition, PetWindowState } from '@shared/types/pet-window'
import { getCostumeService, getPetService } from '../services'
import { readPetWindowState } from '../services/window-state'
import { refreshTrayMenu, setTrayState } from '../tray'
import {
  commitPetWindowPosition,
  getPetWindow,
  movePetWindowTo,
  sendToPetWindow,
  setPetAlwaysOnTop,
} from '../windows/pet-window'
import { closeWardrobeWindow, showWardrobeWindow } from '../windows/wardrobe-window'

/** 把服装变更广播给桌宠窗口（桌宠窗口可能尚未创建，忽略即可） */
function broadcastCostumeChanged(snapshot: WardrobeSnapshot): void {
  sendToPetWindow(IPC_CHANNELS.costumeChanged, { costumeId: snapshot.currentCostumeId })
}

/**
 * 注册全部 IPC 处理器。
 * 约定：处理器只做参数校验与转发，不写业务规则；入参一律经 Zod 校验。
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

  ipcMain.handle(IPC_CHANNELS.petWindowGetState, (): PetWindowState => {
    const win = getPetWindow()
    const bounds = win?.getPosition()
    return {
      position: { x: bounds?.[0] ?? 0, y: bounds?.[1] ?? 0 },
      alwaysOnTop: readPetWindowState().alwaysOnTop,
      visible: win?.isVisible() ?? false,
    }
  })

  ipcMain.on(IPC_CHANNELS.petWindowMove, (_event, payload: unknown) => {
    const parsed = movePetWindowSchema.safeParse(payload)
    if (!parsed.success) {
      return
    }
    movePetWindowTo(parsed.data.x, parsed.data.y)
  })

  ipcMain.handle(IPC_CHANNELS.petWindowCommitPosition, (_event, payload: unknown): PetPosition => {
    const parsed = commitPetPositionSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error('无效的窗口位置参数')
    }
    return commitPetWindowPosition(parsed.data.x, parsed.data.y, parsed.data.snap)
  })

  ipcMain.handle(IPC_CHANNELS.petWindowSetAlwaysOnTop, (_event, payload: unknown): boolean => {
    const parsed = alwaysOnTopSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error('无效的置顶参数')
    }
    const result = setPetAlwaysOnTop(parsed.data)
    refreshTrayMenu()
    return result
  })

  ipcMain.handle(IPC_CHANNELS.traySetState, (_event, payload: unknown) => {
    const parsed = trayStateSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error('无效的托盘状态')
    }
    return setTrayState(parsed.data)
  })

  ipcMain.handle(IPC_CHANNELS.petGetSnapshot, (): PetSnapshot => {
    return getPetService().getSnapshot()
  })

  ipcMain.handle(IPC_CHANNELS.petFeed, (_event, payload: unknown): FeedOutcome => {
    const parsed = feedRequestSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error('无效的喂食参数')
    }
    return getPetService().feed(parsed.data.itemId)
  })

  ipcMain.handle(IPC_CHANNELS.petInteract, (): PetSnapshot => {
    return getPetService().interact()
  })

  ipcMain.handle(IPC_CHANNELS.wardrobeOpen, (): void => {
    showWardrobeWindow()
  })

  ipcMain.handle(IPC_CHANNELS.wardrobeClose, (): void => {
    closeWardrobeWindow()
  })

  ipcMain.handle(IPC_CHANNELS.costumeGetWardrobe, (): WardrobeSnapshot => {
    return getCostumeService().getWardrobe()
  })

  ipcMain.handle(IPC_CHANNELS.costumeEquip, (_event, payload: unknown): WardrobeSnapshot => {
    const parsed = costumeRequestSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error('无效的服装参数')
    }
    const snapshot = getCostumeService().equip(parsed.data.costumeId)
    broadcastCostumeChanged(snapshot)
    return snapshot
  })

  ipcMain.handle(
    IPC_CHANNELS.costumeToggleFavorite,
    (_event, payload: unknown): WardrobeSnapshot => {
      const parsed = costumeRequestSchema.safeParse(payload)
      if (!parsed.success) {
        throw new Error('无效的服装参数')
      }
      return getCostumeService().toggleFavorite(parsed.data.costumeId)
    },
  )

  ipcMain.handle(IPC_CHANNELS.costumeRandom, (): WardrobeSnapshot => {
    const snapshot = getCostumeService().randomize()
    broadcastCostumeChanged(snapshot)
    return snapshot
  })
}
