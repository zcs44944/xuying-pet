import { buildWardrobeSnapshot, pickRandomCostume } from '@shared/domain/costume'
import type { WardrobeSnapshot } from '@shared/types/costume'
import { PET_EVENT_TYPES } from '@shared/types/pet'
import type { AppDatabase } from './database/database'
import { PetCostumesRepository } from './database/repositories/pet-costumes.repository'
import { PetEventsRepository } from './database/repositories/pet-events.repository'
import { PetProfileRepository } from './database/repositories/pet-profile.repository'

export interface CostumeServiceOptions {
  /** 时钟注入（便于测试） */
  clock?: () => number
}

/**
 * 服装服务（主进程）：衣柜快照、穿上并持久化、收藏、随机换装、本季推荐。
 * 服装定义与解锁 / 收藏 / 穿着统计存储在 `pet_costumes`，当前穿着记录在 `pet_profile.current_costume`。
 */
export class CostumeService {
  private readonly db: AppDatabase
  private readonly profileRepo: PetProfileRepository
  private readonly costumesRepo: PetCostumesRepository
  private readonly eventsRepo: PetEventsRepository
  private readonly clock: () => number

  constructor(db: AppDatabase, options: CostumeServiceOptions = {}) {
    this.db = db
    this.profileRepo = new PetProfileRepository(db)
    this.costumesRepo = new PetCostumesRepository(db)
    this.eventsRepo = new PetEventsRepository(db)
    this.clock = options.clock ?? (() => Date.now())
  }

  /** 读取衣柜快照：全部服装、当前穿着、当前季节与本季推荐 */
  getWardrobe(): WardrobeSnapshot {
    const now = this.clock()
    const costumes = this.costumesRepo.list()
    const profile = this.profileRepo.get()
    const currentCostumeId = costumes.some((costume) => costume.id === profile.currentCostume)
      ? profile.currentCostume
      : (costumes[0]?.id ?? profile.currentCostume)
    return buildWardrobeSnapshot(costumes, currentCostumeId, new Date(now))
  }

  /**
   * 穿上指定服装并持久化（记录穿着次数与事件流水）。
   *
   * @throws 服装不存在或未解锁时抛出异常
   */
  equip(costumeId: string): WardrobeSnapshot {
    const costume = this.costumesRepo.get(costumeId)
    if (!costume) {
      throw new Error(`未知的服装: ${costumeId}`)
    }
    if (!costume.unlocked) {
      throw new Error(`服装尚未解锁: ${costumeId}`)
    }
    const now = this.clock()
    this.db.transaction(() => {
      this.profileRepo.updateCostume(costumeId, now)
      this.costumesRepo.markWorn(costumeId, now)
      this.eventsRepo.append(PET_EVENT_TYPES.costumeChanged, { costumeId }, now)
    })
    return this.getWardrobe()
  }

  /**
   * 切换收藏状态。
   *
   * @throws 服装不存在时抛出异常
   */
  toggleFavorite(costumeId: string): WardrobeSnapshot {
    const costume = this.costumesRepo.get(costumeId)
    if (!costume) {
      throw new Error(`未知的服装: ${costumeId}`)
    }
    this.costumesRepo.setFavorite(costumeId, !costume.favorite, this.clock())
    return this.getWardrobe()
  }

  /** 随机换装：从已解锁服装中随机挑选一套与当前不同的并穿上 */
  randomize(): WardrobeSnapshot {
    const wardrobe = this.getWardrobe()
    const unlockedIds = wardrobe.costumes
      .filter((costume) => costume.unlocked)
      .map((costume) => costume.id)
    const nextId = pickRandomCostume(unlockedIds, wardrobe.currentCostumeId)
    if (!nextId) {
      return wardrobe
    }
    return this.equip(nextId)
  }
}
