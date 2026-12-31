/** 屏幕坐标（窗口左上角） */
export interface PetPosition {
  x: number
  y: number
}

/** 桌宠窗口运行时状态 */
export interface PetWindowState {
  /** 当前窗口位置 */
  position: PetPosition
  /** 是否置顶 */
  alwaysOnTop: boolean
  /** 是否可见 */
  visible: boolean
}
