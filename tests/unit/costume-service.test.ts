import { describe, expect, it } from 'vitest'
import { CostumeService } from '../../src/main/services/costume-service'
import { AppDatabase } from '../../src/main/services/database/database'
import { PetCostumesRepository } from '../../src/main/services/database/repositories/pet-costumes.repository'
import { PetEventsRepository } from '../../src/main/services/database/repositories/pet-events.repository'
import { PetProfileRepository } from '../../src/main/services/database/repositories/pet-profile.repository'

/** 2027-04-01 10:00（春季） */
const SPRING_TIME = new Date(2027, 3, 1, 10, 0, 0, 0).getTime()

async function createService(now = SPRING_TIME): Promise<{
  db: AppDatabase
  service: CostumeService
  setNow: (value: number) => void
}> {
  const db = await AppDatabase.openInMemory()
  let clock = now
  const service = new CostumeService(db, { clock: () => clock })
  return {
    db,
    service,
    setNow: (value: number) => {
      clock = value
    },
  }
}

describe('服装迁移数据', () => {
  it('迁移 v2 + v5 写入 18 套默认服装', async () => {
    const { db } = await createService()
    const costumes = new PetCostumesRepository(db).list()
    expect(costumes.map((costume) => costume.id)).toEqual([
      'daily',
      'maid',
      'floral',
      'yellow',
      'sporty',
      'tennis',
      'sailor',
      'whale',
      'camisole',
      'party',
      'bunny',
      'pajama',
      'hoodie',
      'winter',
      'yukata',
      'sunflower',
      'catgirl',
      'cheer',
    ])
    expect(costumes.every((costume) => costume.unlocked)).toBe(true)
    expect(costumes.every((costume) => !costume.favorite)).toBe(true)
    expect(costumes.find((costume) => costume.id === 'floral')).toMatchObject({
      name: '碎花裙',
      category: 'season',
      season: 'spring',
    })
    expect(costumes.find((costume) => costume.id === 'daily')).toMatchObject({
      category: 'daily',
      season: null,
    })
    db.close()
  })
})

describe('CostumeService.getWardrobe', () => {
  it('按当前时间计算季节与本季推荐', async () => {
    const { db, service, setNow } = await createService()
    const spring = service.getWardrobe()
    expect(spring.season).toBe('spring')
    expect(spring.currentCostumeId).toBe('daily')
    expect(spring.recommendedCostumeId).toBe('floral')

    setNow(new Date(2027, 6, 15, 10, 0, 0).getTime())
    const summer = service.getWardrobe()
    expect(summer.season).toBe('summer')
    expect(summer.recommendedCostumeId).toBe('yellow')
    db.close()
  })
})

describe('CostumeService.equip', () => {
  it('穿上服装后更新资料、穿着统计与事件流水', async () => {
    const { db, service } = await createService()
    const snapshot = service.equip('maid')
    expect(snapshot.currentCostumeId).toBe('maid')

    const profile = new PetProfileRepository(db).get()
    expect(profile.currentCostume).toBe('maid')
    expect(profile.updatedAt).toBe(SPRING_TIME)

    const maid = snapshot.costumes.find((costume) => costume.id === 'maid')
    expect(maid?.wearCount).toBe(1)
    expect(maid?.lastWornAt).toBe(SPRING_TIME)
    expect(new PetEventsRepository(db).countSince('costume:changed', 0)).toBe(1)
    db.close()
  })

  it('未知服装抛出异常且不修改资料', async () => {
    const { db, service } = await createService()
    expect(() => service.equip('not-exists')).toThrow('未知的服装')
    expect(new PetProfileRepository(db).get().currentCostume).toBe('daily')
    db.close()
  })

  it('未解锁服装不可穿上', async () => {
    const { db, service } = await createService()
    db.run("UPDATE pet_costumes SET unlocked = 0 WHERE id = 'maid'")
    expect(() => service.equip('maid')).toThrow('服装尚未解锁')
    expect(new PetProfileRepository(db).get().currentCostume).toBe('daily')
    db.close()
  })
})

describe('CostumeService.toggleFavorite', () => {
  it('收藏状态来回切换并持久化', async () => {
    const { db, service } = await createService()
    const liked = service.toggleFavorite('sporty')
    expect(liked.costumes.find((costume) => costume.id === 'sporty')?.favorite).toBe(true)
    expect(new PetCostumesRepository(db).get('sporty')?.favorite).toBe(true)

    const unliked = service.toggleFavorite('sporty')
    expect(unliked.costumes.find((costume) => costume.id === 'sporty')?.favorite).toBe(false)
    db.close()
  })

  it('未知服装抛出异常', async () => {
    const { db, service } = await createService()
    expect(() => service.toggleFavorite('not-exists')).toThrow('未知的服装')
    db.close()
  })
})

describe('CostumeService.randomize', () => {
  it('随机换装永远换成与当前不同的已解锁服装', async () => {
    const { db, service } = await createService()
    for (let index = 0; index < 12; index += 1) {
      const before = service.getWardrobe().currentCostumeId
      const after = service.randomize()
      expect(after.currentCostumeId).not.toBe(before)
      expect(new PetProfileRepository(db).get().currentCostume).toBe(after.currentCostumeId)
    }
    db.close()
  })

  it('只有一套已解锁服装时保持当前服装不变', async () => {
    const { db, service } = await createService()
    db.run("UPDATE pet_costumes SET unlocked = 0 WHERE id <> 'daily'")
    const snapshot = service.randomize()
    expect(snapshot.currentCostumeId).toBe('daily')
    expect(new PetProfileRepository(db).get().currentCostume).toBe('daily')
    db.close()
  })
})
