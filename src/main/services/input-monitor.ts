import { resolveBongoKey, resolveBongoMouseButton } from '@shared/domain/bongocat'
import type {
  BongoKeyName,
  BongoMouseButton,
  InputActivityPayload,
  InputActivityType,
  InputDirection,
} from '@shared/types/bongocat'

/** 鼠标移动的相对位移（只用于在内存中求方向符号，不会传出监听模块） */
export interface MouseMoveDelta {
  dx: number
  dy: number
}

/**
 * 钩子后端：只把「按键码 / 鼠标键编码 / 鼠标位移 / 是否滚动」交给监听器做白名单判断。
 * - 键盘只读取 `keycode` 数字用于比对 Q / W / E / R / A / S / D / F（不读取字符、修饰键状态）；
 * - 鼠标点击只读取 `button` 数字用于区分左键 / 右键 / 中键；
 * - 鼠标移动只读取相邻两次坐标的差，坐标本身不保存；
 * - 鼠标滚轮只回调「滚动发生了」，不读取方向与幅度。
 */
export interface InputHookBackend {
  onKeyDown(listener: (keycode?: number) => void): void
  onMouseDown(listener: (button?: number) => void): void
  onMouseMove(listener: (delta?: MouseMoveDelta) => void): void
  onWheel(listener: () => void): void
  start(): void
  stop(): void
}

export interface InputMonitorOptions {
  /** 发出聚合后的活动脉冲（类型 / 次数 / 时间 + QWERASDF 按键、鼠标左右键、鼠标移动方向） */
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
  'mouse-wheel': 100,
}

/** 单次原始事件携带的细节（只有白名单判断需要的编码 / 位移） */
interface ActivityDetail {
  keycode?: number
  button?: number
  delta?: MouseMoveDelta
}

interface PendingState {
  lastEmitAt: number
  count: number
  /** 聚合窗口内最近一次非零鼠标水平位移的方向（只存符号） */
  dirX: number
  /** 聚合窗口内最近一次非零鼠标垂直位移的方向（只存符号） */
  dirY: number
  /** 聚合窗口内按下的 Q / W / E / R / A / S / D / F（去重、保序） */
  keys: BongoKeyName[]
  /** 聚合窗口内按下的鼠标左 / 右键 / 中键（去重、保序） */
  buttons: BongoMouseButton[]
  /** 窗口结束时的补发定时器（键盘 / 鼠标点击需要及时点亮，不等下一次事件） */
  timer: ReturnType<typeof setTimeout> | null
}

interface UiohookKeyboardEvent {
  keycode: number
}

interface UiohookMouseEvent {
  x: number
  y: number
  button: number
}

interface UiohookModule {
  uIOhook: {
    on(event: 'keydown', listener: (event: UiohookKeyboardEvent) => void): void
    on(event: 'mousedown', listener: (event: UiohookMouseEvent) => void): void
    on(event: 'mousemove', listener: (event: UiohookMouseEvent) => void): void
    on(event: 'wheel', listener: () => void): void
    start(): void
    stop(): void
  }
}

function createPendingState(): PendingState {
  return {
    lastEmitAt: Number.NEGATIVE_INFINITY,
    count: 0,
    dirX: 0,
    dirY: 0,
    keys: [],
    buttons: [],
    timer: null,
  }
}

function toDirection(sign: number): InputDirection {
  if (sign > 0) {
    return 1
  }
  if (sign < 0) {
    return -1
  }
  return 0
}

/**
 * 基于 uiohook-napi 的真实后端（延迟加载原生模块）。
 * 回调中直接丢弃按键事件对象，不读取字符；鼠标移动事件只在内存里与上一次位置比较
 * 得到相对位移的符号，坐标本身不保存、不外传。
 */
function createUiohookBackend(): InputHookBackend {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { uIOhook } = require('uiohook-napi') as UiohookModule
  return {
    onKeyDown: (listener) => {
      uIOhook.on('keydown', (event) => {
        listener(event.keycode)
      })
    },
    onMouseDown: (listener) => {
      uIOhook.on('mousedown', (event) => {
        listener(event.button)
      })
    },
    onMouseMove: (listener) => {
      let lastX: number | null = null
      let lastY: number | null = null
      uIOhook.on('mousemove', (event) => {
        const previousX = lastX
        const previousY = lastY
        lastX = event.x
        lastY = event.y
        if (previousX === null || previousY === null) {
          listener()
          return
        }
        const dx = event.x - previousX
        const dy = event.y - previousY
        if (dx === 0 && dy === 0) {
          return
        }
        listener({ dx, dy })
      })
    },
    onWheel: (listener) => {
      // 滚轮事件只保留「发生了滚动」这一事实，方向与幅度直接丢弃
      uIOhook.on('wheel', () => {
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
 * - 键盘只识别 Q / W / E / R / A / S / D / F 八个键、鼠标只区分左键 / 右键 / 中键，用于点亮对应键帽；
 *   其它按键与鼠标侧键只计数，不识别、不传出；不读取字符、大小写或输入法内容；
 * - 滚轮只统计「滚动发生了」，不读取方向、幅度或内容；
 * - 对外只发出 `{ type, count, at }` 聚合脉冲（键盘附带 keys、鼠标点击附带 buttons、
 *   鼠标移动附带 dirX / dirY 方向符号）；高频事件按类型节流合并，键盘、鼠标点击与滚轮在
 *   节流窗口结束时补发一次，保证按下的键 / 滚动能及时点亮；坐标与轨迹只在后端闭包内比较后丢弃；
 * - 仅在 BongoCat 开启时才开始监听，关闭后立即停止并清空未发送事件。
 */
export class InputMonitor {
  private readonly emit: (payload: InputActivityPayload) => void
  private readonly backendFactory: () => InputHookBackend
  private readonly clock: () => number
  private backend: InputHookBackend | null = null
  private running = false
  private readonly pending: Record<InputActivityType, PendingState> = {
    keyboard: createPendingState(),
    'mouse-click': createPendingState(),
    'mouse-move': createPendingState(),
    'mouse-wheel': createPendingState(),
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
        backend.onKeyDown((keycode) => {
          this.handleActivity('keyboard', { keycode })
        })
        backend.onMouseDown((button) => {
          this.handleActivity('mouse-click', { button })
        })
        backend.onMouseMove((delta) => {
          this.handleActivity('mouse-move', { delta })
        })
        backend.onWheel(() => {
          this.handleActivity('mouse-wheel', {})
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

  /** 停止监听并清空未发送的计数与补发定时器 */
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
        const state = this.pending[type]
        if (state.timer !== null) {
          clearTimeout(state.timer)
        }
        this.pending[type] = createPendingState()
      }
    }
  }

  /** 收到一次原始输入事件：计数、记录白名单按键，并按节流窗口聚合发出脉冲 */
  private handleActivity(type: InputActivityType, detail: ActivityDetail): void {
    if (!this.running) {
      return
    }
    const now = this.clock()
    const state = this.pending[type]
    state.count += 1
    if (type === 'keyboard') {
      const key = resolveBongoKey(detail.keycode)
      if (key !== null && !state.keys.includes(key)) {
        state.keys.push(key)
      }
    } else if (type === 'mouse-click') {
      const button = resolveBongoMouseButton(detail.button)
      if (button !== null && !state.buttons.includes(button)) {
        state.buttons.push(button)
      }
    } else if (type === 'mouse-wheel') {
      // 滚轮只计数，不携带方向 / 幅度
    } else if (detail.delta) {
      const stepX = Math.sign(detail.delta.dx)
      const stepY = Math.sign(detail.delta.dy)
      if (stepX !== 0) {
        state.dirX = stepX
      }
      if (stepY !== 0) {
        state.dirY = stepY
      }
    }

    const throttleMs = INPUT_THROTTLE_MS[type]
    const elapsed = now - state.lastEmitAt
    if (elapsed >= throttleMs) {
      this.emitPending(type)
      return
    }
    // 鼠标移动只跟随连续移动，不做尾部补发；键盘、鼠标点击与滚轮在窗口结束时补发，保证亮键不丢
    if (type !== 'mouse-move' && state.timer === null) {
      state.timer = setTimeout(
        () => {
          state.timer = null
          this.emitPending(type)
        },
        Math.max(0, throttleMs - elapsed),
      )
    }
  }

  /** 把当前聚合窗口里的事件发出（并重置窗口） */
  private emitPending(type: InputActivityType): void {
    const state = this.pending[type]
    if (state.timer !== null) {
      clearTimeout(state.timer)
      state.timer = null
    }
    if (!this.running || state.count <= 0) {
      return
    }
    const now = this.clock()
    const payload: InputActivityPayload = { type, count: state.count, at: now }
    if (type === 'keyboard' && state.keys.length > 0) {
      payload.keys = [...state.keys]
    }
    if (type === 'mouse-click' && state.buttons.length > 0) {
      payload.buttons = [...state.buttons]
    }
    if (type === 'mouse-move') {
      const dirX = toDirection(state.dirX)
      const dirY = toDirection(state.dirY)
      if (dirX !== 0) {
        payload.dirX = dirX
      }
      if (dirY !== 0) {
        payload.dirY = dirY
      }
    }
    state.lastEmitAt = now
    state.count = 0
    state.dirX = 0
    state.dirY = 0
    state.keys = []
    state.buttons = []
    this.emit(payload)
  }
}
