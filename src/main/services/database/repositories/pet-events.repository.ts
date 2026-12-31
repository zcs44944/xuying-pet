import type { AppDatabase } from '../database'

interface CountRow {
  total: number
}
interface EventRow {
  id: number
  type: string
  payload: string
  created_at: number
}

/** 事件流水记录 */
export interface PetEventRecord {
  id: number
  type: string
  payload: Record<string, unknown>
  createdAt: number
}

/** pet_events 表访问（仅追加） */
export class PetEventsRepository {
  private readonly db: AppDatabase

  constructor(db: AppDatabase) {
    this.db = db
  }

  /** 追加一条事件 */
  append(type: string, payload: Record<string, unknown>, now: number): void {
    this.db.run('INSERT INTO pet_events (type, payload, created_at) VALUES (?, ?, ?)', [
      type,
      JSON.stringify(payload),
      now,
    ])
  }

  /** 统计某类事件在指定时间（含）之后出现的次数 */
  countSince(type: string, sinceMs: number): number {
    const row = this.db.get<CountRow>(
      'SELECT COUNT(*) AS total FROM pet_events WHERE type = ? AND created_at >= ?',
      [type, sinceMs],
    )
    return row?.total ?? 0
  }

  /** 读取最近的事件（按时间倒序） */
  listRecent(limit: number): PetEventRecord[] {
    const rows = this.db.all<EventRow>(
      'SELECT id, type, payload, created_at FROM pet_events ORDER BY id DESC LIMIT ?',
      [limit],
    )
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      payload: safeParsePayload(row.payload),
      createdAt: row.created_at,
    }))
  }
}

function safeParsePayload(raw: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}
