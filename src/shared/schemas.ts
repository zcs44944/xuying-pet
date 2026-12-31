import { z } from 'zod'
import { FEED_ITEM_IDS } from './data/feed-items'
import { EFFECT_NAMES } from './types/character'
import { TRAY_STATES } from './types/tray'

/** 角色清单校验（manifest.json） */
export const characterManifestSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().regex(/^[a-z0-9-]{2,32}$/, 'id 只允许小写字母、数字和连字符，长度 2~32'),
  name: z.string().min(1).max(24),
  version: z.string().min(1),
  author: z.string().optional(),
  description: z.string().optional(),
  preview: z.string().optional(),
  defaultCostume: z.string().min(1),
  actions: z
    .record(
      z.string(),
      z.object({
        frames: z.array(z.string()).optional(),
        fps: z.number().positive().max(60).optional(),
        loop: z.boolean().optional(),
        priority: z.number().int().min(0).max(9).optional(),
        durationMs: z.number().positive().max(600_000).optional(),
        effect: z.enum(EFFECT_NAMES).optional(),
      }),
    )
    .refine((actions) => 'idle' in actions, 'actions 必须包含 idle'),
  costumes: z.record(z.string(), z.object({ name: z.string(), image: z.string() })),
})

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

/** 投喂请求 */
export const feedRequestSchema = z.object({
  itemId: z.enum(FEED_ITEM_IDS),
})

/** 服装操作请求（穿上 / 收藏切换） */
export const costumeRequestSchema = z.object({
  costumeId: z.string().min(1).max(32),
})
