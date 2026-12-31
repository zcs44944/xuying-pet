import { useEffect, useState } from 'react'
import type { AppInfo } from '@shared/types/app'
import type { DataOverview } from '@shared/types/data'
import {
  APPEARANCE_LIMITS,
  DECAY_SPEEDS,
  DECAY_SPEED_LABELS,
  FULLNESS_LIMIT_RANGE,
  type AppearanceSettings,
  type BasicSettings,
  type DecaySpeed,
  type PetTuningSettings,
} from '@shared/types/settings'
import { getCostumeImageUrl } from '@/modules/costume/images'
import {
  Card,
  FieldRow,
  SaveBar,
  SectionHeader,
  TextInput,
  ToggleSwitch,
  type Notice,
} from './controls'
import type { SettingsSectionMeta } from './nav'

/** 各设置页共有属性 */
interface SectionProps {
  busy: boolean
  notice: Notice | null
}

const REPO_URL = 'https://github.com/zcs44944/xuying-pet'

const DECAY_SPEED_HINTS: Record<DecaySpeed, string> = {
  slow: '数值掉得慢，适合不常打开的时候',
  normal: '推荐，贴近日常陪伴的节奏',
  fast: '掉得快，需要常回来陪陪她',
}

/** 基础设置：桌宠名称 / 主人称呼 / 开机启动 / 语言 */
export function BasicSection({
  basic,
  busy,
  notice,
  onSave,
}: SectionProps & {
  basic: BasicSettings
  onSave: (value: BasicSettings) => void
}): React.JSX.Element {
  const [petName, setPetName] = useState(basic.petName)
  const [ownerName, setOwnerName] = useState(basic.ownerName)
  const [autoLaunch, setAutoLaunch] = useState(basic.autoLaunch)

  const trimmedPetName = petName.trim()
  const trimmedOwnerName = ownerName.trim()
  let invalidReason: string | null = null
  if (trimmedPetName.length === 0) {
    invalidReason = '桌宠名称不能为空'
  } else if (trimmedPetName.length > 12) {
    invalidReason = '桌宠名称最多 12 个字符'
  } else if (trimmedOwnerName.length === 0) {
    invalidReason = '主人称呼不能为空'
  } else if (trimmedOwnerName.length > 12) {
    invalidReason = '主人称呼最多 12 个字符'
  }

  return (
    <div>
      <SectionHeader
        icon="⚙️"
        title="基础设置"
        description="小颖的名字、她对你的称呼，以及开机启动。修改后桌宠会立刻更新。"
      />
      <Card>
        <FieldRow label="桌宠名称" hint="小颖的名字，最多 12 个字符">
          <TextInput
            value={petName}
            maxLength={12}
            placeholder="小颖"
            onChange={(event) => {
              setPetName(event.target.value)
            }}
          />
        </FieldRow>
        <FieldRow label="主人称呼" hint="小颖在台词里对你的称呼，比如「主人」「宝贝」">
          <TextInput
            value={ownerName}
            maxLength={12}
            placeholder="主人"
            onChange={(event) => {
              setOwnerName(event.target.value)
            }}
          />
        </FieldRow>
        <FieldRow label="开机启动" hint="登录系统后自动启动桌宠（打包版本生效）">
          <ToggleSwitch checked={autoLaunch} onChange={setAutoLaunch} label="开机启动" />
        </FieldRow>
        <FieldRow label="语言" hint="当前版本仅提供简体中文">
          <span className="text-[12px] text-ink-tertiary">简体中文</span>
        </FieldRow>
      </Card>
      <SaveBar
        busy={busy}
        notice={notice}
        hint={invalidReason ?? undefined}
        disabled={invalidReason !== null}
        onSave={() => {
          onSave({ petName: trimmedPetName, ownerName: trimmedOwnerName, autoLaunch })
        }}
      />
    </div>
  )
}

/** 桌宠外观：缩放 / 不透明度 / 窗口位置 */
export function AppearanceSection({
  appearance,
  busy,
  notice,
  resetNotice,
  onSave,
  onResetPosition,
}: SectionProps & {
  appearance: AppearanceSettings
  resetNotice: Notice | null
  onSave: (value: AppearanceSettings) => void
  onResetPosition: () => void
}): React.JSX.Element {
  const [scale, setScale] = useState(appearance.scale)
  const [opacity, setOpacity] = useState(appearance.opacity)

  return (
    <div>
      <SectionHeader
        icon="🪟"
        title="桌宠外观"
        description="调整桌宠大小与不透明度，保存后桌宠窗口立即变化；桌宠置顶可在托盘右键菜单里切换。"
      />
      <Card title="显示">
        <FieldRow label="桌宠大小" hint={`当前缩放 ${Math.round(scale * 100)}%`}>
          <input
            type="range"
            aria-label="桌宠大小"
            min={APPEARANCE_LIMITS.minScale}
            max={APPEARANCE_LIMITS.maxScale}
            step={0.05}
            value={scale}
            onChange={(event) => {
              setScale(Number(event.target.value))
            }}
            className="w-[190px] accent-primary"
          />
        </FieldRow>
        <FieldRow label="不透明度" hint={`当前 ${Math.round(opacity * 100)}%`}>
          <input
            type="range"
            aria-label="不透明度"
            min={APPEARANCE_LIMITS.minOpacity}
            max={APPEARANCE_LIMITS.maxOpacity}
            step={0.05}
            value={opacity}
            onChange={(event) => {
              setOpacity(Number(event.target.value))
            }}
            className="w-[190px] accent-primary"
          />
        </FieldRow>
      </Card>
      <Card title="位置">
        <FieldRow label="重置窗口位置" hint="把跑远的桌宠移回主屏右下角">
          <button
            type="button"
            onClick={onResetPosition}
            className="rounded-[10px] border border-line bg-white px-3 py-1.5 text-[12px] text-ink transition-colors hover:border-primary hover:text-primary"
          >
            重置位置
          </button>
        </FieldRow>
        {resetNotice && (
          <p className={`mt-2 text-[12px] ${resetNotice.ok ? 'text-success' : 'text-danger'}`}>
            {resetNotice.text}
          </p>
        )}
      </Card>
      <SaveBar
        busy={busy}
        notice={notice}
        onSave={() => {
          onSave({ scale: Number(scale.toFixed(2)), opacity: Number(opacity.toFixed(2)) })
        }}
      />
    </div>
  )
}

/** 角色形象：当前角色与服装（换装入口） */
export function CharacterSection(): React.JSX.Element {
  const [current, setCurrent] = useState<{ id: string; name: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    window.xuying.costume
      .getWardrobe()
      .then((snapshot) => {
        if (cancelled) {
          return
        }
        const worn = snapshot.costumes.find((costume) => costume.id === snapshot.currentCostumeId)
        setCurrent(worn ? { id: worn.id, name: worn.name } : null)
      })
      .catch((loadError: unknown) => {
        if (cancelled) {
          return
        }
        console.error('[settings] 读取当前服装失败', loadError)
        setError('暂时读取不到当前服装')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const imageUrl = current ? getCostumeImageUrl(current.id) : null

  return (
    <div>
      <SectionHeader
        icon="👗"
        title="角色形象"
        description="当前角色与穿着的服装。换装、收藏、随机换装都在独立的换装间里完成。"
      />
      <Card title="角色">
        <FieldRow label="当前角色" hint="默认角色 · 4 套服装 · 14 个动作">
          <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[12px] text-primary">
            小颖
          </span>
        </FieldRow>
      </Card>
      <Card title="当前服装">
        <div className="flex items-center gap-4">
          <div className="flex h-[104px] w-[104px] shrink-0 items-center justify-center overflow-hidden rounded-[16px] bg-gradient-to-b from-[#f2ebff] to-white">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={current?.name ?? '当前服装'}
                draggable={false}
                className="h-full w-full object-contain p-1.5"
              />
            ) : (
              <span className="text-[11px] text-ink-tertiary">{error ?? '读取中…'}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-medium">{current?.name ?? '—'}</div>
            <p className="mt-1 text-[11px] leading-5 text-ink-secondary">
              在换装间里试穿、收藏和随机换装，点「就穿这套」会自动保存。
            </p>
            <button
              type="button"
              onClick={() => {
                void window.xuying.wardrobe.open().catch((openError: unknown) => {
                  console.error('[settings] 打开换装间失败', openError)
                })
              }}
              className="mt-2 rounded-control bg-primary px-4 py-1.5 text-[12px] font-medium text-white shadow-[0_6px_16px_rgba(139,108,246,0.28)] transition-transform active:scale-[0.98]"
            >
              打开换装间
            </button>
          </div>
        </div>
      </Card>
    </div>
  )
}

/** 心情养成：衰减速度档位 */
export function MoodSection({
  tuning,
  busy,
  notice,
  onSave,
}: SectionProps & {
  tuning: PetTuningSettings
  onSave: (value: PetTuningSettings) => void
}): React.JSX.Element {
  const [decaySpeed, setDecaySpeed] = useState<DecaySpeed>(tuning.decaySpeed)

  return (
    <div>
      <SectionHeader
        icon="🧠"
        title="心情养成"
        description="控制心情 / 精力 / 饱腹随时间的衰减速度；夜间心情衰减减半、精力恢复的规则保持生效。"
      />
      <Card title="衰减速度">
        <div className="grid grid-cols-3 gap-2">
          {DECAY_SPEEDS.map((speed) => {
            const isActive = speed === decaySpeed
            return (
              <button
                key={speed}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setDecaySpeed(speed)
                }}
                className={`rounded-[14px] border-2 px-3 py-2.5 text-left transition-all ${
                  isActive
                    ? 'border-primary bg-primary-soft/60'
                    : 'border-line bg-white hover:border-primary/40'
                }`}
              >
                <div
                  className={`text-[13px] font-medium ${isActive ? 'text-primary' : 'text-ink'}`}
                >
                  {DECAY_SPEED_LABELS[speed]}
                </div>
                <div className="mt-1 text-[10px] leading-4 text-ink-secondary">
                  {DECAY_SPEED_HINTS[speed]}
                </div>
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-[11px] text-ink-tertiary">
          慢 / 快档位的衰减倍率分别为 0.6 / 1.6 倍，保存后对下一次状态结算生效。
        </p>
      </Card>
      <SaveBar
        busy={busy}
        notice={notice}
        onSave={() => {
          onSave({ decaySpeed, fullnessLimit: tuning.fullnessLimit })
        }}
      />
    </div>
  )
}

/** 喂养设置：饱腹阈值 */
export function FeedingSection({
  tuning,
  busy,
  notice,
  onSave,
}: SectionProps & {
  tuning: PetTuningSettings
  onSave: (value: PetTuningSettings) => void
}): React.JSX.Element {
  const [fullnessLimit, setFullnessLimit] = useState(tuning.fullnessLimit)

  return (
    <div>
      <SectionHeader
        icon="🍚"
        title="喂养设置"
        description="设定小颖什么时候会摸着肚子说“吃不下啦”。"
      />
      <Card title="饱腹阈值">
        <FieldRow
          label="拒绝投喂阈值"
          hint={`饱腹达到 ${fullnessLimit} 后，继续喂食会被拒绝并提示吃不下`}
        >
          <input
            type="range"
            aria-label="饱腹阈值"
            min={FULLNESS_LIMIT_RANGE.min}
            max={FULLNESS_LIMIT_RANGE.max}
            step={1}
            value={fullnessLimit}
            onChange={(event) => {
              setFullnessLimit(Number(event.target.value))
            }}
            className="w-[190px] accent-primary"
          />
        </FieldRow>
        <p className="mt-3 text-[11px] text-ink-tertiary">
          可调范围 {FULLNESS_LIMIT_RANGE.min} ~ {FULLNESS_LIMIT_RANGE.max}，默认
          90；修改后立即生效。
        </p>
      </Card>
      <SaveBar
        busy={busy}
        notice={notice}
        onSave={() => {
          onSave({ decaySpeed: tuning.decaySpeed, fullnessLimit })
        }}
      />
    </div>
  )
}

/** 关于：版本信息与项目链接 */
export function AboutSection(): React.JSX.Element {
  const [info, setInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    let cancelled = false
    window.xuying
      .getAppInfo()
      .then((next) => {
        if (!cancelled) {
          setInfo(next)
        }
      })
      .catch((loadError: unknown) => {
        console.error('[settings] 读取应用信息失败', loadError)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const openLink = (url: string): void => {
    void window.xuying.openExternal(url).catch((openError: unknown) => {
      console.error('[settings] 打开链接失败', openError)
    })
  }

  return (
    <div>
      <SectionHeader icon="ℹ️" title="关于" description="小颖桌宠 · 会陪你生活的 Q 版桌面桌宠。" />
      <Card title="版本信息">
        <FieldRow label="应用名称" hint={info?.nameEn ?? ''}>
          {info?.name ?? '小颖桌宠'}
        </FieldRow>
        <FieldRow label="版本">
          <span className="text-[12px] text-ink-secondary">v{info?.version ?? '—'}</span>
        </FieldRow>
        <FieldRow label="运行环境">
          <span className="text-[12px] text-ink-secondary">
            {info
              ? `Electron ${info.electronVersion} · Chrome ${info.chromeVersion} · Node ${info.nodeVersion}`
              : '读取中…'}
          </span>
        </FieldRow>
        <FieldRow label="开源协议" hint="人物立绘、照片等素材授权说明见仓库 docs/ASSETS_LICENSE.md">
          <span className="text-[12px] text-ink-secondary">MIT License</span>
        </FieldRow>
      </Card>
      <Card title="项目地址">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              openLink(REPO_URL)
            }}
            className="rounded-[10px] border border-line bg-white px-3 py-1.5 text-[12px] text-ink transition-colors hover:border-primary hover:text-primary"
          >
            打开 GitHub 仓库
          </button>
          <button
            type="button"
            onClick={() => {
              openLink(`${REPO_URL}/issues`)
            }}
            className="rounded-[10px] border border-line bg-white px-3 py-1.5 text-[12px] text-ink transition-colors hover:border-primary hover:text-primary"
          >
            问题反馈
          </button>
        </div>
        <p className="mt-3 text-[11px] leading-5 text-ink-tertiary">
          如果小颖陪你度过了开心的时光，欢迎到仓库点一个 ⭐ Star，或者在 README 底部扫码支持作者。
        </p>
      </Card>
    </div>
  )
}

/** 尚未开放的设置页：只展示计划说明，不提供假开关 */
export function ComingSoonSection({ meta }: { meta: SettingsSectionMeta }): React.JSX.Element {
  return (
    <div>
      <SectionHeader icon={meta.icon} title={meta.label} description={meta.description} />
      <Card>
        <div className="flex items-start gap-3">
          <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-[11px] text-primary">
            开发中
          </span>
          <p className="text-[12px] leading-6 text-ink-secondary">
            {meta.note ?? '该功能正在开发中，敬请期待。'}
          </p>
        </div>
      </Card>
    </div>
  )
}

/** 字节数展示文案 */
function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

/** 备份时间展示文案 */
function formatBackupTime(ms: number): string {
  const date = new Date(ms)
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}:${pad(date.getSeconds())}`
}

/** 读取数据概览（不触碰组件状态，便于在 effect 中安全调用） */
function fetchDataOverview(): Promise<DataOverview> {
  return window.xuying.data.getOverview()
}

/** 从 IPC 异常中取出可读的提示文案 */
function extractErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error) || error.message.length === 0) {
    return fallback
  }
  const marker = 'Error: '
  const index = error.message.lastIndexOf(marker)
  return index >= 0 ? error.message.slice(index + marker.length) : error.message
}

/** 数据管理：本地数据信息、配置导入导出、备份与恢复 */
export function DataSection({ onReload }: { onReload: () => void }): React.JSX.Element {
  const [overview, setOverview] = useState<DataOverview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [pendingRestore, setPendingRestore] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchDataOverview()
      .then((next) => {
        if (!cancelled) {
          setOverview(next)
        }
      })
      .catch((loadError: unknown) => {
        if (cancelled) {
          return
        }
        console.error('[settings] 读取数据概览失败', loadError)
        setError('读取数据信息失败，请稍后重试')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const runAction = async (task: () => Promise<void>): Promise<void> => {
    if (busy) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      await task()
    } catch (actionError) {
      console.error('[settings] 数据操作失败', actionError)
      setNotice({ text: extractErrorMessage(actionError, '操作失败，请稍后再试'), ok: false })
    } finally {
      setBusy(false)
    }
  }

  const handleBackup = (): void => {
    void runAction(async () => {
      const next = await window.xuying.data.createBackup()
      setOverview(next)
      setNotice({ text: `已创建备份 ${next.backups[0]?.fileName ?? ''}`, ok: true })
    })
  }

  const handleRestore = (fileName: string): void => {
    if (pendingRestore !== fileName) {
      setPendingRestore(fileName)
      return
    }
    setPendingRestore(null)
    void runAction(async () => {
      const next = await window.xuying.data.restoreBackup(fileName)
      setOverview(next)
      onReload()
      setNotice({ text: `已从备份 ${fileName} 恢复，数据已还原`, ok: true })
    })
  }

  const handleExport = (): void => {
    void runAction(async () => {
      const result = await window.xuying.data.exportConfig()
      if (result.canceled) {
        return
      }
      setNotice({ text: `配置已导出：${result.filePath ?? ''}`, ok: true })
    })
  }

  const handleImport = (): void => {
    void runAction(async () => {
      const result = await window.xuying.data.importConfig()
      if (result.canceled) {
        return
      }
      onReload()
      const next = await fetchDataOverview()
      setOverview(next)
      setNotice({ text: result.summary ?? '配置导入成功', ok: true })
    })
  }

  return (
    <div>
      <SectionHeader
        icon="💾"
        title="数据管理"
        description="本地数据保存在应用数据目录的 xuying-pet.db 中；这里可以备份、恢复，也可以导出 / 导入可分享的配置。"
      />
      {error && !overview && (
        <Card>
          <p className="text-[12px] text-danger">{error}</p>
        </Card>
      )}
      <Card title="本地数据">
        <FieldRow label="数据库文件" hint={overview ? overview.dbFileName : '读取中…'}>
          <span className="text-[12px] text-ink-secondary">
            {overview ? formatBytes(overview.dbSizeBytes) : '—'}
          </span>
        </FieldRow>
        <FieldRow label="备份份数" hint="每天首次启动自动备份一次，最多保留 7 份">
          <span className="text-[12px] text-ink-secondary">
            {overview ? `${overview.backups.length} / ${overview.backupLimit} 份` : '—'}
          </span>
        </FieldRow>
      </Card>

      <Card title="配置导入导出">
        <p className="mb-3 text-[11px] leading-5 text-ink-secondary">
          导出桌宠名称 / 称呼、外观、心情喂养参数、服装收藏与当前服装，方便换电脑或分享给朋友；
          不包含心情、饱腹等养成进度。
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="rounded-[10px] border border-line bg-white px-3 py-1.5 text-[12px] text-ink transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            导出配置 JSON
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleImport}
            className="rounded-[10px] border border-line bg-white px-3 py-1.5 text-[12px] text-ink transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            导入配置 JSON
          </button>
        </div>
      </Card>

      <Card title="备份与恢复">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleBackup}
            className="rounded-control bg-primary px-4 py-1.5 text-[12px] font-medium text-white shadow-[0_6px_16px_rgba(139,108,246,0.28)] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            立即备份
          </button>
          <span className="text-[11px] text-ink-tertiary">
            备份文件保存在数据目录的 backups 文件夹
          </span>
        </div>
        {overview?.backups.length === 0 ? (
          <p className="text-[12px] text-ink-tertiary">还没有备份。</p>
        ) : (
          <ul className="max-h-[176px] space-y-1.5 overflow-y-auto pr-1">
            {overview?.backups.map((backup) => (
              <li
                key={backup.fileName}
                className="flex items-center justify-between gap-2 rounded-[12px] bg-surface-2/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-[12px] text-ink">{backup.fileName}</div>
                  <div className="mt-0.5 text-[10px] text-ink-tertiary">
                    {formatBackupTime(backup.createdAt)} · {formatBytes(backup.sizeBytes)}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {pendingRestore === backup.fileName && (
                    <button
                      type="button"
                      onClick={() => {
                        setPendingRestore(null)
                      }}
                      className="text-[11px] text-ink-tertiary hover:text-ink"
                    >
                      取消
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      handleRestore(backup.fileName)
                    }}
                    className={`rounded-[10px] border px-2.5 py-1 text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      pendingRestore === backup.fileName
                        ? 'border-danger bg-danger/10 text-danger'
                        : 'border-line bg-white text-ink hover:border-primary hover:text-primary'
                    }`}
                  >
                    {pendingRestore === backup.fileName ? '确认恢复？' : '恢复'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[11px] text-ink-tertiary">
          恢复会用所选备份整体覆盖当前数据（状态、服装、设置），点击「确认恢复？」后立即生效。
        </p>
      </Card>

      {notice && (
        <p className={`mt-3 break-all text-[12px] ${notice.ok ? 'text-success' : 'text-danger'}`}>
          {notice.text}
        </p>
      )}
    </div>
  )
}
