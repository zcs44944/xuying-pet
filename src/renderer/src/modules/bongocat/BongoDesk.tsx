import { BONGO_KEYS, type BongoKeyName } from '@shared/types/bongocat'
import type { BongoClickPulse, BongoKeyPulse } from '@/hooks/use-bongo-cat'

/** 键鼠道具所在的舞台逻辑尺寸（与 PET_STAGE_SIZE 一致） */
const STAGE_SIZE = 240
/** 键盘底座（只放 W / A / S / D 四个键） */
const BOARD_X = 32
const BOARD_Y = 7
const BOARD_WIDTH = 102
const BOARD_HEIGHT = 62
/** 键帽尺寸与间距 */
const KEY_WIDTH = 26
const KEY_HEIGHT = 21
const KEY_GAP = 4
const KEY_PAD = 8
/** 小鼠标位置（左上角）与尺寸 */
const MOUSE_X = 172
const MOUSE_Y = 18
const MOUSE_WIDTH = 34
const MOUSE_HEIGHT = 48

/** WASD 键位布局（W 在上居中，A S D 在下排）与默认键帽颜色、键帽文字 */
const KEY_LAYOUT: Record<BongoKeyName, { col: number; row: number; label: string; color: string }> =
  {
    w: { col: 1, row: 0, label: 'W', color: '#e9e2ff' },
    a: { col: 0, row: 1, label: 'A', color: '#ffe3f1' },
    s: { col: 1, row: 1, label: 'S', color: '#dff2ff' },
    d: { col: 2, row: 1, label: 'D', color: '#fff4d6' },
  }

/** 键帽按下时的颜色 */
const KEY_PRESSED_FILL = '#b79cff'
/** 鼠标左键 / 右键 / 中键亮起时的颜色（左粉、右紫、中青，一眼分清） */
const MOUSE_LEFT_PRESSED_FILL = '#ff9fc7'
const MOUSE_RIGHT_PRESSED_FILL = '#b79cff'
const MOUSE_MIDDLE_PRESSED_FILL = '#6fd3c7'
const MOUSE_BUTTON_FILL = '#f6f1ff'

interface BongoDeskProps {
  /** 是否展示键盘 */
  keyboard: boolean
  /** 是否展示鼠标 */
  mouse: boolean
  /** 是否快速连打 */
  fast: boolean
  /** 当前敲击脉冲（只会包含真实按下的 W / A / S / D） */
  keyPulse: BongoKeyPulse | null
  /** 当前鼠标点击脉冲（只会包含真实按下的 left / right / middle） */
  clickPulse: BongoClickPulse | null
  /** 是否正在滚动滚轮（滚动时中键常亮） */
  wheelActive: boolean
  /** 鼠标道具的跟随偏移 */
  mouseOffset: { x: number; y: number }
}

/**
 * BongoCat 模式的键鼠桌面道具（纯 SVG，随桌宠一起缩放）：
 * - 键盘：只画 W / A / S / D 四个键，真实按下哪个键就只点亮并按下哪个键；
 * - 鼠标：左键 / 右键 / 中键各自独立——点哪边亮哪边、点中键亮中键，并冒出爱心；
 *   滚动滚轮时中键**保持常亮**（松开滚轮一段时间后熄灭）；
 * - 鼠标整体跟随真实鼠标滑动方向滑动。
 * 只负责「画」和「动」，输入来源见 {@link useBongoCat}。
 */
export function BongoDesk({
  keyboard,
  mouse,
  fast,
  keyPulse,
  clickPulse,
  wheelActive,
  mouseOffset,
}: BongoDeskProps): React.JSX.Element {
  const pressedKeys = new Set(keyPulse?.keys ?? [])
  const keyPulseId = keyPulse?.id ?? 0
  const pressedButtons = new Set(clickPulse?.buttons ?? [])
  const clickPulseId = clickPulse?.id ?? 0
  const leftPressed = pressedButtons.has('left')
  const rightPressed = pressedButtons.has('right')
  const middleClicked = pressedButtons.has('middle')
  const middleLit = middleClicked || wheelActive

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
          <g>
            <rect
              x={BOARD_X}
              y={BOARD_Y}
              width={BOARD_WIDTH}
              height={BOARD_HEIGHT}
              rx="15"
              fill="url(#bongo-kb-base)"
              stroke="#d7c8f7"
              strokeWidth="1.3"
            />
            <rect
              x={BOARD_X + 2.5}
              y={BOARD_Y + 2.5}
              width={BOARD_WIDTH - 5}
              height={BOARD_HEIGHT - 5}
              rx="12.5"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1"
              opacity="0.9"
            />
            {BONGO_KEYS.map((keyName) => {
              const layout = KEY_LAYOUT[keyName]
              const isPressed = pressedKeys.has(keyName)
              const x = BOARD_X + KEY_PAD + layout.col * (KEY_WIDTH + KEY_GAP)
              const y = BOARD_Y + KEY_PAD + layout.row * (KEY_HEIGHT + KEY_GAP)
              return (
                <g
                  key={isPressed ? `${keyName}-${keyPulseId}` : keyName}
                  data-key={keyName}
                  data-pressed={isPressed ? 'true' : 'false'}
                  className={isPressed ? 'bongo-key bongo-key-down' : 'bongo-key'}
                >
                  <rect
                    x={x}
                    y={y}
                    width={KEY_WIDTH}
                    height={KEY_HEIGHT}
                    rx="6"
                    fill={isPressed ? KEY_PRESSED_FILL : layout.color}
                    stroke={isPressed ? '#977cf5' : '#e4daf9'}
                    strokeWidth="1.1"
                  />
                  <text
                    x={x + KEY_WIDTH / 2}
                    y={y + KEY_HEIGHT / 2 + 0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="11.5"
                    fontWeight="700"
                    fill={isPressed ? '#ffffff' : '#7c7395'}
                  >
                    {layout.label}
                  </text>
                </g>
              )
            })}

            {/* 敲击线：每敲一下在键盘左侧闪出，快速连打时更密 */}
            {keyPulse && (
              <g key={`marks-${keyPulse.id}`} className="bongo-press-marks">
                <path
                  d={`M${BOARD_X - 6} 18 L${BOARD_X - 14} 13`}
                  stroke="#ffd66b"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d={`M${BOARD_X - 4} 10 L${BOARD_X - 8} 3`}
                  stroke="#ffd66b"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                {fast && (
                  <path
                    d={`M${BOARD_X - 8} 25 L${BOARD_X - 16} 23`}
                    stroke="#ffc94d"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                )}
              </g>
            )}
          </g>
        )}

        {mouse && (
          <g transform={`translate(${MOUSE_X} ${MOUSE_Y})`}>
            <g
              style={{
                transform: `translate(${mouseOffset.x}px, ${mouseOffset.y}px)`,
                transition: 'transform 150ms ease-out',
              }}
            >
              <ellipse cx="17" cy="49" rx="14" ry="2.8" fill="rgba(139,108,246,0.16)" />
              <rect
                x="0"
                y="0"
                width={MOUSE_WIDTH}
                height={MOUSE_HEIGHT}
                rx="17"
                fill="#ffffff"
                stroke="#d7c8f7"
                strokeWidth="1.4"
              />
              {/* 左键：只有真实按下左键才亮 */}
              <g
                key={leftPressed ? `left-${clickPulseId}` : 'left'}
                data-mouse-button="left"
                data-pressed={leftPressed ? 'true' : 'false'}
                className={leftPressed ? 'bongo-mouse-key bongo-mouse-button' : 'bongo-mouse-key'}
              >
                <rect
                  x="3"
                  y="3"
                  width="11.5"
                  height="17"
                  rx="5.5"
                  fill={leftPressed ? MOUSE_LEFT_PRESSED_FILL : MOUSE_BUTTON_FILL}
                  stroke={leftPressed ? '#f07cab' : 'transparent'}
                  strokeWidth="1"
                />
                <text
                  x="8.75"
                  y="13"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="6.5"
                  fontWeight="700"
                  fill={leftPressed ? '#ffffff' : '#b0a8c4'}
                >
                  L
                </text>
              </g>
              {/* 中键（滚轮）：点击中键亮起；滚动滚轮时持续常亮，停止滚动后熄灭 */}
              <g
                key={middleClicked ? `middle-${clickPulseId}` : 'middle'}
                data-mouse-button="middle"
                data-pressed={middleLit ? 'true' : 'false'}
                data-scrolling={wheelActive ? 'true' : 'false'}
                className={
                  middleClicked || wheelActive
                    ? 'bongo-mouse-key bongo-mouse-wheel-lit'
                    : 'bongo-mouse-key'
                }
              >
                <rect
                  x="15.2"
                  y="4.5"
                  width="3.6"
                  height="12"
                  rx="1.8"
                  fill={middleLit ? MOUSE_MIDDLE_PRESSED_FILL : MOUSE_BUTTON_FILL}
                  stroke={middleLit ? '#3fb3a6' : '#d7c8f7'}
                  strokeWidth="1"
                />
                <line
                  x1="17"
                  y1="7.4"
                  x2="17"
                  y2="11"
                  stroke={middleLit ? '#ffffff' : '#d7c8f7'}
                  strokeWidth="1.1"
                  strokeLinecap="round"
                />
                {wheelActive && (
                  <>
                    <path
                      d="M15.4 17.8 L17 19.4 L18.6 17.8"
                      fill="none"
                      stroke="#3fb3a6"
                      strokeWidth="1.1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="bongo-wheel-hint"
                    />
                  </>
                )}
              </g>
              {/* 右键：只有真实按下右键才亮 */}
              <g
                key={rightPressed ? `right-${clickPulseId}` : 'right'}
                data-mouse-button="right"
                data-pressed={rightPressed ? 'true' : 'false'}
                className={rightPressed ? 'bongo-mouse-key bongo-mouse-button' : 'bongo-mouse-key'}
              >
                <rect
                  x="19.5"
                  y="3"
                  width="11.5"
                  height="17"
                  rx="5.5"
                  fill={rightPressed ? MOUSE_RIGHT_PRESSED_FILL : MOUSE_BUTTON_FILL}
                  stroke={rightPressed ? '#977cf5' : 'transparent'}
                  strokeWidth="1"
                />
                <text
                  x="25.25"
                  y="13"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="6.5"
                  fontWeight="700"
                  fill={rightPressed ? '#ffffff' : '#b0a8c4'}
                >
                  R
                </text>
              </g>
              <text
                x="17"
                y="39"
                textAnchor="middle"
                fontSize="9"
                fill="#ffb3d3"
                className="select-none"
              >
                ♥
              </text>
            </g>
            {clickPulse && (
              <g transform="translate(6, -10)">
                <g key={`heart-${clickPulse.id}`} className="bongo-click-heart">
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
