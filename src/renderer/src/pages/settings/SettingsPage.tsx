import { useCallback, useEffect, useState } from 'react'
import type { SettingsSnapshot } from '@shared/types/settings'
import brandIcon from '@/assets/brand/icon.png'
import type { Notice } from './controls'
import { BirthdaySection, FestivalSection, ReminderSection, WeatherSection } from './life-sections'
import {
  SETTINGS_GROUPS,
  SETTINGS_SECTIONS,
  type SettingsGroupId,
  type SettingsSectionId,
} from './nav'
import {
  AboutSection,
  AppearanceSection,
  BasicSection,
  BongoCatSection,
  CharacterSection,
  DataSection,
  FeedingSection,
  MoodSection,
} from './sections'

/** 读取全部设置（不触碰组件状态，便于在 effect 中安全调用） */
function fetchSettings(): Promise<SettingsSnapshot> {
  return window.xuying.settings.get()
}

/** 导航分组顺序 */
const GROUP_ORDER: readonly SettingsGroupId[] = ['pet', 'life', 'system']

/**
 * 配置中心页面（独立窗口）：左侧分组导航 + 右侧内容。
 * 所有页面均读写主进程设置并立即生效；不含 AI 对话与音频设置（纯本地规则、无音频）。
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

  /** 外观自动保存：不走 busy 锁，避免连续拖动时丢掉最后一次保存 */
  const saveAppearanceSilently = (value: SettingsSnapshot['appearance']): void => {
    void window.xuying.settings
      .saveAppearance(value)
      .then((next) => {
        setSnapshot(next)
        setNotice({ text: '外观已生效', ok: true })
      })
      .catch((saveError: unknown) => {
        console.error('[settings] 保存外观失败', saveError)
        setNotice({ text: '外观没保存成功，请再拖一次', ok: false })
      })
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
        <div className="flex h-full items-center justify-center text-[14px] text-ink-tertiary">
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
            resetNotice={resetNotice}
            onResetPosition={handleResetPosition}
            onPreview={(value) => {
              void window.xuying.settings
                .previewAppearance(value)
                .catch((previewError: unknown) => {
                  console.error('[settings] 预览外观失败', previewError)
                })
            }}
            onSave={saveAppearanceSilently}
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
        return <></>
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-gradient-to-br from-[#fbf8ff] via-[#f7f2ff] to-[#fdeef8] text-ink">
      {/* 标题栏：只有中间的空白区域可拖动，关闭按钮位于拖拽区之外，避免被拖拽区吞掉点击 */}
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line/70 bg-white/75 px-4 backdrop-blur">
        <img
          src={brandIcon}
          alt=""
          draggable={false}
          className="h-7 w-7 rounded-[8px] shadow-[0_2px_6px_rgba(139,108,246,0.25)]"
        />
        <span className="text-[15px] font-semibold tracking-tight">配置中心</span>
        <span className="text-[12px] text-ink-tertiary">小颖桌宠</span>
        <div className="app-drag h-full min-w-0 flex-1" />
        <button
          type="button"
          aria-label="关闭配置中心"
          title="关闭"
          onClick={() => {
            void window.xuying.settings.close().catch((closeError: unknown) => {
              console.error('[settings] 关闭窗口失败', closeError)
            })
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-white text-[17px] leading-none text-ink-secondary transition-colors hover:border-danger hover:bg-danger hover:text-white"
        >
          ×
        </button>
      </header>

      {error && !snapshot ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-[14px] text-ink-secondary">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => {
              void loadSettings()
            }}
            className="rounded-full bg-primary px-5 py-2 text-[13px] text-white"
          >
            重试
          </button>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <aside className="w-[216px] shrink-0 overflow-y-auto border-r border-line/70 bg-white/55 px-3 py-4">
            <nav aria-label="设置导航" className="space-y-5">
              {GROUP_ORDER.map((group) => (
                <div key={group}>
                  <div className="mb-1.5 px-3 text-[11px] font-medium tracking-[0.12em] text-ink-tertiary">
                    {SETTINGS_GROUPS[group]}
                  </div>
                  <div className="space-y-0.5">
                    {SETTINGS_SECTIONS.filter((section) => section.group === group).map(
                      (section) => {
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
                            className={`flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-[14px] transition-all ${
                              isActive
                                ? 'bg-primary-soft font-semibold text-primary shadow-[0_4px_12px_rgba(139,108,246,0.14)]'
                                : 'text-ink-secondary hover:bg-white hover:text-ink'
                            }`}
                          >
                            <span className="text-[17px] leading-none">{section.icon}</span>
                            <span className="flex-1">{section.label}</span>
                          </button>
                        )
                      },
                    )}
                  </div>
                </div>
              ))}
            </nav>
          </aside>

          <main className="min-w-0 flex-1 overflow-y-auto px-7 py-6">
            <div className="max-w-[660px]">{renderActive()}</div>
          </main>
        </div>
      )}
    </div>
  )
}
