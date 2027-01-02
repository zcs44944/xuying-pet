/** 角色动作名（与 manifest.json 的 actions 键一致） */
export const ACTION_NAMES = [
  'idle',
  'sit',
  'peek',
  'sad',
  'wave',
  'happy',
  'music',
  'gift',
  'hug',
  'angry',
  'sleep',
  'eat',
  'drink',
  'surprised',
  'keyboard',
  'keyboard_fast',
  'mouse_move',
  'mouse_click',
  'stretch',
  'held',
  'walk',
  'coquetry',
  'pouty',
  'blink',
  'talk',
  'giggle',
] as const

export type ActionName = (typeof ACTION_NAMES)[number]

/** 程序化动效名（单帧立绘叠加的 CSS 动效） */
export const EFFECT_NAMES = [
  'breathe',
  'bounce',
  'sway',
  'shake',
  'nod',
  'float',
  'type',
  'type-fast',
  'lean',
  'stretch',
  'none',
] as const

export type EffectName = (typeof EFFECT_NAMES)[number]

/** 单个动作的播放定义 */
export interface ActionDefinition {
  /** 序列帧相对路径（相对角色目录）；缺省时按 `perCostume` 或当前服装立绘解析 */
  frames?: string[]
  /**
   * 是否按服装取专属姿态：true 时优先使用 `actions/<action>/<costume>.png`，
   * 该服装没有对应姿态时回退到当前服装立绘并叠加程序化动效
   */
  perCostume?: boolean
  /**
   * 已生成「按服装序列帧」的服装列表：这些服装使用
   * `actions/<action>/<costume>/001..N.png` 的多帧序列播放（换装只换衣服的
   * 标准动作帧架构：所有服装共用同一套动作设计，逐服装重绘同姿势帧）
   */
  perCostumeFrames?: string[]
  /** 按服装序列帧的帧数（与 perCostumeFrames 配套） */
  perCostumeFrameCount?: number
  /** 帧率，默认 8 */
  fps?: number
  /** 是否循环；缺省时基态动作（idle）为 true，其他为 false */
  loop?: boolean
  /** 优先级 0~9，越大越优先 */
  priority?: number
  /** 程序化动效周期 / 一次性动作持续时间（毫秒） */
  durationMs?: number
  /** 程序化动效名 */
  effect?: EffectName
}

/** 服装定义 */
export interface CostumeDefinition {
  name: string
  image: string
}

/** 角色资源清单（manifest.json） */
export interface CharacterManifest {
  schemaVersion: 1
  id: string
  name: string
  version: string
  author?: string
  description?: string
  preview?: string
  defaultCostume: string
  actions: Record<string, ActionDefinition>
  costumes: Record<string, CostumeDefinition>
}
