import { describe, expect, it } from 'vitest'
import {
  diffDays,
  getAdvanceCelebrationReminders,
  getNextOccurrence,
  getTodayCelebrations,
  getUpcomingCelebrations,
  parseDateParts,
} from '@shared/domain/calendar'
import {
  getFestivalSeedsOnDate,
  getTodayFestivalOccurrences,
  getUpcomingFestivalOccurrences,
} from '@shared/domain/festival'
import type { BirthdayRecord } from '@shared/types/calendar'
import { BirthdayService } from '../../src/main/services/birthday-service'
import { AppDatabase } from '../../src/main/services/database/database'
import { FestivalService } from '../../src/main/services/festival-service'

function makeRecord(patch: Partial<BirthdayRecord> = {}): BirthdayRecord {
  return {
    id: 'r1',
    who: 'owner',
    title: '我的生日',
    date: '2000-06-01',
    repeatYearly: true,
    remindDays: 1,
    enabled: true,
    ...patch,
  }
}

describe('日期工具', () => {
  it('解析合法与非法日期', () => {
    expect(parseDateParts('2027-02-28')).toEqual({ year: 2027, month: 2, day: 28 })
    expect(parseDateParts('2027-02-30')).toBeNull()
    expect(parseDateParts('2027/02/28')).toBeNull()
  })

  it('计算跨年天数差', () => {
    expect(diffDays('2027-12-30', '2028-01-02')).toBe(3)
    expect(diffDays('2027-01-01', '2027-01-01')).toBe(0)
  })
})

describe('getNextOccurrence', () => {
  it('每年重复：今年未到取今年，已过取下一年', () => {
    const record = { date: '2000-06-01', repeatYearly: true }
    const before = getNextOccurrence(record, '2027-01-15')
    expect(before?.nextDate).toBe('2027-06-01')
    expect(before?.daysLeft).toBe(diffDays('2027-01-15', '2027-06-01'))

    expect(getNextOccurrence(record, '2027-06-01')).toEqual({ nextDate: '2027-06-01', daysLeft: 0 })
    expect(getNextOccurrence(record, '2027-06-02')).toEqual({
      nextDate: '2028-06-01',
      daysLeft: diffDays('2027-06-02', '2028-06-01'),
    })
  })

  it('2 月 29 日在平年按 2 月 28 日处理，闰年按 2 月 29 日', () => {
    const record = { date: '2000-02-29', repeatYearly: true }
    expect(getNextOccurrence(record, '2027-01-15')?.nextDate).toBe('2027-02-28')
    expect(getNextOccurrence(record, '2028-01-15')?.nextDate).toBe('2028-02-29')
  })

  it('不重复的记录过期后返回 null', () => {
    const record = { date: '2027-01-15', repeatYearly: false }
    expect(getNextOccurrence(record, '2027-01-15')).toEqual({
      nextDate: '2027-01-15',
      daysLeft: 0,
    })
    expect(getNextOccurrence(record, '2027-01-16')).toBeNull()
  })
})

describe('生日与纪念日聚合', () => {
  it('即将到来的列表过滤禁用项并按天数排序', () => {
    const records = [
      makeRecord({ id: 'a', title: '纪念日 A', date: '2000-12-01' }),
      makeRecord({ id: 'b', title: '纪念日 B', date: '2000-02-01', remindDays: 3 }),
      makeRecord({ id: 'c', title: '已禁用', date: '2000-01-20', enabled: false }),
      makeRecord({ id: 'd', title: '已过期一次性', date: '2026-01-01', repeatYearly: false }),
    ]
    const upcoming = getUpcomingCelebrations(records, '2027-01-15', 400)
    expect(upcoming.map((item) => item.record.id)).toEqual(['b', 'a'])
    expect(upcoming[0]?.daysLeft).toBe(diffDays('2027-01-15', '2027-02-01'))
    // 60 天内只包含 2 月 1 日这一条
    expect(getUpcomingCelebrations(records, '2027-01-15', 60).map((i) => i.record.id)).toEqual([
      'b',
    ])
  })

  it('区分今天与提前提醒', () => {
    const records = [
      makeRecord({ id: 'today', date: '2000-06-01' }),
      makeRecord({ id: 'advance', date: '2000-06-04', remindDays: 3 }),
    ]
    expect(getTodayCelebrations(records, '2027-06-01').map((i) => i.record.id)).toEqual(['today'])
    const advance = getAdvanceCelebrationReminders(records, '2027-06-01')
    expect(advance.map((i) => i.record.id)).toEqual(['advance'])
    expect(advance[0]?.daysLeft).toBe(3)
  })
})

describe('节日与节气', () => {
  it('识别公历节日、农历节日与二十四节气', () => {
    const springFestival = getFestivalSeedsOnDate(new Date(2027, 1, 6))
    expect(springFestival.some((seed) => seed.id === 'lunar:春节')).toBe(true)

    const lichun = getFestivalSeedsOnDate(new Date(2027, 1, 4))
    expect(lichun.find((seed) => seed.id === 'term:立春')?.kind).toBe('solar-term')

    const nationalDay = getFestivalSeedsOnDate(new Date(2027, 9, 1))
    expect(nationalDay.some((seed) => seed.id === 'solar:国庆节')).toBe(true)

    const qixi = getFestivalSeedsOnDate(new Date(2027, 7, 8))
    expect(qixi.some((seed) => seed.id === 'lunar:七夕节')).toBe(true)
    expect(qixi.some((seed) => seed.id === 'term:立秋')).toBe(true)
  })

  it('自定义文案覆盖默认文案', () => {
    const today = getTodayFestivalOccurrences(new Date(2027, 1, 6), {
      'lunar:春节': '新年快乐，今年也要一起加油！',
    })
    const spring = today.find((item) => item.id === 'lunar:春节')
    expect(spring?.customText).toBe('新年快乐，今年也要一起加油！')
    expect(spring?.defaultText).toContain('春节快乐')
  })

  it('未来列表按日期排序并受 limit 限制', () => {
    const upcoming = getUpcomingFestivalOccurrences(new Date(2027, 0, 1), {}, 45, 10)
    expect(upcoming[0]?.date).toBe('2027-01-01')
    expect(upcoming.length).toBeLessThanOrEqual(10)
    expect(upcoming.some((item) => item.id === 'lunar:春节')).toBe(true)
    const days = upcoming.map((item) => item.daysLeft)
    expect([...days].sort((a, b) => a - b)).toEqual(days)
  })
})

describe('FestivalService 与 BirthdayService', () => {
  it('FestivalService 读写自定义文案并给出当天消息', async () => {
    const db = await AppDatabase.openInMemory()
    const clock = new Date(2027, 1, 6, 10, 0, 0).getTime()
    const service = new FestivalService(db, { clock: () => clock })

    expect(service.getTodayMessage()).toContain('春节快乐')
    service.setCopy('lunar:春节', '新年好呀，小颖给你拜年啦！')
    expect(service.getTodayMessage()).toBe('新年好呀，小颖给你拜年啦！')
    expect(service.getUpcoming()[0]?.customText).toBe('新年好呀，小颖给你拜年啦！')

    service.setCopy('lunar:春节', null)
    expect(service.getCopyOverrides()).toEqual({})
    expect(service.getTodayMessage()).toContain('春节快乐')
    db.close()
  })

  it('FestivalService 在没有节日的日子返回 null', async () => {
    const db = await AppDatabase.openInMemory()
    const clock = new Date(2027, 2, 10, 10, 0, 0).getTime()
    const service = new FestivalService(db, { clock: () => clock })
    expect(service.getTodayOccurrences()).toEqual([])
    expect(service.getTodayMessage()).toBeNull()
    db.close()
  })

  it('BirthdayService 校验日期并保存记录', async () => {
    const db = await AppDatabase.openInMemory()
    const clock = new Date(2027, 5, 1, 10, 0, 0).getTime()
    const service = new BirthdayService(db, { clock: () => clock })

    expect(() => service.replaceAll([makeRecord({ date: '2027-02-30' })])).toThrow('日期格式不正确')
    expect(service.list()).toEqual([])

    const saved = service.replaceAll([
      makeRecord({ id: 'pet', who: 'pet', title: '小颖的生日', date: '2001-06-01', remindDays: 3 }),
      makeRecord({ id: 'owner', who: 'owner', title: '我的生日', date: '2000-06-01' }),
      makeRecord({
        id: 'custom',
        who: 'custom',
        title: '相识纪念日',
        date: '2024-06-01',
        repeatYearly: true,
      }),
    ])
    expect(saved).toHaveLength(3)
    expect(new Set(service.getToday().map((item) => item.record.title))).toEqual(
      new Set(['我的生日', '小颖的生日', '相识纪念日']),
    )
    expect(service.getUpcoming().length).toBeGreaterThan(0)
    db.close()
  })
})
