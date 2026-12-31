/** 状态衰减速度档位 */
export const DECAY_SPEEDS = ['slow', 'normal', 'fast'] as const

export type DecaySpeed = (typeof DECAY_SPEEDS)[number]

/** 衰减速度档位展示文案 */
export const DECAY_SPEED_LABELS: Record<DecaySpeed, string> = {
  slow: '慢',
  normal: '标准',
  fast: '快',
}

/** 吐槽强度档位（影响心情低落 / 吃不下 / 被连续投喂时的台词风格） */
export const TEASE_LEVELS = ['gentle', 'normal', 'sassy'] as const

export type TeaseLevel = (typeof TEASE_LEVELS)[number]

/** 吐槽强度展示文案 */
export const TEASE_LEVEL_LABELS: Record<TeaseLevel, string> = {
  gentle: '温和',
  normal: '正常',
  sassy: '毒舌',
}

/** 外观缩放 / 透明度的允许范围 */
export const APPEARANCE_LIMITS = {
  minScale: 0.8,
  maxScale: 1.5,
  minOpacity: 0.3,
  maxOpacity: 1,
} as const

/** 饱腹拒绝投喂阈值的允许范围 */
export const FULLNESS_LIMIT_RANGE = {
  min: 80,
  max: 95,
} as const

/** 默认外观设置 */
export const DEFAULT_APPEARANCE: AppearanceSettings = {
  scale: 1,
  opacity: 1,
}

/** 默认心情 / 喂养参数 */
export const DEFAULT_PET_TUNING: PetTuningSettings = {
  decaySpeed: 'normal',
  fullnessLimit: 90,
  teaseLevel: 'normal',
}

/** 基础设置（名称与称呼存于 pet_profile，开机启动存于 user_settings） */
export interface BasicSettings {
  /** 桌宠名称（1~12 个字符） */
  petName: string
  /** 主人称呼（1~12 个字符，台词里的 {owner}） */
  ownerName: string
  /** 是否开机启动（仅打包版本生效） */
  autoLaunch: boolean
}

/** 桌宠外观设置 */
export interface AppearanceSettings {
  /** 缩放比例，0.8 ~ 1.5 */
  scale: number
  /** 窗口不透明度，0.3 ~ 1 */
  opacity: number
}

/** 心情与喂养参数 */
export interface PetTuningSettings {
  /** 状态衰减速度档位 */
  decaySpeed: DecaySpeed
  /** 饱腹达到该值后拒绝继续投喂，80 ~ 95 */
  fullnessLimit: number
  /** 吐槽强度：温和 / 正常 / 毒舌 */
  teaseLevel: TeaseLevel
}

/** 配置中心一次性读取的全部设置 */
export interface SettingsSnapshot {
  basic: BasicSettings
  appearance: AppearanceSettings
  petTuning: PetTuningSettings
}
