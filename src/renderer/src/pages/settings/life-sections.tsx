import { useEffect, useState } from 'react'
import { getUpcomingCelebrations } from '@shared/domain/calendar'
import { localDateKey } from '@shared/domain/reminder'
import { getWeatherCondition } from '@shared/domain/weather'
import type { BirthdayRecord, FestivalOccurrence } from '@shared/types/calendar'
import type { CustomReminder, ReminderSettings, ReminderState } from '@shared/types/reminder'
import type { WeatherSettings, WeatherState } from '@shared/types/weather'
import { Card, FieldRow, SectionHeader, TextInput, ToggleSwitch, type Notice } from './controls'
import { SectionIcon } from './icons'

const SMALL_INPUT_CLASS =
  'rounded-[10px] border border-line bg-surface-2/60 px-2.5 py-1.5 text-[13px] text-ink outline-none transition-colors focus:border-primary focus:bg-white'
const SMALL_BUTTON_CLASS =
  'rounded-[10px] border border-line bg-white px-3 py-1.5 text-[13px] text-ink transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50'

/** 从 IPC 异常中取出可读提示 */
function extractMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error) || error.message.length === 0) {
    return fallback
  }
  const marker = 'Error: '
  const index = error.message.lastIndexOf(marker)
  return index >= 0 ? error.message.slice(index + marker.length) : error.message
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/** 天气设置页 */
export function WeatherSection(): React.JSX.Element {
  const [state, setState] = useState<WeatherState | null>(null)
  const [cityDraft, setCityDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    let cancelled = false
    window.xuying.weather
      .get()
      .then((next) => {
        if (!cancelled) {
          setState(next)
          setCityDraft(next.settings.city)
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          console.error('[settings] 读取天气设置失败', loadError)
          setError('暂时读取不到天气设置')
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const run = async (task: () => Promise<WeatherState>, okText: string): Promise<void> => {
    if (busy) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      const next = await task()
      setState(next)
      setCityDraft(next.settings.city)
      setNotice({ text: okText, ok: true })
    } catch (actionError) {
      console.error('[settings] 天气操作失败', actionError)
      setNotice({ text: extractMessage(actionError, '操作失败，请稍后再试'), ok: false })
    } finally {
      setBusy(false)
    }
  }

  const settings = state?.settings ?? null
  const snapshot = state?.snapshot ?? null
  const condition = snapshot ? getWeatherCondition(snapshot.current.weatherCode) : null

  const updateSettings = (patch: Partial<WeatherSettings>, okText: string): void => {
    if (!settings) {
      return
    }
    void run(() => window.xuying.weather.save({ ...settings, ...patch }), okText)
  }

  return (
    <div>
      <SectionHeader
        icon={<SectionIcon id="weather" size={24} />}
        title="天气设置"
        description="接入 Open-Meteo 免费天气接口（无需 API Key）：手动设置城市后，小颖会在要下雨、降温、大风时提醒你。"
      />
      <Card title="城市">
        <FieldRow
          label="城市"
          hint={
            settings?.city
              ? `当前：${settings.city}${
                  settings.latitude !== null && settings.longitude !== null
                    ? `（${settings.latitude.toFixed(2)}, ${settings.longitude.toFixed(2)}）`
                    : ''
                }`
              : '输入城市名（如 北京 / 上海 / 杭州），按回车或点保存'
          }
        >
          <div className="flex items-center gap-2">
            <TextInput
              value={cityDraft}
              maxLength={24}
              placeholder="例如：北京"
              onChange={(event) => {
                setCityDraft(event.target.value)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && cityDraft.trim().length > 0 && !busy) {
                  void run(
                    () => window.xuying.weather.setCity(cityDraft.trim()),
                    '城市已更新，天气已获取',
                  )
                }
              }}
            />
            <button
              type="button"
              disabled={busy || cityDraft.trim().length === 0}
              onClick={() => {
                void run(
                  () => window.xuying.weather.setCity(cityDraft.trim()),
                  '城市已更新，天气已获取',
                )
              }}
              className="rounded-full bg-primary px-3.5 py-1.5 text-[13px] font-medium text-white shadow-[0_6px_16px_rgba(139,108,246,0.28)] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              保存城市
            </button>
          </div>
        </FieldRow>
        <FieldRow
          label="当前天气"
          hint={
            snapshot
              ? `更新于 ${new Date(snapshot.fetchedAt).toLocaleTimeString()}${state?.stale ? ' · 数据可能已过期' : ''}`
              : '设置城市并刷新后显示'
          }
        >
          <div className="text-right text-[13px] text-ink-secondary">
            {snapshot && condition ? (
              <>
                <div>
                  {condition.emoji} {condition.label} · {round1(snapshot.current.temperature)}
                  °C（体感 {round1(snapshot.current.apparentTemperature)}°C）
                </div>
                <div className="mt-0.5 text-[12px] text-ink-tertiary">
                  今日 {round1(snapshot.daily.minTemp)} ~ {round1(snapshot.daily.maxTemp)}°C · 湿度{' '}
                  {Math.round(snapshot.current.humidity)}% · 风速{' '}
                  {round1(snapshot.current.windSpeed)} m/s
                </div>
              </>
            ) : (
              <span>—</span>
            )}
          </div>
        </FieldRow>
        <div className="mt-3 flex items-center gap-2 border-t border-line/60 pt-3">
          <button
            type="button"
            disabled={busy || !settings?.latitude}
            onClick={() => {
              void run(() => window.xuying.weather.refresh(), '天气已刷新')
            }}
            className={SMALL_BUTTON_CLASS}
          >
            立即刷新天气
          </button>
          <span className="text-[12px] text-ink-tertiary">
            天气数据缓存 30 分钟，离线时保留上一次结果
          </span>
        </div>
      </Card>

      {error && !state && (
        <Card>
          <p className="text-[13px] text-danger">{error}</p>
        </Card>
      )}

      {settings && (
        <Card title="提醒开关">
          <FieldRow
            label="天气管家"
            hint="开启后定时更新天气，并在下雨 / 降温 / 大风 / 下雪时主动提醒"
          >
            <ToggleSwitch
              checked={settings.enabled}
              label="天气管家"
              onChange={(next) => {
                updateSettings({ enabled: next }, next ? '天气提醒已开启' : '天气提醒已关闭')
              }}
            />
          </FieldRow>
          <FieldRow label="降雨提醒" hint="未来几小时降雨概率较高时提醒带伞">
            <ToggleSwitch
              checked={settings.alerts.rain}
              label="降雨提醒"
              onChange={(next) => {
                updateSettings({ alerts: { ...settings.alerts, rain: next } }, '已更新降雨提醒')
              }}
            />
          </FieldRow>
          <FieldRow label="降温 / 高温 / 温差提醒" hint="体感偏冷、偏热或早晚温差大时提醒增减衣物">
            <ToggleSwitch
              checked={settings.alerts.temperature}
              label="温度提醒"
              onChange={(next) => {
                updateSettings(
                  { alerts: { ...settings.alerts, temperature: next } },
                  '已更新温度提醒',
                )
              }}
            />
          </FieldRow>
          <FieldRow label="大风提醒" hint="风速较大时提醒注意出行安全">
            <ToggleSwitch
              checked={settings.alerts.wind}
              label="大风提醒"
              onChange={(next) => {
                updateSettings({ alerts: { ...settings.alerts, wind: next } }, '已更新大风提醒')
              }}
            />
          </FieldRow>
          <FieldRow label="下雪提醒" hint="可能下雪时提醒保暖防滑">
            <ToggleSwitch
              checked={settings.alerts.snow}
              label="下雪提醒"
              onChange={(next) => {
                updateSettings({ alerts: { ...settings.alerts, snow: next } }, '已更新下雪提醒')
              }}
            />
          </FieldRow>
          <p className="mt-3 text-[12px] leading-5 text-ink-tertiary">
            天气提醒只在勿扰时段之外、且同一天同一类提醒只触发一次；不会持续采集你的定位。
          </p>
        </Card>
      )}

      {notice && (
        <p className={`mt-3 text-[13px] ${notice.ok ? 'text-success' : 'text-danger'}`}>
          {notice.text}
        </p>
      )}
    </div>
  )
}

const FESTIVAL_KIND_LABELS: Record<FestivalOccurrence['kind'], string> = {
  solar: '公历',
  lunar: '农历',
  'solar-term': '节气',
}

/** 节日与节气设置页 */
export function FestivalSection(): React.JSX.Element {
  const [list, setList] = useState<FestivalOccurrence[] | null>(null)
  const [festivalEnabled, setFestivalEnabled] = useState<boolean | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftText, setDraftText] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    let cancelled = false
    window.xuying.festival
      .getUpcoming()
      .then((upcoming) => {
        if (!cancelled) {
          setList(upcoming)
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          console.error('[settings] 读取节日失败', loadError)
          setNotice({ text: '读取节日与节气失败，请稍后再试', ok: false })
        }
      })
    window.xuying.reminder
      .get()
      .then((state) => {
        if (!cancelled) {
          setFestivalEnabled(state.settings.festivalEnabled)
        }
      })
      .catch((loadError: unknown) => {
        console.error('[settings] 读取提醒设置失败', loadError)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const toggleEnabled = async (next: boolean): Promise<void> => {
    if (busy) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      const state = await window.xuying.reminder.get()
      const updated = await window.xuying.reminder.save({
        ...state.settings,
        festivalEnabled: next,
      })
      setFestivalEnabled(updated.settings.festivalEnabled)
      setNotice({ text: next ? '节日与节气提醒已开启' : '节日与节气提醒已关闭', ok: true })
    } catch (saveError) {
      console.error('[settings] 保存节日提醒开关失败', saveError)
      setNotice({ text: extractMessage(saveError, '保存失败，请稍后再试'), ok: false })
    } finally {
      setBusy(false)
    }
  }

  const saveCopy = async (id: string, text: string | null): Promise<void> => {
    if (busy) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      const updated = await window.xuying.festival.setCopy(id, text)
      setList(updated)
      setEditingId(null)
      setDraftText('')
      setNotice({ text: text === null ? '已恢复默认文案' : '文案已保存', ok: true })
    } catch (saveError) {
      console.error('[settings] 保存节日文案失败', saveError)
      setNotice({ text: extractMessage(saveError, '保存失败，请稍后再试'), ok: false })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <SectionHeader
        icon={<SectionIcon id="festival" size={24} />}
        title="节日节气"
        description="公历节日、农历节日与二十四节气都会记得。传统习俗各有不同，默认文案不喜欢可以改成你自己的话。"
      />
      {festivalEnabled !== null && (
        <Card title="提醒开关">
          <FieldRow label="节日 / 节气提醒" hint="当天首次检测到节日或节气时，小颖会主动说一句">
            <ToggleSwitch
              checked={festivalEnabled}
              label="节日节气提醒"
              onChange={(next) => {
                void toggleEnabled(next)
              }}
            />
          </FieldRow>
        </Card>
      )}
      <Card title="近期节日与节气">
        {!list ? (
          <p className="text-[13px] text-ink-tertiary">读取中…</p>
        ) : list.length === 0 ? (
          <p className="text-[13px] text-ink-tertiary">未来 45 天内没有节日或节气。</p>
        ) : (
          <ul className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
            {list.map((item) => {
              const isEditing = editingId === item.id
              const displayText = item.customText ?? item.defaultText
              return (
                <li key={item.id} className="rounded-[12px] bg-surface-2/60 px-3 py-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[12.5px] text-ink">
                        <span className="font-medium">{item.name}</span>
                        <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] text-ink-tertiary">
                          {FESTIVAL_KIND_LABELS[item.kind]}
                        </span>
                        {item.customText && (
                          <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[10px] text-primary">
                            自定义
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[12px] leading-5 text-ink-secondary">
                        {item.daysLeft === 0 ? '今天' : `${item.daysLeft} 天后`} · {item.date}
                      </div>
                    </div>
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id)
                          setDraftText(displayText)
                        }}
                        className="shrink-0 text-[12px] text-primary hover:underline"
                      >
                        改文案
                      </button>
                    )}
                  </div>
                  {isEditing ? (
                    <div className="mt-2 space-y-2">
                      <TextInput
                        value={draftText}
                        maxLength={120}
                        widthClass="w-full"
                        onChange={(event) => {
                          setDraftText(event.target.value)
                        }}
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            const trimmed = draftText.trim()
                            void saveCopy(item.id, trimmed === item.defaultText ? null : trimmed)
                          }}
                          className="rounded-[10px] bg-primary px-3 py-1.5 text-[12px] font-medium text-white disabled:opacity-50"
                        >
                          保存文案
                        </button>
                        {item.customText && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              void saveCopy(item.id, null)
                            }}
                            className={SMALL_BUTTON_CLASS}
                          >
                            恢复默认
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null)
                            setDraftText('')
                          }}
                          className="px-2 py-1.5 text-[12px] text-ink-tertiary hover:text-ink"
                        >
                          取消
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 text-[12px] leading-5 text-ink-secondary">{displayText}</p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      {notice && (
        <p className={`mt-3 text-[13px] ${notice.ok ? 'text-success' : 'text-danger'}`}>
          {notice.text}
        </p>
      )}
    </div>
  )
}

const WHO_DEFAULT_TITLE: Record<'pet' | 'owner', string> = {
  pet: '小颖的生日',
  owner: '我的生日',
}

/** 生日与纪念日设置页 */
export function BirthdaySection(): React.JSX.Element {
  const [records, setRecords] = useState<BirthdayRecord[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    let cancelled = false
    window.xuying.birthday
      .get()
      .then((list) => {
        if (cancelled) {
          return
        }
        const ensure = (who: 'pet' | 'owner'): BirthdayRecord => {
          const existing = list.find((record) => record.who === who)
          return (
            existing ?? {
              id: who === 'pet' ? 'pet-birthday' : 'owner-birthday',
              who,
              title: WHO_DEFAULT_TITLE[who],
              date: '',
              repeatYearly: true,
              remindDays: 1,
              enabled: true,
            }
          )
        }
        setRecords([
          ensure('pet'),
          ensure('owner'),
          ...list.filter((record) => record.who === 'custom'),
        ])
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          console.error('[settings] 读取生日设置失败', loadError)
          setNotice({ text: '读取生日与纪念日失败，请稍后再试', ok: false })
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const updateRecord = (id: string, patch: Partial<BirthdayRecord>): void => {
    setRecords((current) =>
      current
        ? current.map((record) => (record.id === id ? { ...record, ...patch } : record))
        : current,
    )
  }

  const addCustom = (): void => {
    setRecords((current) => {
      if (!current) {
        return current
      }
      if (current.filter((record) => record.who === 'custom').length >= 20) {
        return current
      }
      return [
        ...current,
        {
          id: `custom-${Date.now()}`,
          who: 'custom',
          title: '纪念日',
          date: '',
          repeatYearly: true,
          remindDays: 1,
          enabled: true,
        },
      ]
    })
  }

  const removeCustom = (id: string): void => {
    setRecords((current) => (current ? current.filter((record) => record.id !== id) : current))
  }

  const handleSave = async (): Promise<void> => {
    if (!records || busy) {
      return
    }
    const current = records
    for (const record of current) {
      if (record.date.length === 0) {
        if (record.who === 'custom') {
          setNotice({ text: `请填写「${record.title || '纪念日'}」的日期`, ok: false })
          return
        }
        continue
      }
      if (record.title.trim().length === 0) {
        setNotice({ text: '名称不能为空', ok: false })
        return
      }
    }
    const toSave = current
      .filter((record) => record.date.length > 0)
      .map((record) => ({
        ...record,
        title: record.title.trim(),
      }))
    setBusy(true)
    setNotice(null)
    try {
      const saved = await window.xuying.birthday.save(toSave)
      const ensure = (who: 'pet' | 'owner'): BirthdayRecord => {
        const existing = saved.find((record) => record.who === who)
        return (
          existing ?? {
            id: who === 'pet' ? 'pet-birthday' : 'owner-birthday',
            who,
            title: WHO_DEFAULT_TITLE[who],
            date: '',
            repeatYearly: true,
            remindDays: 1,
            enabled: true,
          }
        )
      }
      setRecords([
        ensure('pet'),
        ensure('owner'),
        ...saved.filter((record) => record.who === 'custom'),
      ])
      setNotice({ text: '生日与纪念日已保存', ok: true })
    } catch (saveError) {
      console.error('[settings] 保存生日设置失败', saveError)
      setNotice({ text: extractMessage(saveError, '保存失败，请稍后再试'), ok: false })
    } finally {
      setBusy(false)
    }
  }

  const validRecords = (records ?? []).filter((record) => record.date.length > 0)
  const upcoming =
    validRecords.length > 0
      ? getUpcomingCelebrations(validRecords, localDateKey(new Date()), 60)
      : []

  const renderRemindSelect = (record: BirthdayRecord): React.JSX.Element => (
    <select
      value={record.remindDays}
      onChange={(event) => {
        updateRecord(record.id, { remindDays: Number(event.target.value) })
      }}
      className={SMALL_INPUT_CLASS}
    >
      <option value={0}>当天提醒</option>
      <option value={1}>提前 1 天</option>
      <option value={3}>提前 3 天</option>
      <option value={7}>提前 7 天</option>
      <option value={14}>提前 14 天</option>
    </select>
  )

  return (
    <div>
      <SectionHeader
        icon={<SectionIcon id="birthday" size={24} />}
        title="生日纪念"
        description="设置小颖的生日、你的生日与重要纪念日；当天会送上祝福和礼物动画，也可以提前几天提醒你。"
      />
      {!records ? (
        <Card>
          <p className="text-[13px] text-ink-tertiary">读取中…</p>
        </Card>
      ) : (
        <>
          <Card title="重要日子">
            <div className="space-y-3">
              {records.map((record) => {
                const isPreset = record.who !== 'custom'
                return (
                  <div
                    key={record.id}
                    className="rounded-[14px] border border-line/70 bg-surface-2/40 p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {isPreset ? (
                        <span className="text-[14px] font-medium text-ink">{record.title}</span>
                      ) : (
                        <TextInput
                          value={record.title}
                          maxLength={20}
                          placeholder="纪念日名称"
                          onChange={(event) => {
                            updateRecord(record.id, { title: event.target.value })
                          }}
                          widthClass="w-[150px]"
                        />
                      )}
                      <input
                        type="date"
                        aria-label={`${record.title} 日期`}
                        value={record.date}
                        onChange={(event) => {
                          updateRecord(record.id, { date: event.target.value })
                        }}
                        className={SMALL_INPUT_CLASS}
                      />
                      {renderRemindSelect(record)}
                      <label className="flex items-center gap-1.5 text-[12px] text-ink-secondary">
                        <ToggleSwitch
                          checked={record.enabled}
                          label={`启用${record.title}`}
                          onChange={(next) => {
                            updateRecord(record.id, { enabled: next })
                          }}
                        />
                        启用
                      </label>
                      {!isPreset && (
                        <button
                          type="button"
                          aria-label={`删除${record.title}`}
                          onClick={() => {
                            removeCustom(record.id)
                          }}
                          className="ml-auto text-[12px] text-ink-tertiary hover:text-danger"
                        >
                          删除
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
              <button type="button" onClick={addCustom} className={SMALL_BUTTON_CLASS}>
                ＋ 添加纪念日
              </button>
            </div>
          </Card>

          <Card title="接下来 60 天">
            {upcoming.length === 0 ? (
              <p className="text-[13px] text-ink-tertiary">
                还没有设置日期，或者 60 天内没有要纪念的日子。
              </p>
            ) : (
              <ul className="space-y-1.5">
                {upcoming.map((item) => (
                  <li
                    key={item.record.id}
                    className="flex items-center justify-between rounded-[12px] bg-surface-2/60 px-3 py-2 text-[13px]"
                  >
                    <span className="text-ink">{item.record.title}</span>
                    <span className="text-ink-secondary">
                      {item.daysLeft === 0 ? '今天 🎉' : `${item.daysLeft} 天后`} · {item.nextDate}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void handleSave()
              }}
              className="rounded-full bg-primary px-5 py-2 text-[14px] font-medium text-white shadow-[0_6px_16px_rgba(139,108,246,0.28)] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              保存
            </button>
            {notice && (
              <span className={`text-[13px] ${notice.ok ? 'text-success' : 'text-danger'}`}>
                {notice.text}
              </span>
            )}
          </div>
        </>
      )}
      {!records && notice && (
        <p className={`mt-3 text-[13px] ${notice.ok ? 'text-success' : 'text-danger'}`}>
          {notice.text}
        </p>
      )}
    </div>
  )
}

const SIT_INTERVAL_OPTIONS = [30, 45, 60, 90, 120] as const

/** 时间提醒设置页：整点报时 / 久坐 / 睡觉 / 自定义日程 / 勿扰 */
export function ReminderSection(): React.JSX.Element {
  const [state, setState] = useState<ReminderState | null>(null)
  const [settings, setSettings] = useState<ReminderSettings | null>(null)
  const [custom, setCustom] = useState<CustomReminder[]>([])
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    let cancelled = false
    window.xuying.reminder
      .get()
      .then((next) => {
        if (cancelled) {
          return
        }
        setState(next)
        setSettings(next.settings)
        setCustom(next.custom)
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          console.error('[settings] 读取提醒设置失败', loadError)
          setNotice({ text: '读取提醒设置失败，请稍后再试', ok: false })
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const patch = (partial: Partial<ReminderSettings>): void => {
    setSettings((current) => (current ? { ...current, ...partial } : current))
  }

  const handleSave = async (): Promise<void> => {
    if (!settings || busy) {
      return
    }
    for (const item of custom) {
      if (item.title.trim().length === 0) {
        setNotice({ text: '自定义提醒的内容不能为空', ok: false })
        return
      }
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)) {
        setNotice({ text: '提醒时间格式应为 HH:mm', ok: false })
        return
      }
    }
    setBusy(true)
    setNotice(null)
    try {
      const savedSettings = await window.xuying.reminder.save(settings)
      const savedCustom = await window.xuying.reminder.saveCustom(
        custom.map((item) => ({ ...item, title: item.title.trim() })),
      )
      setState(savedCustom)
      setSettings(savedSettings.settings)
      setCustom(savedCustom.custom)
      setNotice({ text: '提醒设置已保存', ok: true })
    } catch (saveError) {
      console.error('[settings] 保存提醒设置失败', saveError)
      setNotice({ text: extractMessage(saveError, '保存失败，请稍后再试'), ok: false })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <SectionHeader
        icon={<SectionIcon id="timer" size={24} />}
        title="时间提醒"
        description="整点报时、久坐提醒、睡觉提醒与自定义日程；也可以设置勿扰时段，让小颖安静一会儿。"
      />
      {!settings || !state ? (
        <Card>
          <p className="text-[13px] text-ink-tertiary">读取中…</p>
        </Card>
      ) : (
        <>
          <Card title="整点报时">
            <FieldRow label="整点报时" hint="每到整点说一句，提醒喝水 / 看看远处">
              <ToggleSwitch
                checked={settings.hourlyChime}
                label="整点报时"
                onChange={(next) => {
                  patch({ hourlyChime: next })
                }}
              />
            </FieldRow>
            <FieldRow label="生效时段" hint="只在这个时间段内整点报时（含首尾小时）">
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  aria-label="整点报时起始小时"
                  min={0}
                  max={23}
                  value={settings.hourlyStart}
                  onChange={(event) => {
                    patch({
                      hourlyStart: Math.min(23, Math.max(0, Number(event.target.value) || 0)),
                    })
                  }}
                  className={`${SMALL_INPUT_CLASS} w-[64px]`}
                />
                <span className="text-[13px] text-ink-tertiary">点 ~</span>
                <input
                  type="number"
                  aria-label="整点报时结束小时"
                  min={0}
                  max={23}
                  value={settings.hourlyEnd}
                  onChange={(event) => {
                    patch({ hourlyEnd: Math.min(23, Math.max(0, Number(event.target.value) || 0)) })
                  }}
                  className={`${SMALL_INPUT_CLASS} w-[64px]`}
                />
                <span className="text-[13px] text-ink-tertiary">点</span>
              </div>
            </FieldRow>
          </Card>

          <Card title="久坐与作息">
            <FieldRow label="久坐提醒" hint="连续在电脑前待太久时提醒起来活动">
              <ToggleSwitch
                checked={settings.sitEnabled}
                label="久坐提醒"
                onChange={(next) => {
                  patch({ sitEnabled: next })
                }}
              />
            </FieldRow>
            <FieldRow label="久坐间隔">
              <select
                value={settings.sitIntervalMin}
                aria-label="久坐提醒间隔"
                onChange={(event) => {
                  patch({ sitIntervalMin: Number(event.target.value) })
                }}
                className={SMALL_INPUT_CLASS}
              >
                {SIT_INTERVAL_OPTIONS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    每 {minutes} 分钟
                  </option>
                ))}
              </select>
            </FieldRow>
            <FieldRow label="睡觉提醒" hint="到点提醒你早点休息">
              <div className="flex items-center gap-2">
                <ToggleSwitch
                  checked={settings.sleepEnabled}
                  label="睡觉提醒"
                  onChange={(next) => {
                    patch({ sleepEnabled: next })
                  }}
                />
                <input
                  type="time"
                  aria-label="睡觉提醒时间"
                  value={settings.sleepTime}
                  onChange={(event) => {
                    patch({ sleepTime: event.target.value })
                  }}
                  className={SMALL_INPUT_CLASS}
                />
              </div>
            </FieldRow>
          </Card>

          <Card title="自定义日程">
            {custom.length === 0 ? (
              <p className="mb-2 text-[13px] text-ink-tertiary">
                还没有自定义提醒，比如“喝水”“开周会”。
              </p>
            ) : (
              <ul className="mb-2 space-y-2">
                {custom.map((item, index) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-2">
                    <input
                      type="time"
                      aria-label={`自定义提醒时间 ${index + 1}`}
                      value={item.time}
                      onChange={(event) => {
                        const time = event.target.value
                        setCustom((list) =>
                          list.map((entry) => (entry.id === item.id ? { ...entry, time } : entry)),
                        )
                      }}
                      className={SMALL_INPUT_CLASS}
                    />
                    <TextInput
                      value={item.title}
                      maxLength={40}
                      placeholder="提醒内容（如：喝水）"
                      onChange={(event) => {
                        const title = event.target.value
                        setCustom((list) =>
                          list.map((entry) => (entry.id === item.id ? { ...entry, title } : entry)),
                        )
                      }}
                    />
                    <ToggleSwitch
                      checked={item.enabled}
                      label={`启用提醒 ${item.title}`}
                      onChange={(next) => {
                        setCustom((list) =>
                          list.map((entry) =>
                            entry.id === item.id ? { ...entry, enabled: next } : entry,
                          ),
                        )
                      }}
                    />
                    <button
                      type="button"
                      aria-label={`删除提醒 ${item.title}`}
                      onClick={() => {
                        setCustom((list) => list.filter((entry) => entry.id !== item.id))
                      }}
                      className="text-[12px] text-ink-tertiary hover:text-danger"
                    >
                      删除
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              disabled={custom.length >= 20}
              onClick={() => {
                setCustom((list) => [
                  ...list,
                  {
                    id: `custom-${Date.now()}`,
                    title: '',
                    time: '12:00',
                    enabled: true,
                  },
                ])
              }}
              className={SMALL_BUTTON_CLASS}
            >
              ＋ 添加提醒
            </button>
            <p className="mt-2 text-[12px] text-ink-tertiary">
              自定义提醒每天到点触发一次；最多 20 条。
            </p>
          </Card>

          <Card title="勿扰时段">
            <FieldRow
              label="勿扰模式"
              hint="时段内静默整点、久坐、自定义、节日、生日、天气与随机事件等主动提醒"
            >
              <ToggleSwitch
                checked={settings.dndEnabled}
                label="勿扰模式"
                onChange={(next) => {
                  patch({ dndEnabled: next })
                }}
              />
            </FieldRow>
            <FieldRow label="勿扰时间段" hint="支持跨午夜，例如 22:30 ~ 07:30">
              <div className="flex items-center gap-1.5">
                <input
                  type="time"
                  aria-label="勿扰开始时间"
                  value={settings.dndStart}
                  onChange={(event) => {
                    patch({ dndStart: event.target.value })
                  }}
                  className={SMALL_INPUT_CLASS}
                />
                <span className="text-[13px] text-ink-tertiary">~</span>
                <input
                  type="time"
                  aria-label="勿扰结束时间"
                  value={settings.dndEnd}
                  onChange={(event) => {
                    patch({ dndEnd: event.target.value })
                  }}
                  className={SMALL_INPUT_CLASS}
                />
              </div>
            </FieldRow>
          </Card>

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void handleSave()
              }}
              className="rounded-full bg-primary px-5 py-2 text-[14px] font-medium text-white shadow-[0_6px_16px_rgba(139,108,246,0.28)] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              保存全部
            </button>
            {notice && (
              <span className={`text-[13px] ${notice.ok ? 'text-success' : 'text-danger'}`}>
                {notice.text}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}
