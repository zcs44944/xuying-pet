import { describe, expect, it } from 'vitest'
import type { UpcomingCelebration } from '@shared/types/calendar'
import {
  DEFAULT_REMINDER_SETTINGS,
  type CustomReminder,
  type ReminderMessage,
  type ReminderSettings,
} from '@shared/types/reminder'
import type { WeatherAlert } from '@shared/types/weather'
import type { BirthdayService } from '../../src/main/services/birthday-service'
import { AppDatabase } from '../../src/main/services/database/database'
import type { FestivalService } from '../../src/main/services/festival-service'
import type { RandomEventService } from '../../src/main/services/random-event-service'
import { ReminderScheduler } from '../../src/main/services/reminder-scheduler'
import { ReminderService } from '../../src/main/services/reminder-service'
import { SettingsService } from '../../src/main/services/settings-service'
import type { WeatherService } from '../../src/main/services/weather-service'

function at(day: number, hour: number, minute = 0, second = 0): Date {
  return new Date(2027, 0, day, hour, minute, second)
}

function celebration(title: string, daysLeft: number): UpcomingCelebration {
  return {
    record: {
      id: `b-${title}`,
      who: 'owner',
      title,
      date: '2000-06-01',
      repeatYearly: true,
      remindDays: 3,
      enabled: true,
    },
    nextDate: '2027-06-01',
    daysLeft,
  }
}

async function createHarness(): Promise<{
  db: AppDatabase
  settings: SettingsService
  reminder: ReminderService
  birthday: { today: UpcomingCelebration[]; advance: UpcomingCelebration[] }
  festival: { message: string | null }
  weatherAlerts: WeatherAlert[]
  randomTicks: number[]
  messages: ReminderMessage[]
  scheduler: ReminderScheduler
  tick: (date: Date) => Promise<void>
  saveSettings: (patch: Partial<ReminderSettings>) => void
  saveCustom: (list: CustomReminder[]) => void
}> {
  const db = await AppDatabase.openInMemory()
  let now = at(15, 10).getTime()
  const settings = new SettingsService(db, { clock: () => now })
  const reminder = new ReminderService(db, settings, { clock: () => now })
  const birthday = {
    today: [] as UpcomingCelebration[],
    advance: [] as UpcomingCelebration[],
  }
  const festival: { message: string | null } = { message: null }
  const weatherAlerts: WeatherAlert[] = []
  const randomTicks: number[] = []
  const messages: ReminderMessage[] = []
  const scheduler = new ReminderScheduler({
    settingsService: settings,
    reminderService: reminder,
    birthdayService: {
      getToday: () => birthday.today,
      getAdvanceReminders: () => birthday.advance,
    } as unknown as BirthdayService,
    festivalService: {
      getTodayMessage: () => festival.message,
    } as unknown as FestivalService,
    weatherService: {
      getAlerts: () => Promise.resolve(weatherAlerts),
    } as unknown as WeatherService,
    randomEventService: {
      tick: (value: number) => {
        randomTicks.push(value)
      },
    } as unknown as RandomEventService,
    deliver: (message) => {
      messages.push(message)
    },
    clock: () => now,
  })
  return {
    db,
    settings,
    reminder,
    birthday,
    festival,
    weatherAlerts,
    randomTicks,
    messages,
    scheduler,
    tick: async (date: Date) => {
      now = date.getTime()
      await scheduler.tick()
    },
    saveSettings: (patch) => {
      reminder.saveSettings({ ...DEFAULT_REMINDER_SETTINGS, ...patch })
    },
    saveCustom: (list) => {
      reminder.saveCustom(list)
    },
  }
}

describe('ReminderScheduler', () => {
  it('默认配置不产生提醒，但随机事件仍会轮询', async () => {
    const harness = await createHarness()
    await harness.tick(at(15, 10))
    expect(harness.messages).toEqual([])
    expect(harness.randomTicks).toHaveLength(1)
    harness.db.close()
  })

  it('整点报时只在生效时段内整点触发一次', async () => {
    const harness = await createHarness()
    harness.saveSettings({ hourlyChime: true, hourlyStart: 9, hourlyEnd: 21 })

    await harness.tick(at(15, 10, 0, 5))
    expect(harness.messages.filter((m) => m.kind === 'hourly')).toHaveLength(1)
    expect(harness.messages[0]?.text).toContain('10 点整')

    await harness.tick(at(15, 10, 0, 35))
    expect(harness.messages).toHaveLength(1)

    await harness.tick(at(15, 10, 30))
    await harness.tick(at(15, 8))
    await harness.tick(at(15, 22))
    expect(harness.messages).toHaveLength(1)

    await harness.tick(at(15, 21))
    await harness.tick(at(16, 10))
    expect(harness.messages.filter((m) => m.kind === 'hourly')).toHaveLength(3)
    harness.db.close()
  })

  it('久坐提醒按设定间隔触发', async () => {
    const harness = await createHarness()
    harness.saveSettings({ sitEnabled: true, sitIntervalMin: 60 })

    await harness.tick(at(15, 10, 0))
    await harness.tick(at(15, 10, 59))
    expect(harness.messages.filter((m) => m.kind === 'sit')).toHaveLength(0)

    await harness.tick(at(15, 11, 0))
    const sits = harness.messages.filter((m) => m.kind === 'sit')
    expect(sits).toHaveLength(1)
    expect(sits[0]?.text).toContain('60 分钟')
    expect(sits[0]?.action).toBe('stretch')

    await harness.tick(at(15, 11, 30))
    expect(harness.messages.filter((m) => m.kind === 'sit')).toHaveLength(1)

    await harness.tick(at(15, 12, 0))
    expect(harness.messages.filter((m) => m.kind === 'sit')).toHaveLength(2)
    harness.db.close()
  })

  it('自定义日程每天触发一次且尊重启用开关，睡觉提醒每天一次', async () => {
    const harness = await createHarness()
    harness.saveSettings({ sleepEnabled: true, sleepTime: '23:30' })
    harness.saveCustom([
      { id: 'water', title: '喝水时间到啦', time: '10:30', enabled: true },
      { id: 'off', title: '不该出现', time: '10:30', enabled: false },
    ])

    await harness.tick(at(15, 10, 30, 0))
    expect(harness.messages.filter((m) => m.kind === 'custom')).toHaveLength(1)
    expect(harness.messages[0]?.text).toBe('喝水时间到啦')

    await harness.tick(at(15, 10, 30, 30))
    expect(harness.messages.filter((m) => m.kind === 'custom')).toHaveLength(1)

    await harness.tick(at(15, 23, 30))
    expect(harness.messages.filter((m) => m.kind === 'sleep')).toHaveLength(1)
    await harness.tick(at(15, 23, 30, 40))
    expect(harness.messages.filter((m) => m.kind === 'sleep')).toHaveLength(1)

    await harness.tick(at(16, 10, 30))
    expect(harness.messages.filter((m) => m.kind === 'custom')).toHaveLength(2)
    expect(harness.messages.some((m) => m.text === '不该出现')).toBe(false)
    harness.db.close()
  })

  it('勿扰时段（跨午夜）静默所有主动消息', async () => {
    const harness = await createHarness()
    harness.saveSettings({
      hourlyChime: true,
      hourlyStart: 8,
      hourlyEnd: 22,
      sleepEnabled: true,
      sleepTime: '23:30',
      dndEnabled: true,
      dndStart: '22:00',
      dndEnd: '07:00',
    })
    harness.saveCustom([{ id: 'water', title: '喝水', time: '10:00', enabled: true }])

    await harness.tick(at(15, 23, 30))
    await harness.tick(at(15, 23, 0))
    expect(harness.messages).toHaveLength(0)
    expect(harness.randomTicks).toHaveLength(0)

    // 07:00 已离开勿扰时段：随机事件恢复轮询，但还没到整点报时时段
    await harness.tick(at(16, 7, 0))
    expect(harness.messages).toHaveLength(0)
    expect(harness.randomTicks).toHaveLength(1)

    await harness.tick(at(16, 8, 0))
    expect(harness.messages.filter((m) => m.kind === 'hourly')).toHaveLength(1)
    expect(harness.randomTicks).toHaveLength(2)
    harness.db.close()
  })

  it('节日、生日当天与提前提醒每日只触发一次', async () => {
    const harness = await createHarness()
    harness.birthday.today = [celebration('小颖的生日', 0)]
    harness.birthday.advance = [celebration('相识纪念日', 3)]
    harness.festival.message = '春节快乐！'

    await harness.tick(at(15, 10))
    const kinds = harness.messages.map((m) => m.kind)
    expect(kinds.filter((kind) => kind === 'birthday')).toHaveLength(2)
    expect(kinds.filter((kind) => kind === 'festival')).toHaveLength(1)
    expect(harness.messages.some((m) => m.text.includes('小颖的生日'))).toBe(true)
    expect(harness.messages.some((m) => m.text.includes('3 天'))).toBe(true)
    expect(harness.messages.find((m) => m.kind === 'birthday')?.action).toBe('gift')

    const countAfterFirst = harness.messages.length
    await harness.tick(at(15, 10, 5))
    expect(harness.messages).toHaveLength(countAfterFirst)

    await harness.tick(at(16, 10))
    expect(harness.messages.filter((m) => m.kind === 'festival')).toHaveLength(2)
    harness.db.close()
  })

  it('天气提醒同一天同一类只提醒一次', async () => {
    const harness = await createHarness()
    harness.weatherAlerts.push({ code: 'rain', text: '接下来可能会下雨，出门记得带伞呀！' })

    await harness.tick(at(15, 10))
    expect(harness.messages.filter((m) => m.kind === 'weather')).toHaveLength(1)
    expect(harness.messages[0]?.text).toContain('带伞')

    await harness.tick(at(15, 10, 30))
    expect(harness.messages.filter((m) => m.kind === 'weather')).toHaveLength(1)

    await harness.tick(at(16, 10))
    expect(harness.messages.filter((m) => m.kind === 'weather')).toHaveLength(2)
    harness.db.close()
  })
})
