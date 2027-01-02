import { z } from 'zod'
import { FEED_ITEM_IDS } from './data/feed-items'
import { BONGO_KEYS, BONGO_SENSITIVITIES, DEFAULT_BONGO_KEYS } from './types/bongocat'
import { BIRTHDAY_WHO } from './types/calendar'
import { CONFIG_SCHEMA_VERSION } from './types/data'
import { EFFECT_NAMES } from './types/character'
import {
  APPEARANCE_LIMITS,
  DECAY_SPEEDS,
  FULLNESS_LIMIT_RANGE,
  TEASE_LEVELS,
} from './types/settings'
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
        perCostume: z.boolean().optional(),
        /** 已生成按服装序列帧目录的服装列表（标准动作帧架构） */
        perCostumeFrames: z.array(z.string()).optional(),
        /** 按服装序列帧的帧数（与 perCostumeFrames 配套） */
        perCostumeFrameCount: z.number().int().positive().max(64).optional(),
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

/** 拖动结束提交（可要求贴边吸附） */
export const endPetWindowDragSchema = z.object({
  snap: z.boolean().default(false),
})

/** 置顶开关 */
export const alwaysOnTopSchema = z.boolean()

/** 桌宠窗口鼠标穿透开关 */
export const petMouseThroughSchema = z.boolean()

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
  // 旧版导出文件没有该字段，缺省按"正常"处理
  teaseLevel: z.enum(TEASE_LEVELS).default('normal'),
})

/** BongoCat 键鼠跟随设置 */
export const bongoCatSettingsSchema = z.object({
  enabled: z.boolean(),
  keyboard: z.boolean(),
  mouse: z.boolean(),
  sensitivity: z.enum(BONGO_SENSITIVITIES),
  privacyAcknowledged: z.boolean(),
  // 旧版导出文件没有该字段，缺省显示默认的 W A S D
  keys: z
    .array(z.enum(BONGO_KEYS))
    .min(1)
    .max(BONGO_KEYS.length)
    .refine((keys) => new Set(keys).size === keys.length, '按键不能重复')
    .default([...DEFAULT_BONGO_KEYS]),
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

/** HH:mm 时间格式 */
const timeStringSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, '时间格式应为 HH:mm')

/** 天气设置请求 */
export const weatherSettingsSchema = z.object({
  enabled: z.boolean(),
  city: z.string().trim().max(24, '城市名称最多 24 个字符'),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  alerts: z.object({
    rain: z.boolean(),
    temperature: z.boolean(),
    wind: z.boolean(),
    snow: z.boolean(),
  }),
})

/** 设置天气城市请求 */
export const weatherCitySchema = z.object({
  city: z.string().trim().min(1, '请填写城市名称').max(24, '城市名称最多 24 个字符'),
})

/** 提醒设置请求 */
export const reminderSettingsSchema = z.object({
  hourlyChime: z.boolean(),
  hourlyStart: z.number().int().min(0).max(23),
  hourlyEnd: z.number().int().min(0).max(23),
  sitEnabled: z.boolean(),
  sitIntervalMin: z.number().int().min(15).max(180),
  sleepEnabled: z.boolean(),
  sleepTime: timeStringSchema,
  dndEnabled: z.boolean(),
  dndStart: timeStringSchema,
  dndEnd: timeStringSchema,
  festivalEnabled: z.boolean(),
  birthdayEnabled: z.boolean(),
})

/** 自定义提醒列表 */
export const customRemindersSchema = z
  .array(
    z.object({
      id: z.string().min(1).max(40),
      title: z.string().trim().min(1, '提醒内容不能为空').max(40, '提醒内容最多 40 个字'),
      time: timeStringSchema,
      enabled: z.boolean(),
    }),
  )
  .max(20, '自定义提醒最多 20 条')

/** 生日 / 纪念日列表 */
export const birthdayRecordsSchema = z
  .array(
    z.object({
      id: z.string().min(1).max(40),
      who: z.enum(BIRTHDAY_WHO),
      title: z.string().trim().min(1, '名称不能为空').max(20, '名称最多 20 个字'),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式应为 YYYY-MM-DD'),
      repeatYearly: z.boolean(),
      remindDays: z.number().int().min(0).max(14),
      enabled: z.boolean(),
    }),
  )
  .max(30, '生日与纪念日最多 30 条')

/** 节日自定义文案请求 */
export const festivalCopySchema = z.object({
  id: z.string().min(1).max(60),
  text: z.string().trim().max(120, '文案最多 120 个字').nullable(),
})

/** 随机事件完成上报 */
export const randomEventActivitySchema = z.object({
  kind: z.enum(['feed', 'costume', 'chat']),
  itemId: z.string().min(1).max(40).optional(),
})
