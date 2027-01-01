/** 应用中文名 */
export const APP_NAME = '小颖桌宠'

/** 应用英文名 */
export const APP_NAME_EN = 'Xuying Pet'

/** Windows AppUserModelId，用于任务栏与通知归属 */
export const APP_ID = 'com.zcs44944.xuying-pet'

/** 桌宠舞台（立绘）基准边长：缩放 1.0 时的显示边长（px） */
export const PET_STAGE_SIZE = 240

/** 桌宠舞台距窗口右边缘 / 下边缘的留白（px），缩放以右下角为锚点 */
export const PET_STAGE_INSET = 12

/** 气泡在窗口顶部预留的高度（px） */
const PET_BUBBLE_HEADROOM = 90

/**
 * 桌宠悬浮窗固定尺寸（px）。
 * 窗口尺寸不随缩放变化：缩放完全在渲染层用 CSS transform 完成，
 * 这样拖动大小滑块时窗口不移动、不重排，避免抖动与闪烁。
 * 宽度 / 高度需容纳最大缩放（1.5 倍）下的立绘与头顶气泡。
 */
export const DEFAULT_PET_WINDOW = {
  width: Math.ceil(PET_STAGE_SIZE * 1.5) + PET_STAGE_INSET * 2,
  height: Math.ceil(PET_STAGE_SIZE * 1.5) + PET_STAGE_INSET + PET_BUBBLE_HEADROOM,
} as const

/** 桌宠立绘默认显示高度（px） */
export const DEFAULT_PET_HEIGHT = PET_STAGE_SIZE
