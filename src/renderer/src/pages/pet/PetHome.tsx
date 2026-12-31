import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { PetPosition } from '@shared/types/pet-window'
import { PetPlaceholder } from './PetPlaceholder'

/** 指针移动超过该距离（px）才判定为拖动，否则视为点击 */
const DRAG_THRESHOLD_PX = 4

interface DragSession {
  pointerId: number
  startScreenX: number
  startScreenY: number
  startWindowX: number
  startWindowY: number
  moved: boolean
}

/** 按本地时间生成问候语（V2.0 将迁移到台词模块） */
function getGreeting(hour: number): string {
  if (hour < 5) {
    return '这么晚还没睡呀…'
  }
  if (hour < 11) {
    return '早上好呀，主人～'
  }
  if (hour < 14) {
    return '中午记得好好吃饭哦～'
  }
  if (hour < 18) {
    return '下午继续加油呀！'
  }
  if (hour < 23) {
    return '晚上好，今天辛苦啦～'
  }
  return '夜深了，早点休息哦…'
}

/**
 * 桌宠主界面：透明悬浮的角色 + 问候气泡。
 * 支持拖动窗口（区分点击与拖动）、位置持久化。
 */
export function PetHome(): React.JSX.Element {
  const [position, setPosition] = useState<PetPosition | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [bounceTick, setBounceTick] = useState(0)
  const dragRef = useRef<DragSession | null>(null)

  const greeting = useMemo(() => getGreeting(new Date().getHours()), [])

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
    return () => {
      disposed = true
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
      // 未发生位移：视为一次点击，触发弹跳反馈
      setBounceTick((tick) => tick + 1)
      return
    }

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

  return (
    <main className="relative flex h-full w-full items-end justify-center overflow-hidden bg-transparent">
      {/* 问候气泡 */}
      <div className="pet-bubble absolute top-5 left-1/2 max-w-[300px] -translate-x-1/2 rounded-[18px] border border-line bg-gradient-to-b from-white to-[#f7f1ff] px-4 py-2.5 text-[13px] leading-5 text-ink shadow-[0_4px_14px_rgba(139,108,246,0.14)]">
        {greeting}
      </div>

      {/* 角色：可拖动 / 可点击 */}
      <div
        className="mb-6 h-[270px] w-[220px] cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <div
          key={bounceTick}
          className={bounceTick > 0 ? 'pet-bounce h-full w-full' : 'h-full w-full'}
        >
          <div className={isDragging ? 'pet-sway h-full w-full' : 'pet-idle h-full w-full'}>
            <PetPlaceholder />
          </div>
        </div>
      </div>
    </main>
  )
}
