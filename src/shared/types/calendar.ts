/** 生日 / 纪念日归属 */
export const BIRTHDAY_WHO = ['pet', 'owner', 'custom'] as const

export type BirthdayWho = (typeof BIRTHDAY_WHO)[number]

/** 生日 / 纪念日记录（存于 birthdays 表） */
export interface BirthdayRecord {
  id: string
  who: BirthdayWho
  title: string
  /** YYYY-MM-DD */
  date: string
  repeatYearly: boolean
  /** 提前几天提醒（0 表示当天才提醒） */
  remindDays: number
  enabled: boolean
}

/** 即将到来的生日 / 纪念日 */
export interface UpcomingCelebration {
  record: BirthdayRecord
  /** 下一次发生日期 YYYY-MM-DD */
  nextDate: string
  /** 距离今天还有几天（0 表示今天） */
  daysLeft: number
}

/** 节日类型 */
export const FESTIVAL_KINDS = ['solar', 'lunar', 'solar-term'] as const

export type FestivalKind = (typeof FESTIVAL_KINDS)[number]

/** 节日 / 节气展示项（含自定义文案） */
export interface FestivalOccurrence {
  /** 稳定 id，如 solar:元旦节 / lunar:春节 / term:立春（自定义文案按此 id 存储） */
  id: string
  name: string
  kind: FestivalKind
  /** YYYY-MM-DD */
  date: string
  /** 距今天数（0 = 今天） */
  daysLeft: number
  /** 默认提醒文案 */
  defaultText: string
  /** 用户自定义文案；null 表示未覆盖 */
  customText: string | null
}
