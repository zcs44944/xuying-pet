import type { CustomReminder } from '@shared/types/reminder'
import type { AppDatabase } from '../database'

interface ReminderRow {
  id: string
  title: string
  time_of_day: string
  enabled: number
}

/** reminders 表访问：自定义每日提醒（kind = 'daily'） */
export class RemindersRepository {
  private readonly db: AppDatabase

  constructor(db: AppDatabase) {
    this.db = db
  }

  listCustom(): CustomReminder[] {
    const rows = this.db.all<ReminderRow>(
      `SELECT id, title, time_of_day, enabled FROM reminders
       WHERE kind = 'daily' ORDER BY time_of_day ASC, title ASC`,
    )
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      time: row.time_of_day,
      enabled: row.enabled === 1,
    }))
  }

  replaceCustom(list: readonly CustomReminder[], now: number): void {
    this.db.transaction(() => {
      this.db.run("DELETE FROM reminders WHERE kind = 'daily'")
      for (const reminder of list) {
        this.db.run(
          `INSERT INTO reminders (id, kind, title, time_of_day, enabled, created_at)
           VALUES (?, 'daily', ?, ?, ?, ?)`,
          [reminder.id, reminder.title, reminder.time, reminder.enabled ? 1 : 0, now],
        )
      }
    })
  }
}
