import type { AppInfo } from '../types/app'

/**
 * preload 通过 contextBridge 暴露给渲染进程的 API。
 * 渲染进程只能通过 `window.xuying` 访问主进程能力。
 */
export interface XuyingApi {
  /** 获取应用基础信息 */
  getAppInfo: () => Promise<AppInfo>
}
