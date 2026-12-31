import type { ActionName } from './character'

/** 提醒设置（user_settings key: reminders） */
export interface ReminderSettings {
  /** 整点报时 */
  hourlyChime: boolean
  /** 整点报时起始小时（0~23） */
  hourlyStart: number
  /** 整点报时结束小时（0~23，含） */
  hourlyEnd: number
  /** 久坐提醒 */
  sitEnabled: boolean
  /** 久坐提醒间隔（分钟，15~180） */
  sitIntervalMin: number
  /** 睡觉提醒 */
  sleepEnabled: boolean
  /** 睡觉提醒时间（HH:mm） */
  sleepTime: string
  /** 勿扰时段（期间静默所有主动提醒 / 台词） */
  dndEnabled: boolean
  /** 勿扰开始时间（HH:mm） */
  dndStart: string
  /** 勿扰结束时间（HH:mm） */
  dndEnd: string
  /** 节日 / 节气提醒 */
  festivalEnabled: boolean
  /** 生日 / 纪念日提醒 */
  birthdayEnabled: boolean
}

/** 默认提醒设置：自定义项默认关闭，避免打扰 */
export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  hourlyChime: false,
  hourlyStart: 8,
  hourlyEnd: 22,
  sitEnabled: false,
  sitIntervalMin: 60,
  sleepEnabled: false,
  sleepTime: '23:30',
  dndEnabled: false,
  dndStart: '22:30',
  dndEnd: '07:30',
  festivalEnabled: true,
  birthdayEnabled: true,
}

/** 自定义日程提醒（存于 reminders 表，kind = 'daily'） */
export interface CustomReminder {
  id: string
  title: string
  /** 每天触发时间（HH:mm） */
  time: string
  enabled: boolean
}

/** 提醒配置状态（IPC 返回） */
export interface ReminderState {
  settings: ReminderSettings
  custom: CustomReminder[]
}

/** 主进程 -> 渲染进程的主动提醒消息 */
export type ReminderKind =
  'hourly' | 'sit' | 'sleep' | 'custom' | 'festival' | 'birthday' | 'weather' | 'random-event'

export interface ReminderMessage {
  kind: ReminderKind
  /** 要显示在气泡里的完整文案 */
  text: string
  /** 可选的伴随动作（一次性播放） */
  action?: ActionName
}

/** 提醒图标（设置页展示用） */
export const REMINDER_KIND_LABELS: Record<ReminderKind, string> = {
  hourly: '整点报时',
  sit: '久坐提醒',
  sleep: '睡觉提醒',
  custom: '自定义提醒',
  festival: '节日节气',
  birthday: '生日纪念',
  weather: '天气提醒',
  'random-event': '随机事件',
}
