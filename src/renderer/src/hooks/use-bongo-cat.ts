import { useEffect, useState } from 'react'
import {
  BONGO_REACTION_PROFILES,
  isFastTyping,
  normalizeBongoKeys,
  shouldRemindRest,
} from '@shared/domain/bongocat'
import {
  DEFAULT_BONGO_KEYS,
  type BongoCatSettings,
  type BongoKeyName,
  type BongoMouseButton,
  type InputActivityPayload,
} from '@shared/types/bongocat'
import type { ActionName } from '@shared/types/character'
import { animationEngine } from '@/core/animation-engine/instance'
import { eventBus } from '@/core/event-bus'
import { say } from '@/modules/chat'

/** 停止输入后多久收起敲击 / 跟随姿态（毫秒） */
const BONGO_IDLE_RESET_MS = 900

/** 一次按键高亮的持续时间（毫秒） */
const KEY_PULSE_MS = 150

/** 一次鼠标按下高亮的持续时间（毫秒） */
const CLICK_PULSE_MS = 260

/** 滚轮滚动后中键保持常亮的时间（毫秒），滚动期间会不断续期 */
const WHEEL_HOLD_MS = 480

/** 鼠标停止滑动后姿态回正的延迟（毫秒） */
const LEAN_HOLD_MS = 260

/** 小颖跟随鼠标左右 / 上下滑动的位移（px）与倾斜（deg） */
const PET_LEAN_X = 9
const PET_LEAN_Y = 3
const PET_LEAN_ROTATE = 3.5

/** 键盘旁的小鼠标道具跟随滑动的位移（px） */
const MOUSE_PROP_X = 16
const MOUSE_PROP_Y = 7

/** 休息伸展动作时长（毫秒） */
const STRETCH_DURATION_MS = 2600

/** BongoCat 相关的动画动作（关闭 / 停止输入时需要回到待机） */
const BONGO_ACTIONS: readonly ActionName[] = [
  'keyboard',
  'keyboard_fast',
  'mouse_move',
  'mouse_click',
  'stretch',
]

interface Point {
  x: number
  y: number
}

/** 一次键盘敲击脉冲：按下了哪些已显示的键帽（与真实按键一一对应）与是否快速连打 */
export interface BongoKeyPulse {
  id: number
  keys: BongoKeyName[]
  fast: boolean
}

/** 一次鼠标点击脉冲：按下的是左键 / 右键 / 中键（与真实按键一一对应） */
export interface BongoClickPulse {
  id: number
  buttons: BongoMouseButton[]
}

/** BongoCat 视觉状态（驱动键鼠道具与桌宠的跟随动作，不再抖动整张立绘） */
export interface BongoVisualState {
  /** 是否展示键鼠桌面道具（总开关打开且至少开启键盘或鼠标跟随） */
  visible: boolean
  keyboard: boolean
  mouse: boolean
  /** 当前显示在桌面上的键帽（默认 W A S D，可在设置里自定义） */
  keys: BongoKeyName[]
  /** 是否处于快速连打状态 */
  fast: boolean
  /** 当前敲击脉冲（松开后为 null） */
  keyPulse: BongoKeyPulse | null
  /** 当前鼠标点击脉冲（结束后为 null） */
  clickPulse: BongoClickPulse | null
  /** 是否正在滚动鼠标滚轮（滚轮期间中键常亮，停止滚动后延时熄灭） */
  wheelActive: boolean
  /** 键盘旁小鼠标的偏移 */
  mouseOffset: Point
  /** 小颖主体的偏移与倾斜 */
  lean: { x: number; y: number; rotate: number }
}

const ZERO_POINT: Point = { x: 0, y: 0 }
const ZERO_LEAN = { x: 0, y: 0, rotate: 0 }

const IDLE_VISUAL: BongoVisualState = {
  visible: false,
  keyboard: true,
  mouse: true,
  keys: [...DEFAULT_BONGO_KEYS],
  fast: false,
  keyPulse: null,
  clickPulse: null,
  wheelActive: false,
  mouseOffset: ZERO_POINT,
  lean: ZERO_LEAN,
}

/**
 * BongoCat 键鼠跟随（桌宠窗口），参考 BongoCat 的「坐在键盘前」交互：
 * - 订阅主进程转发的输入活动脉冲（类型 / 次数 / 时间；键盘只带 Q/W/E/R/A/S/D/F，
 *   鼠标点击只带左/右/中键，鼠标移动带方向符号）；
 * - 敲下已显示的键 → 桌面独立键帽上**对应的那一个键**亮起并按下，小颖跟着朝按键方向轻点一下；
 *   快速连续输入 → 多个键同时亮起、节奏更快；
 * - 鼠标滑动 → 小鼠标道具与小颖一起朝滑动方向滑过去，停下后回正；
 *   点鼠标左键 / 右键 → **对应的那一半按键**亮起，并冒出爱心；点中键 → 中键亮起；
 *   滚动滚轮 → 中键**保持常亮**，停止滚动约 0.48 秒后熄灭；
 * - 停止输入约 0.9 秒后收起敲击 / 跟随姿态；连续专注 45 分钟提醒起来伸展休息；
 * - 关闭开关后立即收起键鼠道具并停止响应。
 *
 * @returns 供 {@link BongoDesk} 与桌宠主体使用的视觉状态
 */
export function useBongoCat(): BongoVisualState {
  const [visual, setVisual] = useState<BongoVisualState>(IDLE_VISUAL)

  useEffect(() => {
    let cancelled = false
    let settings: BongoCatSettings | null = null
    let idleTimer: ReturnType<typeof setTimeout> | null = null
    let keyTimer: ReturnType<typeof setTimeout> | null = null
    let clickTimer: ReturnType<typeof setTimeout> | null = null
    let wheelTimer: ReturnType<typeof setTimeout> | null = null
    let leanTimer: ReturnType<typeof setTimeout> | null = null
    let keyWindow: { at: number; count: number }[] = []
    let workStartedAt: number | null = null
    let lastRestRemindAt = Number.NEGATIVE_INFINITY
    let lastMouseMoveAt = Number.NEGATIVE_INFINITY
    let keySeq = 0
    let clickSeq = 0

    const update = (patch: Partial<BongoVisualState>): void => {
      if (!cancelled) {
        setVisual((previous) => ({ ...previous, ...patch }))
      }
    }

    const clearTimer = (timer: ReturnType<typeof setTimeout> | null): null => {
      if (timer !== null) {
        clearTimeout(timer)
      }
      return null
    }

    const resetAnimationIfBongo = (): void => {
      const current = animationEngine.getSnapshot().action as ActionName
      if (BONGO_ACTIONS.includes(current)) {
        eventBus.emit('animation:request', { action: 'idle' })
      }
    }

    const scheduleIdleReset = (): void => {
      idleTimer = clearTimer(idleTimer)
      idleTimer = setTimeout(() => {
        idleTimer = null
        keyWindow = []
        wheelTimer = clearTimer(wheelTimer)
        update({
          fast: false,
          keyPulse: null,
          clickPulse: null,
          wheelActive: false,
          lean: ZERO_LEAN,
          mouseOffset: ZERO_POINT,
        })
        resetAnimationIfBongo()
      }, BONGO_IDLE_RESET_MS)
    }

    const handleActivity = (payload: InputActivityPayload): void => {
      const active = settings
      if (!active?.enabled || cancelled) {
        return
      }
      const now = payload.at > 0 ? payload.at : Date.now()

      // 连续专注提醒：任意输入都视为在工作；伸展是一次性动作，结束后自动回到待机
      workStartedAt ??= now
      if (shouldRemindRest(workStartedAt, now, lastRestRemindAt)) {
        lastRestRemindAt = now
        workStartedAt = now
        say('bongocat:rest', {}, { durationMs: 6000 })
        eventBus.emit('animation:request', {
          action: 'stretch',
          once: true,
          priority: 9,
          durationMs: STRETCH_DURATION_MS,
          restart: true,
        })
        return
      }

      if (payload.type === 'keyboard') {
        if (!active.keyboard) {
          return
        }
        const displayed = normalizeBongoKeys(active.keys)
        const keys = (payload.keys ?? []).filter((key) => displayed.includes(key))
        if (keys.length === 0) {
          // 只点亮当前显示出来的键帽；未显示 / 未识别的按键不驱动画面
          return
        }
        const profile = BONGO_REACTION_PROFILES[active.sensitivity]
        keyWindow.push({ at: now, count: payload.count })
        keyWindow = keyWindow.filter((entry) => now - entry.at <= profile.keyWindowMs)
        const total = keyWindow.reduce((sum, entry) => sum + entry.count, 0)
        const fast = isFastTyping(total, active.sensitivity)
        keySeq += 1
        update({ fast, keyPulse: { id: keySeq, keys, fast } })
        keyTimer = clearTimer(keyTimer)
        keyTimer = setTimeout(() => {
          keyTimer = null
          update({ keyPulse: null })
        }, KEY_PULSE_MS)
        scheduleIdleReset()
        return
      }

      if (!active.mouse) {
        return
      }
      if (payload.type === 'mouse-click') {
        const buttons = payload.buttons ?? []
        if (buttons.length === 0) {
          // 鼠标侧键等非白名单按键不点亮
          return
        }
        clickSeq += 1
        update({ clickPulse: { id: clickSeq, buttons } })
        clickTimer = clearTimer(clickTimer)
        clickTimer = setTimeout(() => {
          clickTimer = null
          update({ clickPulse: null })
        }, CLICK_PULSE_MS)
        scheduleIdleReset()
        return
      }

      if (payload.type === 'mouse-wheel') {
        // 滚动滚轮：中键亮起并保持，滚动期间每次脉冲都会续期；停止滚动后延时熄灭
        update({ wheelActive: true })
        wheelTimer = clearTimer(wheelTimer)
        wheelTimer = setTimeout(() => {
          wheelTimer = null
          update({ wheelActive: false })
        }, WHEEL_HOLD_MS)
        scheduleIdleReset()
        return
      }

      // 鼠标移动：按灵敏度限制反应频率，朝滑动方向让道具与小颖一起滑过去
      const profile = BONGO_REACTION_PROFILES[active.sensitivity]
      if (now - lastMouseMoveAt < profile.mouseMinGapMs) {
        return
      }
      lastMouseMoveAt = now
      const dirX = payload.dirX ?? 0
      const dirY = payload.dirY ?? 0
      if (dirX !== 0 || dirY !== 0) {
        update({
          mouseOffset: { x: dirX * MOUSE_PROP_X, y: dirY * MOUSE_PROP_Y },
          lean: { x: dirX * PET_LEAN_X, y: dirY * PET_LEAN_Y, rotate: dirX * PET_LEAN_ROTATE },
        })
        leanTimer = clearTimer(leanTimer)
        leanTimer = setTimeout(() => {
          leanTimer = null
          update({ mouseOffset: ZERO_POINT, lean: ZERO_LEAN })
        }, LEAN_HOLD_MS)
      }
      scheduleIdleReset()
    }

    const applySettings = (next: BongoCatSettings | null): void => {
      settings = next
      if (!next?.enabled) {
        idleTimer = clearTimer(idleTimer)
        keyTimer = clearTimer(keyTimer)
        clickTimer = clearTimer(clickTimer)
        wheelTimer = clearTimer(wheelTimer)
        leanTimer = clearTimer(leanTimer)
        keyWindow = []
        workStartedAt = null
        lastMouseMoveAt = Number.NEGATIVE_INFINITY
        if (!cancelled) {
          setVisual(IDLE_VISUAL)
        }
        resetAnimationIfBongo()
        return
      }
      if (!next.keyboard) {
        keyWindow = []
        keyTimer = clearTimer(keyTimer)
      }
      if (!next.mouse) {
        leanTimer = clearTimer(leanTimer)
        clickTimer = clearTimer(clickTimer)
        wheelTimer = clearTimer(wheelTimer)
      }
      if (!cancelled) {
        const keys = normalizeBongoKeys(next.keys)
        setVisual((previous) => ({
          ...previous,
          visible: next.keyboard || next.mouse,
          keyboard: next.keyboard,
          mouse: next.mouse,
          keys,
          fast: next.keyboard ? previous.fast : false,
          keyPulse:
            next.keyboard && previous.keyPulse?.keys.every((key) => keys.includes(key)) === true
              ? previous.keyPulse
              : null,
          clickPulse: next.mouse ? previous.clickPulse : null,
          wheelActive: next.mouse ? previous.wheelActive : false,
          mouseOffset: next.mouse ? previous.mouseOffset : ZERO_POINT,
          lean: next.mouse ? previous.lean : ZERO_LEAN,
        }))
      }
    }

    window.xuying.bongoCat
      .getState()
      .then((state) => {
        if (!cancelled) {
          applySettings(state.settings)
        }
      })
      .catch((error: unknown) => {
        console.error('[bongocat] 读取设置失败', error)
      })

    const offActivity = window.xuying.bongoCat.onActivity((payload) => {
      handleActivity(payload)
    })
    const offChanged = window.xuying.bongoCat.onChanged((state) => {
      applySettings(state.settings)
    })

    return () => {
      cancelled = true
      offActivity()
      offChanged()
      clearTimer(idleTimer)
      clearTimer(keyTimer)
      clearTimer(clickTimer)
      clearTimer(wheelTimer)
      clearTimer(leanTimer)
    }
  }, [])

  return visual
}
