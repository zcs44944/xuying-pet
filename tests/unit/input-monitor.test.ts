import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { InputActivityPayload } from '@shared/types/bongocat'
import {
  INPUT_THROTTLE_MS,
  InputMonitor,
  type InputHookBackend,
  type MouseMoveDelta,
} from '../../src/main/services/input-monitor'

interface FakeBackend extends InputHookBackend {
  started: number
  stopped: number
  emitKey(keycode?: number): void
  emitMouseDown(button?: number): void
  emitMouseMove(delta?: MouseMoveDelta): void
  emitWheel(): void
}

/** libuiohook 按键码（与 UiohookKey 一致） */
const KEY = { W: 17, A: 30, S: 31, D: 32, SPACE: 57 } as const

function createFakeBackend(options: { failOnStart?: boolean } = {}): FakeBackend {
  let onKeyDown: (keycode?: number) => void = () => undefined
  let onMouseDown: (button?: number) => void = () => undefined
  let onMouseMove: (delta?: MouseMoveDelta) => void = () => undefined
  let onWheel: () => void = () => undefined
  const backend: FakeBackend = {
    started: 0,
    stopped: 0,
    onKeyDown: (listener) => {
      onKeyDown = listener
    },
    onMouseDown: (listener) => {
      onMouseDown = listener
    },
    onMouseMove: (listener) => {
      onMouseMove = listener
    },
    onWheel: (listener) => {
      onWheel = listener
    },
    start: () => {
      if (options.failOnStart === true) {
        throw new Error('模拟启动失败')
      }
      backend.started += 1
    },
    stop: () => {
      backend.stopped += 1
    },
    emitKey: (keycode) => {
      onKeyDown(keycode)
    },
    emitMouseDown: (button) => {
      onMouseDown(button)
    },
    emitMouseMove: (delta) => {
      onMouseMove(delta)
    },
    emitWheel: () => {
      onWheel()
    },
  }
  return backend
}

function createHarness(backend = createFakeBackend()): {
  backend: FakeBackend
  monitor: InputMonitor
  emitted: InputActivityPayload[]
} {
  const emitted: InputActivityPayload[] = []
  const monitor = new InputMonitor({
    emit: (payload) => {
      emitted.push(payload)
    },
    backendFactory: () => backend,
    clock: () => Date.now(),
  })
  return { backend, monitor, emitted }
}

describe('InputMonitor', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(1000)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('启动前不转发任何事件；重复启动返回 false', () => {
    const { monitor, emitted, backend } = createHarness()
    backend.emitKey(KEY.W)
    expect(emitted).toHaveLength(0)
    expect(monitor.isRunning).toBe(false)

    expect(monitor.start()).toBe(true)
    expect(monitor.isRunning).toBe(true)
    expect(monitor.start()).toBe(false)
    expect(backend.started).toBe(1)
  })

  it('键盘脉冲只附带 W / A / S / D 中真实按下的键，并在节流窗口结束时补发', () => {
    const { monitor, emitted, backend } = createHarness()
    monitor.start()

    backend.emitKey(KEY.A)
    expect(emitted).toEqual([{ type: 'keyboard', count: 1, at: 1000, keys: ['a'] }])

    vi.advanceTimersByTime(50)
    backend.emitKey(KEY.W)
    vi.advanceTimersByTime(69)
    backend.emitKey(KEY.SPACE)
    // 窗口内的 W 与非 WASD 按键还没发出去
    expect(emitted).toHaveLength(1)

    vi.advanceTimersByTime(1)
    expect(emitted).toHaveLength(2)
    expect(emitted[1]).toEqual({ type: 'keyboard', count: 2, at: 1120, keys: ['w'] })

    // 隐私约束：只出现白名单纯的键名，不包含键码 / 字符
    for (const payload of emitted) {
      expect(payload.keys?.every((key) => ['w', 'a', 's', 'd'].includes(key)) ?? true).toBe(true)
      expect(JSON.stringify(payload)).not.toContain('keycode')
    }
  })

  it('同一窗口内按下多个 WASD 会全部带上；其它按键只计数不识别', () => {
    const { monitor, emitted, backend } = createHarness()
    monitor.start()

    backend.emitKey(KEY.W)
    expect(emitted[0]?.keys).toEqual(['w'])

    vi.advanceTimersByTime(30)
    backend.emitKey(KEY.D)
    backend.emitKey(KEY.SPACE)
    backend.emitKey(KEY.A)
    vi.advanceTimersByTime(90)
    expect(emitted[1]).toEqual({
      type: 'keyboard',
      count: 3,
      at: 1120,
      keys: ['d', 'a'],
    })

    // 非 WASD 按键：只计数，脉冲里没有任何键名
    vi.advanceTimersByTime(200)
    backend.emitKey(KEY.SPACE)
    vi.advanceTimersByTime(INPUT_THROTTLE_MS.keyboard)
    const last = emitted[emitted.length - 1]
    expect(last?.count).toBeGreaterThan(0)
    expect(last?.keys).toBeUndefined()
  })

  it('鼠标点击区分左键 / 右键 / 中键，侧键只计数不点亮，窗口结束时补发', () => {
    const { monitor, emitted, backend } = createHarness()
    monitor.start()

    backend.emitMouseDown(1)
    expect(emitted[0]).toEqual({ type: 'mouse-click', count: 1, at: 1000, buttons: ['left'] })

    vi.advanceTimersByTime(20)
    backend.emitMouseDown(2)
    vi.advanceTimersByTime(20)
    backend.emitMouseDown(1)
    expect(emitted).toHaveLength(1)
    vi.advanceTimersByTime(40)
    expect(emitted[1]).toEqual({
      type: 'mouse-click',
      count: 2,
      at: 1080,
      buttons: ['right', 'left'],
    })

    // 中键：带上 middle，供中键亮起
    backend.emitMouseDown(3)
    vi.advanceTimersByTime(INPUT_THROTTLE_MS['mouse-click'])
    expect(emitted[2]).toEqual({ type: 'mouse-click', count: 1, at: 1160, buttons: ['middle'] })

    // 侧键（4 / 5）：只计数，不带 buttons
    backend.emitMouseDown(4)
    vi.advanceTimersByTime(INPUT_THROTTLE_MS['mouse-click'])
    expect(emitted[3]).toEqual({ type: 'mouse-click', count: 1, at: 1240 })
    expect(emitted[3]?.buttons).toBeUndefined()
  })

  it('滚轮脉冲只表示「在滚动」，不含方向或幅度，并在节流窗口结束时补发', () => {
    const { monitor, emitted, backend } = createHarness()
    monitor.start()

    backend.emitWheel()
    expect(emitted[0]).toEqual({ type: 'mouse-wheel', count: 1, at: 1000 })

    // 窗口内连续滚动会被合并，并在窗口结束时补发一次
    vi.advanceTimersByTime(30)
    backend.emitWheel()
    backend.emitWheel()
    expect(emitted).toHaveLength(1)
    vi.advanceTimersByTime(INPUT_THROTTLE_MS['mouse-wheel'] - 30)
    expect(emitted[1]).toEqual({ type: 'mouse-wheel', count: 2, at: 1100 })

    // 隐私约束：滚轮脉冲只有 type / count / at，不携带任何方向、幅度或坐标
    for (const payload of emitted.filter((item) => item.type === 'mouse-wheel')) {
      expect(Object.keys(payload).sort()).toEqual(['at', 'count', 'type'])
    }
  })

  it('鼠标移动脉冲只带粗粒度方向符号，不携带坐标或轨迹', () => {
    const { monitor, emitted, backend } = createHarness()
    monitor.start()

    backend.emitMouseMove({ dx: 12, dy: -3 })
    expect(emitted[0]).toEqual({ type: 'mouse-move', count: 1, at: 1000, dirX: 1, dirY: -1 })

    vi.advanceTimersByTime(50)
    backend.emitMouseMove({ dx: -2, dy: 0 })
    vi.advanceTimersByTime(100)
    // 鼠标移动不做尾部补发
    expect(emitted).toHaveLength(1)

    backend.emitMouseMove({ dx: 0, dy: 4 })
    // 方向取聚合窗口内最近一次非零位移，竖直方向沿用窗口内上一次的符号
    expect(emitted[1]).toEqual({ type: 'mouse-move', count: 2, at: 1150, dirX: -1, dirY: 1 })

    const allowedKeys = ['at', 'count', 'dirX', 'dirY', 'type']
    for (const payload of emitted) {
      expect(Object.keys(payload).every((key) => allowedKeys.includes(key))).toBe(true)
      expect(JSON.stringify(payload)).not.toContain('keycode')
    }
  })

  it('停止后不再转发事件，并清除尚未补发的定时器', () => {
    const { monitor, emitted, backend } = createHarness()
    monitor.start()
    backend.emitKey(KEY.W)
    expect(emitted).toHaveLength(1)

    vi.advanceTimersByTime(50)
    backend.emitKey(KEY.A)
    monitor.stop()
    expect(monitor.isRunning).toBe(false)
    expect(backend.stopped).toBe(1)
    vi.advanceTimersByTime(300)
    expect(emitted).toHaveLength(1)

    backend.emitKey(KEY.D)
    expect(emitted).toHaveLength(1)

    expect(monitor.start()).toBe(true)
    expect(backend.started).toBe(2)
    backend.emitKey(KEY.D)
    expect(emitted).toHaveLength(2)
    expect(emitted[1]?.keys).toEqual(['d'])
  })

  it('后端启动失败时返回 false 且不影响后续重试', () => {
    const failing = createFakeBackend({ failOnStart: true })
    const harness = createHarness(failing)
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(harness.monitor.start()).toBe(false)
    expect(harness.monitor.isRunning).toBe(false)
    expect(errorSpy).toHaveBeenCalled()
    errorSpy.mockRestore()
  })
})
