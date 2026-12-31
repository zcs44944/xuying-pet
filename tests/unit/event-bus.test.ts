import { describe, expect, it, vi } from 'vitest'
import { EventBus } from '../../src/renderer/src/core/event-bus/event-bus'

interface TestEvents {
  'greet:hello': { name: string }
  'count:inc': number
}

describe('EventBus', () => {
  it('派发事件时把 payload 传给订阅者', () => {
    const bus = new EventBus<TestEvents>()
    const handler = vi.fn()
    bus.on('greet:hello', handler)
    bus.emit('greet:hello', { name: '小颖' })
    expect(handler).toHaveBeenCalledWith({ name: '小颖' })
  })

  it('取消订阅后不再收到事件', () => {
    const bus = new EventBus<TestEvents>()
    const handler = vi.fn()
    const unsubscribe = bus.on('count:inc', handler)
    bus.emit('count:inc', 1)
    unsubscribe()
    bus.emit('count:inc', 2)
    expect(handler).toHaveBeenCalledTimes(1)
    expect(bus.listenerCount('count:inc')).toBe(0)
  })

  it('支持同一事件的多个订阅者，off 只移除指定处理函数', () => {
    const bus = new EventBus<TestEvents>()
    const a = vi.fn()
    const b = vi.fn()
    bus.on('count:inc', a)
    bus.on('count:inc', b)
    bus.off('count:inc', a)
    bus.emit('count:inc', 3)
    expect(a).not.toHaveBeenCalled()
    expect(b).toHaveBeenCalledWith(3)
  })

  it('单个订阅者抛错不影响其他订阅者', () => {
    const bus = new EventBus<TestEvents>()
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const healthy = vi.fn()
    bus.on('count:inc', () => {
      throw new Error('boom')
    })
    bus.on('count:inc', healthy)
    expect(() => bus.emit('count:inc', 1)).not.toThrow()
    expect(healthy).toHaveBeenCalledWith(1)
    expect(errorSpy).toHaveBeenCalled()
    errorSpy.mockRestore()
  })

  it('clear 会清空全部订阅', () => {
    const bus = new EventBus<TestEvents>()
    const handler = vi.fn()
    bus.on('greet:hello', handler)
    bus.clear()
    bus.emit('greet:hello', { name: 'x' })
    expect(handler).not.toHaveBeenCalled()
  })
})
