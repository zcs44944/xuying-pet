import type { PetStatus } from '@shared/types/pet'
import type { AppDatabase } from '../database'

interface StatusRow {
  mood: number
  energy: number
  fullness: number
  last_tick_at: number
  updated_at: number
}

/** pet_status 表访问（单行，id 恒为 1） */
export class PetStatusRepository {
  private readonly db: AppDatabase

  constructor(db: AppDatabase) {
    this.db = db
  }

  /** 读取状态 */
  get(): PetStatus {
    const row = this.db.get<StatusRow>(
      'SELECT mood, energy, fullness, last_tick_at, updated_at FROM pet_status WHERE id = 1',
    )
    if (!row) {
      throw new Error('pet_status 缺少默认记录')
    }
    return {
      mood: row.mood,
      energy: row.energy,
      fullness: row.fullness,
      lastTickAt: row.last_tick_at,
      updatedAt: row.updated_at,
    }
  }

  /** 保存状态 */
  save(status: PetStatus): void {
    this.db.run(
      `UPDATE pet_status
       SET mood = ?, energy = ?, fullness = ?, last_tick_at = ?, updated_at = ?
       WHERE id = 1`,
      [status.mood, status.energy, status.fullness, status.lastTickAt, status.updatedAt],
    )
  }
}
