/** 应用基础信息（主进程返回给渲染进程） */
export interface AppInfo {
  /** 应用中文名 */
  name: string
  /** 应用英文名 */
  nameEn: string
  /** 应用版本号 */
  version: string
  /** 运行平台，如 win32 / darwin / linux */
  platform: string
  /** Electron 版本 */
  electronVersion: string
  /** Chromium 版本 */
  chromeVersion: string
  /** Node.js 版本 */
  nodeVersion: string
}
