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

/** 投喂展示载荷：喂食时在桌宠旁边亮出对应的食物 / 饮品 */
export interface FeedItemShowPayload {
  itemId: string
  kind: 'food' | 'drink'
  /** 是否被接受（被拒绝时道具短暂展示后弹开） */
  accepted: boolean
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
  /** 按住桌宠不松手（拎起来），由桌宠界面做悬挂摆荡 */
  'pet:held': { at: number }
  /** 松开桌宠 */
  'pet:released': { at: number }
  /** 准备换装：先放下小幕布，此时立绘还未切换 */
  'costume:changing': { costumeId: string }
  /** 换装完成（幕布后切换立绘），桌宠界面可以拉开幕布 */
  'costume:changed': { costumeId: string }
  /** 喂食时亮出对应的食物 / 饮品 */
  'feed:item': FeedItemShowPayload
}
