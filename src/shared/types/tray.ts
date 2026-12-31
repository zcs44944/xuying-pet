/** 托盘图标的状态集合（与设计稿一一对应） */
export const TRAY_STATES = ['normal', 'sleep', 'happy', 'angry', 'sad', 'hidden'] as const

export type TrayState = (typeof TRAY_STATES)[number]
