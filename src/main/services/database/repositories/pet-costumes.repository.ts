import type { CostumeCategory, CostumeRecord, Season } from '@shared/types/costume'
import type { AppDatabase } from '../database'

interface CostumeRow {
  id: string
  name: string
  category: string
  season: string | null
  unlocked: number
  favorite: number
  wear_count: number
  last_worn_at: number | null
  sort_order: number
}

const COSTUME_COLUMNS =
  'id, name, category, season, unlocked, favorite, wear_count, last_worn_at, sort_order'

function mapRow(row: CostumeRow): CostumeRecord {
  return {
    id: row.id,
    name: row.name,
    // 字段取值受表级 CHECK 约束，这里直接按领域类型收窄
    category: row.category as CostumeCategory,
    season: row.season as Season | null,
    unlocked: row.unlocked === 1,
    favorite: row.favorite === 1,
    wearCount: row.wear_count,
    lastWornAt: row.last_worn_at,
    sortOrder: row.sort_order,
  }
}

/** pet_costumes 表访问：服装定义、解锁 / 收藏状态与穿着统计 */
export class PetCostumesRepository {
  private readonly db: AppDatabase

  constructor(db: AppDatabase) {
    this.db = db
  }

  /** 列出全部服装（按 sort_order、id 排序） */
  list(): CostumeRecord[] {
    const rows = this.db.all<CostumeRow>(
      `SELECT ${COSTUME_COLUMNS} FROM pet_costumes ORDER BY sort_order ASC, id ASC`,
    )
    return rows.map(mapRow)
  }

  /** 按 id 查询服装 */
  get(costumeId: string): CostumeRecord | null {
    const row = this.db.get<CostumeRow>(
      `SELECT ${COSTUME_COLUMNS} FROM pet_costumes WHERE id = ?`,
      [costumeId],
    )
    return row ? mapRow(row) : null
  }

  /** 设置收藏状态并返回最新记录 */
  setFavorite(costumeId: string, favorite: boolean, now: number): CostumeRecord | null {
    this.db.run('UPDATE pet_costumes SET favorite = ?, updated_at = ? WHERE id = ?', [
      favorite ? 1 : 0,
      now,
      costumeId,
    ])
    return this.get(costumeId)
  }

  /** 记录一次穿着：次数 +1 并刷新最近穿着时间 */
  markWorn(costumeId: string, now: number): void {
    this.db.run(
      `UPDATE pet_costumes
       SET wear_count = wear_count + 1, last_worn_at = ?, updated_at = ?
       WHERE id = ?`,
      [now, now, costumeId],
    )
  }
}
