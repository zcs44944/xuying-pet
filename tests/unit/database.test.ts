import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { AppDatabase } from '../../src/main/services/database/database'
import { PetEventsRepository } from '../../src/main/services/database/repositories/pet-events.repository'
import { PetInventoryRepository } from '../../src/main/services/database/repositories/pet-inventory.repository'
import { PetProfileRepository } from '../../src/main/services/database/repositories/pet-profile.repository'
import { PetStatusRepository } from '../../src/main/services/database/repositories/pet-status.repository'

const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'xuying-pet-test-'))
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

describe('AppDatabase 迁移', () => {
  it('迁移到最新版本并写入默认行', async () => {
    const db = await AppDatabase.openInMemory()
    expect(db.userVersion).toBe(5)

    const profile = new PetProfileRepository(db).get()
    expect(profile.id).toBe('xuying')
    expect(profile.name).toBe('小颖')
    expect(profile.ownerName).toBe('主人')
    expect(profile.currentCostume).toBe('daily')

    const status = new PetStatusRepository(db).get()
    expect(status.mood).toBe(80)
    expect(status.energy).toBe(90)
    expect(status.fullness).toBe(50)
    expect(status.lastTickAt).toBeGreaterThan(0)
    db.close()
  })

  it('重复打开已有数据库不会重复执行迁移', async () => {
    const dbPath = join(makeTempDir(), 'xuying-pet.db')
    const first = await AppDatabase.open(dbPath)
    first.close()
    const second = await AppDatabase.open(dbPath)
    expect(second.userVersion).toBe(5)
    expect(new PetProfileRepository(second).get().name).toBe('小颖')
    second.close()
  })
})

describe('仓储读写', () => {
  it('状态往返保存', async () => {
    const db = await AppDatabase.openInMemory()
    const repo = new PetStatusRepository(db)
    const next = { mood: 61.5, energy: 33.25, fullness: 88, lastTickAt: 1000, updatedAt: 2000 }
    repo.save(next)
    expect(repo.get()).toEqual(next)
    db.close()
  })

  it('服装更新返回最新资料', async () => {
    const db = await AppDatabase.openInMemory()
    const repo = new PetProfileRepository(db)
    const updated = repo.updateCostume('maid', 5000)
    expect(updated.currentCostume).toBe('maid')
    expect(updated.updatedAt).toBe(5000)
    db.close()
  })

  it('投喂统计首次插入后累加次数', async () => {
    const db = await AppDatabase.openInMemory()
    const repo = new PetInventoryRepository(db)
    expect(repo.getTimesUsed('bubble-tea')).toBe(0)
    repo.recordUsage('bubble-tea', 'drink', 1000)
    repo.recordUsage('bubble-tea', 'drink', 2000)
    expect(repo.getTimesUsed('bubble-tea')).toBe(2)
    db.close()
  })

  it('事件流水追加、按时间统计与倒序读取', async () => {
    const db = await AppDatabase.openInMemory()
    const repo = new PetEventsRepository(db)
    repo.append('daily:bonus', { gain: 5 }, 1000)
    repo.append('feeding:eat', { itemId: 'cake' }, 2000)
    repo.append('feeding:eat', { itemId: 'hotpot' }, 3000)

    expect(repo.countSince('feeding:eat', 0)).toBe(2)
    expect(repo.countSince('feeding:eat', 2500)).toBe(1)
    expect(repo.countSince('daily:bonus', 1001)).toBe(0)

    const recent = repo.listRecent(2)
    expect(recent).toHaveLength(2)
    expect(recent[0]?.payload).toEqual({ itemId: 'hotpot' })
    expect(recent[1]?.payload).toEqual({ itemId: 'cake' })
    db.close()
  })
})

describe('磁盘持久化', () => {
  it('写入后关闭再打开数据仍在', async () => {
    const dbPath = join(makeTempDir(), 'userdata', 'xuying-pet.db')
    const first = await AppDatabase.open(dbPath)
    new PetStatusRepository(first).save({
      mood: 70,
      energy: 60,
      fullness: 40,
      lastTickAt: 100,
      updatedAt: 200,
    })
    first.close()
    expect(existsSync(dbPath)).toBe(true)

    const second = await AppDatabase.open(dbPath)
    expect(new PetStatusRepository(second).get()).toEqual({
      mood: 70,
      energy: 60,
      fullness: 40,
      lastTickAt: 100,
      updatedAt: 200,
    })
    second.close()
  })

  it('事务内发生异常时回滚', async () => {
    const db = await AppDatabase.openInMemory()
    const repo = new PetStatusRepository(db)
    const before = repo.get()
    expect(() => {
      db.transaction(() => {
        repo.save({ ...before, mood: 10 })
        throw new Error('模拟失败')
      })
    }).toThrow('模拟失败')
    expect(repo.get().mood).toBe(before.mood)
    db.close()
  })
})

describe('备份字节替换', () => {
  it('导出字节后可整体替换回备份时刻的数据', async () => {
    const db = await AppDatabase.openInMemory()
    const repo = new PetStatusRepository(db)
    repo.save({ mood: 55, energy: 60, fullness: 70, lastTickAt: 1, updatedAt: 1 })
    const snapshot = db.exportBytes()

    repo.save({ mood: 10, energy: 20, fullness: 30, lastTickAt: 2, updatedAt: 2 })
    expect(repo.get().mood).toBe(10)

    db.replaceWith(snapshot)
    expect(repo.get().mood).toBe(55)
    db.close()
  })

  it('非法内容抛出异常且原数据不受影响', async () => {
    const db = await AppDatabase.openInMemory()
    const repo = new PetStatusRepository(db)
    repo.save({ mood: 66, energy: 60, fullness: 70, lastTickAt: 1, updatedAt: 1 })
    expect(() => db.replaceWith(new Uint8Array([1, 2, 3, 4]))).toThrow(
      '备份文件不是有效的 SQLite 数据库',
    )
    expect(repo.get().mood).toBe(66)
    db.close()
  })
})
