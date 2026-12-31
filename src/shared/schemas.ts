import { z } from 'zod'
import { FEED_ITEM_IDS } from './data/feed-items'
import { BONGO_SENSITIVITIES } from './types/bongocat'
import { CONFIG_SCHEMA_VERSION } from './types/data'
import { EFFECT_NAMES } from './types/character'
import { APPEARANCE_LIMITS, DECAY_SPEEDS, FULLNESS_LIMIT_RANGE } from './types/settings'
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

/** 基础设置请求 */
export const basicSettingsSchema = z.object({
  petName: z.string().trim().min(1, '桌宠名称不能为空').max(12, '桌宠名称最多 12 个字符'),
  ownerName: z.string().trim().min(1, '主人称呼不能为空').max(12, '主人称呼最多 12 个字符'),
  autoLaunch: z.boolean(),
})

/** 外观设置请求 */
export const appearanceSettingsSchema = z.object({
  scale: z.number().min(APPEARANCE_LIMITS.minScale).max(APPEARANCE_LIMITS.maxScale),
  opacity: z.number().min(APPEARANCE_LIMITS.minOpacity).max(APPEARANCE_LIMITS.maxOpacity),
})

/** 心情 / 喂养参数请求 */
export const petTuningSchema = z.object({
  decaySpeed: z.enum(DECAY_SPEEDS),
  fullnessLimit: z.number().int().min(FULLNESS_LIMIT_RANGE.min).max(FULLNESS_LIMIT_RANGE.max),
})

/** BongoCat 键鼠跟随设置 */
export const bongoCatSettingsSchema = z.object({
  enabled: z.boolean(),
  keyboard: z.boolean(),
  mouse: z.boolean(),
  sensitivity: z.enum(BONGO_SENSITIVITIES),
  privacyAcknowledged: z.boolean(),
})

/** 外部链接（仅允许打开项目 GitHub 地址） */
export const externalUrlSchema = z
  .string()
  .url()
  .refine((value) => value.startsWith('https://github.com/zcs44944/'), '仅允许打开项目 GitHub 链接')

/** 配置导出文件校验（导入时使用） */
export const configExportSchema = z.object({
  schemaVersion: z.literal(CONFIG_SCHEMA_VERSION),
  app: z.literal('xuying-pet'),
  exportedAt: z.number(),
  settings: z.object({
    basic: basicSettingsSchema,
    appearance: appearanceSettingsSchema,
    petTuning: petTuningSchema,
  }),
  costumes: z.object({
    currentCostumeId: z.string().min(1).max(32),
    favorites: z.array(z.string().min(1).max(32)).max(64),
  }),
  // 旧版导出文件可能不包含该字段
  bongoCat: bongoCatSettingsSchema.optional(),
})

/** 恢复备份请求（仅允许备份文件名，禁止路径分隔符） */
export const restoreBackupSchema = z.object({
  fileName: z.string().regex(/^xuying-pet-\d{8}-\d{6}\.db$/, '无效的备份文件名'),
})
