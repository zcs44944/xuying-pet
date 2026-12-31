import type { PetEventMap } from '@shared/events'
import { EventBus } from './event-bus'

/** 渲染进程全局事件总线单例 */
export const eventBus = new EventBus<PetEventMap>()

export { EventBus }
export type { Unsubscribe } from './event-bus'
