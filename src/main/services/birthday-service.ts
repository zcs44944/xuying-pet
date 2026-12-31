import {
  getAdvanceCelebrationReminders,
  getTodayCelebrations,
  getUpcomingCelebrations,
  parseDateParts,
} from '@shared/domain/calendar'
import { localDateKey } from '@shared/domain/reminder'
import type { BirthdayRecord, UpcomingCelebration } from '@shared/types/calendar'
import type { AppDatabase } from './database/database'
import { BirthdaysRepository } from './database/repositories/birthdays.repository'

export interface BirthdayServiceOptions {
  clock?: () => number
}

/** 生日与纪念日服务（主进程）：读写记录 + 计算即将到来的日期 */
export class BirthdayService {
  private readonly repo: BirthdaysRepository
  private readonly clock: () => number

  constructor(db: AppDatabase, options: BirthdayServiceOptions = {}) {
    this.repo = new BirthdaysRepository(db)
    this.clock = options.clock ?? (() => Date.now())
  }

  /** 全部记录 */
  list(): BirthdayRecord[] {
    return this.repo.list()
  }

  /**
   * 整体替换保存记录。
   *
   * @throws 日期格式不合法时抛出异常（不修改数据）
   */
  replaceAll(records: readonly BirthdayRecord[]): BirthdayRecord[] {
    for (const record of records) {
      if (!parseDateParts(record.date)) {
        throw new Error(`日期格式不正确：${record.date}`)
      }
    }
    this.repo.replaceAll(records)
    return this.list()
  }

  /** 未来 withinDays 天内的生日 / 纪念日（按剩余天数升序） */
  getUpcoming(now = this.clock(), withinDays = 60): UpcomingCelebration[] {
    return getUpcomingCelebrations(this.repo.list(), localDateKey(new Date(now)), withinDays)
  }

  /** 今天的生日 / 纪念日 */
  getToday(now = this.clock()): UpcomingCelebration[] {
    return getTodayCelebrations(this.repo.list(), localDateKey(new Date(now)))
  }

  /** 需要提前提醒的条目（今天正好等于 remindDays 的前几天） */
  getAdvanceReminders(now = this.clock()): UpcomingCelebration[] {
    return getAdvanceCelebrationReminders(this.repo.list(), localDateKey(new Date(now)))
  }
}
