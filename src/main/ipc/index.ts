import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  shell,
  type OpenDialogOptions,
  type SaveDialogOptions,
} from 'electron'
import { APP_NAME, APP_NAME_EN } from '@shared/constants'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import {
  alwaysOnTopSchema,
  appearanceSettingsSchema,
  basicSettingsSchema,
  endPetWindowDragSchema,
  costumeRequestSchema,
  externalUrlSchema,
  feedRequestSchema,
  petMouseThroughSchema,
  birthdayRecordsSchema,
  bongoCatSettingsSchema,
  customRemindersSchema,
  festivalCopySchema,
  petTuningSchema,
  randomEventActivitySchema,
  reminderSettingsSchema,
  restoreBackupSchema,
  trayStateSchema,
  weatherCitySchema,
  weatherSettingsSchema,
} from '@shared/schemas'
import type { AppInfo } from '@shared/types/app'
import type { BongoCatState } from '@shared/types/bongocat'
import type {
  BirthdayRecord,
  FestivalOccurrence,
  UpcomingCelebration,
} from '@shared/types/calendar'
import type { WardrobeSnapshot } from '@shared/types/costume'
import type { ReminderState } from '@shared/types/reminder'
import type { WeatherState } from '@shared/types/weather'
import type { DataOverview, ExportConfigResult, ImportConfigResult } from '@shared/types/data'
import type { FeedOutcome, PetSnapshot } from '@shared/types/pet'
import type { PetPosition, PetWindowState } from '@shared/types/pet-window'
import type { SettingsSnapshot } from '@shared/types/settings'
import {
  getBongoCatController,
  getBirthdayService,
  getCostumeService,
  getDataService,
  getFestivalService,
  getPetService,
  getRandomEventService,
  getReminderService,
  getSettingsService,
  getWeatherService,
} from '../services'
import { readPetWindowState } from '../services/window-state'
import { refreshTrayMenu, setTrayState } from '../tray'
import {
  applyPetAppearance,
  armPetWindowDrag,
  cancelPetWindowDrag,
  endPetWindowDrag,
  getPetWindow,
  resetPetWindowPosition,
  startPetWindowDrag,
  sendToPetWindow,
  setPetAlwaysOnTop,
  setPetMouseThrough,
} from '../windows/pet-window'
import { closeSettingsWindow, showSettingsWindow } from '../windows/settings-window'
import { closeWardrobeWindow, showWardrobeWindow } from '../windows/wardrobe-window'

/** 把服装变更广播给桌宠窗口（桌宠窗口可能尚未创建，忽略即可） */
function broadcastCostumeChanged(snapshot: WardrobeSnapshot): void {
  sendToPetWindow(IPC_CHANNELS.costumeChanged, { costumeId: snapshot.currentCostumeId })
}

/**
 * 设置 / 数据整体变更后的统一副作用：
 * 应用开机启动项与桌宠外观，并通知桌宠窗口刷新资料与服装。
 */
function applySettingsEffects(): void {
  const settings = getSettingsService()
  // 开机启动仅在打包版本生效，避免开发环境把 electron.exe 写进启动项
  if (app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: settings.getBasic().autoLaunch })
  }
  applyPetAppearance(settings.getAppearance())
  sendToPetWindow(IPC_CHANNELS.petProfileUpdated, {})
  sendToPetWindow(IPC_CHANNELS.costumeChanged, {
    costumeId: getCostumeService().getWardrobe().currentCostumeId,
  })
  // 导入配置 / 恢复备份可能改变了 BongoCat 设置：重新应用监听与快捷键
  getBongoCatController().syncFromSettings()
}

/** 当前导入导出对话框的父窗口（设置窗口优先，其次桌宠窗口） */
function resolveDialogParent(sender: Electron.WebContents): BrowserWindow | undefined {
  return BrowserWindow.fromWebContents(sender) ?? getPetWindow() ?? undefined
}

/** 导出文件名中的日期部分（YYYYMMDD） */
function formatDateStamp(now: number): string {
  const date = new Date(now)
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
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
      appearance: getSettingsService().getAppearance(),
    }
  })

  ipcMain.on(IPC_CHANNELS.petWindowSetMouseThrough, (_event, payload: unknown) => {
    const parsed = petMouseThroughSchema.safeParse(payload)
    if (!parsed.success) {
      return
    }
    setPetMouseThrough(parsed.data)
  })

  ipcMain.on(IPC_CHANNELS.petWindowDragArm, () => {
    armPetWindowDrag()
  })

  ipcMain.on(IPC_CHANNELS.petWindowDragStart, () => {
    startPetWindowDrag()
  })

  ipcMain.on(IPC_CHANNELS.petWindowDragCancel, () => {
    cancelPetWindowDrag()
  })

  ipcMain.handle(IPC_CHANNELS.petWindowDragEnd, (_event, payload: unknown): PetPosition => {
    const parsed = endPetWindowDragSchema.safeParse(payload)
    if (!parsed.success) {
      cancelPetWindowDrag()
      throw new Error('无效的拖动结束参数')
    }
    return endPetWindowDrag(parsed.data.snap)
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

  ipcMain.handle(IPC_CHANNELS.petWindowResetPosition, (): PetPosition => {
    return resetPetWindowPosition()
  })

  ipcMain.handle(IPC_CHANNELS.settingsOpen, (): void => {
    showSettingsWindow()
  })

  // 独立窗口（配置中心 / 换装间）的最小化与最大化控制：按发送者定位窗口
  ipcMain.on(IPC_CHANNELS.windowMinimize, (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize()
  })

  ipcMain.on(IPC_CHANNELS.windowToggleMaximize, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) {
      return
    }
    if (win.isMaximized()) {
      win.unmaximize()
    } else {
      win.maximize()
    }
  })

  ipcMain.handle(IPC_CHANNELS.windowIsMaximized, (event): boolean => {
    return BrowserWindow.fromWebContents(event.sender)?.isMaximized() ?? false
  })

  ipcMain.handle(IPC_CHANNELS.settingsClose, (): void => {
    closeSettingsWindow()
  })

  ipcMain.handle(IPC_CHANNELS.settingsGet, (): SettingsSnapshot => {
    return getSettingsService().getSnapshot()
  })

  ipcMain.handle(IPC_CHANNELS.settingsSaveBasic, (_event, payload: unknown): SettingsSnapshot => {
    const parsed = basicSettingsSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? '无效的基础设置')
    }
    getSettingsService().saveBasic(parsed.data)
    if (app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: parsed.data.autoLaunch })
    }
    sendToPetWindow(IPC_CHANNELS.petProfileUpdated, {})
    return getSettingsService().getSnapshot()
  })

  ipcMain.handle(
    IPC_CHANNELS.settingsSaveAppearance,
    (_event, payload: unknown): SettingsSnapshot => {
      const parsed = appearanceSettingsSchema.safeParse(payload)
      if (!parsed.success) {
        throw new Error('无效的外观设置')
      }
      const snapshot = getSettingsService().saveAppearance(parsed.data)
      applyPetAppearance(snapshot.appearance)
      return snapshot
    },
  )

  // 拖动外观滑块时实时预览：只应用到窗口，不落库（松手后再走 saveAppearance）
  ipcMain.handle(IPC_CHANNELS.settingsPreviewAppearance, (_event, payload: unknown): void => {
    const parsed = appearanceSettingsSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error('无效的外观设置')
    }
    applyPetAppearance(parsed.data)
  })

  ipcMain.handle(
    IPC_CHANNELS.settingsSavePetTuning,
    (_event, payload: unknown): SettingsSnapshot => {
      const parsed = petTuningSchema.safeParse(payload)
      if (!parsed.success) {
        throw new Error('无效的心情 / 喂养参数')
      }
      return getSettingsService().savePetTuning(parsed.data)
    },
  )

  ipcMain.handle(IPC_CHANNELS.appOpenExternal, (_event, payload: unknown): Promise<void> => {
    const parsed = externalUrlSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error('不允许打开该链接')
    }
    return shell.openExternal(parsed.data)
  })

  ipcMain.handle(IPC_CHANNELS.dataGetOverview, (): DataOverview => {
    return getDataService().getOverview()
  })

  ipcMain.handle(IPC_CHANNELS.dataCreateBackup, (): DataOverview => {
    getDataService().createBackup()
    return getDataService().getOverview()
  })

  ipcMain.handle(IPC_CHANNELS.dataRestoreBackup, (_event, payload: unknown): DataOverview => {
    const parsed = restoreBackupSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error('无效的备份文件名')
    }
    getDataService().restoreBackup(parsed.data.fileName)
    applySettingsEffects()
    return getDataService().getOverview()
  })

  ipcMain.handle(IPC_CHANNELS.dataExportConfig, async (event): Promise<ExportConfigResult> => {
    const payload = getDataService().buildConfigExport()
    const options: SaveDialogOptions = {
      title: '导出小颖桌宠配置',
      defaultPath: join(
        app.getPath('documents'),
        `xuying-pet-config-${formatDateStamp(payload.exportedAt)}.json`,
      ),
      filters: [{ name: 'JSON 配置', extensions: ['json'] }],
    }
    const parent = resolveDialogParent(event.sender)
    const result = parent
      ? await dialog.showSaveDialog(parent, options)
      : await dialog.showSaveDialog(options)
    if (result.canceled || !result.filePath) {
      return { canceled: true }
    }
    writeFileSync(result.filePath, JSON.stringify(payload, null, 2), 'utf8')
    return { canceled: false, filePath: result.filePath }
  })

  ipcMain.handle(IPC_CHANNELS.dataImportConfig, async (event): Promise<ImportConfigResult> => {
    const options: OpenDialogOptions = {
      title: '导入小颖桌宠配置',
      properties: ['openFile'],
      filters: [{ name: 'JSON 配置', extensions: ['json'] }],
    }
    const parent = resolveDialogParent(event.sender)
    const result = parent
      ? await dialog.showOpenDialog(parent, options)
      : await dialog.showOpenDialog(options)
    const filePath = result.filePaths[0]
    if (result.canceled || !filePath) {
      return { canceled: true }
    }
    let raw: unknown
    try {
      raw = JSON.parse(readFileSync(filePath, 'utf8'))
    } catch (parseError) {
      console.error('[data] 配置文件解析失败', parseError)
      throw new Error('配置文件不是有效的 JSON', { cause: parseError })
    }
    const outcome = getDataService().importConfig(raw)
    applySettingsEffects()
    return { canceled: false, filePath, summary: outcome.summary }
  })

  ipcMain.handle(IPC_CHANNELS.bongoCatGet, (): BongoCatState => {
    return getBongoCatController().getState()
  })

  ipcMain.handle(IPC_CHANNELS.bongoCatSave, (_event, payload: unknown): BongoCatState => {
    const parsed = bongoCatSettingsSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error('无效的 BongoCat 设置')
    }
    return getBongoCatController().save(parsed.data)
  })

  ipcMain.handle(IPC_CHANNELS.weatherGet, (): WeatherState => {
    return getWeatherService().getState()
  })

  ipcMain.handle(IPC_CHANNELS.weatherSave, (_event, payload: unknown): WeatherState => {
    const parsed = weatherSettingsSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? '无效的天气设置')
    }
    return getWeatherService().saveSettings(parsed.data)
  })

  ipcMain.handle(
    IPC_CHANNELS.weatherSetCity,
    async (_event, payload: unknown): Promise<WeatherState> => {
      const parsed = weatherCitySchema.safeParse(payload)
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? '无效的城市名称')
      }
      return getWeatherService().updateCity(parsed.data.city)
    },
  )

  ipcMain.handle(IPC_CHANNELS.weatherRefresh, async (): Promise<WeatherState> => {
    await getWeatherService().refresh(true)
    return getWeatherService().getState()
  })

  ipcMain.handle(IPC_CHANNELS.festivalGetUpcoming, (): FestivalOccurrence[] => {
    return getFestivalService().getUpcoming()
  })

  ipcMain.handle(IPC_CHANNELS.festivalSetCopy, (_event, payload: unknown): FestivalOccurrence[] => {
    const parsed = festivalCopySchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? '无效的节日文案')
    }
    return getFestivalService().setCopy(parsed.data.id, parsed.data.text)
  })

  ipcMain.handle(IPC_CHANNELS.birthdayGet, (): BirthdayRecord[] => {
    return getBirthdayService().list()
  })

  ipcMain.handle(IPC_CHANNELS.birthdaySave, (_event, payload: unknown): BirthdayRecord[] => {
    const parsed = birthdayRecordsSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? '无效的生日记录')
    }
    return getBirthdayService().replaceAll(parsed.data)
  })

  ipcMain.handle(IPC_CHANNELS.birthdayGetUpcoming, (): UpcomingCelebration[] => {
    return getBirthdayService().getUpcoming()
  })

  ipcMain.handle(IPC_CHANNELS.reminderGet, (): ReminderState => {
    return getReminderService().getState()
  })

  ipcMain.handle(IPC_CHANNELS.reminderSave, (_event, payload: unknown): ReminderState => {
    const parsed = reminderSettingsSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? '无效的提醒设置')
    }
    return getReminderService().saveSettings(parsed.data)
  })

  ipcMain.handle(IPC_CHANNELS.reminderSaveCustom, (_event, payload: unknown): ReminderState => {
    const parsed = customRemindersSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? '无效的自定义提醒')
    }
    return getReminderService().saveCustom(parsed.data)
  })

  ipcMain.handle(IPC_CHANNELS.randomEventActivity, (_event, payload: unknown): void => {
    const parsed = randomEventActivitySchema.safeParse(payload)
    if (!parsed.success) {
      return
    }
    getRandomEventService().reportActivity(parsed.data)
  })
}
