import { useCallback, useEffect, useState } from 'react'
import { COSTUME_CATEGORY_LABELS, SEASON_META, type WardrobeSnapshot } from '@shared/types/costume'
import { getCostumeImageUrl } from '@/modules/costume/images'

/** 读取衣柜快照（不触碰组件状态，便于在 effect 中安全调用） */
function fetchWardrobe(): Promise<WardrobeSnapshot> {
  return window.xuying.costume.getWardrobe()
}

/** 最近穿着时间的展示文案 */
function formatLastWorn(timestamp: number | null): string {
  if (timestamp === null) {
    return '还没穿过'
  }
  const date = new Date(timestamp)
  return `上次穿着 ${date.getMonth() + 1}月${date.getDate()}日`
}

/**
 * 换装间页面（独立窗口）。
 * 左侧服装网格：点一下卡片就直接换上（立即生效、无需二次确认）；右上角心形收藏；
 * 右侧展示当前穿着的大图与信息；支持随机换装与本季推荐标识；数据经 IPC 由主进程持久化。
 */
export function WardrobePage(): React.JSX.Element {
  const [wardrobe, setWardrobe] = useState<WardrobeSnapshot | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadWardrobe = useCallback(async (): Promise<void> => {
    try {
      const snapshot = await fetchWardrobe()
      setWardrobe(snapshot)
      setError(null)
    } catch (loadError) {
      console.error('[wardrobe] 读取衣柜失败', loadError)
      setError('衣柜暂时打不开，请稍后再试')
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchWardrobe()
      .then((snapshot) => {
        if (!cancelled) {
          setWardrobe(snapshot)
        }
      })
      .catch((loadError: unknown) => {
        if (cancelled) {
          return
        }
        console.error('[wardrobe] 读取衣柜失败', loadError)
        setError('衣柜暂时打不开，请稍后再试')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const current =
    wardrobe?.costumes.find((costume) => costume.id === wardrobe.currentCostumeId) ?? null
  const currentImageUrl = current ? getCostumeImageUrl(current.id) : null
  const seasonMeta = wardrobe ? SEASON_META[wardrobe.season] : null
  const recommended =
    wardrobe?.costumes.find((costume) => costume.id === wardrobe.recommendedCostumeId) ?? null

  /** 点击卡片直接换上（无二次确认） */
  const handleEquip = async (costumeId: string): Promise<void> => {
    if (!wardrobe || busyId !== null || costumeId === wardrobe.currentCostumeId) {
      return
    }
    setBusyId(costumeId)
    setNotice(null)
    try {
      const snapshot = await window.xuying.costume.equip(costumeId)
      setWardrobe(snapshot)
      const worn = snapshot.costumes.find((costume) => costume.id === snapshot.currentCostumeId)
      setNotice(worn ? `已换上「${worn.name}」` : '换好啦')
    } catch (equipError) {
      console.error('[wardrobe] 换装失败', equipError)
      setNotice('换装失败，请稍后再试')
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleFavorite = async (costumeId: string): Promise<void> => {
    if (busyId !== null) {
      return
    }
    setBusyId(costumeId)
    try {
      const snapshot = await window.xuying.costume.toggleFavorite(costumeId)
      setWardrobe(snapshot)
    } catch (favoriteError) {
      console.error('[wardrobe] 收藏失败', favoriteError)
      setNotice('收藏没保存成功')
    } finally {
      setBusyId(null)
    }
  }

  const handleRandom = async (): Promise<void> => {
    if (busyId !== null) {
      return
    }
    setBusyId('__random__')
    setNotice(null)
    try {
      const snapshot = await window.xuying.costume.random()
      setWardrobe(snapshot)
      const worn = snapshot.costumes.find((costume) => costume.id === snapshot.currentCostumeId)
      setNotice(worn ? `随机换上了「${worn.name}」` : '换好啦')
    } catch (randomError) {
      console.error('[wardrobe] 随机换装失败', randomError)
      setNotice('随机换装失败，请稍后再试')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-gradient-to-br from-[#fbf8ff] via-[#f7f2ff] to-[#fdeef8] text-ink">
      {/* 标题栏：只有中间空白区域可拖动，按钮位于拖拽区之外 */}
      <header className="flex h-14 shrink-0 items-center gap-3 px-6">
        <div className="min-w-0">
          <h1 className="text-[19px] leading-6 font-semibold tracking-tight">小颖的换装间</h1>
          <p className="mt-0.5 text-[12px] text-ink-secondary">
            {wardrobe
              ? `共 ${wardrobe.costumes.length} 套服装${seasonMeta ? ` · ${seasonMeta.emoji} ${seasonMeta.label}` : ''} · 点一下衣服立刻换上`
              : '准备打开衣柜…'}
          </p>
        </div>
        <div className="app-drag h-full min-w-0 flex-1" />
        <button
          type="button"
          disabled={busyId !== null || !wardrobe}
          onClick={() => {
            void handleRandom()
          }}
          className="rounded-full border border-line bg-white/95 px-4 py-2 text-[13px] font-medium text-ink shadow-[0_4px_12px_rgba(139,108,246,0.12)] transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          🎲 随机换装
        </button>
        <button
          type="button"
          aria-label="关闭换装间"
          title="关闭"
          onClick={() => {
            void window.xuying.wardrobe.close().catch((closeError: unknown) => {
              console.error('[wardrobe] 关闭窗口失败', closeError)
            })
          }}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white text-[18px] leading-none text-ink-secondary transition-colors hover:border-danger hover:bg-danger hover:text-white"
        >
          ×
        </button>
      </header>

      {error ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-[14px] text-ink-secondary">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => {
              void loadWardrobe()
            }}
            className="rounded-full bg-primary px-5 py-2 text-[13px] text-white"
          >
            重试
          </button>
        </div>
      ) : !wardrobe || !current ? (
        <div className="flex flex-1 items-center justify-center text-[14px] text-ink-tertiary">
          正在打开衣柜…
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 gap-6 px-6 pt-3 pb-6">
          <section
            aria-label="服装列表"
            className="grid min-h-0 flex-1 grid-cols-3 content-start gap-3.5 overflow-y-auto pr-1"
          >
            {wardrobe.costumes.map((costume) => {
              const imageUrl = getCostumeImageUrl(costume.id)
              const isCurrent = costume.id === wardrobe.currentCostumeId
              const isRecommended = costume.id === wardrobe.recommendedCostumeId
              const isBusy = busyId === costume.id
              return (
                <div
                  key={costume.id}
                  className={`group relative rounded-[20px] border-2 transition-all duration-150 ${
                    isCurrent
                      ? 'border-primary bg-gradient-to-b from-[#f5efff] to-white shadow-[0_10px_24px_rgba(139,108,246,0.20)]'
                      : 'border-transparent bg-white/90 shadow-[0_4px_14px_rgba(139,108,246,0.07)] hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-[0_10px_22px_rgba(139,108,246,0.14)]'
                  } ${isBusy ? 'opacity-70' : ''}`}
                >
                  <button
                    type="button"
                    aria-pressed={isCurrent}
                    aria-label={isCurrent ? `${costume.name}（已穿着）` : `换上${costume.name}`}
                    disabled={busyId !== null}
                    onClick={() => {
                      void handleEquip(costume.id)
                    }}
                    className="flex w-full flex-col items-center rounded-[18px] px-3 pt-3 pb-3 text-left disabled:cursor-wait"
                  >
                    <div className="relative flex h-[150px] w-full items-end justify-center overflow-hidden rounded-[16px] bg-gradient-to-b from-[#f2ebff] to-white">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={costume.name}
                          draggable={false}
                          className="h-full w-full object-contain p-1.5 transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <span className="pb-12 text-[12px] text-ink-tertiary">暂无立绘</span>
                      )}
                      {isCurrent && (
                        <span className="absolute top-2 left-2 rounded-full bg-primary px-2.5 py-0.5 text-[11px] leading-[16px] text-white shadow-[0_2px_6px_rgba(139,108,246,0.35)]">
                          穿着中
                        </span>
                      )}
                      {isRecommended && !isCurrent && (
                        <span className="absolute top-2 left-2 rounded-full bg-accent px-2.5 py-0.5 text-[11px] leading-[16px] text-ink">
                          本季推荐
                        </span>
                      )}
                    </div>
                    <div className="mt-2.5 w-full pr-9 pl-1">
                      <div
                        className={`truncate text-[15px] font-semibold ${isCurrent ? 'text-primary' : 'text-ink'}`}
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
                    onClick={() => {
                      void handleToggleFavorite(costume.id)
                    }}
                    className={`absolute right-2.5 bottom-2.5 flex h-8 w-8 items-center justify-center rounded-full text-[17px] transition-colors ${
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
          </section>

          <aside className="flex w-[264px] shrink-0 flex-col rounded-[24px] border border-line/80 bg-white/92 p-5 shadow-[0_10px_28px_rgba(139,108,246,0.12)]">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium tracking-[0.08em] text-ink-tertiary">
                当前穿着
              </span>
              {recommended?.id === current.id && (
                <span className="rounded-full bg-accent/80 px-2.5 py-0.5 text-[11px] text-ink">
                  本季推荐
                </span>
              )}
            </div>
            <div className="mt-3 flex h-[250px] items-center justify-center overflow-hidden rounded-[18px] bg-gradient-to-b from-[#f2ebff] to-white">
              {currentImageUrl && (
                <img
                  src={currentImageUrl}
                  alt={current.name}
                  draggable={false}
                  className="h-full w-full object-contain p-2"
                />
              )}
            </div>
            <div className="mt-4">
              <div className="text-[20px] font-semibold tracking-tight">{current.name}</div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-ink-secondary">
                <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-primary">
                  {COSTUME_CATEGORY_LABELS[current.category]}
                </span>
                {current.season && (
                  <span className="rounded-full bg-surface-2 px-2.5 py-0.5">
                    {SEASON_META[current.season].emoji} {SEASON_META[current.season].label}
                  </span>
                )}
              </div>
              <div className="mt-2.5 text-[12px] text-ink-tertiary">
                穿过 {current.wearCount} 次 · {formatLastWorn(current.lastWornAt)}
              </div>
            </div>
            <p className="mt-auto min-h-[20px] pt-3 text-center text-[13px] font-medium text-primary">
              {notice ?? ''}
            </p>
          </aside>
        </div>
      )}
    </div>
  )
}
