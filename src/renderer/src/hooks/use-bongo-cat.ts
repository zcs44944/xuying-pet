import { useEffect } from 'react'
import { BONGO_REACTION_PROFILES, isFastTyping, shouldRemindRest } from '@shared/domain/bongocat'
import type { BongoCatSettings, InputActivityPayload } from '@shared/types/bongocat'
import type { ActionName } from '@shared/types/character'
import { animationEngine } from '@/core/animation-engine/instance'
import { eventBus } from '@/core/event-bus'
import { say } from '@/modules/chat'

/** 停止输入后多久回到待机（毫秒） */
const BONGO_IDLE_RESET_MS = 900

/** 鼠标点击反馈动作时长（毫秒） */
const MOUSE_CLICK_DURATION_MS = 380

/** 休息伸展动作时长（毫秒） */
const STRETCH_DURATION_MS = 2600

/** BongoCat 相关的动作（关闭 / 停止输入时需要回到待机） */
const BONGO_ACTIONS: readonly ActionName[] = [
  'keyboard',
  'keyboard_fast',
  'mouse_move',
  'mouse_click',
  'stretch',
]

/**
 * BongoCat 键鼠跟随接线（桌宠窗口）：
 * - 订阅主进程转发的输入活动脉冲（只有类型 / 次数 / 时间，没有任何按键内容）；
 * - 键盘敲击 → 敲击动效，快速连续输入 → 更快的敲击动效；鼠标移动 → 轻摆，点击 → 弹跳；
 * - 停止输入约 0.9 秒后回到待机；连续专注 45 分钟提醒起来休息一下；
 * - 关闭开关后立即停止响应并回到待机。
 */
export function useBongoCat(): void {
  useEffect(() => {
    let cancelled = false
    let settings: BongoCatSettings | null = null
    let idleTimer: ReturnType<typeof setTimeout> | null = null
    let keyWindow: { at: number; count: number }[] = []
    let workStartedAt: number | null = null
    let lastRestRemindAt = Number.NEGATIVE_INFINITY
    let lastMouseMoveAt = Number.NEGATIVE_INFINITY

    const clearIdleTimer = (): void => {
      if (idleTimer !== null) {
        clearTimeout(idleTimer)
        idleTimer = null
      }
    }

    const resetToIdle = (): void => {
      clearIdleTimer()
      const current = animationEngine.getSnapshot().action as ActionName
      if (BONGO_ACTIONS.includes(current)) {
        eventBus.emit('animation:request', { action: 'idle' })
      }
    }

    const scheduleIdleReset = (): void => {
      clearIdleTimer()
      idleTimer = setTimeout(() => {
        idleTimer = null
        resetToIdle()
      }, BONGO_IDLE_RESET_MS)
    }

    const playBongo = (
      action: ActionName,
      options: { once?: boolean; priority: number; durationMs?: number },
    ): void => {
      if (options.once !== true && animationEngine.getSnapshot().action === action) {
        return
      }
      eventBus.emit('animation:request', {
        action,
        once: options.once === true,
        priority: options.priority,
        durationMs: options.durationMs,
        restart: true,
      })
    }

    const handleActivity = (payload: InputActivityPayload): void => {
      const active = settings
      if (!active?.enabled) {
        return
      }
      const now = payload.at > 0 ? payload.at : Date.now()

      // 连续专注提醒：任意输入都视为在工作；伸展动画是一次性动作，结束后自动回到待机
      workStartedAt ??= now
      if (shouldRemindRest(workStartedAt, now, lastRestRemindAt)) {
        lastRestRemindAt = now
        workStartedAt = now
        say('bongocat:rest', {}, { durationMs: 6000 })
        playBongo('stretch', { once: true, priority: 9, durationMs: STRETCH_DURATION_MS })
        return
      }

      if (payload.type === 'keyboard') {
        if (!active.keyboard) {
          return
        }
        const profile = BONGO_REACTION_PROFILES[active.sensitivity]
        keyWindow.push({ at: now, count: payload.count })
        keyWindow = keyWindow.filter((entry) => now - entry.at <= profile.keyWindowMs)
        const total = keyWindow.reduce((sum, entry) => sum + entry.count, 0)
        playBongo(isFastTyping(total, active.sensitivity) ? 'keyboard_fast' : 'keyboard', {
          priority: 8,
        })
        scheduleIdleReset()
        return
      }

      if (!active.mouse) {
        return
      }
      if (payload.type === 'mouse-click') {
        playBongo('mouse_click', { once: true, priority: 8, durationMs: MOUSE_CLICK_DURATION_MS })
        scheduleIdleReset()
        return
      }

      // 鼠标移动：按灵敏度限制反应频率
      const profile = BONGO_REACTION_PROFILES[active.sensitivity]
      if (now - lastMouseMoveAt < profile.mouseMinGapMs) {
        return
      }
      lastMouseMoveAt = now
      playBongo('mouse_move', { priority: 7 })
      scheduleIdleReset()
    }

    const applySettings = (next: BongoCatSettings | null): void => {
      settings = next
      if (!next?.enabled) {
        clearIdleTimer()
        keyWindow = []
        workStartedAt = null
        lastMouseMoveAt = Number.NEGATIVE_INFINITY
        resetToIdle()
        return
      }
      if (!next.keyboard) {
        keyWindow = []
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
      clearIdleTimer()
    }
  }, [])
}
