import { describe, expect, it } from 'vitest'
import { AppDatabase } from '../../src/main/services/database/database'
import { PetEventsRepository } from '../../src/main/services/database/repositories/pet-events.repository'
import { PetInventoryRepository } from '../../src/main/services/database/repositories/pet-inventory.repository'
import { PetStatusRepository } from '../../src/main/services/database/repositories/pet-status.repository'
import { PetService } from '../../src/main/services/pet-service'
import type { PetTuningSettings } from '@shared/types/settings'

const MINUTE_MS = 60_000
const HOUR_MS = 3_600_000

/** 2027-01-15 10:00 本地时间（晚于测试运行环境的默认行时间戳，保证时间差为正） */
const BASE_TIME = new Date(2027, 0, 15, 10, 0, 0, 0).getTime()

interface Harness {
  db: AppDatabase
  service: PetService
  setNow: (value: number) => void
}

async function createHarness(
  startTime = BASE_TIME,
  tuning?: () => PetTuningSettings,
): Promise<Harness> {
  const db = await AppDatabase.openInMemory()
  // 迁移默认行使用真实时间戳，这里对齐到测试基准时间，保证用例与运行时间无关
  const statusRepo = new PetStatusRepository(db)
  statusRepo.save({ ...statusRepo.get(), lastTickAt: startTime, updatedAt: startTime })
  let now = startTime
  const service = new PetService(db, tuning ? { clock: () => now, tuning } : { clock: () => now })
  return {
    db,
    service,
    setNow: (value: number) => {
      now = value
    },
  }
}

describe('PetService 初始化', () => {
  it('默认资料与每日首次启动心情加成', async () => {
    const { db, service } = await createHarness()
    const snapshot = service.getSnapshot()

    expect(snapshot.profile.name).toBe('小颖')
    expect(snapshot.profile.ownerName).toBe('主人')
    expect(snapshot.profile.currentCostume).toBe('daily')
    expect(snapshot.status.mood).toBe(85)
    expect(snapshot.status.energy).toBe(90)
    expect(snapshot.status.fullness).toBe(50)
    expect(snapshot.moodLevel).toBe('happy')

    const events = new PetEventsRepository(db)
    expect(events.countSince('daily:bonus', 0)).toBe(1)
    db.close()
  })

  it('同一天重复初始化不会重复发放加成', async () => {
    const first = await createHarness()
    const second = new PetService(first.db, { clock: () => BASE_TIME })
    expect(second.getSnapshot().status.mood).toBe(85)
    expect(new PetEventsRepository(first.db).countSince('daily:bonus', 0)).toBe(1)
    first.db.close()
  })

  it('次日首次启动会再次发放加成', async () => {
    const first = await createHarness()
    const nextDay = BASE_TIME + 24 * HOUR_MS
    const second = new PetService(first.db, { clock: () => nextDay })
    const snapshot = second.getSnapshot()
    expect(snapshot.status.lastTickAt).toBe(nextDay)
    expect(snapshot.status.mood).toBeGreaterThan(0)
    expect(new PetEventsRepository(first.db).countSince('daily:bonus', 0)).toBe(2)
    first.db.close()
  })
})

describe('PetService.feed', () => {
  it('投喂成功后状态落库并记录事件与库存', async () => {
    const { db, service } = await createHarness()
    const outcome = service.feed('strawberry')

    expect(outcome.accepted).toBe(true)
    expect(outcome.reaction).toBe('ok')
    expect(outcome.status.mood).toBe(93)
    expect(outcome.status.fullness).toBe(60)
    expect(outcome.status.energy).toBe(91)
    expect(outcome.delta).toEqual({ fullness: 10, mood: 8, energy: 1 })

    expect(service.getSnapshot().status).toEqual(outcome.status)
    expect(new PetInventoryRepository(db).getTimesUsed('strawberry')).toBe(1)
    expect(new PetEventsRepository(db).countSince('feeding:eat', 0)).toBe(1)
    db.close()
  })

  it('饱腹达到上限后拒绝投喂并记录拒绝事件', async () => {
    const { db, service } = await createHarness()
    const first = service.feed('hotpot')
    expect(first.accepted).toBe(true)
    expect(first.status.fullness).toBe(95)

    const second = service.feed('hotpot')
    expect(second.accepted).toBe(false)
    expect(second.reaction).toBe('full')
    expect(second.status.fullness).toBe(95)

    const events = new PetEventsRepository(db)
    expect(events.countSince('feeding:eat', 0)).toBe(1)
    expect(events.countSince('feeding:rejected', 0)).toBe(1)
    db.close()
  })

  it('短时间内连续投喂第三次触发打趣', async () => {
    const { db, service, setNow } = await createHarness()
    const first = service.feed('strawberry')
    setNow(BASE_TIME + MINUTE_MS)
    const second = service.feed('strawberry')
    setNow(BASE_TIME + 2 * MINUTE_MS)
    const third = service.feed('strawberry')

    expect(first.reaction).toBe('ok')
    expect(second.reaction).toBe('ok')
    expect(third.reaction).toBe('tease')
    expect(third.accepted).toBe(true)
    db.close()
  })

  it('间隔很久的投喂不会判定为连续', async () => {
    const { service, setNow } = await createHarness()
    service.feed('strawberry')
    service.feed('strawberry')
    setNow(BASE_TIME + 20 * MINUTE_MS)
    const third = service.feed('strawberry')
    expect(third.reaction).not.toBe('tease')
  })

  it('未知物品抛出异常', async () => {
    const { service } = await createHarness()
    expect(() => service.feed('not-exists')).toThrow('未知的喂食物品')
  })
})

describe('PetService.interact', () => {
  it('点击互动恢复少量心情，冷却期内不重复生效', async () => {
    const { db, service, setNow } = await createHarness()
    const first = service.interact()
    expect(first.status.mood).toBe(85.5)

    const blocked = service.interact()
    expect(blocked.status.mood).toBe(85.5)

    setNow(BASE_TIME + MINUTE_MS + 1000)
    const afterCooldown = service.interact()
    expect(afterCooldown.status.mood).toBeGreaterThan(85.5)
    expect(new PetEventsRepository(db).countSince('pet:interacted', 0)).toBe(2)
    db.close()
  })
})

describe('PetService 时间结算', () => {
  it('读取快照时按经过时间结算状态', async () => {
    const { service, setNow } = await createHarness()
    const before = service.getSnapshot().status
    setNow(BASE_TIME + 2 * HOUR_MS)
    const after = service.getSnapshot().status

    expect(after.lastTickAt).toBe(BASE_TIME + 2 * HOUR_MS)
    expect(after.fullness).toBeLessThan(before.fullness)
    expect(after.mood).toBeLessThan(before.mood)
  })
})

describe('PetService 配置参数', () => {
  it('慢速衰减档位让数值下降更慢', async () => {
    const normal = await createHarness()
    normal.setNow(BASE_TIME + HOUR_MS)
    const normalStatus = normal.service.getSnapshot().status

    const slow = await createHarness(BASE_TIME, () => ({
      decaySpeed: 'slow',
      fullnessLimit: 90,
      teaseLevel: 'normal',
    }))
    slow.setNow(BASE_TIME + HOUR_MS)
    const slowStatus = slow.service.getSnapshot().status

    expect(slowStatus.fullness).toBeGreaterThan(normalStatus.fullness)
    expect(slowStatus.mood).toBeGreaterThan(normalStatus.mood)
    normal.db.close()
    slow.db.close()
  })

  it('自定义饱腹阈值生效', async () => {
    const harness = await createHarness(BASE_TIME, () => ({
      decaySpeed: 'normal',
      fullnessLimit: 80,
      teaseLevel: 'normal',
    }))
    harness.db.run('UPDATE pet_status SET fullness = 85 WHERE id = 1')
    const outcome = harness.service.feed('strawberry')
    expect(outcome.accepted).toBe(false)
    expect(outcome.reaction).toBe('full')
    harness.db.close()
  })
})
