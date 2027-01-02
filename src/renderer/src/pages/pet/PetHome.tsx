import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { PET_STAGE_INSET, PET_STAGE_SIZE } from '@shared/constants'
import type { BongoKeyName } from '@shared/types/bongocat'
import type { EffectName } from '@shared/types/character'
import { eventBus } from '@/core/event-bus'
import { useBongoCat } from '@/hooks/use-bongo-cat'
import { useFeedItem } from '@/hooks/use-feed-item'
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

/** 按下已显示的键帽时主体朝按键方向轻点的位移与微倾（朝哪个键按，就往哪边点一下） */
const KEY_TAP_MOTION: Record<BongoKeyName, { x: number; y: number; rotate: number }> = {
  q: { x: -2.5, y: -2, rotate: -2.2 },
  w: { x: 0, y: -3, rotate: 0 },
  e: { x: 2.5, y: -2, rotate: 2.2 },
  r: { x: 3, y: -1, rotate: 2.5 },
  a: { x: -2.5, y: -1, rotate: -2.2 },
  s: { x: 0, y: 2.5, rotate: 0 },
  d: { x: 2.5, y: -1, rotate: 2.2 },
  f: { x: 2.5, y: 2, rotate: 2 },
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
  const [scale, setScale] = useState(1)
  const [isDragging, setIsDragging] = useState(false)
  // 按住不松手：小颖被「拎起来」，做悬挂摆荡
  const [isHeld, setIsHeld] = useState(false)
  // 换装幕布：closing = 正在放下（立绘尚未切换），opening = 幕后换装完成、正在拉开
  const [curtainPhase, setCurtainPhase] = useState<'closing' | 'opening' | null>(null)
  // 单击冒出的小爱心（自动消失）
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([])
  // 快捷菜单的打开位置（右键 / 双击在小颖身体上的落点，窗口坐标）；null 表示菜单关闭
  const [menuAnchor, setMenuAnchor] = useState<{ x: number; y: number } | null>(null)
  const menuOpen = menuAnchor !== null
  const dragRef = useRef<DragSession | null>(null)
  const lastClickAtRef = useRef(0)
  const tapRef = useRef<HTMLDivElement>(null)
  const animation = usePetAnimation()
  const bubble = useBubbleStore()
  const bongo = useBongoCat()
  const feedItem = useFeedItem()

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
          setScale(state.appearance.scale)
        }
      })
      .catch((error: unknown) => {
        console.error('[pet] 读取窗口状态失败', error)
      })
    // 设置页拖动大小 / 不透明度滑块时实时同步缩放
    const offAppearance = window.xuying.petWindow.onAppearance((appearance) => {
      setScale(appearance.scale)
    })
    return () => {
      disposed = true
      offAppearance()
    }
  }, [])

  // 换装幕布：先放下幕布（此时立绘还没换），幕布合上后幕后换装，再拉开 + 撒星星
  useEffect(() => {
    let disposed = false
    let openTimer: ReturnType<typeof setTimeout> | null = null
    const offChanging = eventBus.on('costume:changing', () => {
      if (disposed || openTimer !== null) {
        return
      }
      setCurtainPhase('closing')
      openTimer = setTimeout(() => {
        openTimer = null
        if (!disposed) {
          setCurtainPhase('opening')
        }
      }, 360)
    })
    const offChanged = eventBus.on('costume:changed', () => {
      if (disposed) {
        return
      }
      setCurtainPhase('opening')
      window.setTimeout(() => {
        if (!disposed) {
          setCurtainPhase(null)
        }
      }, 900)
    })
    return () => {
      disposed = true
      if (openTimer !== null) {
        clearTimeout(openTimer)
      }
      offChanging()
      offChanged()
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

  // BongoCat：鼠标左键 / 右键 / 中键点击时主体轻轻按一下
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

  /** 在点击位置冒出三颗小爱心，短暂展示后自动消失 */
  const spawnHearts = useCallback((x: number, y: number) => {
    const id = Date.now()
    setHearts((previous) => [...previous.slice(-2), { id, x, y }])
    window.setTimeout(() => {
      setHearts((previous) => previous.filter((heart) => heart.id !== id))
    }, 1000)
  }, [])

  const handlePointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      startScreenX: event.screenX,
      startScreenY: event.screenY,
      moved: false,
    }
    // 按下的瞬间就记住抓取偏移（此时窗口还没移动），松手时才能与光标严丝合缝
    window.xuying.petWindow.dragArm()
    // 被拎起来：播放「被提拉」序列帧（有帧的服装）或惊叹反应，同时开始悬挂摆荡
    setIsHeld(true)
    eventBus.emit('animation:request', {
      action: 'held',
      loop: true,
      priority: 5,
      restart: true,
    })
    eventBus.emit('pet:held', { at: Date.now() })
  }, [])

  const handlePointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (drag?.pointerId !== event.pointerId) {
      return
    }
    if (drag.moved) {
      // 拖动开始后由主进程按系统光标坐标定位窗口，这里不再用事件坐标累加，避免漂移
      return
    }
    const deltaX = event.screenX - drag.startScreenX
    const deltaY = event.screenY - drag.startScreenY
    if (Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD_PX) {
      return
    }
    drag.moved = true
    setIsDragging(true)
    // 主进程记录抓取偏移并每帧按光标位置移动窗口：光标到哪，桌宠就到哪
    window.xuying.petWindow.dragStart()
    eventBus.emit('pet:drag-start', { at: Date.now() })
  }, [])

  const finishDrag = useCallback(() => {
    eventBus.emit('pet:drag-end', { at: Date.now() })
    void window.xuying.petWindow.dragEnd(true).catch((error: unknown) => {
      console.error('[pet] 提交窗口位置失败', error)
    })
  }, [])

  const handlePointerEnd = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current
      if (drag?.pointerId !== event.pointerId) {
        return
      }
      dragRef.current = null
      setIsDragging(false)
      setIsHeld(false)
      eventBus.emit('pet:released', { at: Date.now() })
      eventBus.emit('animation:request', { action: 'idle', restart: true })

      if (!drag.moved) {
        const now = Date.now()
        const isDoubleClick = now - lastClickAtRef.current <= DOUBLE_CLICK_INTERVAL_MS
        lastClickAtRef.current = isDoubleClick ? 0 : now
        if (isDoubleClick) {
          // 双击：在点击处打开快捷交互菜单
          setMenuAnchor({ x: event.clientX, y: event.clientY })
          return
        }
        // 单击（未超过拖动阈值）：清理按下时记录的抓取偏移，保持窗口原地不动
        window.xuying.petWindow.dragCancel()
        eventBus.emit('pet:clicked', { at: now })
        spawnHearts(event.clientX, event.clientY)
        return
      }

      finishDrag()
    },
    [finishDrag, spawnHearts],
  )

  // 指针被系统取消或丢失捕获时也安全收尾，避免主进程一直跟随光标
  const handlePointerAbort = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current
      if (drag?.pointerId !== event.pointerId) {
        return
      }
      dragRef.current = null
      setIsDragging(false)
      setIsHeld(false)
      eventBus.emit('pet:released', { at: Date.now() })
      eventBus.emit('animation:request', { action: 'idle', restart: true })
      if (drag.moved) {
        finishDrag()
      } else {
        window.xuying.petWindow.dragCancel()
      }
    },
    [finishDrag],
  )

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
        // 在右键点击的小颖身体位置弹出快捷菜单（喂食 / 饮料 / 换装 / 设置等）
        setMenuAnchor({ x: event.clientX, y: event.clientY })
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
          {/* 拎起层：按住不松手时像被拎起来一样轻轻摆荡。
              真帧序列实际在播（多帧）时由帧自身摆荡、不叠加 CSS；帧解析失败回退单帧立绘时用 CSS 摆荡兜底 */}
          <div
            className={`h-full w-full ${isHeld && !(animation.action === 'held' && animation.frameUrls.length > 1) ? 'pet-held' : ''}`}
          >
            {/* 跟随层：BongoCat 模式下随鼠标滑动方向平移 / 倾斜 */}
            <div
              className="bongo-follow pointer-events-auto relative h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
              style={followStyle}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerAbort}
              onLostPointerCapture={handlePointerAbort}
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
                  keys={bongo.keys}
                  fast={bongo.fast}
                  keyPulse={bongo.keyPulse}
                  clickPulse={bongo.clickPulse}
                  wheelActive={bongo.wheelActive}
                  mouseOffset={bongo.mouseOffset}
                />
              )}
            </div>
          </div>

          {/* 喂食道具：亮在小颖手边（胸口高度）；被接受且正在吃 / 喝时随动作被一小口一小口吃掉 */}
          {feedItem && (
            <img
              key={feedItem.id}
              src={feedItem.imageUrl}
              alt=""
              draggable={false}
              className={`pointer-events-none absolute z-10 h-[24%] w-[24%] ${
                feedItem.accepted
                  ? animation.action === 'eat' || animation.action === 'drink'
                    ? 'feed-item-nibble'
                    : 'feed-item-show'
                  : 'feed-item-reject'
              }`}
              style={{ right: '6%', bottom: '42%' }}
            />
          )}

          {/* 换装幕布：放下遮住舞台 → 幕后换装 → 拉开并撒星星 */}
          {curtainPhase && (
            <div
              data-pet-hit="ui"
              className={`pointer-events-none absolute inset-x-[-6%] top-[-4%] z-[15] h-[112%] pet-curtain-${curtainPhase}`}
            >
              <div className="pet-curtain-cloth h-full w-full" />
              <div className="pet-curtain-frills absolute inset-x-0 top-0 flex" />
              {curtainPhase === 'opening' && <span className="pet-curtain-sparkle">✨</span>}
            </div>
          )}
        </div>
      </div>

      {/* 单击冒出的小爱心（窗口坐标，不随缩放） */}
      {hearts.map((heart) => (
        <span
          key={heart.id}
          aria-hidden="true"
          className="pointer-events-none absolute z-30 text-[18px] pet-heart-float"
          style={{ left: heart.x - 10, top: heart.y - 26 }}
        >
          {['💗', '💖', '💕'][heart.id % 3]}
        </span>
      ))}

      {/* 快捷交互菜单 */}
      {menuAnchor && (
        <PetMenu
          anchor={menuAnchor}
          onClose={() => {
            setMenuAnchor(null)
          }}
        />
      )}
    </main>
  )
}
