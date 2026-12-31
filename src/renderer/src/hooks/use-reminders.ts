import { useEffect } from 'react'
import { eventBus } from '@/core/event-bus'
import { sayText } from '@/modules/chat'

/** 提醒伴随动作的展示时长（毫秒） */
const REMINDER_ACTION_DURATION_MS = 4200

/**
 * 主动提醒接线（桌宠窗口）：订阅主进程推送的提醒消息
 * （整点报时 / 久坐 / 睡觉 / 自定义日程 / 节日节气 / 生日纪念 / 天气 / 随机事件），
 * 显示气泡并按需播放一次性动作。
 */
export function useReminders(): void {
  useEffect(() => {
    const offFired = window.xuying.reminder.onFired((message) => {
      sayText(message.text, { durationMs: 6500 })
      if (message.action) {
        eventBus.emit('animation:request', {
          action: message.action,
          once: true,
          priority: 9,
          durationMs: REMINDER_ACTION_DURATION_MS,
          restart: true,
        })
      }
    })
    return () => {
      offFired()
    }
  }, [])
}
