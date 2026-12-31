import { useEffect, useRef } from 'react'
import type { ActionName } from '@shared/types/character'
import type { MoodLevel } from '@shared/types/pet'
import { eventBus } from '@/core/event-bus'
import { say, type ChatScene } from '@/modules/chat'
import { usePetStatusStore } from '@/stores/pet-status-store'

/** 心情区间 -> 情绪反馈（动作 + 台词） */
const MOOD_VISUALS: Partial<
  Record<MoodLevel, { action: ActionName; scene: ChatScene; durationMs: number }>
> = {
  angry: { action: 'angry', scene: 'mood:angry', durationMs: 4600 },
  wronged: { action: 'sad', scene: 'mood:wronged', durationMs: 4600 },
  happy: { action: 'happy', scene: 'mood:happy', durationMs: 2800 },
}

/**
 * 情绪反馈：心情区间变化时（变委屈 / 生气 / 开心）做一次对应动作并说一句话，
 * 让「心情值」不只存在数据库里，而是能从她的表情动作上看出来。
 */
export function useMoodReaction(): void {
  const moodLevel = usePetStatusStore((state) => state.snapshot?.moodLevel)
  const lastLevelRef = useRef<MoodLevel | null>(null)

  useEffect(() => {
    if (!moodLevel) {
      return
    }
    const previous = lastLevelRef.current
    lastLevelRef.current = moodLevel
    if (previous === null || previous === moodLevel) {
      return
    }
    const visual = MOOD_VISUALS[moodLevel]
    if (!visual) {
      return
    }
    // 开心时不必每次都跳一遍，偶尔表现即可
    if (moodLevel === 'happy' && Math.random() > 0.5) {
      return
    }
    eventBus.emit('animation:request', {
      action: visual.action,
      once: true,
      priority: 2,
      durationMs: visual.durationMs,
      restart: true,
    })
    say(visual.scene)
  }, [moodLevel])
}
