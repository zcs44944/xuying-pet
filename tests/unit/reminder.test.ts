import { describe, expect, it } from 'vitest'
import {
  isInDnd,
  isValidTimeString,
  localDateKey,
  localHourKey,
  localTimeKey,
  parseTimeToMinutes,
} from '@shared/domain/reminder'
import { DEFAULT_REMINDER_SETTINGS, type CustomReminder } from '@shared/types/reminder'
import { AppDatabase } from '../../src/main/services/database/database'
import { ReminderService } from '../../src/main/services/reminder-service'
import { SettingsService } from '../../src/main/services/settings-service'

describe('时间工具', () => {
  it('解析 HH:mm 并校验合法性', () => {
    expect(parseTimeToMinutes('08:05')).toBe(485)
    expect(parseTimeToMinutes('23:59')).toBe(1439)
    expect(parseTimeToMinutes('24:00')).toBeNull()
    expect(parseTimeToMinutes('8点')).toBeNull()
    expect(isValidTimeString('07:30')).toBe(true)
    expect(isValidTimeString('7:30')).toBe(false)
  })

  it('本地日期 / 小时 / 时间键', () => {
    const date = new Date(2027, 0, 5, 9, 7, 0)
    expect(localDateKey(date)).toBe('2027-01-05')
    expect(localHourKey(date)).toBe('2027-01-05T09')
    expect(localTimeKey(date)).toBe('09:07')
  })
})

describe('isInDnd', () => {
  const at = (hour: number, minute: number): Date => new Date(2027, 0, 15, hour, minute, 0)

  it('关闭时永远不在勿扰时段', () => {
    expect(isInDnd(at(23, 0), false, '22:00', '07:00')).toBe(false)
  })

  it('同起止时间视为未设置', () => {
    expect(isInDnd(at(12, 0), true, '08:00', '08:00')).toBe(false)
  })

  it('普通时段（12:00 ~ 14:00）', () => {
    expect(isInDnd(at(11, 59), true, '12:00', '14:00')).toBe(false)
    expect(isInDnd(at(12, 0), true, '12:00', '14:00')).toBe(true)
    expect(isInDnd(at(13, 59), true, '12:00', '14:00')).toBe(true)
    expect(isInDnd(at(14, 0), true, '12:00', '14:00')).toBe(false)
  })

  it('跨午夜时段（22:30 ~ 07:30）', () => {
    expect(isInDnd(at(22, 29), true, '22:30', '07:30')).toBe(false)
    expect(isInDnd(at(22, 30), true, '22:30', '07:30')).toBe(true)
    expect(isInDnd(at(23, 59), true, '22:30', '07:30')).toBe(true)
    expect(isInDnd(at(0, 0), true, '22:30', '07:30')).toBe(true)
    expect(isInDnd(at(7, 29), true, '22:30', '07:30')).toBe(true)
    expect(isInDnd(at(7, 30), true, '22:30', '07:30')).toBe(false)
    expect(isInDnd(at(12, 0), true, '22:30', '07:30')).toBe(false)
  })
})

describe('ReminderService 与设置清洗', () => {
  it('默认设置：自定义提醒默认关闭，自定义日程为空', async () => {
    const db = await AppDatabase.openInMemory()
    const settings = new SettingsService(db)
    const service = new ReminderService(db, settings)
    const state = service.getState()
    expect(state.settings).toEqual(DEFAULT_REMINDER_SETTINGS)
    expect(state.custom).toEqual([])
    db.close()
  })

  it('保存设置与自定义提醒并整体替换', async () => {
    const db = await AppDatabase.openInMemory()
    const settings = new SettingsService(db, { clock: () => 1000 })
    const service = new ReminderService(db, settings, { clock: () => 1000 })

    const next = service.saveSettings({
      ...DEFAULT_REMINDER_SETTINGS,
      hourlyChime: true,
      sitEnabled: true,
      sitIntervalMin: 45,
      sleepEnabled: true,
      sleepTime: '23:00',
    })
    expect(next.settings.hourlyChime).toBe(true)
    expect(next.settings.sitIntervalMin).toBe(45)
    expect(new SettingsService(db).getReminderSettings().sleepTime).toBe('23:00')

    const firstBatch: CustomReminder[] = [
      { id: 'a', title: '喝水', time: '10:00', enabled: true },
      { id: 'b', title: '站会', time: '09:30', enabled: false },
    ]
    expect(service.saveCustom(firstBatch).custom.map((item) => item.id)).toEqual(['b', 'a'])

    const replaced = service.saveCustom([{ id: 'c', title: '午休', time: '12:30', enabled: true }])
    expect(replaced.custom).toHaveLength(1)
    expect(replaced.custom[0]?.title).toBe('午休')
    db.close()
  })

  it('非法时间格式被拒绝且不覆盖原列表', async () => {
    const db = await AppDatabase.openInMemory()
    const settings = new SettingsService(db)
    const service = new ReminderService(db, settings)
    service.saveCustom([{ id: 'a', title: '喝水', time: '10:00', enabled: true }])
    expect(() =>
      service.saveCustom([{ id: 'b', title: '坏的', time: '25:61', enabled: true }]),
    ).toThrow('提醒时间格式不正确')
    expect(service.getState().custom).toHaveLength(1)
    db.close()
  })

  it('存储值损坏时回退默认或裁剪到允许范围', async () => {
    const db = await AppDatabase.openInMemory()
    const settings = new SettingsService(db)
    db.run(
      `INSERT INTO user_settings (key, value, updated_at) VALUES ('reminders', ?, 0)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [JSON.stringify({ hourlyChime: true, sitIntervalMin: 9999, sleepTime: '99:99' })],
    )
    const result = settings.getReminderSettings()
    expect(result.hourlyChime).toBe(true)
    expect(result.sitIntervalMin).toBe(180)
    expect(result.sleepTime).toBe(DEFAULT_REMINDER_SETTINGS.sleepTime)
    db.close()
  })
})
