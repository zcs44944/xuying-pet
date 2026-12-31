import type { AppInfo } from '../types/app'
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
}
