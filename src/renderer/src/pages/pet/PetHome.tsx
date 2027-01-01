import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { PET_STAGE_INSET, PET_STAGE_SIZE } from '@shared/constants'
import type { BongoKeyName } from '@shared/types/bongocat'
import type { EffectName } from '@shared/types/character'
import type { PetPosition } from '@shared/types/pet-window'
import { eventBus } from '@/core/event-bus'
import { useBongoCat } from '@/hooks/use-bongo-cat'
import { useMoodReaction } from '@/hooks/use-mood-reaction'
import { usePetAnimation } from '@/hooks/use-pet-animation'
import { usePetChat } from '@/hooks/use-pet-chat'
import { usePetIdleBehavior } from '@/hooks/use-pet-idle-behavior'
import { usePetPassthrough } from '@/hooks/use-pet-passthrough'
import { usePetStatus } from '@/hooks/use-pet-status'
import { useReminders } from '@/hooks/use-reminders'
import { BongoDesk } from '@/modules/bongocat/BongoDesk'
import { PetMenu } from '@/modules/pet-menu/PetMenu'
import { useBubbleStore } from '@/stores/bubble-store'

/** 指针移动超过该距离（px）才判定为拖动，否则视为点击 */
const DRAG_THRESHOLD_PX = 4

/** 两次点击间隔小于该值（ms）判定为双击 */
const DOUBLE_CLICK_INTERVAL_MS = 320

/** 气泡最大宽度（px）：不随桌宠缩放，保持小字号易读且不超出窗口 */
const BUBBLE_MAX_WIDTH_PX = 200

/** 鼠标点击时桌宠主体的按压反馈时长（ms） */
const CLICK_TAP_DURATION_MS = 240

/** 按下 W / A / S / D 时主体朝按键方向轻点的位移与微倾（朝哪个键按，就往哪边点一下） */
const KEY_TAP_MOTION: Record<BongoKeyName, { x: number; y: number; rotate: number }> = {
  w: { x: 0, y: -3, rotate: 0 },
  a: { x: -2.5, y: -1, rotate: -2.2 },
  s: { x: 0, y: 2.5, rotate: 0 },
  d: { x: 2.5, y: -1, rotate: 2.2 },
}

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
 * 桌宠主界面：透明悬浮的角色 + 台词气泡 + 快捷菜单 + BongoCat 键鼠道具。
 *
 * 尺寸与穿透：
 * - 窗口固定大小、不随缩放 resize；缩放由 CSS transform 在渲染层完成（以右下角为锚点），
 *   因此拖动「桌宠大小」滑块时窗口不移动、不重排，不会抖动；
 * - 窗口默认鼠标穿透，只有指针落在小颖轮廓（alpha 蒙版）、气泡、菜单或键鼠道具上时
 *   才切回可点击状态，其余透明区域点击直达桌面。
 *
 * 交互：单击随机反应、双击 / 右键打开菜单、按住拖动并记忆位置。
 */
export function PetHome(): React.JSX.Element {
  const [position, setPosition] = useState<PetPosition | null>(null)
  const [scale, setScale] = useState(1)
  const [isDragging, setIsDragging] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const dragRef = useRef<DragSession | null>(null)
  const lastClickAtRef = useRef(0)
  const tapRef = useRef<HTMLDivElement>(null)
  const animation = usePetAnimation()
  const bubble = useBubbleStore()
  const bongo = useBongoCat()

  usePetChat()
  usePetStatus()
  useReminders()
  usePetIdleBehavior(!menuOpen && !isDragging && !bongo.visible)
  useMoodReaction()
  usePetPassthrough({ imageUrl: animation.imageUrl, holdInteractive: isDragging })

  useEffect(() => {
    let disposed = false
    void window.xuying.petWindow
      .getState()
      .then((state) => {
        if (!disposed) {
          setPosition(state.position)
          setScale(state.appearance.scale)
        }
      })
      .catch((error: unknown) => {
        console.error('[pet] 读取窗口状态失败', error)
      })
    // 主进程重置窗口位置时同步拖动基准
    const offMoved = window.xuying.petWindow.onMoved((nextPosition) => {
      setPosition(nextPosition)
    })
    // 设置页拖动大小 / 不透明度滑块时实时同步缩放
    const offAppearance = window.xuying.petWindow.onAppearance((appearance) => {
      setScale(appearance.scale)
    })
    return () => {
      disposed = true
      offMoved()
      offAppearance()
    }
  }, [])

  // BongoCat：按下 W / A / S / D 时主体朝对应按键方向轻点一下，不再整张立绘抖动
  const keyPulseId = bongo.keyPulse?.id ?? 0
  const keyName: BongoKeyName = bongo.keyPulse?.keys[0] ?? 'w'
  const keyFast = bongo.keyPulse?.fast ?? false
  useEffect(() => {
    const node = tapRef.current
    if (keyPulseId === 0 || !node || typeof node.animate !== 'function') {
      return undefined
    }
    const motion = KEY_TAP_MOTION[keyName]
    const tap = node.animate(
      [
        { transform: 'translate(0px, 0px) rotate(0deg)' },
        {
          transform: `translate(${motion.x}px, ${motion.y}px) rotate(${motion.rotate}deg)`,
        },
        { transform: 'translate(0px, 0px) rotate(0deg)' },
      ],
      { duration: keyFast ? 110 : 150, easing: 'ease-out' },
    )
    return () => {
      tap.cancel()
    }
  }, [keyPulseId, keyName, keyFast])

  // BongoCat：鼠标左键 / 右键点击时主体轻轻按一下
  const clickPulseId = bongo.clickPulse?.id ?? 0
  useEffect(() => {
    const node = tapRef.current
    if (clickPulseId === 0 || !node || typeof node.animate !== 'function') {
      return undefined
    }
    const press = node.animate(
      [
        { transform: 'translateY(0) scale(1, 1)' },
        { transform: 'translateY(2px) scale(1.015, 0.975)' },
        { transform: 'translateY(0) scale(1, 1)' },
      ],
      { duration: CLICK_TAP_DURATION_MS, easing: 'ease-out' },
    )
    return () => {
      press.cancel()
    }
  }, [clickPulseId])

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

  // 气泡不随桌宠缩放：位置按缩放后的视觉中心 / 头顶实时计算（相对右下角锚定的舞台）
  const bubbleLeft = PET_STAGE_SIZE - (PET_STAGE_SIZE * scale) / 2
  const bubbleBottom = PET_STAGE_SIZE * scale - 4

  const followStyle: CSSProperties = {
    transform: `translate(${bongo.lean.x}px, ${bongo.lean.y}px) rotate(${bongo.lean.rotate}deg)`,
    transition: 'transform 150ms ease-out',
  }

  return (
    <main
      className="pointer-events-none relative h-full w-full bg-transparent"
      onContextMenu={(event) => {
        event.preventDefault()
        setMenuOpen(true)
      }}
    >
      {/* 舞台：固定在窗口右下角，缩放以右下角为锚点（窗口尺寸不变） */}
      <div
        className="pointer-events-none absolute"
        style={{
          width: PET_STAGE_SIZE,
          height: PET_STAGE_SIZE,
          right: PET_STAGE_INSET,
          bottom: PET_STAGE_INSET,
        }}
      >
        {/* 台词气泡：不随桌宠缩放，始终贴在角色头顶 */}
        {bubble.visible && bubble.message && (
          <div
            key={bubble.bubbleId}
            role="status"
            data-pet-hit="ui"
            className="pet-bubble pointer-events-auto absolute z-20 w-max -translate-x-1/2 rounded-[16px] border border-line bg-white/95 px-3.5 py-2 text-center text-[13px] leading-[18px] break-words text-ink shadow-[0_6px_16px_rgba(139,108,246,0.18)] backdrop-blur"
            style={{ left: bubbleLeft, bottom: bubbleBottom, maxWidth: BUBBLE_MAX_WIDTH_PX }}
          >
            {bubble.message}
          </div>
        )}

        {/* 缩放层：纯 CSS transform，拖动大小滑块时平滑缩放 */}
        <div
          className="absolute inset-0"
          style={{ transform: `scale(${scale})`, transformOrigin: 'bottom right' }}
        >
          {/* 跟随层：BongoCat 模式下随鼠标滑动方向平移 / 倾斜 */}
          <div
            className="bongo-follow pointer-events-auto relative h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
            style={followStyle}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
          >
            {/* 敲击层：键盘敲击 / 鼠标点击时由 Web Animations API 驱动轻点 */}
            <div ref={tapRef} className="h-full w-full">
              <div
                key={animation.token}
                className={`relative h-full w-full ${effectClass}`}
                style={effectStyle}
              >
                <img
                  data-pet-hit="contour"
                  src={animation.imageUrl}
                  alt={`小颖 · ${animation.action}`}
                  className="pointer-events-auto h-full w-full object-contain drop-shadow-[0_10px_16px_rgba(139,108,246,0.22)]"
                  draggable={false}
                />
              </div>
            </div>

            {/* BongoCat 键鼠桌面道具 */}
            {bongo.visible && (
              <BongoDesk
                keyboard={bongo.keyboard}
                mouse={bongo.mouse}
                fast={bongo.fast}
                keyPulse={bongo.keyPulse}
                clickPulse={bongo.clickPulse}
                mouseOffset={bongo.mouseOffset}
              />
            )}
          </div>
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
