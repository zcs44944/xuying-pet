import { useState } from 'react'
import { listFeedItems, type FeedItemId } from '@shared/data/feed-items'
import { MOOD_LEVEL_META } from '@shared/domain/status-engine'
import type { FeedItemType } from '@shared/types/pet'
import { eventBus } from '@/core/event-bus'
import { say } from '@/modules/chat'
import { feedPet } from '@/modules/feeding'
import { usePetStatusStore } from '@/stores/pet-status-store'
import { PET_MENU_ITEMS, type PetMenuItem } from './menu-items'

interface PetMenuProps {
  /** 关闭菜单 */
  onClose: () => void
}

/** 菜单内部视图 */
type MenuView = 'main' | 'feed' | 'drink'

const FEED_VIEW_META: Record<Exclude<MenuView, 'main'>, { title: string; type: FeedItemType }> = {
  feed: { title: '喂食', type: 'food' },
  drink: { title: '饮料', type: 'drink' },
}

/**
 * 桌宠快捷交互菜单：右键或双击角色打开。
 * 已实现项直接可用；未实现项标注"soon"并给出提示台词，不伪装功能。
 * 换装会打开独立的「换装间」窗口（可同时查看全部服装与试穿）。
 */
export function PetMenu({ onClose }: PetMenuProps): React.JSX.Element {
  const [view, setView] = useState<MenuView>('main')
  const snapshot = usePetStatusStore((state) => state.snapshot)

  const openWardrobe = (): void => {
    void window.xuying.wardrobe.open().catch((error: unknown) => {
      console.error('[pet] 打开换装间失败', error)
      say('menu-locked')
    })
    onClose()
  }

  const openSettings = (): void => {
    void window.xuying.settings.open().catch((error: unknown) => {
      console.error('[pet] 打开配置中心失败', error)
      say('menu-locked')
    })
    onClose()
  }

  const handleItemClick = (item: PetMenuItem): void => {
    if (!item.available) {
      say('menu-locked')
      return
    }
    switch (item.id) {
      case 'costume':
        openWardrobe()
        break
      case 'feed':
        setView('feed')
        break
      case 'drink':
        setView('drink')
        break
      case 'music':
        eventBus.emit('animation:request', {
          action: 'music',
          once: true,
          durationMs: 8000,
          restart: true,
        })
        say('music')
        void window.xuying.randomEvent.reportActivity({ kind: 'music' }).catch((error: unknown) => {
          console.error('[pet] 上报听歌行为失败', error)
        })
        onClose()
        break
      case 'settings':
        openSettings()
        break
      case 'chat':
        say('chat', {}, { durationMs: 5500 })
        void window.xuying.randomEvent.reportActivity({ kind: 'chat' }).catch((error: unknown) => {
          console.error('[pet] 上报聊天行为失败', error)
        })
        onClose()
        break
      default:
        onClose()
        break
    }
  }

  const handleFeedSelect = (itemId: FeedItemId): void => {
    void feedPet(itemId).catch((error: unknown) => {
      console.error('[pet] 投喂失败', error)
      say('menu-locked')
    })
    onClose()
  }

  const renderBackHeader = (title: string): React.JSX.Element => (
    <div className="flex items-center justify-between px-2 py-1">
      <button
        type="button"
        onClick={() => {
          setView('main')
        }}
        className="text-[11px] text-ink-secondary hover:text-primary"
      >
        ‹ 返回
      </button>
      <span className="text-[11px] font-medium text-ink-secondary">{title}</span>
    </div>
  )

  return (
    <div className="absolute inset-0 z-20" onPointerDown={onClose}>
      <div
        className="absolute top-[72px] right-3 w-[150px] rounded-[18px] border border-line bg-white/95 p-1.5 shadow-[0_8px_24px_rgba(139,108,246,0.22)] backdrop-blur"
        onPointerDown={(event) => {
          event.stopPropagation()
        }}
        onContextMenu={(event) => {
          event.preventDefault()
        }}
      >
        {view === 'main' && (
          <>
            {snapshot && (
              <div className="mx-1 mb-1 flex items-center justify-between rounded-[12px] bg-primary-soft px-2.5 py-1.5 text-[10px] leading-none text-ink-secondary">
                <span>
                  {MOOD_LEVEL_META[snapshot.moodLevel].emoji}{' '}
                  {MOOD_LEVEL_META[snapshot.moodLevel].label}
                </span>
                <span>🍚 {Math.round(snapshot.status.fullness)}</span>
              </div>
            )}
            <nav aria-label="快捷交互菜单">
              {PET_MENU_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    handleItemClick(item)
                  }}
                  className={`flex w-full items-center gap-2 rounded-[12px] px-2.5 py-1.5 text-left text-[12px] transition-colors ${
                    item.available
                      ? 'text-ink hover:bg-primary-soft'
                      : 'cursor-not-allowed text-ink-tertiary'
                  }`}
                >
                  <span className="text-[15px] leading-none">{item.icon}</span>
                  <span className="flex-1">{item.label}</span>
                  {!item.available && (
                    <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] leading-none text-ink-tertiary">
                      soon
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </>
        )}

        {(view === 'feed' || view === 'drink') && (
          <div>
            {renderBackHeader(FEED_VIEW_META[view].title)}
            <div className="mt-0.5 max-h-[250px] overflow-y-auto">
              {listFeedItems(FEED_VIEW_META[view].type).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    handleFeedSelect(item.id as FeedItemId)
                  }}
                  className="flex w-full items-center gap-2 rounded-[12px] px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-primary-soft"
                >
                  <span className="text-[15px] leading-none">{item.emoji}</span>
                  <span className="flex-1">{item.name}</span>
                  {item.favorite === true && <span className="text-[10px] text-primary">♥</span>}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
