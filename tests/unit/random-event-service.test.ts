import { describe, expect, it } from 'vitest'
import {
  RANDOM_EVENTS,
  createDailyEventState,
  findRandomEvent,
  matchesRandomEventTrigger,
  pickDailyEvents,
  type RandomEventActivity,
} from '@shared/domain/random-events'
import type { ReminderMessage } from '@shared/types/reminder'
import { AppDatabase } from '../../src/main/services/database/database'
import { PetStatusRepository } from '../../src/main/services/database/repositories/pet-status.repository'
import { PetService } from '../../src/main/services/pet-service'
import { RandomEventService } from '../../src/main/services/random-event-service'
import { SettingsService } from '../../src/main/services/settings-service'

/** 2027-01-15 08:00 本地时间 */
const BASE_TIME = new Date(2027, 0, 15, 8, 0, 0, 0).getTime()

describe('随机事件规则', () => {
  it('同一天抽取出的事件稳定且数量为 1~2 个、互不重复', () => {
    for (const day of ['2027-01-15', '2027-02-01', '2027-06-18', '2027-12-31']) {
      const first = pickDailyEvents(day).map((definition) => definition.id)
      const second = pickDailyEvents(day).map((definition) => definition.id)
      expect(first).toEqual(second)
      expect(first.length).toBeGreaterThanOrEqual(1)
      expect(first.length).toBeLessThanOrEqual(2)
      expect(new Set(first).size).toBe(first.length)
      for (const id of first) {
        expect(findRandomEvent(id)).toBeDefined()
      }
    }
  })

  it('不同日期尽量覆盖不同事件', () => {
    const ids = new Set<string>()
    for (let day = 1; day <= 20; day += 1) {
      for (const definition of pickDailyEvents(`2027-01-${String(day).padStart(2, '0')}`)) {
        ids.add(definition.id)
      }
    }
    expect(ids.size).toBeGreaterThan(2)
    expect(ids.size).toBeLessThanOrEqual(RANDOM_EVENTS.length)
  })

  it('初始状态所有事件均未发布未完成', () => {
    const state = createDailyEventState('2027-01-15')
    expect(state.date).toBe('2027-01-15')
    expect(state.events.every((item) => !item.announced && !item.completed)).toBe(true)
  })

  it('匹配完成条件', () => {
    const milkTea = findRandomEvent('milk-tea')
    const chat = findRandomEvent('chat')
    if (!milkTea || !chat) {
      throw new Error('测试数据缺失')
    }
    expect(matchesRandomEventTrigger(milkTea, { kind: 'feed', itemId: 'bubble-tea' })).toBe(true)
    expect(matchesRandomEventTrigger(milkTea, { kind: 'feed', itemId: 'cake' })).toBe(false)
    expect(matchesRandomEventTrigger(milkTea, { kind: 'chat' })).toBe(false)
    expect(matchesRandomEventTrigger(chat, { kind: 'chat' })).toBe(true)
    expect(matchesRandomEventTrigger(chat, { kind: 'costume' })).toBe(false)
  })

  it('不再包含音乐类事件（项目不含音频 / 音乐功能）', () => {
    expect(findRandomEvent('music')).toBeUndefined()
    expect(RANDOM_EVENTS.map((event) => event.id)).not.toContain('music')
  })
})

async function createHarness(): Promise<{
  db: AppDatabase
  settings: SettingsService
  pet: PetService
  service: RandomEventService
  messages: ReminderMessage[]
  setNow: (value: number) => void
}> {
  const db = await AppDatabase.openInMemory()
  const statusRepo = new PetStatusRepository(db)
  statusRepo.save({ ...statusRepo.get(), lastTickAt: BASE_TIME, updatedAt: BASE_TIME })
  let now = BASE_TIME
  const settings = new SettingsService(db, { clock: () => now })
  const pet = new PetService(db, { clock: () => now })
  const messages: ReminderMessage[] = []
  const service = new RandomEventService(
    settings,
    pet,
    (message) => {
      messages.push(message)
    },
    { clock: () => now },
  )
  return {
    db,
    settings,
    pet,
    service,
    messages,
    setNow: (value: number) => {
      now = value
    },
  }
}

describe('RandomEventService', () => {
  it('到发布时间后只发布一次，完成后奖励心情且不重复奖励', async () => {
    const harness = await createHarness()
    const state = harness.service.getTodayState()
    const first = state.events[0]
    if (!first) {
      throw new Error('当天没有随机事件')
    }
    const definition = findRandomEvent(first.id)
    if (!definition) {
      throw new Error('未知随机事件')
    }

    const morning = new Date(2027, 0, 15, 0, 30, 0).getTime()
    harness.setNow(morning)
    harness.service.tick(morning)
    expect(harness.messages).toHaveLength(0)

    const announceAt = new Date(2027, 0, 15, definition.announceHour, 5, 0).getTime()
    harness.setNow(announceAt)
    harness.service.tick(announceAt)
    // 当天可能同时有另一个事件在同一小时发布，这里只校验当前事件本身
    const ownAnnouncements = (): ReminderMessage[] =>
      harness.messages.filter((message) => message.text.includes(definition.text))
    expect(ownAnnouncements()).toHaveLength(1)
    expect(ownAnnouncements()[0]?.action).toBe(definition.action)
    harness.service.tick(announceAt)
    expect(ownAnnouncements()).toHaveLength(1)

    const moodBefore = harness.pet.getSnapshot().status.mood
    const activity: RandomEventActivity =
      definition.trigger.kind === 'feed'
        ? { kind: 'feed', itemId: definition.trigger.itemId }
        : { kind: definition.trigger.kind }
    const completed = harness.service.reportActivity(activity, announceAt)
    expect(completed?.text).toContain(definition.completedText)
    expect(harness.pet.getSnapshot().status.mood).toBeCloseTo(moodBefore + definition.reward, 5)
    expect(harness.service.reportActivity(activity, announceAt)).toBeNull()

    const reloaded = new RandomEventService(harness.settings, harness.pet, () => undefined)
    const persisted = reloaded.getTodayState(announceAt).events.find((item) => item.id === first.id)
    expect(persisted).toMatchObject({ announced: true, completed: true })

    const tomorrow = new Date(2027, 0, 16, 1, 0, 0).getTime()
    const nextState = harness.service.getTodayState(tomorrow)
    expect(nextState.date).toBe('2027-01-16')
    expect(nextState.events.every((item) => !item.announced && !item.completed)).toBe(true)
    harness.db.close()
  })

  it('事件尚未发布时完成行为不计入奖励', async () => {
    const harness = await createHarness()
    const state = harness.service.getTodayState()
    const first = state.events[0]
    if (!first) {
      throw new Error('当天没有随机事件')
    }
    const definition = findRandomEvent(first.id)
    if (!definition) {
      throw new Error('未知随机事件')
    }
    const activity: RandomEventActivity =
      definition.trigger.kind === 'feed'
        ? { kind: 'feed', itemId: definition.trigger.itemId }
        : { kind: definition.trigger.kind }
    const moodBefore = harness.pet.getSnapshot().status.mood
    expect(harness.service.reportActivity(activity, BASE_TIME)).toBeNull()
    expect(harness.pet.getSnapshot().status.mood).toBeCloseTo(moodBefore, 5)
    harness.db.close()
  })
})
