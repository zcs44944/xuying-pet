import type { BirthdayRecord, UpcomingCelebration } from '@shared/types/calendar'

const DAY_MS = 86_400_000

/** 把 YYYY-MM-DD 解析为年月日（非法返回 null） */
export function parseDateParts(
  dateStr: string,
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  if (!match) {
    return null
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null
  }
  const check = new Date(Date.UTC(year, month - 1, day))
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null
  }
  return { year, month, day }
}

/** 以 UTC 计算两个 YYYY-MM-DD 日期相差的天数（to - from） */
export function diffDays(fromDate: string, toDate: string): number {
  const from = parseDateParts(fromDate)
  const to = parseDateParts(toDate)
  if (!from || !to) {
    return Number.NaN
  }
  return Math.round(
    (Date.UTC(to.year, to.month - 1, to.day) - Date.UTC(from.year, from.month - 1, from.day)) /
      DAY_MS,
  )
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * 计算某条生日 / 纪念日记录的下一次发生日期与距今天数。
 *
 * - `repeatYearly = true`：按每年同月同日计算（2 月 29 日在平年按 2 月 28 日处理）；
 * - `repeatYearly = false`：仅在日期未过去时返回一次，过去后返回 null。
 */
export function getNextOccurrence(
  record: Pick<BirthdayRecord, 'date' | 'repeatYearly'>,
  today: string,
): { nextDate: string; daysLeft: number } | null {
  const parts = parseDateParts(record.date)
  if (!parts) {
    return null
  }
  if (!record.repeatYearly) {
    const daysLeft = diffDays(today, record.date)
    return daysLeft >= 0 ? { nextDate: record.date, daysLeft } : null
  }
  const todayParts = parseDateParts(today)
  if (!todayParts) {
    return null
  }
  const buildCandidate = (year: number): string => {
    // 2 月 29 日在平年退化为 2 月 28 日
    if (parts.month === 2 && parts.day === 29) {
      const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
      return isLeap ? formatYmd(year, 2, 29) : formatYmd(year, 2, 28)
    }
    return formatYmd(year, parts.month, parts.day)
  }
  let candidate = buildCandidate(todayParts.year)
  if (candidate < today) {
    candidate = buildCandidate(todayParts.year + 1)
  }
  return { nextDate: candidate, daysLeft: diffDays(today, candidate) }
}

/** 计算即将到来的生日 / 纪念日（仅启用项，按剩余天数升序） */
export function getUpcomingCelebrations(
  records: readonly BirthdayRecord[],
  today: string,
  withinDays = 365,
): UpcomingCelebration[] {
  const result: UpcomingCelebration[] = []
  for (const record of records) {
    if (!record.enabled) {
      continue
    }
    const next = getNextOccurrence(record, today)
    if (!next || next.daysLeft > withinDays) {
      continue
    }
    result.push({ record, nextDate: next.nextDate, daysLeft: next.daysLeft })
  }
  return result.sort(
    (a, b) => a.daysLeft - b.daysLeft || a.record.title.localeCompare(b.record.title),
  )
}

/** 今日的生日 / 纪念日 */
export function getTodayCelebrations(
  records: readonly BirthdayRecord[],
  today: string,
): UpcomingCelebration[] {
  return getUpcomingCelebrations(records, today, 0)
}

/** 需要提前提醒的条目（`daysLeft` 等于 `remindDays` 且大于 0） */
export function getAdvanceCelebrationReminders(
  records: readonly BirthdayRecord[],
  today: string,
): UpcomingCelebration[] {
  return getUpcomingCelebrations(records, today, 60).filter(
    (item) =>
      item.daysLeft > 0 && item.record.remindDays > 0 && item.daysLeft === item.record.remindDays,
  )
}
