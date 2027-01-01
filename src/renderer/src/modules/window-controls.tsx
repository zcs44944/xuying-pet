/* eslint-disable react-refresh/only-export-components -- 最大化状态 hook 与按钮组件同文件便于共用 */
import { useEffect, useState } from 'react'

/** 订阅当前窗口的最大化状态（配置中心 / 换装间等独立窗口） */
export function useWindowMaximized(): boolean {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    let disposed = false
    void window.xuying.windowControls
      .isMaximized()
      .then((value) => {
        if (!disposed) {
          setMaximized(value)
        }
      })
      .catch((error: unknown) => {
        console.error('[window] 查询最大化状态失败', error)
      })
    const off = window.xuying.windowControls.onMaximizedChange((value) => {
      setMaximized(value)
    })
    return () => {
      disposed = true
      off()
    }
  }, [])

  return maximized
}

/** 圆形窗口按钮的统一外观（最小化 / 最大化 / 关闭） */
const WINDOW_BUTTON_CLASS =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-white/95 text-ink-secondary shadow-[0_2px_6px_rgba(139,108,246,0.10)] transition-all hover:scale-110'

/**
 * 独立窗口右上角的可爱圆窗按钮：最小化 / 最大化（还原）/ 关闭。
 * 供配置中心与换装间标题栏共用，关闭行为由调用方传入。
 */
export function WindowButtons({ onClose }: { onClose: () => void }): React.JSX.Element {
  const maximized = useWindowMaximized()

  return (
    <div className="flex shrink-0 items-center gap-2 pl-1">
      {/* 最小化 */}
      <button
        type="button"
        aria-label="最小化窗口"
        title="最小化"
        onClick={() => {
          window.xuying.windowControls.minimize()
        }}
        className={`${WINDOW_BUTTON_CLASS} hover:border-primary hover:text-primary`}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.4 6 H9.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      {/* 最大化 / 还原 */}
      <button
        type="button"
        aria-label={maximized ? '还原窗口' : '最大化窗口'}
        title={maximized ? '还原' : '最大化'}
        onClick={() => {
          window.xuying.windowControls.toggleMaximize()
        }}
        className={`${WINDOW_BUTTON_CLASS} hover:border-primary hover:text-primary`}
      >
        {maximized ? (
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <rect
              x="1.2"
              y="3.2"
              width="6.4"
              height="6.4"
              rx="1.6"
              stroke="currentColor"
              strokeWidth="1.5"
              fill="none"
            />
            <path
              d="M3.6 3.2 V2.4 A1.2 1.2 0 0 1 4.8 1.2 H9.6 A1.2 1.2 0 0 1 10.8 2.4 V7.2 A1.2 1.2 0 0 1 9.6 8.4 H8.8"
              stroke="currentColor"
              strokeWidth="1.5"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <rect
              x="1.6"
              y="1.6"
              width="8.8"
              height="8.8"
              rx="2"
              stroke="currentColor"
              strokeWidth="1.5"
              fill="none"
            />
          </svg>
        )}
      </button>
      {/* 关闭 */}
      <button
        type="button"
        aria-label="关闭窗口"
        title="关闭"
        onClick={onClose}
        className={`${WINDOW_BUTTON_CLASS} hover:border-danger hover:bg-danger hover:text-white`}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M3 3 L9 9 M9 3 L3 9"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  )
}
