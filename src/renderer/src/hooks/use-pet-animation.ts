import { useEffect, useState } from 'react'
import type { ActionName } from '@shared/types/character'
import type { AnimationSnapshot } from '@/core/animation-engine/animation-engine'
import { animationEngine } from '@/core/animation-engine/instance'
import { eventBus } from '@/core/event-bus'

/** 点击桌宠时随机触发的一次性反应 */
const CLICK_REACTIONS: readonly ActionName[] = ['wave', 'happy', 'surprised']

function pickClickReaction(): ActionName {
  const index = Math.floor(Math.random() * CLICK_REACTIONS.length)
  return CLICK_REACTIONS[index] ?? 'wave'
}

/**
 * 把动画引擎接入 React：订阅事件总线（动画请求 / 点击 / 换装），返回当前动画快照。
 */
export function usePetAnimation(): AnimationSnapshot {
  const engine = animationEngine
  const [snapshot, setSnapshot] = useState<AnimationSnapshot>(() => engine.getSnapshot())

  useEffect(() => {
    const unsubscribeEngine = engine.subscribe((next) => {
      setSnapshot(next)
    })
    const offRequest = eventBus.on('animation:request', (payload) => {
      engine.request(payload)
    })
    const offClick = eventBus.on('pet:clicked', () => {
      engine.request({ action: pickClickReaction(), once: true, restart: true })
    })
    const offCostume = eventBus.on('costume:changed', ({ costumeId }) => {
      engine.setCostume(costumeId)
    })
    return () => {
      unsubscribeEngine()
      offRequest()
      offClick()
      offCostume()
    }
  }, [engine])

  return snapshot
}
