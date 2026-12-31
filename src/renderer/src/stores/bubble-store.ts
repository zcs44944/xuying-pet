import { create } from 'zustand'

/** 气泡默认展示时长（毫秒） */
export const DEFAULT_BUBBLE_DURATION_MS = 4500

interface BubbleState {
  /** 当前气泡文案；null 表示尚未说过话 */
  message: string | null
  /** 每次显示递增，用作 key 重放淡入动效 */
  bubbleId: number
  /** 是否可见 */
  visible: boolean
  /** 显示一条气泡（自动替换上一条并重新计时） */
  show: (message: string, durationMs?: number) => void
  /** 立即隐藏气泡 */
  hide: () => void
}

let hideTimer: ReturnType<typeof setTimeout> | null = null

/** 桌宠气泡状态（Zustand） */
export const useBubbleStore = create<BubbleState>((set, get) => ({
  message: null,
  bubbleId: 0,
  visible: false,
  show: (message, durationMs = DEFAULT_BUBBLE_DURATION_MS) => {
    if (hideTimer !== null) {
      clearTimeout(hideTimer)
    }
    set((state) => ({ message, bubbleId: state.bubbleId + 1, visible: true }))
    hideTimer = setTimeout(() => {
      hideTimer = null
      get().hide()
    }, durationMs)
  },
  hide: () => {
    if (hideTimer !== null) {
      clearTimeout(hideTimer)
      hideTimer = null
    }
    set({ visible: false })
  },
}))
