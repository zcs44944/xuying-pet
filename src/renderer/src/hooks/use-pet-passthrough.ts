import { useEffect, useRef } from 'react'
import { isPointOnPetContour } from '@/core/character/hitmask'

interface PetPassthroughOptions {
  /** 当前展示的立绘 URL（用于查轮廓蒙版） */
  imageUrl: string
  /** 拖动等场景下强制保持窗口可交互 */
  holdInteractive: boolean
}

/**
 * 判断窗口内某点是否落在可交互区域：
 * - `data-pet-hit="ui"`：气泡、快捷菜单（以及菜单的关闭遮罩）；
 * - `data-pet-hit="desk"`：BongoCat 模式的键鼠道具；
 * - `data-pet-hit="contour"`：立绘图片，仅 alpha 轮廓内命中。
 * 其余透明区域一律返回 false，由主进程把点击穿透给桌面。
 */
function isInteractiveAt(x: number, y: number, imageUrl: string): boolean {
  if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) {
    return false
  }
  const element = document.elementFromPoint(x, y)
  if (!element) {
    return false
  }
  if (element.closest('[data-pet-hit="ui"], [data-pet-hit="desk"]')) {
    return true
  }
  const contour = element.closest<HTMLElement>('[data-pet-hit="contour"]')
  if (!contour) {
    return false
  }
  const rect = contour.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) {
    return false
  }
  const u = (x - rect.left) / rect.width
  const v = (y - rect.top) / rect.height
  return isPointOnPetContour(imageUrl, u, v)
}

/**
 * 桌宠窗口的「轮廓级点击穿透」：
 * 监听窗口内（含主进程转发的）mousemove，逐帧判断指针是否落在小颖轮廓 / 气泡 / 菜单 /
 * 键鼠道具上；离开这些区域就通知主进程开启鼠标穿透，让点击落到桌面上。
 *
 * @param options 见 {@link PetPassthroughOptions}
 */
export function usePetPassthrough({ imageUrl, holdInteractive }: PetPassthroughOptions): void {
  const imageUrlRef = useRef(imageUrl)

  useEffect(() => {
    imageUrlRef.current = imageUrl
  }, [imageUrl])

  useEffect(() => {
    let lastThrough: boolean | null = null
    let frame = 0
    let pending: { x: number; y: number } | null = null

    const apply = (through: boolean): void => {
      if (through === lastThrough) {
        return
      }
      lastThrough = through
      window.xuying.petWindow.setMouseThrough(through)
    }

    if (holdInteractive) {
      apply(false)
      return undefined
    }

    const flush = (): void => {
      frame = 0
      if (!pending) {
        return
      }
      const { x, y } = pending
      pending = null
      apply(!isInteractiveAt(x, y, imageUrlRef.current))
    }
    const handleMove = (event: MouseEvent): void => {
      pending = { x: event.clientX, y: event.clientY }
      if (frame === 0) {
        frame = window.requestAnimationFrame(flush)
      }
    }
    const handleLeave = (): void => {
      pending = null
      apply(true)
    }
    // 指针直接移出窗口时 mouseleave 在部分场景不触发，mouseout 的 relatedTarget 为空可兜底
    const handleOut = (event: MouseEvent): void => {
      if (event.relatedTarget === null) {
        handleLeave()
      }
    }

    window.addEventListener('mousemove', handleMove, { passive: true })
    document.documentElement.addEventListener('mouseleave', handleLeave)
    window.addEventListener('mouseout', handleOut)
    return () => {
      window.removeEventListener('mousemove', handleMove)
      document.documentElement.removeEventListener('mouseleave', handleLeave)
      window.removeEventListener('mouseout', handleOut)
      if (frame !== 0) {
        window.cancelAnimationFrame(frame)
      }
    }
  }, [holdInteractive])
}
