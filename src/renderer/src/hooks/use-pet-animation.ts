import { useEffect, useState } from 'react'
import type { ActionName } from '@shared/types/character'
import type { TrayState } from '@shared/types/tray'
import type { AnimationSnapshot } from '@/core/animation-engine/animation-engine'
import { animationEngine } from '@/core/animation-engine/instance'
import { eventBus } from '@/core/event-bus'

/** 点击桌宠时随机触发的一次性反应 */
const CLICK_REACTIONS: readonly ActionName[] = ['wave', 'happy', 'surprised', 'coquetry']

/** 动作 -> 托盘图标状态（未列出的动作统一显示正常图标） */
const TRAY_STATE_BY_ACTION: Partial<Record<ActionName, TrayState>> = {
  happy: 'happy',
  angry: 'angry',
  sad: 'sad',
  sleep: 'sleep',
}

let lastTrayAction: ActionName | null = null

/** 把角色当前动作同步到托盘图标（窗口隐藏时交给托盘自身管理） */
function syncTrayState(action: ActionName): void {
  if (lastTrayAction === action || document.visibilityState === 'hidden') {
    lastTrayAction = action
    return
  }
  lastTrayAction = action
  const trayState: TrayState = TRAY_STATE_BY_ACTION[action] ?? 'normal'
  void window.xuying.tray.setState(trayState).catch((error: unknown) => {
    console.error('[tray] 同步托盘状态失败', error)
  })
}

function pickClickReaction(): ActionName {
  const index = Math.floor(Math.random() * CLICK_REACTIONS.length)
  return CLICK_REACTIONS[index] ?? 'wave'
}

/**
 * 把动画引擎接入 React：订阅事件总线（动画请求 / 点击 / 换装），返回当前动画快照，
 * 并把动作变化同步到托盘图标状态。
 */
export function usePetAnimation(): AnimationSnapshot {
  const engine = animationEngine
  const [snapshot, setSnapshot] = useState<AnimationSnapshot>(() => engine.getSnapshot())

  useEffect(() => {
    const unsubscribeEngine = engine.subscribe((next) => {
      setSnapshot(next)
      syncTrayState(next.action as ActionName)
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
