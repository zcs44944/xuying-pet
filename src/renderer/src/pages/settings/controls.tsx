import type { InputHTMLAttributes, ReactNode } from 'react'

/** 操作反馈（成功 / 失败） */
export interface Notice {
  text: string
  ok: boolean
}

/** 页面标题区 */
export function SectionHeader({
  icon,
  title,
  description,
}: {
  icon: string
  title: string
  description: string
}): React.JSX.Element {
  return (
    <header className="mb-4">
      <h2 className="flex items-center gap-2 text-[16px] font-semibold">
        <span className="text-[18px] leading-none">{icon}</span>
        {title}
      </h2>
      <p className="mt-1 text-[12px] text-ink-secondary">{description}</p>
    </header>
  )
}

/** 内容卡片 */
export function Card({
  title,
  children,
}: {
  title?: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <section className="mb-3 rounded-[18px] border border-line bg-white/90 p-4 shadow-[0_4px_14px_rgba(139,108,246,0.06)]">
      {title && <h3 className="mb-3 text-[13px] font-medium text-ink">{title}</h3>}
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
    <div className="flex items-center justify-between gap-4 border-b border-line/60 py-3 first:pt-0 last:border-b-0 last:pb-0">
      <div className="min-w-0">
        <div className="text-[13px] text-ink">{label}</div>
        {hint && <div className="mt-0.5 text-[11px] text-ink-tertiary">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

/** 文本输入框 */
export function TextInput({
  widthClass = 'w-[190px]',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { widthClass?: string }): React.JSX.Element {
  return (
    <input
      {...props}
      className={`${widthClass} rounded-[10px] border border-line bg-surface-2/60 px-3 py-1.5 text-[13px] text-ink outline-none transition-colors focus:border-primary focus:bg-white`}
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
      className={`relative h-6 w-11 rounded-full transition-colors ${
        checked ? 'bg-primary' : 'bg-line'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : ''
        }`}
      />
    </button>
  )
}

/** 页面底部保存栏 */
export function SaveBar({
  busy,
  notice,
  disabled,
  onSave,
  hint,
}: {
  busy: boolean
  notice: Notice | null
  disabled?: boolean
  onSave: () => void
  /** 校验未通过时的原因提示 */
  hint?: string
}): React.JSX.Element {
  return (
    <div className="mt-4 flex items-center gap-3">
      <button
        type="button"
        disabled={busy || disabled === true}
        onClick={onSave}
        className="rounded-control bg-primary px-5 py-2 text-[13px] font-medium text-white shadow-[0_6px_16px_rgba(139,108,246,0.28)] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-tertiary disabled:shadow-none"
      >
        保存
      </button>
      {hint && <span className="text-[11px] text-danger">{hint}</span>}
      {notice && (
        <span className={`text-[12px] ${notice.ok ? 'text-success' : 'text-danger'}`}>
          {notice.text}
        </span>
      )}
    </div>
  )
}
