import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { CostumeChangedPayload, XuyingApi } from '@shared/ipc/api'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { RandomEventActivity } from '@shared/domain/random-events'
import type { AppInfo } from '@shared/types/app'
import type { BongoCatSettings, BongoCatState, InputActivityPayload } from '@shared/types/bongocat'
import type {
  BirthdayRecord,
  FestivalOccurrence,
  UpcomingCelebration,
} from '@shared/types/calendar'
import type { WardrobeSnapshot } from '@shared/types/costume'
import type { DataOverview, ExportConfigResult, ImportConfigResult } from '@shared/types/data'
import type { FeedOutcome, PetSnapshot } from '@shared/types/pet'
import type { PetPosition, PetWindowState } from '@shared/types/pet-window'
import type {
  AppearanceSettings,
  BasicSettings,
  PetTuningSettings,
  SettingsSnapshot,
} from '@shared/types/settings'
import type {
  CustomReminder,
  ReminderMessage,
  ReminderSettings,
  ReminderState,
} from '@shared/types/reminder'
import type { TrayState } from '@shared/types/tray'
import type { WeatherSettings, WeatherState } from '@shared/types/weather'

/**
 * 暴露给渲染进程的最小 API 集合。
 * 只转发白名单通道，禁止暴露 ipcRenderer 原始对象。
 */
const api: XuyingApi = {
  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.appGetInfo) as Promise<AppInfo>,
  petWindow: {
    getState: () => ipcRenderer.invoke(IPC_CHANNELS.petWindowGetState) as Promise<PetWindowState>,
    dragArm: () => {
      ipcRenderer.send(IPC_CHANNELS.petWindowDragArm)
    },
    dragStart: () => {
      ipcRenderer.send(IPC_CHANNELS.petWindowDragStart)
    },
    dragEnd: (snap = false) =>
      ipcRenderer.invoke(IPC_CHANNELS.petWindowDragEnd, { snap }) as Promise<PetPosition>,
    dragCancel: () => {
      ipcRenderer.send(IPC_CHANNELS.petWindowDragCancel)
    },
    setAlwaysOnTop: (value) =>
      ipcRenderer.invoke(IPC_CHANNELS.petWindowSetAlwaysOnTop, value) as Promise<boolean>,
    resetPosition: () =>
      ipcRenderer.invoke(IPC_CHANNELS.petWindowResetPosition) as Promise<PetPosition>,
    setMouseThrough: (through) => {
      ipcRenderer.send(IPC_CHANNELS.petWindowSetMouseThrough, through)
    },
    onMoved: (listener) => {
      const handler = (_event: IpcRendererEvent, position: PetPosition): void => {
        listener(position)
      }
      ipcRenderer.on(IPC_CHANNELS.petWindowMoved, handler)
      return () => {
        ipcRenderer.off(IPC_CHANNELS.petWindowMoved, handler)
      }
    },
    onAppearance: (listener) => {
      const handler = (_event: IpcRendererEvent, appearance: AppearanceSettings): void => {
        listener(appearance)
      }
      ipcRenderer.on(IPC_CHANNELS.petWindowAppearance, handler)
      return () => {
        ipcRenderer.off(IPC_CHANNELS.petWindowAppearance, handler)
      }
    },
  },
  tray: {
    setState: (state: TrayState) =>
      ipcRenderer.invoke(IPC_CHANNELS.traySetState, state) as Promise<TrayState>,
  },
  pet: {
    getSnapshot: () => ipcRenderer.invoke(IPC_CHANNELS.petGetSnapshot) as Promise<PetSnapshot>,
    feed: (itemId) => ipcRenderer.invoke(IPC_CHANNELS.petFeed, { itemId }) as Promise<FeedOutcome>,
    interact: () => ipcRenderer.invoke(IPC_CHANNELS.petInteract) as Promise<PetSnapshot>,
    onProfileChanged: (listener) => {
      const handler = (): void => {
        listener()
      }
      ipcRenderer.on(IPC_CHANNELS.petProfileUpdated, handler)
      return () => {
        ipcRenderer.off(IPC_CHANNELS.petProfileUpdated, handler)
      }
    },
  },
  costume: {
    getWardrobe: () =>
      ipcRenderer.invoke(IPC_CHANNELS.costumeGetWardrobe) as Promise<WardrobeSnapshot>,
    equip: (costumeId) =>
      ipcRenderer.invoke(IPC_CHANNELS.costumeEquip, { costumeId }) as Promise<WardrobeSnapshot>,
    toggleFavorite: (costumeId) =>
      ipcRenderer.invoke(IPC_CHANNELS.costumeToggleFavorite, {
        costumeId,
      }) as Promise<WardrobeSnapshot>,
    random: () => ipcRenderer.invoke(IPC_CHANNELS.costumeRandom) as Promise<WardrobeSnapshot>,
  },
  wardrobe: {
    open: () => ipcRenderer.invoke(IPC_CHANNELS.wardrobeOpen) as Promise<void>,
    close: () => ipcRenderer.invoke(IPC_CHANNELS.wardrobeClose) as Promise<void>,
    onCostumeChanged: (listener) => {
      const handler = (_event: IpcRendererEvent, payload: CostumeChangedPayload): void => {
        listener(payload)
      }
      ipcRenderer.on(IPC_CHANNELS.costumeChanged, handler)
      return () => {
        ipcRenderer.off(IPC_CHANNELS.costumeChanged, handler)
      }
    },
  },
  windowControls: {
    minimize: () => {
      ipcRenderer.send(IPC_CHANNELS.windowMinimize)
    },
    toggleMaximize: () => {
      ipcRenderer.send(IPC_CHANNELS.windowToggleMaximize)
    },
    isMaximized: () => ipcRenderer.invoke(IPC_CHANNELS.windowIsMaximized) as Promise<boolean>,
    onMaximizedChange: (listener) => {
      const handler = (_event: IpcRendererEvent, maximized: boolean): void => {
        listener(maximized)
      }
      ipcRenderer.on(IPC_CHANNELS.windowMaximizedChanged, handler)
      return () => {
        ipcRenderer.off(IPC_CHANNELS.windowMaximizedChanged, handler)
      }
    },
  },
  settings: {
    open: () => ipcRenderer.invoke(IPC_CHANNELS.settingsOpen) as Promise<void>,
    close: () => ipcRenderer.invoke(IPC_CHANNELS.settingsClose) as Promise<void>,
    get: () => ipcRenderer.invoke(IPC_CHANNELS.settingsGet) as Promise<SettingsSnapshot>,
    saveBasic: (value: BasicSettings) =>
      ipcRenderer.invoke(IPC_CHANNELS.settingsSaveBasic, value) as Promise<SettingsSnapshot>,
    saveAppearance: (value: AppearanceSettings) =>
      ipcRenderer.invoke(IPC_CHANNELS.settingsSaveAppearance, value) as Promise<SettingsSnapshot>,
    previewAppearance: (value: AppearanceSettings) =>
      ipcRenderer.invoke(IPC_CHANNELS.settingsPreviewAppearance, value) as Promise<void>,
    savePetTuning: (value: PetTuningSettings) =>
      ipcRenderer.invoke(IPC_CHANNELS.settingsSavePetTuning, value) as Promise<SettingsSnapshot>,
  },
  data: {
    getOverview: () => ipcRenderer.invoke(IPC_CHANNELS.dataGetOverview) as Promise<DataOverview>,
    createBackup: () => ipcRenderer.invoke(IPC_CHANNELS.dataCreateBackup) as Promise<DataOverview>,
    restoreBackup: (fileName) =>
      ipcRenderer.invoke(IPC_CHANNELS.dataRestoreBackup, { fileName }) as Promise<DataOverview>,
    exportConfig: () =>
      ipcRenderer.invoke(IPC_CHANNELS.dataExportConfig) as Promise<ExportConfigResult>,
    importConfig: () =>
      ipcRenderer.invoke(IPC_CHANNELS.dataImportConfig) as Promise<ImportConfigResult>,
  },
  bongoCat: {
    getState: () => ipcRenderer.invoke(IPC_CHANNELS.bongoCatGet) as Promise<BongoCatState>,
    save: (value: BongoCatSettings) =>
      ipcRenderer.invoke(IPC_CHANNELS.bongoCatSave, value) as Promise<BongoCatState>,
    onChanged: (listener) => {
      const handler = (_event: IpcRendererEvent, state: BongoCatState): void => {
        listener(state)
      }
      ipcRenderer.on(IPC_CHANNELS.bongoCatChanged, handler)
      return () => {
        ipcRenderer.off(IPC_CHANNELS.bongoCatChanged, handler)
      }
    },
    onActivity: (listener) => {
      const handler = (_event: IpcRendererEvent, payload: InputActivityPayload): void => {
        listener(payload)
      }
      ipcRenderer.on(IPC_CHANNELS.inputActivity, handler)
      return () => {
        ipcRenderer.off(IPC_CHANNELS.inputActivity, handler)
      }
    },
  },
  weather: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.weatherGet) as Promise<WeatherState>,
    save: (value: WeatherSettings) =>
      ipcRenderer.invoke(IPC_CHANNELS.weatherSave, value) as Promise<WeatherState>,
    setCity: (city: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.weatherSetCity, { city }) as Promise<WeatherState>,
    refresh: () => ipcRenderer.invoke(IPC_CHANNELS.weatherRefresh) as Promise<WeatherState>,
  },
  festival: {
    getUpcoming: () =>
      ipcRenderer.invoke(IPC_CHANNELS.festivalGetUpcoming) as Promise<FestivalOccurrence[]>,
    setCopy: (id, text) =>
      ipcRenderer.invoke(IPC_CHANNELS.festivalSetCopy, { id, text }) as Promise<
        FestivalOccurrence[]
      >,
  },
  birthday: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.birthdayGet) as Promise<BirthdayRecord[]>,
    save: (records: BirthdayRecord[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.birthdaySave, records) as Promise<BirthdayRecord[]>,
    getUpcoming: () =>
      ipcRenderer.invoke(IPC_CHANNELS.birthdayGetUpcoming) as Promise<UpcomingCelebration[]>,
  },
  reminder: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.reminderGet) as Promise<ReminderState>,
    save: (value: ReminderSettings) =>
      ipcRenderer.invoke(IPC_CHANNELS.reminderSave, value) as Promise<ReminderState>,
    saveCustom: (list: CustomReminder[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.reminderSaveCustom, list) as Promise<ReminderState>,
    onFired: (listener) => {
      const handler = (_event: IpcRendererEvent, message: ReminderMessage): void => {
        listener(message)
      }
      ipcRenderer.on(IPC_CHANNELS.reminderFired, handler)
      return () => {
        ipcRenderer.off(IPC_CHANNELS.reminderFired, handler)
      }
    },
  },
  randomEvent: {
    reportActivity: (activity: RandomEventActivity) =>
      ipcRenderer.invoke(IPC_CHANNELS.randomEventActivity, activity) as Promise<void>,
  },
  openExternal: (url) => ipcRenderer.invoke(IPC_CHANNELS.appOpenExternal, url) as Promise<void>,
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('xuying', api)
} else {
  // 仅作兜底：正常配置下 contextIsolation 始终开启
  ;(globalThis as unknown as { xuying: XuyingApi }).xuying = api
}
