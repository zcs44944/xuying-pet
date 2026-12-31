import type { BirthdayRecord, BirthdayWho } from '@shared/types/calendar'
import type { AppDatabase } from '../database'

interface BirthdayRow {
  id: string
  who: string
  title: string
  date: string
  repeat_yearly: number
  remind_days: number
  enabled: number
}

/** birthdays 表访问：生日与纪念日列表（整体替换保存） */
export class BirthdaysRepository {
  private readonly db: AppDatabase

  constructor(db: AppDatabase) {
    this.db = db
  }

  list(): BirthdayRecord[] {
    const rows = this.db.all<BirthdayRow>(
      `SELECT id, who, title, date, repeat_yearly, remind_days, enabled
       FROM birthdays ORDER BY date ASC, title ASC`,
    )
    return rows.map((row) => ({
      id: row.id,
      who: row.who as BirthdayWho,
      title: row.title,
      date: row.date,
      repeatYearly: row.repeat_yearly === 1,
      remindDays: row.remind_days,
      enabled: row.enabled === 1,
    }))
  }

  replaceAll(records: readonly BirthdayRecord[]): void {
    this.db.transaction(() => {
      this.db.run('DELETE FROM birthdays')
      for (const record of records) {
        this.db.run(
          `INSERT INTO birthdays (id, who, title, date, repeat_yearly, remind_days, enabled)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            record.id,
            record.who,
            record.title,
            record.date,
            record.repeatYearly ? 1 : 0,
            record.remindDays,
            record.enabled ? 1 : 0,
          ],
        )
      }
    })
  }
}
