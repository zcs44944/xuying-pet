import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { EffectName } from '@shared/types/character'
import type { PetPosition } from '@shared/types/pet-window'
import { eventBus } from '@/core/event-bus'
import { useBongoCat } from '@/hooks/use-bongo-cat'
import { useMoodReaction } from '@/hooks/use-mood-reaction'
import { usePetAnimation } from '@/hooks/use-pet-animation'
import { usePetChat } from '@/hooks/use-pet-chat'
import { usePetIdleBehavior } from '@/hooks/use-pet-idle-behavior'
import { usePetStatus } from '@/hooks/use-pet-status'
import { useReminders } from '@/hooks/use-reminders'
import { PetMenu } from '@/modules/pet-menu/PetMenu'
import { useBubbleStore } from '@/stores/bubble-store'

/** 指针移动超过该距离（px）才判定为拖动，否则视为点击 */
const DRAG_THRESHOLD_PX = 4

/** 两次点击间隔小于该值（ms）判定为双击 */
const DOUBLE_CLICK_INTERVAL_MS = 320

/** 程序化动效名 -> CSS 类名 */
const EFFECT_CLASS: Record<EffectName, string> = {
  breathe: 'pet-effect-breathe',
  bounce: 'pet-effect-bounce',
  sway: 'pet-effect-sway',
  shake: 'pet-effect-shake',
  nod: 'pet-effect-nod',
  float: 'pet-effect-float',
  type: 'pet-effect-type',
  'type-fast': 'pet-effect-type-fast',
  lean: 'pet-effect-lean',
  stretch: 'pet-effect-stretch',
  none: '',
}

interface DragSession {
  pointerId: number
  startScreenX: number
  startScreenY: number
  startWindowX: number
  startWindowY: number
  moved: boolean
}

/**
 * 桌宠主界面：透明悬浮的角色 + 台词气泡 + 快捷菜单。
 * 交互：单击随机反应、双击 / 右键打开菜单、按住拖动并记忆位置。
 */
export function PetHome(): React.JSX.Element {
  const [position, setPosition] = useState<PetPosition | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const dragRef = useRef<DragSession | null>(null)
  const lastClickAtRef = useRef(0)
  const animation = usePetAnimation()
  const bubble = useBubbleStore()

  usePetChat()
  usePetStatus()
  useBongoCat()
  useReminders()
  usePetIdleBehavior(!menuOpen && !isDragging)
  useMoodReaction()

  useEffect(() => {
    let disposed = false
    void window.xuying.petWindow
      .getState()
      .then((state) => {
        if (!disposed) {
          setPosition(state.position)
        }
      })
      .catch((error: unknown) => {
        console.error('[pet] 读取窗口状态失败', error)
      })
    // 缩放桌宠时主进程会以右下角为锚点调整窗口位置，这里同步拖动基准
    const offMoved = window.xuying.petWindow.onMoved((nextPosition) => {
      setPosition(nextPosition)
    })
    return () => {
      disposed = true
      offMoved()
    }
  }, [])

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 || !position) {
        return
      }
      event.currentTarget.setPointerCapture(event.pointerId)
      dragRef.current = {
        pointerId: event.pointerId,
        startScreenX: event.screenX,
        startScreenY: event.screenY,
        startWindowX: position.x,
        startWindowY: position.y,
        moved: false,
      }
    },
    [position],
  )

  const handlePointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (drag?.pointerId !== event.pointerId) {
      return
    }
    const deltaX = event.screenX - drag.startScreenX
    const deltaY = event.screenY - drag.startScreenY
    if (!drag.moved && Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD_PX) {
      return
    }
    if (!drag.moved) {
      drag.moved = true
      setIsDragging(true)
      eventBus.emit('pet:drag-start', { at: Date.now() })
    }
    window.xuying.petWindow.move(drag.startWindowX + deltaX, drag.startWindowY + deltaY)
  }, [])

  const handlePointerEnd = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (drag?.pointerId !== event.pointerId) {
      return
    }
    dragRef.current = null
    setIsDragging(false)

    if (!drag.moved) {
      const now = Date.now()
      const isDoubleClick = now - lastClickAtRef.current <= DOUBLE_CLICK_INTERVAL_MS
      lastClickAtRef.current = isDoubleClick ? 0 : now
      if (isDoubleClick) {
        // 双击：打开快捷交互菜单
        setMenuOpen(true)
        return
      }
      // 单击：由动画引擎随机播放互动反应，对话模块接话说一句
      eventBus.emit('pet:clicked', { at: now })
      return
    }

    eventBus.emit('pet:drag-end', { at: Date.now() })
    const deltaX = event.screenX - drag.startScreenX
    const deltaY = event.screenY - drag.startScreenY
    void window.xuying.petWindow
      .commitPosition(drag.startWindowX + deltaX, drag.startWindowY + deltaY, true)
      .then((finalPosition) => {
        setPosition(finalPosition)
      })
      .catch((error: unknown) => {
        console.error('[pet] 提交窗口位置失败', error)
      })
  }, [])

  const effectClass = EFFECT_CLASS[animation.effect]
  const effectStyle =
    animation.effect === 'none' ? undefined : { animationDuration: `${animation.durationMs}ms` }

  return (
    <main
      className="relative flex h-full w-full items-end justify-center bg-transparent"
      onContextMenu={(event) => {
        event.preventDefault()
        setMenuOpen(true)
      }}
    >
      {/* 角色：可拖动 / 可点击；气泡贴在角色头顶 */}
      <div
        className={`relative mb-5 h-[270px] w-[220px] cursor-grab touch-none select-none active:cursor-grabbing ${
          isDragging ? 'pet-drag-sway' : ''
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        {/* 台词气泡：紧贴角色头顶 */}
        {bubble.visible && bubble.message && (
          <div
            key={bubble.bubbleId}
            role="status"
            className="pet-bubble pointer-events-none absolute bottom-full left-1/2 z-10 mb-[-6px] w-max max-w-[228px] -translate-x-1/2 rounded-[16px] border border-line bg-white/95 px-3.5 py-2 text-center text-[13px] leading-[18px] text-ink shadow-[0_6px_16px_rgba(139,108,246,0.18)] backdrop-blur"
          >
            {bubble.message}
          </div>
        )}

        <div key={animation.token} className={`h-full w-full ${effectClass}`} style={effectStyle}>
          <img
            src={animation.imageUrl}
            alt={`小颖 · ${animation.action}`}
            className="h-full w-full object-contain drop-shadow-[0_10px_16px_rgba(139,108,246,0.22)]"
            draggable={false}
          />
        </div>
      </div>

      {/* 快捷交互菜单 */}
      {menuOpen && (
        <PetMenu
          onClose={() => {
            setMenuOpen(false)
          }}
        />
      )}
    </main>
  )
}
