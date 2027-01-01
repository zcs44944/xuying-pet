import { useEffect, useRef, useState } from 'react'
import type { AppInfo } from '@shared/types/app'
import { normalizeBongoKeys } from '@shared/domain/bongocat'
import {
  BONGO_HOTKEY_LABEL,
  BONGO_KEYS,
  BONGO_SENSITIVITIES,
  BONGO_SENSITIVITY_LABELS,
  type BongoCatSettings,
  type BongoCatState,
} from '@shared/types/bongocat'
import { COSTUME_CATEGORY_LABELS, SEASON_META, type WardrobeSnapshot } from '@shared/types/costume'
import type { DataOverview } from '@shared/types/data'
import {
  APPEARANCE_LIMITS,
  DECAY_SPEEDS,
  DECAY_SPEED_LABELS,
  FULLNESS_LIMIT_RANGE,
  TEASE_LEVELS,
  TEASE_LEVEL_LABELS,
  type AppearanceSettings,
  type BasicSettings,
  type DecaySpeed,
  type PetTuningSettings,
  type TeaseLevel,
} from '@shared/types/settings'
import brandIcon from '@/assets/brand/icon.png'
import { getCostumeImageUrl } from '@/modules/costume/images'
import {
  Card,
  FieldRow,
  GHOST_BUTTON_CLASS,
  SaveBar,
  SectionHeader,
  Slider,
  TextInput,
  ToggleSwitch,
  type Notice,
} from './controls'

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
          <span className="text-[13px] text-ink-tertiary">简体中文</span>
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

/** 桌宠外观：缩放 / 不透明度实时预览（松手自动保存）+ 重置位置 */
export function AppearanceSection({
  appearance,
  resetNotice,
  onPreview,
  onSave,
  onResetPosition,
}: Omit<SectionProps, 'notice' | 'busy'> & {
  appearance: AppearanceSettings
  resetNotice: Notice | null
  onPreview: (value: AppearanceSettings) => void
  onSave: (value: AppearanceSettings) => void
  onResetPosition: () => void
}): React.JSX.Element {
  const [scale, setScale] = useState(appearance.scale)
  const [opacity, setOpacity] = useState(appearance.opacity)
  const latestRef = useRef<AppearanceSettings>({
    scale: appearance.scale,
    opacity: appearance.opacity,
  })
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (saveTimerRef.current !== null) {
        clearTimeout(saveTimerRef.current)
      }
    },
    [],
  )

  /** 拖动滑块：立即预览 + 400ms 防抖自动保存 */
  const handleChange = (next: Partial<AppearanceSettings>): void => {
    const merged: AppearanceSettings = {
      scale: Number((next.scale ?? latestRef.current.scale).toFixed(2)),
      opacity: Number((next.opacity ?? latestRef.current.opacity).toFixed(2)),
    }
    latestRef.current = merged
    setScale(merged.scale)
    setOpacity(merged.opacity)
    onPreview(merged)
    if (saveTimerRef.current !== null) {
      clearTimeout(saveTimerRef.current)
    }
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null
      onSave(latestRef.current)
    }, 400)
  }

  return (
    <div>
      <SectionHeader
        icon="🪟"
        title="桌宠外观"
        description="拖动滑块时小颖会立刻变大变小 / 变透明，松手后自动记住；小颖的轮廓和气泡之外都点击穿透到桌面，置顶可在托盘右键菜单切换。"
      />
      <Card title="显示">
        <FieldRow label="桌宠大小" hint={`当前缩放 ${Math.round(scale * 100)}% · 拖动即生效`}>
          <Slider
            label="桌宠大小"
            min={APPEARANCE_LIMITS.minScale}
            max={APPEARANCE_LIMITS.maxScale}
            step={0.05}
            value={scale}
            formatValue={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => {
              handleChange({ scale: value })
            }}
          />
        </FieldRow>
        <FieldRow label="不透明度" hint={`当前 ${Math.round(opacity * 100)}% · 拖动即生效`}>
          <Slider
            label="不透明度"
            min={APPEARANCE_LIMITS.minOpacity}
            max={APPEARANCE_LIMITS.maxOpacity}
            step={0.05}
            value={opacity}
            formatValue={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => {
              handleChange({ opacity: value })
            }}
          />
        </FieldRow>
      </Card>
      <Card title="位置">
        <FieldRow label="重置窗口位置" hint="把跑远的桌宠移回主屏右下角">
          <button
            type="button"
            onClick={onResetPosition}
            className="rounded-control border border-line bg-white px-4 py-2 text-[14px] text-ink transition-colors hover:border-primary hover:text-primary"
          >
            重置位置
          </button>
        </FieldRow>
        {resetNotice && (
          <p className={`mt-2 text-[13px] ${resetNotice.ok ? 'text-success' : 'text-danger'}`}>
            {resetNotice.text}
          </p>
        )}
      </Card>
    </div>
  )
}

/** 角色形象：衣柜网格，点击服装立即换上（无二次确认） */
export function CharacterSection(): React.JSX.Element {
  const [wardrobe, setWardrobe] = useState<WardrobeSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const apply = (snapshot: WardrobeSnapshot): void => {
      if (!cancelled) {
        setWardrobe(snapshot)
      }
    }
    window.xuying.costume
      .getWardrobe()
      .then(apply)
      .catch((loadError: unknown) => {
        if (!cancelled) {
          console.error('[settings] 读取衣柜失败', loadError)
          setError('暂时读取不到衣柜，请稍后再试')
        }
      })
    const offChanged = window.xuying.wardrobe.onCostumeChanged(() => {
      window.xuying.costume
        .getWardrobe()
        .then(apply)
        .catch((reloadError: unknown) => {
          console.error('[settings] 刷新衣柜失败', reloadError)
        })
    })
    return () => {
      cancelled = true
      offChanged()
    }
  }, [])

  const handleEquip = async (costumeId: string): Promise<void> => {
    if (!wardrobe || busyId !== null || costumeId === wardrobe.currentCostumeId) {
      return
    }
    setBusyId(costumeId)
    setNotice(null)
    try {
      const next = await window.xuying.costume.equip(costumeId)
      setWardrobe(next)
      const worn = next.costumes.find((costume) => costume.id === next.currentCostumeId)
      setNotice(worn ? `已换上「${worn.name}」` : '换好啦')
    } catch (equipError) {
      console.error('[settings] 换装失败', equipError)
      setNotice('换装失败，请稍后再试')
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleFavorite = async (costumeId: string): Promise<void> => {
    try {
      const next = await window.xuying.costume.toggleFavorite(costumeId)
      setWardrobe(next)
    } catch (favoriteError) {
      console.error('[settings] 收藏失败', favoriteError)
      setNotice('收藏没保存成功')
    }
  }

  const current = wardrobe?.costumes.find((costume) => costume.id === wardrobe.currentCostumeId)

  return (
    <div>
      <SectionHeader
        icon="👗"
        title="角色形象"
        description="小颖目前是默认角色，衣柜里的衣服点一下就会立刻换上，不需要再确认；心形可以收藏喜欢的衣服。"
        extra={
          <button
            type="button"
            onClick={() => {
              void window.xuying.wardrobe.open().catch((openError: unknown) => {
                console.error('[settings] 打开换装间失败', openError)
              })
            }}
            className={GHOST_BUTTON_CLASS}
          >
            打开换装间
          </button>
        }
      />

      {error && !wardrobe && (
        <Card>
          <p className="text-[14px] text-danger">{error}</p>
        </Card>
      )}

      {wardrobe && (
        <Card
          title={`小颖的衣柜 · 共 ${wardrobe.costumes.length} 套服装`}
          extra={
            <span className="text-[13px] text-ink-secondary">
              当前穿着：
              <span className="font-medium text-primary">{current?.name ?? '—'}</span>
            </span>
          }
        >
          <div className="grid grid-cols-3 gap-3">
            {wardrobe.costumes.map((costume) => {
              const isCurrent = costume.id === wardrobe.currentCostumeId
              const isRecommended = costume.id === wardrobe.recommendedCostumeId
              const imageUrl = getCostumeImageUrl(costume.id)
              return (
                <div
                  key={costume.id}
                  className={`group relative rounded-[18px] border-2 transition-all ${
                    isCurrent
                      ? 'border-primary bg-primary-soft/45 shadow-[0_8px_20px_rgba(139,108,246,0.18)]'
                      : 'border-line/70 bg-white hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-[0_8px_18px_rgba(139,108,246,0.12)]'
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={isCurrent}
                    aria-label={`换上${costume.name}`}
                    disabled={busyId !== null}
                    onClick={() => {
                      void handleEquip(costume.id)
                    }}
                    className="flex w-full flex-col items-center rounded-[16px] px-2.5 pt-2.5 pb-2.5 text-left disabled:cursor-wait"
                  >
                    <div className="relative flex h-[132px] w-full items-end justify-center overflow-hidden rounded-[16px] bg-gradient-to-b from-[#f2ebff] to-white">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={costume.name}
                          draggable={false}
                          className="h-full w-full object-contain p-1.5"
                        />
                      ) : (
                        <span className="pb-12 text-[13px] text-ink-tertiary">暂无立绘</span>
                      )}
                      {isCurrent && (
                        <span className="absolute top-2 left-2 rounded-full bg-primary px-2 py-0.5 text-[12px] leading-[15px] text-white">
                          穿着中
                        </span>
                      )}
                      {isRecommended && !isCurrent && (
                        <span className="absolute top-2 left-2 rounded-full bg-accent px-2 py-0.5 text-[12px] leading-[15px] text-ink">
                          本季推荐
                        </span>
                      )}
                    </div>
                    <div className="mt-2 w-full pl-1">
                      <div
                        className={`text-[14px] font-semibold ${isCurrent ? 'text-primary' : 'text-ink'}`}
                      >
                        {costume.name}
                      </div>
                      <div className="mt-0.5 text-[12px] text-ink-tertiary">
                        {COSTUME_CATEGORY_LABELS[costume.category]}
                        {costume.season ? ` · ${SEASON_META[costume.season].label}` : ''}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={
                      costume.favorite ? `取消收藏${costume.name}` : `收藏${costume.name}`
                    }
                    onClick={(event) => {
                      event.stopPropagation()
                      void handleToggleFavorite(costume.id)
                    }}
                    className={`absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-full text-[15px] transition-colors ${
                      costume.favorite
                        ? 'bg-[#ffe6f0] text-danger'
                        : 'text-ink-tertiary hover:bg-primary-soft hover:text-primary'
                    }`}
                  >
                    {costume.favorite ? '♥' : '♡'}
                  </button>
                </div>
              )
            })}
          </div>
          <p className="mt-3 min-h-[18px] text-[13px] text-primary">{notice ?? ''}</p>
        </Card>
      )}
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
  const [teaseLevel, setTeaseLevel] = useState<TeaseLevel>(tuning.teaseLevel)

  return (
    <div>
      <SectionHeader
        icon="🧠"
        title="心情养成"
        description="控制心情 / 精力 / 饱腹随时间的衰减速度，以及小颖吐槽你的力度；夜间心情衰减减半、精力恢复的规则保持生效。"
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
                  className={`text-[14px] font-medium ${isActive ? 'text-primary' : 'text-ink'}`}
                >
                  {DECAY_SPEED_LABELS[speed]}
                </div>
                <div className="mt-1 text-[11px] leading-4 text-ink-secondary">
                  {DECAY_SPEED_HINTS[speed]}
                </div>
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-[12px] text-ink-tertiary">
          慢 / 快档位的衰减倍率分别为 0.6 / 1.6 倍，保存后对下一次状态结算生效。
        </p>
      </Card>
      <Card title="吐槽强度">
        <div className="grid grid-cols-3 gap-2">
          {TEASE_LEVELS.map((level) => {
            const isActive = level === teaseLevel
            return (
              <button
                key={level}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setTeaseLevel(level)
                }}
                className={`rounded-[14px] border-2 px-3 py-2.5 text-left transition-all ${
                  isActive
                    ? 'border-primary bg-primary-soft/60'
                    : 'border-line bg-white hover:border-primary/40'
                }`}
              >
                <div
                  className={`text-[14px] font-medium ${isActive ? 'text-primary' : 'text-ink'}`}
                >
                  {TEASE_LEVEL_LABELS[level]}
                </div>
                <div className="mt-1 text-[11px] leading-4 text-ink-secondary">
                  {level === 'gentle'
                    ? '心情不好时也轻声细语'
                    : level === 'sassy'
                      ? '吃不下或被连着喂会吐槽你'
                      : '偶尔傲娇，偶尔撒娇'}
                </div>
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-[12px] text-ink-tertiary">
          影响吃不下 / 连续投喂时的台词风格，保存后下一条台词就会换语气。
        </p>
      </Card>
      <SaveBar
        busy={busy}
        notice={notice}
        onSave={() => {
          onSave({ decaySpeed, fullnessLimit: tuning.fullnessLimit, teaseLevel })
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
          <Slider
            label="饱腹阈值"
            min={FULLNESS_LIMIT_RANGE.min}
            max={FULLNESS_LIMIT_RANGE.max}
            step={1}
            value={fullnessLimit}
            onChange={setFullnessLimit}
          />
        </FieldRow>
        <p className="mt-3 text-[12px] text-ink-tertiary">
          可调范围 {FULLNESS_LIMIT_RANGE.min} ~ {FULLNESS_LIMIT_RANGE.max}，默认
          90；修改后立即生效。
        </p>
      </Card>
      <SaveBar
        busy={busy}
        notice={notice}
        onSave={() => {
          onSave({ decaySpeed: tuning.decaySpeed, fullnessLimit, teaseLevel: tuning.teaseLevel })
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
      <Card>
        <div className="flex items-center gap-4">
          <img
            src={brandIcon}
            alt="小颖桌宠图标"
            draggable={false}
            className="h-[72px] w-[72px] rounded-[20px] shadow-[0_8px_20px_rgba(139,108,246,0.28)]"
          />
          <div>
            <div className="text-[18px] font-semibold tracking-tight">小颖桌宠</div>
            <div className="mt-1 text-[14px] text-ink-secondary">
              会陪你生活的 Q 版桌面桌宠 · 纯本地运行
            </div>
            <div className="mt-1.5 text-[13px] text-ink-tertiary">{info?.nameEn ?? ''}</div>
          </div>
        </div>
      </Card>
      <Card title="版本信息">
        <FieldRow label="应用名称" hint={info?.nameEn ?? ''}>
          {info?.name ?? '小颖桌宠'}
        </FieldRow>
        <FieldRow label="版本">
          <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[14px] font-medium text-primary">
            v{info?.version ?? '—'}
          </span>
        </FieldRow>
        <FieldRow label="运行环境">
          <span className="text-[13px] text-ink-secondary">
            {info
              ? `Electron ${info.electronVersion} · Chrome ${info.chromeVersion} · Node ${info.nodeVersion}`
              : '读取中…'}
          </span>
        </FieldRow>
        <FieldRow label="开源协议" hint="人物立绘、照片等素材授权说明见仓库 docs/ASSETS_LICENSE.md">
          <span className="text-[13px] text-ink-secondary">MIT License</span>
        </FieldRow>
      </Card>
      <Card title="项目地址">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              openLink(REPO_URL)
            }}
            className={GHOST_BUTTON_CLASS}
          >
            打开 GitHub 仓库
          </button>
          <button
            type="button"
            onClick={() => {
              openLink(`${REPO_URL}/issues`)
            }}
            className={GHOST_BUTTON_CLASS}
          >
            问题反馈
          </button>
        </div>
        <p className="mt-3 text-[12px] leading-5 text-ink-tertiary">
          如果小颖陪你度过了开心的时光，欢迎到仓库点一个 ⭐ Star，或者在 README 底部扫码支持作者。
        </p>
      </Card>
    </div>
  )
}

/** 灵敏度档位说明 */
const BONGO_SENSITIVITY_HINTS: Record<(typeof BONGO_SENSITIVITIES)[number], string> = {
  low: '反应更淡定，快速连打才切换',
  normal: '推荐，贴近日常打字节奏',
  high: '很容易被敲击带起来',
}

/** BongoCat 键鼠跟随设置页：隐私确认、总开关、键盘 / 鼠标跟随、灵敏度 */
export function BongoCatSection(): React.JSX.Element {
  const [state, setState] = useState<BongoCatState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    window.xuying.bongoCat
      .getState()
      .then((next) => {
        if (!cancelled) {
          setState(next)
        }
      })
      .catch((loadError: unknown) => {
        if (cancelled) {
          return
        }
        console.error('[settings] 读取 BongoCat 设置失败', loadError)
        setError('暂时读取不到 BongoCat 设置')
      })
    const offChanged = window.xuying.bongoCat.onChanged((next) => {
      if (!cancelled) {
        setState(next)
      }
    })
    return () => {
      cancelled = true
      offChanged()
    }
  }, [])

  const save = async (next: BongoCatSettings, okText: string): Promise<void> => {
    if (busy) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      const updated = await window.xuying.bongoCat.save(next)
      setState(updated)
      setConfirmOpen(false)
      setNotice({ text: okText, ok: true })
    } catch (saveError) {
      console.error('[settings] 保存 BongoCat 设置失败', saveError)
      setNotice({ text: extractErrorMessage(saveError, '保存失败，请稍后再试'), ok: false })
    } finally {
      setBusy(false)
    }
  }

  const settings = state?.settings ?? null

  return (
    <div>
      <SectionHeader
        icon="⌨️"
        title="BongoCat"
        description="开启后，小颖面前会出现独立键帽（没有键盘底座）：默认只显示 W / A / S / D 四个键，可在下方自定义要显示的按键；按哪个亮哪个，鼠标左键 / 右键 / 中键按哪个亮哪个，滚动滚轮时中键常亮；所有监听默认关闭。"
      />

      <Card title="隐私说明（必读）">
        <ul className="space-y-1.5 text-[13px] leading-5 text-ink-secondary">
          <li>
            只识别 Q / W / E / R / A / S / D / F 与鼠标左键 / 右键 /
            中键：键盘只比对这些键是否被按下（用来点亮对应键帽，未显示的键不点亮），
            其它按键只计数、不识别；鼠标点击区分左键、右键、中键，侧键只计数；滚轮只统计「正在滚动」，
            不读取方向、幅度或内容。不读取字符、大小写或输入法内容。
          </li>
          <li>
            不保存按键历史：识别到的键只在按下的瞬间用于当次亮键，不落盘、不上传；鼠标移动只在内存里
            比较前后位置得出一个方向（左 / 右 / 上 / 下），用来让小颖跟着滑动，坐标比较完立即丢弃。
          </li>
          <li>所有判断都在本机内存里完成，不会上传任何数据、不需要联网。</li>
          <li>
            键盘与鼠标监听默认关闭；开启后随时可以按全局快捷键 {BONGO_HOTKEY_LABEL} 立即关闭。
          </li>
        </ul>
      </Card>

      {error && !state && (
        <Card>
          <p className="text-[13px] text-danger">{error}</p>
        </Card>
      )}

      {settings && (
        <>
          <Card title="跟随开关">
            <FieldRow
              label="总开关"
              hint={
                state?.running
                  ? `正在监听中 · 按 ${BONGO_HOTKEY_LABEL} 可随时关闭`
                  : '已关闭，不会监听任何键鼠活动'
              }
            >
              <ToggleSwitch
                checked={settings.enabled}
                label="BongoCat 总开关"
                onChange={(next) => {
                  if (next && !settings.privacyAcknowledged) {
                    setConfirmOpen(true)
                    return
                  }
                  void save(
                    {
                      ...settings,
                      enabled: next,
                      privacyAcknowledged: next ? true : settings.privacyAcknowledged,
                    },
                    next ? 'BongoCat 键鼠跟随已开启' : 'BongoCat 键鼠跟随已关闭',
                  )
                }}
              />
            </FieldRow>

            {confirmOpen && !settings.privacyAcknowledged && (
              <div className="mt-2 rounded-[14px] border border-primary/30 bg-primary-soft/60 p-3">
                <p className="text-[13px] leading-5 text-ink">
                  确认开启后，小颖会开始监听键盘与鼠标活动（只识别 Q / W / E / R / A / S / D / F
                  与鼠标左右键、中键及是否在滚动滚轮，不记录按键内容）；
                  你可以随时在托盘菜单关闭，或按 {BONGO_HOTKEY_LABEL} 立即关闭。
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      void save(
                        { ...settings, enabled: true, privacyAcknowledged: true },
                        'BongoCat 键鼠跟随已开启',
                      )
                    }}
                    className="rounded-control bg-primary px-3.5 py-1.5 text-[13px] font-medium text-white shadow-[0_6px_16px_rgba(139,108,246,0.28)] transition-transform active:scale-[0.98] disabled:opacity-50"
                  >
                    我已了解，开启跟随
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmOpen(false)
                    }}
                    className="rounded-[10px] border border-line bg-white px-3 py-1.5 text-[13px] text-ink-secondary hover:text-ink"
                  >
                    取消
                  </button>
                </div>
              </div>
            )}

            <FieldRow
              label="键盘跟随"
              hint="按下已显示的键帽时对应的键亮起，小颖朝按键方向轻点；快速连打节奏更快"
            >
              <ToggleSwitch
                checked={settings.keyboard}
                label="键盘跟随"
                onChange={(next) => {
                  void save(
                    { ...settings, keyboard: next },
                    next ? '已开启键盘跟随' : '已关闭键盘跟随',
                  )
                }}
              />
            </FieldRow>
            <FieldRow
              label="鼠标跟随"
              hint="滑动鼠标时小鼠标和小颖一起跟着滑过去，点左键 / 右键 / 中键时对应的按键亮起并冒出爱心，滚动滚轮时中键常亮"
            >
              <ToggleSwitch
                checked={settings.mouse}
                label="鼠标跟随"
                onChange={(next) => {
                  void save(
                    { ...settings, mouse: next },
                    next ? '已开启鼠标跟随' : '已关闭鼠标跟随',
                  )
                }}
              />
            </FieldRow>
          </Card>

          <Card title="显示的按键">
            <p className="mb-3 text-[13px] leading-5 text-ink-secondary">
              桌面只显示选中的独立键帽（不含键盘底座）；默认是 W A S D 四个键，可自定义为 Q / W / E
              / R / A / S / D / F 中的任意几个（最多 8 个、至少保留 1 个，按 Q W E R A S D F
              的固定顺序排列）。
            </p>
            <div className="flex flex-wrap gap-2">
              {BONGO_KEYS.map((key) => {
                const isActive = settings.keys.includes(key)
                const isLastOne = isActive && settings.keys.length <= 1
                return (
                  <button
                    key={key}
                    type="button"
                    aria-label={`显示的按键 ${key.toUpperCase()}`}
                    aria-pressed={isActive}
                    disabled={busy || isLastOne}
                    title={isLastOne ? '至少保留一个按键' : undefined}
                    onClick={() => {
                      const picked = isActive
                        ? settings.keys.filter((item) => item !== key)
                        : [...settings.keys, key]
                      const nextKeys = normalizeBongoKeys(picked)
                      void save(
                        { ...settings, keys: nextKeys },
                        `已设置显示按键：${nextKeys.map((item) => item.toUpperCase()).join(' ')}`,
                      )
                    }}
                    className={`h-10 w-10 rounded-[12px] border-2 text-[15px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                      isActive
                        ? 'border-primary bg-primary-soft/60 text-primary shadow-[0_4px_10px_rgba(139,108,246,0.18)]'
                        : 'border-line bg-white text-ink hover:border-primary/40'
                    }`}
                  >
                    {key.toUpperCase()}
                  </button>
                )
              })}
            </div>
            <p className="mt-3 text-[12px] leading-5 text-ink-tertiary">
              当前显示：{settings.keys.map((key) => key.toUpperCase()).join(' ') || 'W A S D'}（共{' '}
              {settings.keys.length} 个键）
            </p>
          </Card>

          <Card title="灵敏度">
            <div className="grid grid-cols-3 gap-2">
              {BONGO_SENSITIVITIES.map((sensitivity) => {
                const isActive = settings.sensitivity === sensitivity
                return (
                  <button
                    key={sensitivity}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      void save(
                        { ...settings, sensitivity },
                        `灵敏度已调整为「${BONGO_SENSITIVITY_LABELS[sensitivity]}」`,
                      )
                    }}
                    className={`rounded-[14px] border-2 px-3 py-2.5 text-left transition-all ${
                      isActive
                        ? 'border-primary bg-primary-soft/60'
                        : 'border-line bg-white hover:border-primary/40'
                    }`}
                  >
                    <div
                      className={`text-[14px] font-medium ${isActive ? 'text-primary' : 'text-ink'}`}
                    >
                      {BONGO_SENSITIVITY_LABELS[sensitivity]}
                    </div>
                    <div className="mt-1 text-[11px] leading-4 text-ink-secondary">
                      {BONGO_SENSITIVITY_HINTS[sensitivity]}
                    </div>
                  </button>
                )
              })}
            </div>
            <p className="mt-3 text-[12px] leading-5 text-ink-tertiary">
              灵敏度决定多快算「快速连续输入」以及鼠标移动的反应频率；连续专注 45
              分钟后，小颖会提醒你起来休息一下。
            </p>
          </Card>

          <Card title="快速关闭">
            <FieldRow
              label="全局快捷键"
              hint="即使桌宠窗口没有焦点也生效，按一次关闭、再按一次开启"
            >
              <span className="rounded-[8px] border border-line bg-surface-2 px-2.5 py-1 text-[13px] text-ink">
                {BONGO_HOTKEY_LABEL}
              </span>
            </FieldRow>
            <FieldRow
              label="托盘菜单"
              hint="右键系统托盘里的小颖图标，也可以勾选 / 取消「BongoCat 键鼠跟随」"
            >
              <span className="text-[13px] text-ink-tertiary">托盘 → BongoCat 键鼠跟随</span>
            </FieldRow>
          </Card>

          {notice && (
            <p className={`mt-3 text-[13px] ${notice.ok ? 'text-success' : 'text-danger'}`}>
              {notice.text}
            </p>
          )}
        </>
      )}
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
          <p className="text-[13px] text-danger">{error}</p>
        </Card>
      )}
      <Card title="本地数据">
        <FieldRow label="数据库文件" hint={overview ? overview.dbFileName : '读取中…'}>
          <span className="text-[13px] text-ink-secondary">
            {overview ? formatBytes(overview.dbSizeBytes) : '—'}
          </span>
        </FieldRow>
        <FieldRow label="备份份数" hint="每天首次启动自动备份一次，最多保留 7 份">
          <span className="text-[13px] text-ink-secondary">
            {overview ? `${overview.backups.length} / ${overview.backupLimit} 份` : '—'}
          </span>
        </FieldRow>
      </Card>

      <Card title="配置导入导出">
        <p className="mb-3 text-[12px] leading-5 text-ink-secondary">
          导出桌宠名称 / 称呼、外观、心情喂养参数、服装收藏与当前服装，方便换电脑或分享给朋友；
          不包含心情、饱腹等养成进度。
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="rounded-[10px] border border-line bg-white px-3 py-1.5 text-[13px] text-ink transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            导出配置 JSON
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleImport}
            className="rounded-[10px] border border-line bg-white px-3 py-1.5 text-[13px] text-ink transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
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
            className="rounded-control bg-primary px-4 py-1.5 text-[13px] font-medium text-white shadow-[0_6px_16px_rgba(139,108,246,0.28)] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            立即备份
          </button>
          <span className="text-[12px] text-ink-tertiary">
            备份文件保存在数据目录的 backups 文件夹
          </span>
        </div>
        {overview?.backups.length === 0 ? (
          <p className="text-[13px] text-ink-tertiary">还没有备份。</p>
        ) : (
          <ul className="max-h-[176px] space-y-1.5 overflow-y-auto pr-1">
            {overview?.backups.map((backup) => (
              <li
                key={backup.fileName}
                className="flex items-center justify-between gap-2 rounded-[12px] bg-surface-2/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-[13px] text-ink">{backup.fileName}</div>
                  <div className="mt-0.5 text-[11px] text-ink-tertiary">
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
                      className="text-[12px] text-ink-tertiary hover:text-ink"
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
                    className={`rounded-[10px] border px-2.5 py-1 text-[12px] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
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
        <p className="mt-3 text-[12px] text-ink-tertiary">
          恢复会用所选备份整体覆盖当前数据（状态、服装、设置），点击「确认恢复？」后立即生效。
        </p>
      </Card>

      {notice && (
        <p className={`mt-3 break-all text-[13px] ${notice.ok ? 'text-success' : 'text-danger'}`}>
          {notice.text}
        </p>
      )}
    </div>
  )
}
