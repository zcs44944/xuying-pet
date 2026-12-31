import type { FeedItemType } from '@shared/types/pet'
import type { AppDatabase } from '../database'

interface InventoryRow {
  times_used: number
  last_used_at: number | null
}

/** pet_inventory 表访问：投喂统计（物品默认无限量，count = -1） */
export class PetInventoryRepository {
  private readonly db: AppDatabase

  constructor(db: AppDatabase) {
    this.db = db
  }

  /** 记录一次使用：首次插入、之后累加次数并刷新最近使用时间 */
  recordUsage(itemId: string, itemType: FeedItemType, now: number): void {
    this.db.run(
      `INSERT INTO pet_inventory (item_id, item_type, count, times_used, last_used_at)
       VALUES (?, ?, -1, 1, ?)
       ON CONFLICT(item_id) DO UPDATE SET
         times_used = times_used + 1,
         last_used_at = excluded.last_used_at`,
      [itemId, itemType, now],
    )
  }

  /** 查询某物品的历史使用次数 */
  getTimesUsed(itemId: string): number {
    const row = this.db.get<InventoryRow>(
      'SELECT times_used, last_used_at FROM pet_inventory WHERE item_id = ?',
      [itemId],
    )
    return row?.times_used ?? 0
  }
}
