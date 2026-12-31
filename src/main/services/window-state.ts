import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { app } from 'electron'
import { petWindowStateFileSchema, type PetWindowStateFile } from '@shared/schemas'

const DEFAULT_STATE: PetWindowStateFile = {
  x: null,
  y: null,
  alwaysOnTop: true,
}

let cache: PetWindowStateFile | null = null

/** 窗口状态文件路径（位于用户数据目录） */
function getStateFilePath(): string {
  return join(app.getPath('userData'), 'pet-window-state.json')
}

/**
 * 读取桌宠窗口持久化状态。
 * 文件不存在或内容非法时回退为默认值，不抛出异常。
 */
export function readPetWindowState(): PetWindowStateFile {
  if (cache) {
    return cache
  }
  try {
    const raw = readFileSync(getStateFilePath(), 'utf-8')
    const json: unknown = JSON.parse(raw)
    const parsed = petWindowStateFileSchema.safeParse(json)
    cache = parsed.success ? parsed.data : { ...DEFAULT_STATE }
  } catch {
    cache = { ...DEFAULT_STATE }
  }
  return cache
}

/**
 * 合并并持久化窗口状态。
 *
 * @param patch 需要更新的字段
 * @returns 更新后的完整状态
 */
export function patchPetWindowState(patch: Partial<PetWindowStateFile>): PetWindowStateFile {
  const next: PetWindowStateFile = { ...readPetWindowState(), ...patch }
  cache = next
  try {
    const filePath = getStateFilePath()
    mkdirSync(dirname(filePath), { recursive: true })
    writeFileSync(filePath, JSON.stringify(next, null, 2), 'utf-8')
  } catch (error) {
    console.error('[window-state] 保存窗口状态失败', error)
  }
  return next
}
