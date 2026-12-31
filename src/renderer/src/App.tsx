import { useEffect, useState } from 'react'
import type { AppInfo } from '@shared/types/app'

const FEATURES = [
  '透明悬浮桌宠',
  '本地心情养成',
  'BongoCat 键鼠跟随',
  '天气与节日提醒',
  '完全离线可用',
]

/**
 * 渲染进程根组件。
 * M1 阶段仅展示脚手架就绪状态与主进程信息，后续替换为桌宠主界面。
 */
export function App(): React.JSX.Element {
  const [info, setInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    let disposed = false
    void window.xuying
      .getAppInfo()
      .then((data) => {
        if (!disposed) {
          setInfo(data)
        }
      })
      .catch((error: unknown) => {
        console.error('[pet] 获取应用信息失败', error)
      })
    return () => {
      disposed = true
    }
  }, [])

  return (
    <main className="flex h-full items-center justify-center bg-gradient-to-br from-[#f3edff] via-[#fdf6ff] to-[#ffeef7] p-5">
      <section className="w-full rounded-[24px] border border-line bg-surface/90 p-6 shadow-[0_12px_32px_rgba(139,108,246,0.16)] backdrop-blur">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-[16px] bg-gradient-to-br from-primary to-secondary text-xl">
            🌙
          </span>
          <div>
            <h1 className="text-[20px] leading-7 font-bold text-ink">{info?.name ?? '小颖桌宠'}</h1>
            <p className="text-xs text-ink-secondary">
              {info?.nameEn ?? 'Xuying Pet'} · 脚手架就绪
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {FEATURES.map((feature) => (
            <span
              key={feature}
              className="rounded-full bg-primary-soft px-3 py-1 text-xs text-primary"
            >
              {feature}
            </span>
          ))}
        </div>

        <dl className="mt-5 space-y-2 rounded-[16px] bg-surface-2 px-4 py-3 text-xs text-ink-secondary">
          <div className="flex justify-between">
            <dt>应用版本</dt>
            <dd className="font-medium text-ink">{info?.version ?? '—'}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Electron</dt>
            <dd className="font-medium text-ink">{info?.electronVersion ?? '—'}</dd>
          </div>
          <div className="flex justify-between">
            <dt>运行平台</dt>
            <dd className="font-medium text-ink">{info?.platform ?? '—'}</dd>
          </div>
        </dl>

        <p className="mt-4 text-center text-[11px] text-ink-tertiary">
          M1 工程脚手架完成 · 下一步：透明悬浮桌宠窗口
        </p>
      </section>
    </main>
  )
}
