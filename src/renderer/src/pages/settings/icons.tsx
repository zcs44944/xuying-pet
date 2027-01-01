/* eslint-disable react-refresh/only-export-components -- 图标映射、底色与图标组件同文件便于维护 */
import type { SettingsSectionId } from './nav'

/**
 * 配置中心的可爱图标（自绘 SVG，不再用 emoji）：
 * Windows 10 的系统字体缺少部分新 emoji（如 🪟），会显示成空方框，
 * 所以侧边栏与页面标题统一使用这里的手绘小图标。
 *
 * 风格约定：24 × 24 视窗、圆润的填充色块 + 白色高光，
 * 颜色使用固定的马卡龙粉紫色系（与整体 UI 的装饰色一致，不随主题变化）。
 */

interface CuteIconProps {
  size?: number
}

/** 四角星星路径（Q 曲线画出的四瓣星光） */
function sparklePath(cx: number, cy: number, r: number): string {
  return `M ${cx} ${cy - r} Q ${cx} ${cy} ${cx + r} ${cy} Q ${cx} ${cy} ${cx} ${cy + r} Q ${cx} ${cy} ${cx - r} ${cy} Q ${cx} ${cy} ${cx} ${cy - r} Z`
}

/** 基础设置：齿轮 */
function GearIcon({ size = 18 }: CuteIconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <g fill="#b9a4fb">
        {[0, 45, 90, 135].map((angle) => (
          <rect
            key={angle}
            x="10.6"
            y="2.2"
            width="2.8"
            height="5.4"
            rx="1.4"
            transform={`rotate(${angle} 12 12)`}
          />
        ))}
        <circle cx="12" cy="12" r="6.6" />
      </g>
      <circle cx="12" cy="12" r="3.1" fill="#ffffff" />
      <circle cx="10" cy="9.8" r="1" fill="#ffffff" opacity="0.85" />
    </svg>
  )
}

/** 桌宠外观：魔法棒 + 星光 */
function WandIcon({ size = 18 }: CuteIconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect
        x="10.7"
        y="6.5"
        width="2.6"
        height="11.5"
        rx="1.3"
        transform="rotate(38 12 12)"
        fill="#c9a4fb"
      />
      <path d={sparklePath(18.2, 5.6, 3.4)} fill="#ff9ec9" />
      <path d={sparklePath(5.4, 6.2, 2.4)} fill="#ffc46b" />
      <path d={sparklePath(6.4, 17.8, 2.8)} fill="#8ecbff" />
      <circle cx="18.2" cy="5.6" r="1" fill="#ffffff" />
    </svg>
  )
}

/** 角色形象：小裙子 */
function DressIcon({ size = 18 }: CuteIconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M8.6 3.4 L15.4 3.4 L14.5 8.6 L18.6 18.8 Q12 21.6 5.4 18.8 L9.5 8.6 Z"
        fill="#ff9ec4"
      />
      <path d="M8.6 3.4 L15.4 3.4 L14.9 6.4 L9.1 6.4 Z" fill="#ffc9dd" />
      <circle cx="10.4" cy="13.6" r="1.1" fill="#ffffff" opacity="0.9" />
      <circle cx="13.8" cy="15.6" r="0.9" fill="#ffffff" opacity="0.9" />
    </svg>
  )
}

/** 心情养成：爱心 */
function HeartIcon({ size = 18 }: CuteIconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 20.6 C6.9 16.6 3.4 13.7 3.4 9.9 C3.4 7.1 5.6 5 8.2 5 C9.8 5 11.2 5.9 12 7.2 C12.8 5.9 14.2 5 15.8 5 C18.4 5 20.6 7.1 20.6 9.9 C20.6 13.7 17.1 16.6 12 20.6 Z"
        fill="#ff8fb3"
      />
      <ellipse
        cx="8.6"
        cy="9.4"
        rx="1.7"
        ry="1.2"
        fill="#ffffff"
        opacity="0.8"
        transform="rotate(-24 8.6 9.4)"
      />
    </svg>
  )
}

/** BongoCat：小键盘 */
function KeyboardIcon({ size = 18 }: CuteIconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2.6" y="6.4" width="18.8" height="12" rx="3.2" fill="#8f7bf2" />
      <rect x="5.2" y="9" width="4" height="3.6" rx="1.2" fill="#ffffff" />
      <rect x="10" y="9" width="4" height="3.6" rx="1.2" fill="#ffffff" opacity="0.92" />
      <rect x="14.8" y="9" width="4" height="3.6" rx="1.2" fill="#ffffff" opacity="0.85" />
      <rect x="7.6" y="14" width="8.8" height="2.6" rx="1.3" fill="#ffffff" opacity="0.9" />
    </svg>
  )
}

/** 天气设置：太阳 + 云 */
function WeatherIcon({ size = 18 }: CuteIconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="9" cy="8.6" r="4.4" fill="#ffc94d" />
      <path
        d="M6.4 18.6 C4.6 18.6 3.2 17.3 3.2 15.6 C3.2 14.1 4.3 12.9 5.8 12.7 C6.3 10.9 8 9.6 10 9.6 C12.1 9.6 13.9 11.1 14.3 13.1 C16.3 13.2 17.9 14.8 17.9 16.7 C17.9 17.8 17.3 18.6 16.2 18.6 Z"
        fill="#9cc4ff"
      />
      <ellipse
        cx="9.4"
        cy="7"
        rx="1.6"
        ry="1.1"
        fill="#ffffff"
        opacity="0.85"
        transform="rotate(-24 9.4 7)"
      />
    </svg>
  )
}

/** 节日节气：小灯笼 */
function LanternIcon({ size = 18 }: CuteIconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="10.8" y="2.6" width="2.4" height="2.6" rx="0.9" fill="#e0913c" />
      <ellipse cx="12" cy="11.4" rx="7.2" ry="6.2" fill="#ff6b81" />
      <path d="M12 5.2 L12 17.6" stroke="#ffd3da" strokeWidth="1.1" />
      <path d="M8.4 6.4 C7.2 8 7.2 14.8 8.4 16.4" stroke="#ffd3da" strokeWidth="1.1" fill="none" />
      <path
        d="M15.6 6.4 C16.8 8 16.8 14.8 15.6 16.4"
        stroke="#ffd3da"
        strokeWidth="1.1"
        fill="none"
      />
      <rect x="11.1" y="17.4" width="1.8" height="4" rx="0.9" fill="#e0913c" />
    </svg>
  )
}

/** 时间提醒：小闹钟 */
function ClockIcon({ size = 18 }: CuteIconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="5.4" cy="5.6" r="2.2" fill="#ff9a5c" />
      <circle cx="18.6" cy="5.6" r="2.2" fill="#ff9a5c" />
      <circle cx="12" cy="13.2" r="8" fill="#ffb26b" />
      <circle cx="12" cy="13.2" r="5.9" fill="#ffffff" />
      <path
        d="M12 9.8 L12 13.4 L14.6 14.8"
        stroke="#ff8a4d"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  )
}

/** 生日纪念：小蛋糕 */
function CakeIcon({ size = 18 }: CuteIconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="3.2" r="1.5" fill="#ffd66b" />
      <rect x="11.2" y="4.4" width="1.6" height="4.6" rx="0.8" fill="#7fd8c9" />
      <path
        d="M6.4 9.4 C6.4 8.6 7 8 7.8 8 L16.2 8 C17 8 17.6 8.6 17.6 9.4 L17.6 12.4 L6.4 12.4 Z"
        fill="#f7a8c6"
      />
      <rect x="3.6" y="12" width="16.8" height="8.6" rx="2.4" fill="#ffc2d9" />
      <path
        d="M3.6 14.6 C5 16 6.4 14.6 7.8 16 C9.2 17.4 10.6 16 12 16 C13.4 16 14.8 17.4 16.2 16 C17.6 14.6 19 16 20.4 14.6 L20.4 12.4 L3.6 12.4 Z"
        fill="#ffe3ee"
      />
    </svg>
  )
}

/** 数据管理：小数据库 */
function DatabaseIcon({ size = 18 }: CuteIconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 6 L4 18 C4 19.7 7.6 21 12 21 C16.4 21 20 19.7 20 18 L20 6 Z" fill="#8fd0c6" />
      <ellipse cx="12" cy="6" rx="8" ry="3" fill="#a9ded6" />
      <path
        d="M4 11.4 C5.6 12.6 8.6 13.4 12 13.4 C15.4 13.4 18.4 12.6 20 11.4"
        stroke="#ffffff"
        strokeWidth="1.2"
        fill="none"
        opacity="0.85"
      />
      <ellipse cx="9" cy="6" rx="2" ry="1" fill="#ffffff" opacity="0.7" />
    </svg>
  )
}

/** 关于：对话气泡 + i */
function AboutIcon({ size = 18 }: CuteIconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.8 C6.8 2.8 2.8 6.3 2.8 10.6 C2.8 13 4 15.1 6 16.5 L5.4 20.8 L10 18.6 C10.65 18.7 11.3 18.75 12 18.75 C17.2 18.75 21.2 15.2 21.2 10.9 C21.2 6.4 17.2 2.8 12 2.8 Z"
        fill="#7fb5ff"
      />
      <circle cx="12" cy="7.8" r="1.3" fill="#ffffff" />
      <rect x="10.9" y="9.8" width="2.2" height="5.2" rx="1.1" fill="#ffffff" />
    </svg>
  )
}

/** 每个页面的图标与侧边栏圆形底色（马卡龙渐变） */
export const SECTION_VISUALS: Record<
  SettingsSectionId,
  { Icon: (props: CuteIconProps) => React.JSX.Element; chipClass: string }
> = {
  basic: { Icon: GearIcon, chipClass: 'from-[#efe8ff] to-[#e0d1ff]' },
  appearance: { Icon: WandIcon, chipClass: 'from-[#f3e8ff] to-[#ffdff0]' },
  character: { Icon: DressIcon, chipClass: 'from-[#ffe9f2] to-[#ffd4e6]' },
  mood: { Icon: HeartIcon, chipClass: 'from-[#ffe9ee] to-[#ffd9e3]' },
  bongocat: { Icon: KeyboardIcon, chipClass: 'from-[#e9e6ff] to-[#d9d4ff]' },
  weather: { Icon: WeatherIcon, chipClass: 'from-[#fff3dd] to-[#dbeaff]' },
  festival: { Icon: LanternIcon, chipClass: 'from-[#ffe7e7] to-[#ffd6de]' },
  timer: { Icon: ClockIcon, chipClass: 'from-[#ffefd9] to-[#ffe0cd]' },
  birthday: { Icon: CakeIcon, chipClass: 'from-[#ffe9f4] to-[#ffdcec]' },
  data: { Icon: DatabaseIcon, chipClass: 'from-[#e2f6f2] to-[#d1efe8]' },
  about: { Icon: AboutIcon, chipClass: 'from-[#e5f1ff] to-[#d5e8ff]' },
}

/** 页面图标（侧边栏 / 页面标题共用） */
export function SectionIcon({
  id,
  size = 18,
}: {
  id: SettingsSectionId
  size?: number
}): React.JSX.Element {
  const { Icon } = SECTION_VISUALS[id]
  return <Icon size={size} />
}

/** 侧边栏 / 标题处圆形图标底的渐变类 */
export function sectionChipClass(id: SettingsSectionId): string {
  return SECTION_VISUALS[id].chipClass
}
