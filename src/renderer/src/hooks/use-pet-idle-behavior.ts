import { useEffect } from 'react'
import type { ActionName } from '@shared/types/character'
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

/**
 * 待机「小动作」调度：每隔十几到三十几秒随机做一个轻动作（坐下 / 探头 / 伸懒腰 /
 * 招手 / 开心 / 惊讶），让桌宠像活物一样自己动起来，而不是一张静止贴纸。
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

    schedule()
    return () => {
      disposed = true
      if (timer !== null) {
        clearTimeout(timer)
      }
    }
  }, [enabled])
}
