import { useEffect, useState } from 'react'
import { eventBus } from '@/core/event-bus'
import { getFeedItemImageUrl } from '@/modules/feeding/item-images'

/** 被接受时道具展示的时长（与吃喝动作同步） */
const SHOWN_ACCEPTED_MS = 2700

/** 被拒绝时道具短暂亮出后的时长 */
const SHOWN_REJECTED_MS = 1500

interface FeedItemVisual {
  /** 递增 id：同一次投喂刷新一次动画 */
  id: number
  itemId: string
  imageUrl: string
  accepted: boolean
}

/** 投喂道具展示状态；null 表示当前没有道具 */
export function useFeedItem(): FeedItemVisual | null {
  const [visual, setVisual] = useState<FeedItemVisual | null>(null)

  useEffect(() => {
    let disposed = false
    let hideTimer: ReturnType<typeof setTimeout> | null = null
    let seq = 0
    const offShow = eventBus.on('feed:item', ({ itemId, accepted }) => {
      if (disposed) {
        return
      }
      const imageUrl = getFeedItemImageUrl(itemId)
      if (!imageUrl) {
        return
      }
      seq += 1
      setVisual({ id: seq, itemId, imageUrl, accepted })
      if (hideTimer !== null) {
        clearTimeout(hideTimer)
      }
      hideTimer = setTimeout(
        () => {
          hideTimer = null
          if (!disposed) {
            setVisual(null)
          }
        },
        accepted ? SHOWN_ACCEPTED_MS : SHOWN_REJECTED_MS,
      )
    })
    return () => {
      disposed = true
      if (hideTimer !== null) {
        clearTimeout(hideTimer)
      }
      offShow()
    }
  }, [])

  return visual
}
