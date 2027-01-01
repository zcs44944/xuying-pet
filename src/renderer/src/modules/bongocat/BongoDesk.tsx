import { BONGO_KEY_COLS, BONGO_KEY_COUNT } from '@shared/domain/bongocat'
import type { BongoKeyPulse } from '@/hooks/use-bongo-cat'

/** 键鼠道具所在的舞台逻辑尺寸（与 PET_STAGE_SIZE 一致） */
const STAGE_SIZE = 240
/** 键盘底座尺寸与位置 */
const BOARD_X = 10
const BOARD_Y = 14
const BOARD_WIDTH = 176
const BOARD_HEIGHT = 54
/** 按键尺寸 */
const KEY_WIDTH = 13.5
const KEY_HEIGHT = 10
const KEY_GAP_X = 2.8
const KEY_GAP_Y = 3.2
const KEY_ORIGIN_X =
  (BOARD_WIDTH - (BONGO_KEY_COLS * KEY_WIDTH + (BONGO_KEY_COLS - 1) * KEY_GAP_X)) / 2
const KEY_ORIGIN_Y = 8
/** 小鼠标位置（左上角） */
const MOUSE_X = 194
const MOUSE_Y = 24

/** 马卡龙键帽配色（循环使用） */
const KEY_COLORS = [
  '#ffffff',
  '#ffe3f1',
  '#e9e2ff',
  '#dff2ff',
  '#fff4d6',
  '#dff8ec',
  '#ffe9dc',
] as const

const KEY_INDEXES = Array.from({ length: BONGO_KEY_COUNT }, (_, index) => index)

interface BongoDeskProps {
  /** 是否展示键盘 */
  keyboard: boolean
  /** 是否展示鼠标 */
  mouse: boolean
  /** 是否快速连打 */
  fast: boolean
  /** 当前敲击脉冲 */
  keyPulse: BongoKeyPulse | null
  /** 鼠标点击计数（递增即触发一次按下动效） */
  clickPulse: number
  /** 鼠标道具的跟随偏移 */
  mouseOffset: { x: number; y: number }
}

/**
 * BongoCat 模式的键鼠桌面道具（纯 SVG，随桌宠一起缩放）：
 * - 键盘：敲击时对应半区的键帽按下并高亮，快速连打时一次多按几个键并出现敲击线；
 * - 鼠标：跟随真实鼠标滑动方向滑动，点击时左键按下并冒出爱心。
 * 只负责「画」和「动」，输入来源见 {@link useBongoCat}。
 */
export function BongoDesk({
  keyboard,
  mouse,
  fast,
  keyPulse,
  clickPulse,
  mouseOffset,
}: BongoDeskProps): React.JSX.Element {
  const pressed = new Set(keyPulse?.keys ?? [])
  const pulseId = keyPulse?.id ?? 0
  const mouseX = mouse ? MOUSE_X : 0

  return (
    <div
      className="bongo-desk pointer-events-auto absolute inset-x-0 bottom-0 z-10 h-[74px]"
      data-pet-hit="desk"
      aria-hidden="true"
    >
      <svg
        viewBox={`0 0 ${STAGE_SIZE} 74`}
        className="pointer-events-none block h-full w-full overflow-visible"
      >
        <defs>
          <linearGradient id="bongo-kb-base" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#efe7ff" />
          </linearGradient>
        </defs>

        {keyboard && (
          <g transform={`translate(${BOARD_X} ${BOARD_Y})`}>
            <rect
              x="0"
              y="0"
              width={BOARD_WIDTH}
              height={BOARD_HEIGHT}
              rx="13"
              fill="url(#bongo-kb-base)"
              stroke="#d7c8f7"
              strokeWidth="1.3"
            />
            <rect
              x="2.5"
              y="2.5"
              width={BOARD_WIDTH - 5}
              height={BOARD_HEIGHT - 5}
              rx="11"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1"
              opacity="0.9"
            />
            {KEY_INDEXES.map((index) => {
              const row = Math.floor(index / BONGO_KEY_COLS)
              const col = index % BONGO_KEY_COLS
              const isPressed = pressed.has(index)
              const x = KEY_ORIGIN_X + col * (KEY_WIDTH + KEY_GAP_X)
              const y = KEY_ORIGIN_Y + row * (KEY_HEIGHT + KEY_GAP_Y)
              const color = KEY_COLORS[(index * 3 + row) % KEY_COLORS.length] ?? '#ffffff'
              return (
                <rect
                  key={isPressed ? `${index}-${pulseId}` : index}
                  className={isPressed ? 'bongo-key bongo-key-down' : 'bongo-key'}
                  x={x}
                  y={y}
                  width={KEY_WIDTH}
                  height={KEY_HEIGHT}
                  rx="3.2"
                  fill={isPressed ? '#c3aeff' : color}
                  stroke={isPressed ? '#9b80f5' : '#e4daf9'}
                  strokeWidth="1"
                />
              )
            })}
          </g>
        )}

        {/* 敲击线：每敲一下在键盘左上角闪出，快速连打时更密 */}
        {keyboard && keyPulse && (
          <g key={`marks-${keyPulse.id}`} className="bongo-press-marks">
            <path d="M16 12 L10 8" stroke="#ffd66b" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M20 8 L17 2" stroke="#ffd66b" strokeWidth="2.6" strokeLinecap="round" />
            {fast && (
              <path d="M13 5 L5 3" stroke="#ffc94d" strokeWidth="2.6" strokeLinecap="round" />
            )}
          </g>
        )}

        {mouse && (
          <g transform={`translate(${mouseX} ${MOUSE_Y})`}>
            <g
              style={{
                transform: `translate(${mouseOffset.x}px, ${mouseOffset.y}px)`,
                transition: 'transform 150ms ease-out',
              }}
            >
              <ellipse cx="16" cy="45" rx="13" ry="2.6" fill="rgba(139,108,246,0.16)" />
              <rect
                x="0"
                y="0"
                width="32"
                height="44"
                rx="16"
                fill="#ffffff"
                stroke="#d7c8f7"
                strokeWidth="1.4"
              />
              <rect
                key={`left-${clickPulse}`}
                x="3"
                y="3"
                width="12"
                height="15"
                rx="6"
                fill="#f1ebff"
                className={clickPulse > 0 ? 'bongo-mouse-button' : undefined}
              />
              <rect x="17" y="3" width="12" height="15" rx="6" fill="#f4efff" />
              <rect x="14.4" y="7" width="3.2" height="8" rx="1.6" fill="#d7c8f7" />
              <text
                x="16"
                y="35"
                textAnchor="middle"
                fontSize="9"
                fill="#ffb3d3"
                className="select-none"
              >
                ♥
              </text>
            </g>
            {clickPulse > 0 && (
              <g transform="translate(4, -10)">
                <g key={`heart-${clickPulse}`} className="bongo-click-heart">
                  <text x="0" y="0" fontSize="12" fill="#ff9fc7">
                    ♥
                  </text>
                  <text x="11" y="-5" fontSize="8" fill="#ffd66b">
                    ✦
                  </text>
                </g>
              </g>
            )}
          </g>
        )}
      </svg>
    </div>
  )
}
