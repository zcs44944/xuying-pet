import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { basename, join } from 'node:path'
import { configExportSchema } from '@shared/schemas'
import {
  AUTO_BACKUP_INTERVAL_MS,
  CONFIG_SCHEMA_VERSION,
  DATA_BACKUP_LIMIT,
  type BackupInfo,
  type ConfigExportPayload,
  type DataOverview,
} from '@shared/types/data'
import type { SettingsSnapshot } from '@shared/types/settings'
import type { CostumeService } from './costume-service'
import type { AppDatabase } from './database/database'
import { PetCostumesRepository } from './database/repositories/pet-costumes.repository'
import type { SettingsService } from './settings-service'

/** 备份文件名格式：xuying-pet-YYYYMMDD-HHmmss.db */
const BACKUP_FILE_PATTERN = /^xuying-pet-\d{8}-\d{6}\.db$/

export interface DataServiceOptions {
  /** 备份目录（通常为 userData/backups） */
  backupsDir: string
  /** 时钟注入（便于测试） */
  clock?: () => number
  /** 最多保留的备份份数，默认 {@link DATA_BACKUP_LIMIT} */
  backupLimit?: number
}

export interface ImportConfigOutcome {
  /** 导入摘要（可直接展示给用户） */
  summary: string
  settings: SettingsSnapshot
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** 按本地时间生成备份文件名 */
function formatBackupFileName(now: number): string {
  const date = new Date(now)
  return `xuying-pet-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(
    date.getHours(),
  )}${pad(date.getMinutes())}${pad(date.getSeconds())}.db`
}

/**
 * 数据服务（主进程）：数据库备份 / 恢复、配置导出 / 导入。
 *
 * - 备份：把当前内存数据库整库导出为 `userData/backups/xuying-pet-YYYYMMDD-HHmmss.db`，
 *   最多保留最近 {@link DATA_BACKUP_LIMIT} 份；应用启动时若最近 24 小时没有备份会自动备份一次；
 * - 恢复：读取备份文件并整体替换当前数据库（校验 SQLite 头与版本，失败时保持原数据不变）；
 * - 配置导出：基础设置 + 外观 + 心情喂养参数 + 服装收藏 / 当前服装（不含养成数值）；
 * - 配置导入：Zod 校验后应用全部设置与服装偏好，未知服装 id 会被忽略。
 */
export class DataService {
  private readonly db: AppDatabase
  private readonly settingsService: SettingsService
  private readonly costumeService: CostumeService
  private readonly backupsDir: string
  private readonly clock: () => number
  private readonly backupLimit: number

  constructor(
    db: AppDatabase,
    settingsService: SettingsService,
    costumeService: CostumeService,
    options: DataServiceOptions,
  ) {
    this.db = db
    this.settingsService = settingsService
    this.costumeService = costumeService
    this.backupsDir = options.backupsDir
    this.clock = options.clock ?? (() => Date.now())
    this.backupLimit = options.backupLimit ?? DATA_BACKUP_LIMIT
  }

  /** 读取数据管理概览：当前数据库信息 + 备份列表 */
  getOverview(): DataOverview {
    const filePath = this.db.getFilePath()
    const dbFileName = filePath ? basename(filePath) : 'memory.db'
    const dbSizeBytes = filePath && existsSync(filePath) ? statSync(filePath).size : 0
    return {
      dbFileName,
      dbSizeBytes,
      backups: this.listBackups(),
      backupLimit: this.backupLimit,
    }
  }

  /** 列出全部备份（按创建时间倒序） */
  listBackups(): BackupInfo[] {
    if (!existsSync(this.backupsDir)) {
      return []
    }
    const backups: BackupInfo[] = []
    for (const fileName of readdirSync(this.backupsDir)) {
      if (!BACKUP_FILE_PATTERN.test(fileName)) {
        continue
      }
      const stats = statSync(join(this.backupsDir, fileName))
      backups.push({ fileName, sizeBytes: stats.size, createdAt: stats.mtimeMs })
    }
    return backups.sort(
      (first, second) =>
        second.createdAt - first.createdAt || second.fileName.localeCompare(first.fileName),
    )
  }

  /**
   * 立即创建一份备份并清理超出保留份数的旧备份。
   *
   * @returns 新备份的信息
   */
  createBackup(): BackupInfo {
    mkdirSync(this.backupsDir, { recursive: true })
    const now = this.clock()
    const bytes = this.db.exportBytes()
    const filePath = join(this.backupsDir, formatBackupFileName(now))
    writeFileSync(filePath, bytes)
    this.pruneBackups()
    const stats = statSync(filePath)
    return { fileName: basename(filePath), sizeBytes: stats.size, createdAt: stats.mtimeMs }
  }

  /**
   * 应用启动时的自动备份：最近 24 小时内没有任何备份才创建。
   *
   * @returns 新备份信息；无需备份时返回 null
   */
  autoBackupIfNeeded(): BackupInfo | null {
    const newest = this.listBackups()[0]
    if (newest && this.clock() - newest.createdAt < AUTO_BACKUP_INTERVAL_MS) {
      return null
    }
    return this.createBackup()
  }

  /**
   * 用指定备份恢复数据库。
   *
   * @throws 备份不存在 / 文件损坏 / 版本过高时抛出异常（数据库保持原状）
   */
  restoreBackup(fileName: string): void {
    if (!BACKUP_FILE_PATTERN.test(fileName)) {
      throw new Error('无效的备份文件名')
    }
    const filePath = join(this.backupsDir, fileName)
    if (!existsSync(filePath)) {
      throw new Error('备份文件不存在')
    }
    this.db.replaceWith(new Uint8Array(readFileSync(filePath)))
  }

  /** 组装配置导出内容 */
  buildConfigExport(): ConfigExportPayload {
    const wardrobe = this.costumeService.getWardrobe()
    return {
      schemaVersion: CONFIG_SCHEMA_VERSION,
      app: 'xuying-pet',
      exportedAt: this.clock(),
      settings: this.settingsService.getSnapshot(),
      costumes: {
        currentCostumeId: wardrobe.currentCostumeId,
        favorites: wardrobe.costumes
          .filter((costume) => costume.favorite)
          .map((costume) => costume.id),
      },
      bongoCat: this.settingsService.getBongoCat(),
    }
  }

  /**
   * 导入配置（来自 JSON 文件的原始对象）。
   *
   * @throws 配置格式不合法时抛出异常（不会修改任何数据）
   */
  importConfig(raw: unknown): ImportConfigOutcome {
    const parsed = configExportSchema.safeParse(raw)
    if (!parsed.success) {
      const reason = parsed.error.issues[0]?.message ?? '未知错误'
      throw new Error(`配置文件格式不正确：${reason}`)
    }
    const { settings, costumes } = parsed.data
    const now = this.clock()

    this.settingsService.saveBasic(settings.basic)
    this.settingsService.saveAppearance(settings.appearance)
    this.settingsService.savePetTuning(settings.petTuning)
    if (parsed.data.bongoCat) {
      // 仅持久化；运行时（监听 / 快捷键）由 BongoCatController.syncFromSettings 重新应用
      this.settingsService.saveBongoCat(parsed.data.bongoCat)
    }

    const costumesRepo = new PetCostumesRepository(this.db)
    const allCostumes = costumesRepo.list()
    const favoriteIds = new Set(costumes.favorites)
    this.db.transaction(() => {
      for (const costume of allCostumes) {
        costumesRepo.setFavorite(costume.id, favoriteIds.has(costume.id), now)
      }
    })

    let costumeSummary = '当前服装未变化'
    const targetCostume = allCostumes.find(
      (costume) => costume.id === costumes.currentCostumeId && costume.unlocked,
    )
    if (targetCostume) {
      this.costumeService.equip(targetCostume.id)
      costumeSummary = `当前服装「${targetCostume.name}」`
    }

    const favoriteCount = allCostumes.filter((costume) => favoriteIds.has(costume.id)).length
    const bongoNote = parsed.data.bongoCat ? '、BongoCat 设置' : ''
    return {
      summary: `配置导入成功：名称 / 称呼、外观、心情喂养参数${bongoNote}、${favoriteCount} 套收藏服装，${costumeSummary}`,
      settings: this.settingsService.getSnapshot(),
    }
  }

  /** 清理超出保留份数的旧备份 */
  private pruneBackups(): void {
    const backups = this.listBackups()
    for (const backup of backups.slice(this.backupLimit)) {
      unlinkSync(join(this.backupsDir, backup.fileName))
    }
  }
}
