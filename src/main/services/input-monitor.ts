import type { InputActivityPayload, InputActivityType } from '@shared/types/bongocat'

/** 钩子后端：只暴露"发生了什么类型的事件"的回调，不读取也不要任何按键内容 */
export interface InputHookBackend {
  onKeyDown(listener: () => void): void
  onMouseDown(listener: () => void): void
  onMouseMove(listener: () => void): void
  start(): void
  stop(): void
}

export interface InputMonitorOptions {
  /** 发出聚合后的活动脉冲（只含类型 / 次数 / 时间） */
  emit: (payload: InputActivityPayload) => void
  /** 钩子后端工厂，缺省使用 uiohook-napi；测试可注入假后端 */
  backendFactory?: () => InputHookBackend
  /** 时钟注入（便于测试） */
  clock?: () => number
}

/** 各类型活动的聚合节流间隔（毫秒）：避免高频 IPC 与渲染抖动 */
export const INPUT_THROTTLE_MS: Record<InputActivityType, number> = {
  keyboard: 120,
  'mouse-click': 80,
  'mouse-move': 150,
}

interface PendingState {
  lastEmitAt: number
  count: number
}

interface UiohookModule {
  uIOhook: {
    on(event: 'keydown' | 'mousedown' | 'mousemove', listener: () => void): void
    start(): void
    stop(): void
  }
}

/** 基于 uiohook-napi 的真实后端（延迟加载原生模块；回调中直接丢弃事件对象，不读取 keycode / 坐标） */
function createUiohookBackend(): InputHookBackend {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { uIOhook } = require('uiohook-napi') as UiohookModule
  return {
    onKeyDown: (listener) => {
      uIOhook.on('keydown', () => {
        listener()
      })
    },
    onMouseDown: (listener) => {
      uIOhook.on('mousedown', () => {
        listener()
      })
    },
    onMouseMove: (listener) => {
      uIOhook.on('mousemove', () => {
        listener()
      })
    },
    start: () => {
      uIOhook.start()
    },
    stop: () => {
      uIOhook.stop()
    },
  }
}

/**
 * 全局键鼠活动监听（主进程）。
 *
 * 隐私设计：
 * - 只关心"有没有输入"，回调里不读取也不转存任何按键码、字符、鼠标坐标；
 * - 对外只发出 `{ type, count, at }` 聚合脉冲，高频事件按类型节流合并计数；
 * - 仅在 BongoCat 开启时才开始监听，关闭后立即停止。
 */
export class InputMonitor {
  private readonly emit: (payload: InputActivityPayload) => void
  private readonly backendFactory: () => InputHookBackend
  private readonly clock: () => number
  private backend: InputHookBackend | null = null
  private running = false
  private readonly pending: Record<InputActivityType, PendingState> = {
    keyboard: { lastEmitAt: Number.NEGATIVE_INFINITY, count: 0 },
    'mouse-click': { lastEmitAt: Number.NEGATIVE_INFINITY, count: 0 },
    'mouse-move': { lastEmitAt: Number.NEGATIVE_INFINITY, count: 0 },
  }

  constructor(options: InputMonitorOptions) {
    this.emit = options.emit
    this.backendFactory = options.backendFactory ?? createUiohookBackend
    this.clock = options.clock ?? (() => Date.now())
  }

  /** 监听是否运行中 */
  get isRunning(): boolean {
    return this.running
  }

  /**
   * 开始监听（已运行时返回 false）。
   *
   * @returns 是否成功启动；原生模块加载或钩子启动失败时返回 false（不影响应用其余功能）
   */
  start(): boolean {
    if (this.running) {
      return false
    }
    try {
      if (!this.backend) {
        const backend = this.backendFactory()
        backend.onKeyDown(() => {
          this.handleActivity('keyboard')
        })
        backend.onMouseDown(() => {
          this.handleActivity('mouse-click')
        })
        backend.onMouseMove(() => {
          this.handleActivity('mouse-move')
        })
        this.backend = backend
      }
      this.backend.start()
      this.running = true
      return true
    } catch (error) {
      console.error('[bongocat] 启动输入监听失败', error)
      return false
    }
  }

  /** 停止监听并清空未发送的计数 */
  stop(): void {
    if (!this.running) {
      return
    }
    try {
      this.backend?.stop()
    } catch (error) {
      console.error('[bongocat] 停止输入监听失败', error)
    } finally {
      this.running = false
      for (const type of Object.keys(this.pending) as InputActivityType[]) {
        this.pending[type] = { lastEmitAt: Number.NEGATIVE_INFINITY, count: 0 }
      }
    }
  }

  /** 收到一次原始输入事件：计数并按节流窗口聚合发出脉冲 */
  private handleActivity(type: InputActivityType): void {
    if (!this.running) {
      return
    }
    const now = this.clock()
    const state = this.pending[type]
    state.count += 1
    if (now - state.lastEmitAt >= INPUT_THROTTLE_MS[type]) {
      const payload: InputActivityPayload = { type, count: state.count, at: now }
      state.lastEmitAt = now
      state.count = 0
      this.emit(payload)
    }
  }
}
