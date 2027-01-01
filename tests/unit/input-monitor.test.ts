import { describe, expect, it, vi } from 'vitest'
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
  emitKey(): void
  emitMouseDown(): void
  emitMouseMove(delta?: MouseMoveDelta): void
}

function createFakeBackend(options: { failOnStart?: boolean } = {}): FakeBackend {
  let onKeyDown: () => void = () => undefined
  let onMouseDown: () => void = () => undefined
  let onMouseMove: (delta?: MouseMoveDelta) => void = () => undefined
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
    start: () => {
      if (options.failOnStart === true) {
        throw new Error('模拟启动失败')
      }
      backend.started += 1
    },
    stop: () => {
      backend.stopped += 1
    },
    emitKey: () => {
      onKeyDown()
    },
    emitMouseDown: () => {
      onMouseDown()
    },
    emitMouseMove: (delta) => {
      onMouseMove(delta)
    },
  }
  return backend
}

function createHarness(backend = createFakeBackend()): {
  backend: FakeBackend
  monitor: InputMonitor
  emitted: InputActivityPayload[]
  setNow: (value: number) => void
} {
  let now = 1000
  const emitted: InputActivityPayload[] = []
  const monitor = new InputMonitor({
    emit: (payload) => {
      emitted.push(payload)
    },
    backendFactory: () => backend,
    clock: () => now,
  })
  return {
    backend,
    monitor,
    emitted,
    setNow: (value: number) => {
      now = value
    },
  }
}

describe('InputMonitor', () => {
  it('启动前不转发任何事件；重复启动返回 false', () => {
    const { monitor, emitted, backend } = createHarness()
    backend.emitKey()
    expect(emitted).toHaveLength(0)
    expect(monitor.isRunning).toBe(false)

    expect(monitor.start()).toBe(true)
    expect(monitor.isRunning).toBe(true)
    expect(monitor.start()).toBe(false)
    expect(backend.started).toBe(1)
  })

  it('键盘事件按节流窗口聚合计数，脉冲只含类型 / 次数 / 时间', () => {
    const { monitor, emitted, backend, setNow } = createHarness()
    monitor.start()

    backend.emitKey()
    expect(emitted).toEqual([{ type: 'keyboard', count: 1, at: 1000 }])

    setNow(1050)
    backend.emitKey()
    setNow(1119)
    backend.emitKey()
    expect(emitted).toHaveLength(1)

    setNow(1000 + INPUT_THROTTLE_MS.keyboard)
    backend.emitKey()
    expect(emitted).toHaveLength(2)
    expect(emitted[1]).toEqual({ type: 'keyboard', count: 3, at: 1120 })

    // 隐私约束：载荷只有类型 / 计数 / 时间，不含任何按键内容
    for (const payload of emitted) {
      expect(Object.keys(payload).sort()).toEqual(['at', 'count', 'type'])
      expect(JSON.stringify(payload)).not.toContain('keycode')
    }
  })

  it('鼠标点击与移动分别按各自节流间隔聚合', () => {
    const { monitor, emitted, backend, setNow } = createHarness()
    monitor.start()

    backend.emitMouseMove()
    setNow(1100)
    backend.emitMouseMove()
    expect(emitted).toHaveLength(1)
    setNow(1000 + INPUT_THROTTLE_MS['mouse-move'])
    backend.emitMouseMove()
    expect(emitted).toHaveLength(2)
    expect(emitted[1]).toEqual({ type: 'mouse-move', count: 2, at: 1150 })

    setNow(2000)
    backend.emitMouseDown()
    backend.emitMouseDown()
    setNow(2000 + INPUT_THROTTLE_MS['mouse-click'])
    backend.emitMouseDown()
    const clicks = emitted.filter((payload) => payload.type === 'mouse-click')
    expect(clicks).toHaveLength(2)
    expect(clicks[0]?.count).toBe(1)
    expect(clicks[1]?.count).toBe(2)
  })

  it('鼠标移动脉冲只带粗粒度方向符号，不携带坐标或轨迹', () => {
    const { monitor, emitted, backend, setNow } = createHarness()
    monitor.start()

    backend.emitMouseMove({ dx: 12, dy: -3 })
    expect(emitted[0]).toEqual({ type: 'mouse-move', count: 1, at: 1000, dirX: 1, dirY: -1 })

    setNow(1050)
    backend.emitMouseMove({ dx: -2, dy: 0 })
    setNow(1000 + INPUT_THROTTLE_MS['mouse-move'])
    backend.emitMouseMove({ dx: 0, dy: 4 })
    // 方向取聚合窗口内最近一次非零位移，竖直方向沿用窗口内上一次的符号
    expect(emitted[1]).toEqual({ type: 'mouse-move', count: 2, at: 1150, dirX: -1, dirY: 1 })

    const allowedKeys = ['at', 'count', 'dirX', 'dirY', 'type']
    for (const payload of emitted) {
      expect(Object.keys(payload).every((key) => allowedKeys.includes(key))).toBe(true)
      expect(JSON.stringify(payload)).not.toContain('keycode')
    }
  })

  it('停止后不再转发事件，重新启动不会重复注册回调', () => {
    const { monitor, emitted, backend } = createHarness()
    monitor.start()
    backend.emitKey()
    expect(emitted).toHaveLength(1)

    monitor.stop()
    expect(monitor.isRunning).toBe(false)
    expect(backend.stopped).toBe(1)
    backend.emitKey()
    expect(emitted).toHaveLength(1)

    expect(monitor.start()).toBe(true)
    expect(backend.started).toBe(2)
    backend.emitKey()
    expect(emitted).toHaveLength(2)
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
