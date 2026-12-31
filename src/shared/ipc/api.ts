import type { FeedItemId } from '../data/feed-items'
import type { AppInfo } from '../types/app'
import type { FeedOutcome, PetProfile, PetSnapshot } from '../types/pet'
import type { PetPosition, PetWindowState } from '../types/pet-window'
import type { TrayState } from '../types/tray'

/**
 * preload 通过 contextBridge 暴露给渲染进程的 API。
 * 渲染进程只能通过 `window.xuying` 访问主进程能力。
 */
export interface XuyingApi {
  /** 获取应用基础信息 */
  getAppInfo: () => Promise<AppInfo>

  /** 桌宠窗口相关能力 */
  petWindow: {
    /** 读取窗口当前状态 */
    getState: () => Promise<PetWindowState>
    /** 拖动过程中实时移动窗口（高频调用，无返回值） */
    move: (x: number, y: number) => void
    /** 拖动结束：提交位置（可贴边吸附）并持久化，返回最终位置 */
    commitPosition: (x: number, y: number, snap?: boolean) => Promise<PetPosition>
    /** 设置是否置顶，返回设置后的值 */
    setAlwaysOnTop: (value: boolean) => Promise<boolean>
  }

  /** 系统托盘相关能力 */
  tray: {
    /** 切换托盘图标状态（后续由心情引擎 / 作息模块驱动） */
    setState: (state: TrayState) => Promise<TrayState>
  }

  /** 桌宠状态与互动（主进程为状态唯一来源，数据落 SQLite） */
  pet: {
    /** 读取状态快照（顺带结算到当前时间的衰减） */
    getSnapshot: () => Promise<PetSnapshot>
    /** 投喂一次食物或饮品，返回反馈与最新状态 */
    feed: (itemId: FeedItemId) => Promise<FeedOutcome>
    /** 点击互动：恢复少量心情（带冷却） */
    interact: () => Promise<PetSnapshot>
    /** 切换并持久化当前服装 */
    setCostume: (costumeId: string) => Promise<PetProfile>
  }
}
