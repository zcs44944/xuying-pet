import { useEffect } from 'react'
import type { ActionName } from '@shared/types/character'
import { animationEngine } from '@/core/animation-engine/instance'
import { eventBus } from '@/core/event-bus'
import { say } from '@/modules/chat'

/** 待机时随机展示的轻动作（不打断用户操作，只在 idle 时偶尔露个脸） */
const IDLE_ACTIONS: readonly ActionName[] = [
  'sit',
  'peek',
  'stretch',
  'wave',
  'happy',
  'surprised',
  'walk',
  'coquetry',
]

/** 夜间只做安静的小动作 */
const NIGHT_IDLE_ACTIONS: readonly ActionName[] = ['peek', 'stretch']

/** 两次随机小动作的最小 / 最大间隔（毫秒） */
const MIN_DELAY_MS = 16_000
const MAX_DELAY_MS = 38_000

/** 每个小动作的展示时长（毫秒） */
const ACTION_DURATION_MS = 3400

/** 随机小动作伴随说一句的概率 */
const CHAT_CHANCE = 0.35

/** 两次微动作（眨眼 / 说话 / 咯咯笑）的最小 / 最大间隔（毫秒） */
const MICRO_MIN_DELAY_MS = 2_600
const MICRO_MAX_DELAY_MS = 6_800

/** 基态动作名（与动画引擎的 BASE_ACTION 一致） */
const BASE_ACTION = 'idle'

/**
 * 从微动作池里随机挑一个：眨眼占大头，偶尔咯咯笑，气泡正在显示时更容易说话。
 */
function pickMicroAction(bubbleVisible: boolean): 'blink' | 'talk' | 'giggle' {
  const roll = Math.random()
  if (bubbleVisible && roll < 0.5) {
    return 'talk'
  }
  if (roll < 0.62) {
    return 'blink'
  }
  if (roll < 0.82) {
    return 'giggle'
  }
  return 'talk'
}

/**
 * 待机「小动作」调度：每隔十几到三十几秒随机做一个轻动作（坐下 / 探头 / 伸懒腰 /
 * 招手 / 开心 / 惊讶），让桌宠像活物一样自己动起来，而不是一张静止贴纸。
 *
 * 另有一条更快的「微动作」循环（2.6~6.8 秒）：基态站立时随机眨眼 / 说话 / 咯咯笑，
 * 让她一直有生命感。
 *
 * @param enabled 拖动中或菜单打开时传 false 暂停调度
 */
export function usePetIdleBehavior(enabled = true): void {
  useEffect(() => {
    if (!enabled) {
      return
    }
    let disposed = false
    let timer: ReturnType<typeof setTimeout> | null = null
    let microTimer: ReturnType<typeof setTimeout> | null = null

    const schedule = (): void => {
      const delay = MIN_DELAY_MS + Math.random() * (MAX_DELAY_MS - MIN_DELAY_MS)
      timer = setTimeout(() => {
        if (disposed) {
          return
        }
        const hour = new Date().getHours()
        const isNight = hour >= 23 || hour < 7
        const pool = isNight ? NIGHT_IDLE_ACTIONS : IDLE_ACTIONS
        const action = pool[Math.floor(Math.random() * pool.length)] ?? 'peek'
        eventBus.emit('animation:request', {
          action,
          once: true,
          priority: 2,
          durationMs: ACTION_DURATION_MS,
          restart: true,
        })
        if (Math.random() < CHAT_CHANCE) {
          say('chat', {}, { durationMs: 3800 })
        }
        schedule()
      }, delay)
    }

    const scheduleMicro = (): void => {
      const delay = MICRO_MIN_DELAY_MS + Math.random() * (MICRO_MAX_DELAY_MS - MICRO_MIN_DELAY_MS)
      microTimer = setTimeout(() => {
        if (disposed) {
          return
        }
        // 只有在基态站立时才做微动作，不打断任何进行中的动作 / 交互
        if (animationEngine.getSnapshot().action === BASE_ACTION) {
          const bubbleVisible = Boolean(document.querySelector('.pet-bubble'))
          const micro = pickMicroAction(bubbleVisible)
          eventBus.emit('animation:request', {
            action: micro,
            once: true,
            restart: true,
          })
        }
        scheduleMicro()
      }, delay)
    }

    schedule()
    scheduleMicro()
    return () => {
      disposed = true
      if (timer !== null) {
        clearTimeout(timer)
      }
      if (microTimer !== null) {
        clearTimeout(microTimer)
      }
    }
  }, [enabled])
}
