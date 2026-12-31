import type { BongoCatSettings } from './bongocat'
import type { SettingsSnapshot } from './settings'

/** 导出配置文件格式版本 */
export const CONFIG_SCHEMA_VERSION = 1

/** 配置导出中的服装部分（只含可分享的偏好，不含状态养成数值） */
export interface ConfigExportCostumes {
  /** 当前穿着的服装 id */
  currentCostumeId: string
  /** 收藏的服装 id 列表 */
  favorites: string[]
}

/** 配置导出文件内容（JSON） */
export interface ConfigExportPayload {
  schemaVersion: typeof CONFIG_SCHEMA_VERSION
  /** 应用标识，用于校验文件归属 */
  app: 'xuying-pet'
  /** 导出时间（Unix 毫秒） */
  exportedAt: number
  settings: SettingsSnapshot
  costumes: ConfigExportCostumes
  /** BongoCat 键鼠跟随设置（旧版导出文件可能不包含） */
  bongoCat?: BongoCatSettings
}

/** 备份文件信息 */
export interface BackupInfo {
  /** 文件名（如 xuying-pet-20261231-162700.db） */
  fileName: string
  /** 文件大小（字节） */
  sizeBytes: number
  /** 创建 / 修改时间（Unix 毫秒） */
  createdAt: number
}

/** 数据管理页概览 */
export interface DataOverview {
  /** 当前数据库文件名 */
  dbFileName: string
  /** 当前数据库文件大小（字节） */
  dbSizeBytes: number
  /** 备份列表（按时间倒序） */
  backups: BackupInfo[]
  /** 最多保留的备份份数 */
  backupLimit: number
}

/** 导出配置结果 */
export interface ExportConfigResult {
  canceled: boolean
  filePath?: string
}

/** 导入配置结果 */
export interface ImportConfigResult {
  canceled: boolean
  filePath?: string
  /** 导入摘要（成功时） */
  summary?: string
}

/** 数据管理模块的固定参数 */
export const DATA_BACKUP_LIMIT = 7

/** 自动备份的最小间隔（毫秒） */
export const AUTO_BACKUP_INTERVAL_MS = 24 * 60 * 60 * 1000
