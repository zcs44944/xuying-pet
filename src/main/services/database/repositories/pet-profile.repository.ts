import type { PetProfile } from '@shared/types/pet'
import type { AppDatabase } from '../database'

interface ProfileRow {
  pet_id: string
  name: string
  owner_name: string
  birthday: string | null
  current_costume: string
  created_at: number
  updated_at: number
}

/** pet_profile 表访问（单行，id 恒为 1） */
export class PetProfileRepository {
  private readonly db: AppDatabase

  constructor(db: AppDatabase) {
    this.db = db
  }

  /** 读取桌宠资料 */
  get(): PetProfile {
    const row = this.db.get<ProfileRow>(
      `SELECT pet_id, name, owner_name, birthday, current_costume, created_at, updated_at
       FROM pet_profile WHERE id = 1`,
    )
    if (!row) {
      throw new Error('pet_profile 缺少默认记录')
    }
    return {
      id: row.pet_id,
      name: row.name,
      ownerName: row.owner_name,
      birthday: row.birthday,
      currentCostume: row.current_costume,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }

  /** 更新当前服装并返回最新资料 */
  updateCostume(costumeId: string, now: number): PetProfile {
    this.db.run('UPDATE pet_profile SET current_costume = ?, updated_at = ? WHERE id = 1', [
      costumeId,
      now,
    ])
    return this.get()
  }
}
