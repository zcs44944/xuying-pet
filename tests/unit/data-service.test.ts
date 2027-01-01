import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  AUTO_BACKUP_INTERVAL_MS,
  DATA_BACKUP_LIMIT,
  type ConfigExportPayload,
} from '@shared/types/data'
import { CostumeService } from '../../src/main/services/costume-service'
import { AppDatabase } from '../../src/main/services/database/database'
import { DataService } from '../../src/main/services/data-service'
import { SettingsService } from '../../src/main/services/settings-service'

/** 2027-01-15 10:00 本地时间 */
const BASE_TIME = new Date(2027, 0, 15, 10, 0, 0, 0).getTime()

const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'xuying-pet-data-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

interface Harness {
  db: AppDatabase
  settings: SettingsService
  costumes: CostumeService
  data: DataService
  backupsDir: string
  setNow: (value: number) => void
}

async function createHarness(startTime = BASE_TIME): Promise<Harness> {
  const db = await AppDatabase.openInMemory()
  let now = startTime
  const clock = (): number => now
  const settings = new SettingsService(db, { clock })
  const costumes = new CostumeService(db, { clock })
  const backupsDir = join(makeTempDir(), 'backups')
  const data = new DataService(db, settings, costumes, { backupsDir, clock })
  return {
    db,
    settings,
    costumes,
    data,
    backupsDir,
    setNow: (value: number) => {
      now = value
    },
  }
}

describe('DataService 配置导出', () => {
  it('导出内容包含设置与服装偏好，不包含养成数值', async () => {
    const { db, settings, costumes, data } = await createHarness()
    settings.saveBasic({ petName: '小颖酱', ownerName: '宝宝', autoLaunch: true })
    settings.saveAppearance({ scale: 1.2, opacity: 0.8 })
    settings.savePetTuning({ decaySpeed: 'fast', fullnessLimit: 85, teaseLevel: 'normal' })
    costumes.equip('maid')
    costumes.toggleFavorite('sporty')
    settings.saveBongoCat({
      enabled: true,
      keyboard: false,
      mouse: true,
      sensitivity: 'high',
      privacyAcknowledged: true,
      keys: ['q', 'w', 'e', 'r'],
    })

    const payload = data.buildConfigExport()
    expect(payload.app).toBe('xuying-pet')
    expect(payload.schemaVersion).toBe(1)
    expect(payload.exportedAt).toBe(BASE_TIME)
    expect(payload.settings.basic).toEqual({
      petName: '小颖酱',
      ownerName: '宝宝',
      autoLaunch: true,
    })
    expect(payload.settings.appearance).toEqual({ scale: 1.2, opacity: 0.8 })
    expect(payload.settings.petTuning).toEqual({
      decaySpeed: 'fast',
      fullnessLimit: 85,
      teaseLevel: 'normal',
    })
    expect(payload.costumes).toEqual({ currentCostumeId: 'maid', favorites: ['sporty'] })
    expect(payload.bongoCat).toEqual({
      enabled: true,
      keyboard: false,
      mouse: true,
      sensitivity: 'high',
      privacyAcknowledged: true,
      keys: ['q', 'w', 'e', 'r'],
    })
    expect(payload).not.toHaveProperty('status')
    db.close()
  })
})

describe('DataService 配置导入', () => {
  it('导入后应用全部设置、收藏与当前服装', async () => {
    const source = await createHarness()
    source.settings.saveBasic({ petName: '小颖酱', ownerName: '宝宝', autoLaunch: true })
    source.settings.saveAppearance({ scale: 1.2, opacity: 0.8 })
    source.settings.savePetTuning({ decaySpeed: 'slow', fullnessLimit: 82, teaseLevel: 'normal' })
    source.costumes.equip('floral')
    source.costumes.toggleFavorite('sporty')
    source.settings.saveBongoCat({
      enabled: false,
      keyboard: true,
      mouse: false,
      sensitivity: 'low',
      privacyAcknowledged: true,
      keys: ['w', 'a', 's', 'd'],
    })
    const payload = source.data.buildConfigExport()
    source.db.close()

    const target = await createHarness()
    target.costumes.toggleFavorite('maid')
    const outcome = target.data.importConfig(payload)

    expect(outcome.settings.basic).toEqual({
      petName: '小颖酱',
      ownerName: '宝宝',
      autoLaunch: true,
    })
    expect(outcome.settings.appearance).toEqual({ scale: 1.2, opacity: 0.8 })
    expect(outcome.settings.petTuning).toEqual({
      decaySpeed: 'slow',
      fullnessLimit: 82,
      teaseLevel: 'normal',
    })
    expect(outcome.summary).toContain('配置导入成功')
    expect(target.settings.getBongoCat()).toEqual({
      enabled: false,
      keyboard: true,
      mouse: false,
      sensitivity: 'low',
      privacyAcknowledged: true,
      keys: ['w', 'a', 's', 'd'],
    })

    const wardrobe = target.costumes.getWardrobe()
    expect(wardrobe.currentCostumeId).toBe('floral')
    expect(
      wardrobe.costumes.filter((costume) => costume.favorite).map((costume) => costume.id),
    ).toEqual(['sporty'])
    target.db.close()
  })

  it('未知服装 id 会被忽略，当前服装保持不变', async () => {
    const { db, costumes, data } = await createHarness()
    const payload: ConfigExportPayload = {
      schemaVersion: 1,
      app: 'xuying-pet',
      exportedAt: BASE_TIME,
      settings: {
        basic: { petName: '小颖', ownerName: '主人', autoLaunch: false },
        appearance: { scale: 1, opacity: 1 },
        petTuning: { decaySpeed: 'normal', fullnessLimit: 90, teaseLevel: 'normal' },
      },
      costumes: { currentCostumeId: 'not-exists', favorites: ['ghost'] },
    }
    const outcome = data.importConfig(payload)
    expect(outcome.settings.basic.petName).toBe('小颖')
    const wardrobe = costumes.getWardrobe()
    expect(wardrobe.currentCostumeId).toBe('daily')
    expect(wardrobe.costumes.some((costume) => costume.favorite)).toBe(false)
    db.close()
  })

  it('格式不合法时抛出异常且不修改数据', async () => {
    const { db, settings, data } = await createHarness()
    expect(() => data.importConfig({ app: 'other', schemaVersion: 1 })).toThrow(
      '配置文件格式不正确',
    )
    expect(() =>
      data.importConfig({
        schemaVersion: 2,
        app: 'xuying-pet',
        exportedAt: 0,
        settings: {},
        costumes: {},
      }),
    ).toThrow('配置文件格式不正确')
    expect(settings.getBasic().petName).toBe('小颖')
    db.close()
  })
})

describe('DataService 备份管理', () => {
  it('创建备份并列出概览', async () => {
    const { db, data, backupsDir } = await createHarness()
    const backup = data.createBackup()
    expect(backup.fileName).toMatch(/^xuying-pet-\d{8}-\d{6}\.db$/)
    expect(backup.sizeBytes).toBeGreaterThan(0)

    const overview = data.getOverview()
    expect(overview.dbFileName).toBe('memory.db')
    expect(overview.backupLimit).toBe(DATA_BACKUP_LIMIT)
    expect(overview.backups).toHaveLength(1)
    expect(overview.backups[0]?.fileName).toBe(backup.fileName)
    expect(readdirSync(backupsDir)).toContain(backup.fileName)
    db.close()
  })

  it('超出保留份数时删除最旧的备份', async () => {
    const harness = await createHarness()
    const created: string[] = []
    for (let index = 0; index < 9; index += 1) {
      harness.setNow(BASE_TIME + index * 1000)
      created.push(harness.data.createBackup().fileName)
    }
    const backups = harness.data.listBackups()
    expect(backups).toHaveLength(DATA_BACKUP_LIMIT)
    const remaining = backups.map((backup) => backup.fileName)
    expect(remaining).toContain(created[8])
    expect(remaining).not.toContain(created[0])
    expect(remaining).not.toContain(created[1])
    expect(readdirSync(harness.backupsDir)).toHaveLength(DATA_BACKUP_LIMIT)
    harness.db.close()
  })

  it('自动备份在 24 小时内只执行一次', async () => {
    const harness = await createHarness(Date.now())
    const first = harness.data.autoBackupIfNeeded()
    expect(first).not.toBeNull()
    expect(harness.data.autoBackupIfNeeded()).toBeNull()

    harness.setNow(Date.now() + AUTO_BACKUP_INTERVAL_MS + 5000)
    const next = harness.data.autoBackupIfNeeded()
    expect(next).not.toBeNull()
    expect(harness.data.listBackups().length).toBe(2)
    harness.db.close()
  })
})

describe('DataService 恢复备份', () => {
  it('恢复后数据回到备份时刻', async () => {
    const { db, settings, costumes, data } = await createHarness()
    settings.saveAppearance({ scale: 1.0, opacity: 0.5 })
    const backup = data.createBackup()

    settings.saveAppearance({ scale: 1.4, opacity: 1 })
    costumes.equip('sporty')
    expect(settings.getAppearance()).toEqual({ scale: 1.4, opacity: 1 })

    data.restoreBackup(backup.fileName)
    expect(settings.getAppearance()).toEqual({ scale: 1.0, opacity: 0.5 })
    expect(costumes.getWardrobe().currentCostumeId).toBe('daily')
    db.close()
  })

  it('非法文件名与不存在的备份会被拒绝', async () => {
    const { db, data } = await createHarness()
    expect(() => data.restoreBackup('../xuying-pet.db')).toThrow('无效的备份文件名')
    expect(() => data.restoreBackup('xuying-pet-20270115-100000.db')).toThrow('备份文件不存在')
    db.close()
  })

  it('损坏的备份文件不会破坏当前数据', async () => {
    const { db, settings, data, backupsDir } = await createHarness()
    settings.saveAppearance({ scale: 1.1, opacity: 0.9 })
    mkdirSync(backupsDir, { recursive: true })
    const badName = 'xuying-pet-20270115-100005.db'
    writeFileSync(join(backupsDir, badName), 'not a sqlite file')

    expect(() => data.restoreBackup(badName)).toThrow('备份文件不是有效的 SQLite 数据库')
    expect(settings.getAppearance()).toEqual({ scale: 1.1, opacity: 0.9 })
    db.close()
  })
})
