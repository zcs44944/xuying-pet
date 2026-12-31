import { MOOD_LEVEL_META } from '@shared/domain/status-engine'
import { usePetStatusStore } from '@/stores/pet-status-store'

/**
 * 桌宠窗口左下角的轻量状态胶囊：心情表情 + 心情 / 精力 / 饱腹数值。
 * 不拦截指针事件，避免影响角色拖动。
 */
export function StatusChip(): React.JSX.Element | null {
  const snapshot = usePetStatusStore((state) => state.snapshot)
  if (!snapshot) {
    return null
  }
  const { mood, energy, fullness } = snapshot.status
  const moodMeta = MOOD_LEVEL_META[snapshot.moodLevel]

  return (
    <div
      className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-1.5 rounded-full border border-line/70 bg-white/85 px-2 py-1 text-[10px] leading-none text-ink-secondary shadow-[0_2px_8px_rgba(139,108,246,0.12)] backdrop-blur"
      title={`${moodMeta.label} · 心情 ${Math.round(mood)} · 精力 ${Math.round(energy)} · 饱腹 ${Math.round(fullness)}`}
    >
      <span className="text-[12px]">{moodMeta.emoji}</span>
      <span>{Math.round(mood)}</span>
      <span className="text-line">|</span>
      <span>⚡{Math.round(energy)}</span>
      <span>🍚{Math.round(fullness)}</span>
    </div>
  )
}
