import type { AppDatabase } from '../database'

interface CopyRow {
  festival_id: string
  copy_text: string
}

/** festival_copy 表访问：节日 / 节气自定义文案 */
export class FestivalCopyRepository {
  private readonly db: AppDatabase

  constructor(db: AppDatabase) {
    this.db = db
  }

  /** 读取全部自定义文案（festivalId -> text） */
  getAll(): Record<string, string> {
    const rows = this.db.all<CopyRow>('SELECT festival_id, copy_text FROM festival_copy')
    const result: Record<string, string> = {}
    for (const row of rows) {
      result[row.festival_id] = row.copy_text
    }
    return result
  }

  /** 保存自定义文案；text 为空 / null 时删除覆盖，恢复默认文案 */
  setCopy(festivalId: string, text: string | null, now: number): void {
    const trimmed = text?.trim() ?? ''
    if (trimmed.length === 0) {
      this.db.run('DELETE FROM festival_copy WHERE festival_id = ?', [festivalId])
      return
    }
    this.db.run(
      `INSERT INTO festival_copy (festival_id, copy_text, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(festival_id) DO UPDATE SET copy_text = excluded.copy_text, updated_at = excluded.updated_at`,
      [festivalId, trimmed, now],
    )
  }
}
