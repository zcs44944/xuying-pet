import type { ActionName } from './types/character'

/** 动画请求载荷 */
export interface AnimationRequestPayload {
  /** 目标动作 */
  action: ActionName
  /** 强制本次为一次性播放（播放完回到 idle） */
  once?: boolean
  /** 覆盖动作默认是否循环 */
  loop?: boolean
  /** 覆盖动作默认优先级 */
  priority?: number
  /** 覆盖动作默认时长（毫秒） */
  durationMs?: number
  /** 同一动作正在播放时是否重新开始 */
  restart?: boolean
}

/** 渲染进程事件总线的事件表：`模块:动作` -> payload */
export interface PetEventMap {
  /** 请求播放某个动作（由动画引擎消费） */
  'animation:request': AnimationRequestPayload
  /** 动作已切换 */
  'animation:changed': { action: ActionName; previous: ActionName }
  /** 用户点击了桌宠 */
  'pet:clicked': { at: number }
  /** 开始拖动桌宠 */
  'pet:drag-start': { at: number }
  /** 结束拖动桌宠 */
  'pet:drag-end': { at: number }
  /** 切换服装 */
  'costume:changed': { costumeId: string }
}
