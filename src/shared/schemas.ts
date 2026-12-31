import { z } from 'zod'
import { TRAY_STATES } from './types/tray'

/** 托盘图标状态 */
export const trayStateSchema = z.enum(TRAY_STATES)

/** 窗口坐标 */
export const petPositionSchema = z.object({
  x: z.number(),
  y: z.number(),
})

/** 拖动过程中的实时位置上报 */
export const movePetWindowSchema = petPositionSchema

/** 拖动结束后的位置提交（可要求贴边吸附） */
export const commitPetPositionSchema = z.object({
  x: z.number(),
  y: z.number(),
  snap: z.boolean().default(false),
})

/** 置顶开关 */
export const alwaysOnTopSchema = z.boolean()

/** 持久化到磁盘的窗口状态文件 */
export const petWindowStateFileSchema = z.object({
  x: z.number().nullable().default(null),
  y: z.number().nullable().default(null),
  alwaysOnTop: z.boolean().default(true),
})

export type PetWindowStateFile = z.infer<typeof petWindowStateFileSchema>
