/** BongoCat 灵敏度档位 */
export const BONGO_SENSITIVITIES = ['low', 'normal', 'high'] as const

export type BongoSensitivity = (typeof BONGO_SENSITIVITIES)[number]

/** 灵敏度展示文案 */
export const BONGO_SENSITIVITY_LABELS: Record<BongoSensitivity, string> = {
  low: '低',
  normal: '标准',
  high: '高',
}

/** 可显示的键盘按键池：也是桌面键帽的排列顺序（最多 Q W E R A S D F 八个键） */
export const BONGO_KEYS = ['q', 'w', 'e', 'r', 'a', 's', 'd', 'f'] as const

export type BongoKeyName = (typeof BONGO_KEYS)[number]

/** 默认显示的四个键（W A S D） */
export const DEFAULT_BONGO_KEYS: readonly BongoKeyName[] = ['w', 'a', 's', 'd']

/** BongoCat 键鼠跟随设置（默认关闭，开启前必须确认隐私说明） */
export interface BongoCatSettings {
  /** 总开关 */
  enabled: boolean
  /** 是否跟随键盘敲击 */
  keyboard: boolean
  /** 是否跟随鼠标活动 */
  mouse: boolean
  /** 反应灵敏度 */
  sensitivity: BongoSensitivity
  /** 是否已阅读并确认隐私说明（首次开启前必须为 true） */
  privacyAcknowledged: boolean
  /** 桌面显示的键帽（默认 W A S D，可自定义为 Q W E R A S D F 中的若干个） */
  keys: BongoKeyName[]
}

/** 默认设置：一切监听默认关闭 */
export const DEFAULT_BONGO_CAT_SETTINGS: BongoCatSettings = {
  enabled: false,
  keyboard: true,
  mouse: true,
  sensitivity: 'normal',
  privacyAcknowledged: false,
  keys: [...DEFAULT_BONGO_KEYS],
}

/** BongoCat 运行状态（IPC 返回给渲染进程） */
export interface BongoCatState {
  settings: BongoCatSettings
  /** 主进程输入监听是否正在运行 */
  running: boolean
}

/** 全局快捷键：切换开启 / 关闭键鼠跟随（Windows 下为 Ctrl + Alt + B） */
export const BONGO_HOTKEY = 'CommandOrControl+Alt+B'

/** 快捷键展示文案 */
export const BONGO_HOTKEY_LABEL = 'Ctrl + Alt + B'

/** 输入活动类型（只描述行为类别，不包含任何按键内容） */
export const INPUT_ACTIVITY_TYPES = [
  'keyboard',
  'mouse-click',
  'mouse-move',
  'mouse-wheel',
] as const

export type InputActivityType = (typeof INPUT_ACTIVITY_TYPES)[number]

/** 键鼠场景里会被点亮的鼠标按键（左键 / 右键 / 中键） */
export const BONGO_MOUSE_BUTTONS = ['left', 'right', 'middle'] as const

export type BongoMouseButton = (typeof BONGO_MOUSE_BUTTONS)[number]

/** 鼠标移动的粗粒度方向（-1 / 0 / 1，仅符号，不包含坐标） */
export type InputDirection = -1 | 0 | 1

/**
 * 主进程 -> 渲染进程的输入活动脉冲。
 * 隐私约定：只包含类型、聚合次数与时间戳；为了点亮对应键帽，键盘只附带本次聚合窗口内
 * 被按下的 Q / W / E / R / A / S / D / F（其它键只计数），鼠标点击只附带左键 / 右键 / 中键
 * （其它键只计数）；鼠标移动只附带粗粒度方向符号；滚轮只表示「在滚动」，不带方向与幅度。
 * 绝不包含按键字符、完整键码、坐标、轨迹或历史。
 */
export interface InputActivityPayload {
  type: InputActivityType
  /** 聚合窗口内的输入次数（仅计数） */
  count: number
  /** 事件时间（Unix 毫秒） */
  at: number
  /** 键盘脉冲：本次聚合窗口内按下的 Q / W / E / R / A / S / D / F（其它按键不在此列，缺省表示没有） */
  keys?: BongoKeyName[]
  /** 鼠标点击脉冲：本次聚合窗口内按下的鼠标键（仅左键 / 右键 / 中键，缺省表示其它键） */
  buttons?: BongoMouseButton[]
  /** 鼠标移动的水平方向（-1 左 / 1 右；其它类型缺省） */
  dirX?: InputDirection
  /** 鼠标移动的垂直方向（-1 上 / 1 下；其它类型缺省） */
  dirY?: InputDirection
}
