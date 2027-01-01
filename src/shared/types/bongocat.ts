/** BongoCat 灵敏度档位 */
export const BONGO_SENSITIVITIES = ['low', 'normal', 'high'] as const

export type BongoSensitivity = (typeof BONGO_SENSITIVITIES)[number]

/** 灵敏度展示文案 */
export const BONGO_SENSITIVITY_LABELS: Record<BongoSensitivity, string> = {
  low: '低',
  normal: '标准',
  high: '高',
}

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
}

/** 默认设置：一切监听默认关闭 */
export const DEFAULT_BONGO_CAT_SETTINGS: BongoCatSettings = {
  enabled: false,
  keyboard: true,
  mouse: true,
  sensitivity: 'normal',
  privacyAcknowledged: false,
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
export const INPUT_ACTIVITY_TYPES = ['keyboard', 'mouse-click', 'mouse-move'] as const

export type InputActivityType = (typeof INPUT_ACTIVITY_TYPES)[number]

/** 鼠标移动的粗粒度方向（-1 / 0 / 1，仅符号，不包含坐标） */
export type InputDirection = -1 | 0 | 1

/**
 * 主进程 -> 渲染进程的输入活动脉冲。
 * 隐私约定：只包含类型、聚合次数与时间戳；鼠标移动额外附带一个粗粒度方向符号
 * （用于让小颖跟着鼠标滑动），绝不包含按键码、字符、坐标或历史。
 */
export interface InputActivityPayload {
  type: InputActivityType
  /** 聚合窗口内的输入次数（仅计数） */
  count: number
  /** 事件时间（Unix 毫秒） */
  at: number
  /** 鼠标移动的水平方向（-1 左 / 1 右；其它类型缺省） */
  dirX?: InputDirection
  /** 鼠标移动的垂直方向（-1 上 / 1 下；其它类型缺省） */
  dirY?: InputDirection
}
