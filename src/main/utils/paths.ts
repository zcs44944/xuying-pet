import { join } from 'node:path'
import { app } from 'electron'

/**
 * 解析打包资源路径。
 * 开发环境从项目根目录 `resources/` 读取；打包后从 `process.resourcesPath` 读取。
 *
 * @param fileName 资源文件名，如 `tray.png`
 */
export function getResourcePath(fileName: string): string {
  return app.isPackaged
    ? join(process.resourcesPath, fileName)
    : join(app.getAppPath(), 'resources', fileName)
}
