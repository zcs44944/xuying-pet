import { getFeedItem, type FeedItemId } from '@shared/data/feed-items'
import type { FeedOutcome } from '@shared/types/pet'
import { eventBus } from '@/core/event-bus'
import { say } from '@/modules/chat'
import { usePetStatusStore } from '@/stores/pet-status-store'

/** 吃喝动作持续时间（毫秒） */
const FEED_ACTION_DURATION_MS = 2800

/**
 * 投喂流程编排：请求主进程结算 → 播放对应动作 → 按反馈结果说一句台词。
 *
 * @returns 主进程的喂食结果；物品 id 不存在时返回 null
 */
export async function feedPet(itemId: FeedItemId): Promise<FeedOutcome | null> {
  const item = getFeedItem(itemId)
  if (!item) {
    return null
  }

  const outcome = await usePetStatusStore.getState().feed(itemId)

  if (!outcome.accepted) {
    eventBus.emit('animation:request', {
      action: 'surprised',
      once: true,
      priority: 6,
      restart: true,
    })
    // 被拒绝也亮出道具：小颖看着食物摆摆手
    eventBus.emit('feed:item', {
      itemId: item.id,
      kind: item.type,
      accepted: false,
    })
    say('feed:full')
    return outcome
  }

  eventBus.emit('animation:request', {
    action: item.action,
    once: true,
    priority: 6,
    durationMs: FEED_ACTION_DURATION_MS,
    restart: true,
  })
  // 在小颖手边亮出这次喂的食物 / 饮品
  eventBus.emit('feed:item', {
    itemId: item.id,
    kind: item.type,
    accepted: true,
  })

  // 上报给随机事件服务：若命中当天的小愿望，会获得心情奖励并返回反馈气泡
  void window.xuying.randomEvent
    .reportActivity({ kind: 'feed', itemId: item.id })
    .catch((error: unknown) => {
      console.error('[feeding] 上报随机事件行为失败', error)
    })

  switch (outcome.reaction) {
    case 'favorite':
      say('feed:favorite', { item: item.name })
      break
    case 'tease':
      say('feed:tease', { item: item.name })
      break
    default:
      say(item.action === 'drink' ? 'feed:drink' : 'feed:eat', { item: item.name })
      break
  }

  return outcome
}
