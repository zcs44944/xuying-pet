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
 * 左侧服装网格：点卡片试穿（仅预览，不保存）；右侧详情：展示选中服装并可「就穿这套」保存；
 * 支持收藏切换、随机换装、本季推荐标识；数据经 IPC 由主进程持久化。
 */
export function WardrobePage(): React.JSX.Element {
  const [wardrobe, setWardrobe] = useState<WardrobeSnapshot | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadWardrobe = useCallback(async (): Promise<void> => {
    try {
      const snapshot = await fetchWardrobe()
      setWardrobe(snapshot)
      setSelectedId((current) => current ?? snapshot.currentCostumeId)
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
        if (cancelled) {
          return
        }
        setWardrobe(snapshot)
        setSelectedId((current) => current ?? snapshot.currentCostumeId)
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

  const selected = wardrobe?.costumes.find((costume) => costume.id === selectedId) ?? null
  const selectedImageUrl = selected ? getCostumeImageUrl(selected.id) : null
  const seasonMeta = wardrobe ? SEASON_META[wardrobe.season] : null

  const applySnapshot = (snapshot: WardrobeSnapshot, nextSelectedId?: string): void => {
    setWardrobe(snapshot)
    if (nextSelectedId) {
      setSelectedId(nextSelectedId)
    }
  }

  const handleEquip = async (): Promise<void> => {
    if (!selected || !wardrobe || selected.id === wardrobe.currentCostumeId || busy) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      const snapshot = await window.xuying.costume.equip(selected.id)
      applySnapshot(snapshot, snapshot.currentCostumeId)
      const worn = snapshot.costumes.find((costume) => costume.id === snapshot.currentCostumeId)
      setNotice(worn ? `已换上「${worn.name}」` : '换好啦')
    } catch (equipError) {
      console.error('[wardrobe] 换装失败', equipError)
      setNotice('换装失败，请稍后再试')
    } finally {
      setBusy(false)
    }
  }

  const handleToggleFavorite = async (costumeId: string): Promise<void> => {
    if (busy) {
      return
    }
    setBusy(true)
    try {
      const snapshot = await window.xuying.costume.toggleFavorite(costumeId)
      applySnapshot(snapshot)
    } catch (favoriteError) {
      console.error('[wardrobe] 收藏失败', favoriteError)
      setNotice('收藏没保存成功')
    } finally {
      setBusy(false)
    }
  }

  const handleRandom = async (): Promise<void> => {
    if (busy) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      const snapshot = await window.xuying.costume.random()
      applySnapshot(snapshot, snapshot.currentCostumeId)
      const worn = snapshot.costumes.find((costume) => costume.id === snapshot.currentCostumeId)
      setNotice(worn ? `随机换上了「${worn.name}」` : '换好啦')
    } catch (randomError) {
      console.error('[wardrobe] 随机换装失败', randomError)
      setNotice('随机换装失败，请稍后再试')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-gradient-to-br from-[#fbf8ff] via-[#f7f1ff] to-[#fdeef8] text-ink">
      <header className="app-drag flex items-center justify-between px-6 pt-4 pb-2">
        <div>
          <h1 className="text-[17px] font-semibold">小颖的换装间</h1>
          <p className="mt-1 text-[11px] text-ink-secondary">
            {seasonMeta
              ? `${seasonMeta.emoji} ${seasonMeta.label} · 点卡片试穿，满意就穿上吧～`
              : '点卡片试穿，满意就穿上吧～'}
          </p>
        </div>
        <div className="app-no-drag flex items-center gap-2">
          <button
            type="button"
            disabled={busy || !wardrobe}
            onClick={() => {
              void handleRandom()
            }}
            className="rounded-full border border-line bg-white/90 px-3.5 py-1.5 text-[12px] text-ink transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            🎲 随机换装
          </button>
          <button
            type="button"
            aria-label="关闭换装间"
            onClick={() => {
              void window.xuying.wardrobe.close()
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white/90 text-[15px] text-ink-secondary transition-colors hover:border-danger hover:text-danger"
          >
            ×
          </button>
        </div>
      </header>

      {error ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-[13px] text-ink-secondary">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => {
              void loadWardrobe()
            }}
            className="rounded-full bg-primary px-4 py-1.5 text-[12px] text-white"
          >
            重试
          </button>
        </div>
      ) : !wardrobe || !selected ? (
        <div className="flex flex-1 items-center justify-center text-[13px] text-ink-tertiary">
          正在打开衣柜…
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 gap-5 px-6 pt-2 pb-5">
          <section
            aria-label="服装列表"
            className="grid min-h-0 flex-1 grid-cols-2 content-start gap-3 overflow-y-auto pr-1"
          >
            {wardrobe.costumes.map((costume) => {
              const imageUrl = getCostumeImageUrl(costume.id)
              const isCurrent = costume.id === wardrobe.currentCostumeId
              const isSelected = costume.id === selected.id
              const isRecommended = costume.id === wardrobe.recommendedCostumeId
              return (
                <div key={costume.id} className="relative">
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedId(costume.id)
                      setNotice(null)
                    }}
                    className={`flex w-full flex-col items-center rounded-[18px] border-2 bg-white/90 px-3 pt-3 pb-2.5 transition-all ${
                      isSelected
                        ? 'border-primary shadow-[0_6px_18px_rgba(139,108,246,0.22)]'
                        : 'border-transparent hover:border-line hover:bg-white'
                    }`}
                  >
                    <div className="relative flex h-[140px] w-full items-end justify-center overflow-hidden rounded-[14px] bg-gradient-to-b from-[#f2ebff] to-white">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={costume.name}
                          draggable={false}
                          className="h-full w-full object-contain p-1.5"
                        />
                      ) : (
                        <span className="pb-12 text-[11px] text-ink-tertiary">暂无立绘</span>
                      )}
                      {isCurrent && (
                        <span className="absolute top-2 left-2 rounded-full bg-primary px-2 py-0.5 text-[10px] leading-none text-white">
                          穿着中
                        </span>
                      )}
                      {isRecommended && !isCurrent && (
                        <span className="absolute top-2 left-2 rounded-full bg-accent px-2 py-0.5 text-[10px] leading-none text-ink">
                          本季推荐
                        </span>
                      )}
                    </div>
                    <div className="mt-2 w-full pr-7 text-left">
                      <div className="text-[13px] font-medium">{costume.name}</div>
                      <div className="mt-0.5 text-[10px] text-ink-tertiary">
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
                    className={`absolute right-2.5 bottom-2.5 flex h-6 w-6 items-center justify-center rounded-full text-[13px] transition-colors ${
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

          <aside className="flex w-[248px] shrink-0 flex-col rounded-card border border-line bg-white/90 p-4 shadow-[0_8px_24px_rgba(139,108,246,0.10)]">
            <div className="flex h-[176px] items-center justify-center overflow-hidden rounded-[16px] bg-gradient-to-b from-[#f2ebff] to-white">
              {selectedImageUrl && (
                <img
                  src={selectedImageUrl}
                  alt={selected.name}
                  draggable={false}
                  className="h-full w-full object-contain p-2"
                />
              )}
            </div>
            <div className="mt-3">
              <div className="text-[15px] font-semibold">{selected.name}</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-secondary">
                <span className="rounded-full bg-primary-soft px-2 py-0.5">
                  {COSTUME_CATEGORY_LABELS[selected.category]}
                </span>
                {selected.season && (
                  <span className="rounded-full bg-surface-2 px-2 py-0.5">
                    {SEASON_META[selected.season].emoji} {SEASON_META[selected.season].label}
                  </span>
                )}
                {selected.id === wardrobe.recommendedCostumeId && (
                  <span className="rounded-full bg-accent/70 px-2 py-0.5 text-ink">本季推荐</span>
                )}
              </div>
            </div>
            <div className="mt-2 text-[11px] text-ink-tertiary">
              穿过 {selected.wearCount} 次 · {formatLastWorn(selected.lastWornAt)}
            </div>
            <div className="mt-auto space-y-2 pt-3">
              <button
                type="button"
                disabled={selected.id === wardrobe.currentCostumeId || busy}
                onClick={() => {
                  void handleEquip()
                }}
                className="w-full rounded-control bg-primary py-2.5 text-[13px] font-medium text-white shadow-[0_6px_16px_rgba(139,108,246,0.32)] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-tertiary disabled:shadow-none"
              >
                {selected.id === wardrobe.currentCostumeId ? '已穿着这套' : '就穿这套'}
              </button>
              <p className="min-h-[16px] text-center text-[11px] text-primary">{notice ?? ''}</p>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
