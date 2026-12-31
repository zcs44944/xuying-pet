/** 取消订阅函数 */
export type Unsubscribe = () => void

/**
 * 类型安全的轻量事件总线。
 * 模块之间只通过事件通信：发布事实事件，不直接调用其他模块的内部方法。
 *
 * @typeParam Events 事件名 -> payload 类型的映射
 */
export class EventBus<Events extends Record<keyof Events, unknown>> {
  private readonly listeners = new Map<keyof Events, Set<(payload: unknown) => void>>()

  /**
   * 订阅事件。
   *
   * @returns 取消订阅函数
   */
  on<K extends keyof Events>(event: K, handler: (payload: Events[K]) => void): Unsubscribe {
    let set = this.listeners.get(event)
    if (!set) {
      set = new Set()
      this.listeners.set(event, set)
    }
    set.add(handler as (payload: unknown) => void)
    return () => {
      this.off(event, handler)
    }
  }

  /** 取消订阅指定处理函数 */
  off<K extends keyof Events>(event: K, handler: (payload: Events[K]) => void): void {
    const set = this.listeners.get(event)
    if (!set) {
      return
    }
    set.delete(handler as (payload: unknown) => void)
    if (set.size === 0) {
      this.listeners.delete(event)
    }
  }

  /** 派发事件；单个订阅者抛错不会影响其他订阅者 */
  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    const set = this.listeners.get(event)
    if (!set) {
      return
    }
    for (const handler of [...set]) {
      try {
        handler(payload)
      } catch (error) {
        console.error(`[event-bus] 处理事件 ${String(event)} 时出错`, error)
      }
    }
  }

  /** 清空全部订阅 */
  clear(): void {
    this.listeners.clear()
  }

  /** 当前某事件的订阅数量（用于测试与调试） */
  listenerCount(event: keyof Events): number {
    return this.listeners.get(event)?.size ?? 0
  }
}
