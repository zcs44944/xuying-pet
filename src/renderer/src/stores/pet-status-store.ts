import { create } from 'zustand'
import type { FeedItemId } from '@shared/data/feed-items'
import type { FeedOutcome, PetSnapshot } from '@shared/types/pet'

interface PetStatusState {
  /** 最近一次从主进程读取到的状态快照；null 表示尚未加载 */
  snapshot: PetSnapshot | null
  /** 是否已完成首次加载 */
  hydrated: boolean
  /** 首次加载状态快照 */
  hydrate: () => Promise<void>
  /** 重新读取状态快照（定时刷新用） */
  refresh: () => Promise<void>
  /** 投喂一次，返回主进程的反馈结果 */
  feed: (itemId: FeedItemId) => Promise<FeedOutcome>
  /** 点击互动（恢复少量心情，主进程带冷却） */
  interact: () => Promise<void>
  /** 切换并持久化当前服装 */
  changeCostume: (costumeId: string) => Promise<void>
}

/**
 * 桌宠状态（心情 / 精力 / 饱腹）的渲染层镜像。
 * 状态唯一来源在主进程（SQLite），这里只缓存快照并转发操作。
 */
export const usePetStatusStore = create<PetStatusState>((set, get) => ({
  snapshot: null,
  hydrated: false,
  hydrate: async () => {
    const snapshot = await window.xuying.pet.getSnapshot()
    set({ snapshot, hydrated: true })
  },
  refresh: async () => {
    const snapshot = await window.xuying.pet.getSnapshot()
    set({ snapshot })
  },
  feed: async (itemId) => {
    const outcome = await window.xuying.pet.feed(itemId)
    const current = get().snapshot
    if (current) {
      set({
        snapshot: { ...current, status: outcome.status, moodLevel: outcome.moodLevel },
      })
    }
    return outcome
  },
  interact: async () => {
    const snapshot = await window.xuying.pet.interact()
    set({ snapshot })
  },
  changeCostume: async (costumeId) => {
    const wardrobe = await window.xuying.costume.equip(costumeId)
    const current = get().snapshot
    if (current) {
      set({
        snapshot: {
          ...current,
          profile: { ...current.profile, currentCostume: wardrobe.currentCostumeId },
        },
      })
    }
  },
}))
