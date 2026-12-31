import { useEffect } from 'react'
import { eventBus } from '@/core/event-bus'
import { getGreetingScene, say } from '@/modules/chat'

/**
 * 台词气泡接线：启动问候 + 点击 / 拖动结束的随机台词。
 * 换装、音乐等由具体交互入口直接触发台词。
 */
export function usePetChat(): void {
  useEffect(() => {
    say(getGreetingScene(new Date().getHours()), {}, { durationMs: 6000 })
    const offClick = eventBus.on('pet:clicked', () => {
      say('click')
    })
    const offDragEnd = eventBus.on('pet:drag-end', () => {
      say('drag-end')
    })
    return () => {
      offClick()
      offDragEnd()
    }
  }, [])
}
