import { dirname, join } from 'node:path'
import { globalShortcut } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import { refreshTrayMenu } from '../tray'
import { sendToPetWindow } from '../windows/pet-window'
import { BongoCatController } from './bongocat-controller'
import { CostumeService } from './costume-service'
import { AppDatabase } from './database/database'
import { DataService } from './data-service'
import { InputMonitor } from './input-monitor'
import { PetService } from './pet-service'
import { SettingsService } from './settings-service'

let database: AppDatabase | null = null
let petService: PetService | null = null
let costumeService: CostumeService | null = null
let settingsService: SettingsService | null = null
let dataService: DataService | null = null
let bongoCatController: BongoCatController | null = null

/**
 * 初始化主进程服务（打开数据库、创建配置 / 状态 / 服装 / 数据 / BongoCat 服务）。
 * 在 app ready 后、注册 IPC 之前调用。
 */
export async function initServices(dbPath: string): Promise<void> {
  database = await AppDatabase.open(dbPath)
  const settings = new SettingsService(database)
  settingsService = settings
  petService = new PetService(database, { tuning: () => settings.getPetTuning() })
  const costumes = new CostumeService(database)
  costumeService = costumes
  const data = new DataService(database, settings, costumes, {
    backupsDir: join(dirname(dbPath), 'backups'),
  })
  dataService = data
  // 最近 24 小时没有备份时自动备份一次（最多保留 7 份）
  data.autoBackupIfNeeded()

  // BongoCat：输入活动只以 { type, count, at } 转发给桌宠窗口；设置变化同步到桌宠窗口与托盘
  const monitor = new InputMonitor({
    emit: (payload) => {
      sendToPetWindow(IPC_CHANNELS.inputActivity, payload)
    },
  })
  const controller = new BongoCatController({
    settings,
    monitor,
    hotkey: {
      register: (accelerator, handler) => globalShortcut.register(accelerator, handler),
      unregister: (accelerator) => {
        globalShortcut.unregister(accelerator)
      },
    },
    broadcast: (state) => {
      sendToPetWindow(IPC_CHANNELS.bongoCatChanged, state)
      refreshTrayMenu()
    },
  })
  bongoCatController = controller
  controller.init()
}

/** 获取已初始化的桌宠状态服务 */
export function getPetService(): PetService {
  if (!petService) {
    throw new Error('PetService 尚未初始化')
  }
  return petService
}

/** 获取已初始化的服装服务 */
export function getCostumeService(): CostumeService {
  if (!costumeService) {
    throw new Error('CostumeService 尚未初始化')
  }
  return costumeService
}

/** 获取已初始化的配置服务 */
export function getSettingsService(): SettingsService {
  if (!settingsService) {
    throw new Error('SettingsService 尚未初始化')
  }
  return settingsService
}

/** 获取已初始化的数据服务 */
export function getDataService(): DataService {
  if (!dataService) {
    throw new Error('DataService 尚未初始化')
  }
  return dataService
}

/** 获取已初始化的 BongoCat 控制器 */
export function getBongoCatController(): BongoCatController {
  if (!bongoCatController) {
    throw new Error('BongoCatController 尚未初始化')
  }
  return bongoCatController
}

/** 释放资源并落盘关闭数据库（应用退出前调用） */
export function closeServices(): void {
  bongoCatController?.dispose()
  bongoCatController = null
  database?.close()
  database = null
  petService = null
  costumeService = null
  settingsService = null
  dataService = null
}
