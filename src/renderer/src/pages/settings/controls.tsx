import type { InputHTMLAttributes, ReactNode } from 'react'

/** 操作反馈（成功 / 失败） */
export interface Notice {
  text: string
  ok: boolean
}

/** 次要按钮 / 卡片按钮的统一外观 */
export const GHOST_BUTTON_CLASS =
  'rounded-control border border-line bg-white px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50'

/** 主按钮的统一外观 */
export const PRIMARY_BUTTON_CLASS =
  'rounded-control bg-primary px-5 py-2.5 text-[14px] font-medium text-white shadow-[0_8px_20px_rgba(139,108,246,0.30)] transition-transform hover:bg-[#7c5cf0] active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-tertiary disabled:shadow-none'

/** 页面标题区：渐变图标块 + 标题 + 说明 */
export function SectionHeader({
  icon,
  title,
  description,
  extra,
}: {
  icon: string
  title: string
  description: string
  extra?: ReactNode
}): React.JSX.Element {
  return (
    <header className="mb-5 flex items-start justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] bg-gradient-to-br from-[#efe8ff] to-[#fdeef8] text-[22px] leading-none shadow-[0_4px_12px_rgba(139,108,246,0.14)]">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="text-[20px] leading-7 font-semibold tracking-tight text-ink">{title}</h2>
          <p className="mt-1 max-w-[560px] text-[13px] leading-5 text-ink-secondary">
            {description}
          </p>
        </div>
      </div>
      {extra}
    </header>
  )
}

/** 内容卡片 */
export function Card({
  title,
  extra,
  children,
}: {
  title?: string
  extra?: ReactNode
  children: ReactNode
}): React.JSX.Element {
  return (
    <section className="mb-4 rounded-[20px] border border-line/80 bg-white/90 p-5 shadow-[0_6px_22px_rgba(139,108,246,0.07)]">
      {(title !== undefined || extra !== undefined) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title !== undefined && <h3 className="text-[15px] font-semibold text-ink">{title}</h3>}
          {extra}
        </div>
      )}
      {children}
    </section>
  )
}

/** 设置行：左侧标签 + 说明，右侧控件 */
export function FieldRow({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line/60 py-3.5 first:pt-0 last:border-b-0 last:pb-0">
      <div className="min-w-0">
        <div className="text-[14px] font-medium text-ink">{label}</div>
        {hint && <div className="mt-1 text-[12px] leading-[18px] text-ink-tertiary">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

/** 文本输入框 */
export function TextInput({
  widthClass = 'w-[210px]',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { widthClass?: string }): React.JSX.Element {
  return (
    <input
      {...props}
      className={`${widthClass} rounded-[12px] border border-line bg-surface-2/70 px-3.5 py-2 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-tertiary focus:border-primary focus:bg-white`}
    />
  )
}

/** 开关 */
export function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
}): React.JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => {
        onChange(!checked)
      }}
      className={`relative h-7 w-12 rounded-full p-[3px] transition-colors ${
        checked ? 'bg-primary' : 'bg-line'
      }`}
    >
      <span
        className={`block h-[22px] w-[22px] rounded-full bg-white shadow-[0_2px_6px_rgba(59,49,83,0.18)] transition-transform ${
          checked ? 'translate-x-[20px]' : ''
        }`}
      />
    </button>
  )
}

/** 滑块（外观 / 阈值等） */
export function Slider({
  value,
  min,
  max,
  step,
  label,
  onChange,
  formatValue,
}: {
  value: number
  min: number
  max: number
  step: number
  label: string
  onChange: (next: number) => void
  /** 右侧数值文案；缺省按区间百分比显示 */
  formatValue?: (value: number) => string
}): React.JSX.Element {
  const percent = max > min ? Math.round(((value - min) / (max - min)) * 100) : 0
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => {
          onChange(Number(event.target.value))
        }}
        className="h-1.5 w-[220px] cursor-pointer appearance-none rounded-full accent-primary"
        style={{
          background: `linear-gradient(to right, var(--color-primary) ${percent}%, var(--color-line) ${percent}%)`,
        }}
      />
      <span className="w-[52px] text-right text-[13px] font-medium text-primary tabular-nums">
        {formatValue ? formatValue(value) : `${Math.round(percent)}%`}
      </span>
    </div>
  )
}

/** 页面底部保存栏 */
export function SaveBar({
  busy,
  notice,
  disabled,
  onSave,
  hint,
  label = '保存',
}: {
  busy: boolean
  notice: Notice | null
  disabled?: boolean
  onSave: () => void
  /** 校验未通过时的原因提示 */
  hint?: string
  label?: string
}): React.JSX.Element {
  return (
    <div className="mt-5 flex items-center gap-3">
      <button
        type="button"
        disabled={busy || disabled === true}
        onClick={onSave}
        className={PRIMARY_BUTTON_CLASS}
      >
        {label}
      </button>
      {hint && <span className="text-[12px] text-danger">{hint}</span>}
      {notice && (
        <span className={`text-[13px] ${notice.ok ? 'text-success' : 'text-danger'}`}>
          {notice.text}
        </span>
      )}
    </div>
  )
}
