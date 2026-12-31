import { useCallback, useEffect, useState } from 'react'
import type { SettingsSnapshot } from '@shared/types/settings'
import type { Notice } from './controls'
import { BirthdaySection, FestivalSection, ReminderSection, WeatherSection } from './life-sections'
import { SETTINGS_SECTIONS, type SettingsSectionId } from './nav'
import {
  AboutSection,
  AppearanceSection,
  BasicSection,
  BongoCatSection,
  CharacterSection,
  ComingSoonSection,
  DataSection,
  FeedingSection,
  MoodSection,
} from './sections'

/** 读取全部设置（不触碰组件状态，便于在 effect 中安全调用） */
function fetchSettings(): Promise<SettingsSnapshot> {
  return window.xuying.settings.get()
}

/**
 * 配置中心页面（独立窗口）：左侧导航 + 右侧内容。
 * 已就绪页面直接读写主进程设置并立即生效；未开放页面只展示计划说明，不放假开关。
 */
export function SettingsPage(): React.JSX.Element {
  const [snapshot, setSnapshot] = useState<SettingsSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [active, setActive] = useState<SettingsSectionId>('basic')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [resetNotice, setResetNotice] = useState<Notice | null>(null)

  const loadSettings = useCallback(async (): Promise<void> => {
    try {
      const next = await fetchSettings()
      setSnapshot(next)
      setError(null)
    } catch (loadError) {
      console.error('[settings] 读取设置失败', loadError)
      setError('设置读取失败，请稍后重试')
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchSettings()
      .then((next) => {
        if (!cancelled) {
          setSnapshot(next)
        }
      })
      .catch((loadError: unknown) => {
        if (cancelled) {
          return
        }
        console.error('[settings] 读取设置失败', loadError)
        setError('设置读取失败，请稍后重试')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const activeMeta =
    SETTINGS_SECTIONS.find((section) => section.id === active) ?? SETTINGS_SECTIONS[0]

  const runSave = async (task: () => Promise<SettingsSnapshot>, okText: string): Promise<void> => {
    if (busy) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      const next = await task()
      setSnapshot(next)
      setNotice({ text: okText, ok: true })
    } catch (saveError) {
      console.error('[settings] 保存失败', saveError)
      setNotice({
        text: saveError instanceof Error ? saveError.message : '保存失败，请稍后再试',
        ok: false,
      })
    } finally {
      setBusy(false)
    }
  }

  const handleResetPosition = (): void => {
    setResetNotice(null)
    void window.xuying.petWindow
      .resetPosition()
      .then(() => {
        setResetNotice({ text: '已把桌宠移回主屏右下角', ok: true })
      })
      .catch((resetError: unknown) => {
        console.error('[settings] 重置窗口位置失败', resetError)
        setResetNotice({ text: '重置失败，请稍后再试', ok: false })
      })
  }

  const renderActive = (): React.JSX.Element => {
    if (!activeMeta) {
      return <></>
    }
    if (!snapshot) {
      return (
        <div className="flex h-full items-center justify-center text-[13px] text-ink-tertiary">
          正在加载设置…
        </div>
      )
    }

    switch (activeMeta.id) {
      case 'basic':
        return (
          <BasicSection
            key={activeMeta.id}
            basic={snapshot.basic}
            busy={busy}
            notice={notice}
            onSave={(value) => {
              void runSave(
                () => window.xuying.settings.saveBasic(value),
                '基础设置已保存，小颖马上改口叫你～',
              )
            }}
          />
        )
      case 'appearance':
        return (
          <AppearanceSection
            key={activeMeta.id}
            appearance={snapshot.appearance}
            busy={busy}
            notice={notice}
            resetNotice={resetNotice}
            onResetPosition={handleResetPosition}
            onSave={(value) => {
              void runSave(() => window.xuying.settings.saveAppearance(value), '外观已应用')
            }}
          />
        )
      case 'character':
        return <CharacterSection key={activeMeta.id} />
      case 'mood':
        return (
          <MoodSection
            key={activeMeta.id}
            tuning={snapshot.petTuning}
            busy={busy}
            notice={notice}
            onSave={(value) => {
              void runSave(() => window.xuying.settings.savePetTuning(value), '心情参数已保存')
            }}
          />
        )
      case 'feeding':
        return (
          <FeedingSection
            key={activeMeta.id}
            tuning={snapshot.petTuning}
            busy={busy}
            notice={notice}
            onSave={(value) => {
              void runSave(() => window.xuying.settings.savePetTuning(value), '喂养参数已保存')
            }}
          />
        )
      case 'bongocat':
        return <BongoCatSection key={activeMeta.id} />
      case 'weather':
        return <WeatherSection key={activeMeta.id} />
      case 'festival':
        return <FestivalSection key={activeMeta.id} />
      case 'timer':
        return <ReminderSection key={activeMeta.id} />
      case 'birthday':
        return <BirthdaySection key={activeMeta.id} />
      case 'data':
        return (
          <DataSection
            key={activeMeta.id}
            onReload={() => {
              void loadSettings()
            }}
          />
        )
      case 'about':
        return <AboutSection key={activeMeta.id} />
      default:
        return <ComingSoonSection key={activeMeta.id} meta={activeMeta} />
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-bg text-ink">
      <header className="app-drag flex h-11 shrink-0 items-center justify-between border-b border-line bg-white/75 px-4 backdrop-blur">
        <div className="flex items-center gap-2 text-[13px] font-medium">
          <span className="text-[15px] leading-none">⚙️</span>
          配置中心
          <span className="ml-1 text-[11px] font-normal text-ink-tertiary">小颖桌宠</span>
        </div>
        <button
          type="button"
          aria-label="关闭配置中心"
          onClick={() => {
            void window.xuying.settings.close()
          }}
          className="app-no-drag flex h-7 w-7 items-center justify-center rounded-full border border-line bg-white text-[14px] text-ink-secondary transition-colors hover:border-danger hover:text-danger"
        >
          ×
        </button>
      </header>

      {error && !snapshot ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-[13px] text-ink-secondary">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => {
              void loadSettings()
            }}
            className="rounded-full bg-primary px-4 py-1.5 text-[12px] text-white"
          >
            重试
          </button>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <aside className="w-[188px] shrink-0 overflow-y-auto border-r border-line bg-white/60 p-2.5">
            <nav aria-label="设置导航" className="space-y-0.5">
              {SETTINGS_SECTIONS.map((section) => {
                const isActive = section.id === active
                return (
                  <button
                    key={section.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      setActive(section.id)
                      setNotice(null)
                      setResetNotice(null)
                    }}
                    className={`flex w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-[12.5px] transition-colors ${
                      isActive
                        ? 'bg-primary-soft font-medium text-primary'
                        : 'text-ink-secondary hover:bg-surface-2 hover:text-ink'
                    }`}
                  >
                    <span className="text-[15px] leading-none">{section.icon}</span>
                    <span className="flex-1">{section.label}</span>
                    {!section.ready && (
                      <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] leading-none text-ink-tertiary">
                        soon
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>
          </aside>

          <main className="min-w-0 flex-1 overflow-y-auto p-5">{renderActive()}</main>
        </div>
      )}
    </div>
  )
}
