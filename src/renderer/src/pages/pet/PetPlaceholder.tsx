/**
 * 小颖 Q 版占位形象。
 * 在 M3 接入真实角色素材前，用纯 SVG 验证透明窗口渲染、拖动与点击反馈。
 */
export function PetPlaceholder(): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 240 300"
      className="h-full w-full drop-shadow-[0_10px_18px_rgba(139,108,246,0.22)]"
      role="img"
      aria-label="小颖的 Q 版占位形象"
    >
      <defs>
        <linearGradient id="xp-dress" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#B9A6FF" />
          <stop offset="100%" stopColor="#F7C6E0" />
        </linearGradient>
        <linearGradient id="xp-hair" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4E3A4C" />
          <stop offset="100%" stopColor="#2E2233" />
        </linearGradient>
      </defs>

      {/* 地面阴影 */}
      <ellipse cx="120" cy="288" rx="64" ry="8" fill="#8B6CF6" opacity="0.16" />

      {/* 双马尾（后层） */}
      <ellipse cx="46" cy="178" rx="22" ry="56" fill="url(#xp-hair)" />
      <ellipse cx="194" cy="178" rx="22" ry="56" fill="url(#xp-hair)" />

      {/* 后发 */}
      <ellipse cx="120" cy="120" rx="78" ry="82" fill="url(#xp-hair)" />

      {/* 连衣裙 */}
      <path
        d="M92 180 C92 172 100 168 110 168 L130 168 C140 168 148 172 148 180 L170 256 C172 268 154 276 120 276 C86 276 68 268 70 256 Z"
        fill="url(#xp-dress)"
      />
      <path
        d="M104 170 Q120 186 136 170 L131 182 Q120 192 109 182 Z"
        fill="#FFFFFF"
        opacity="0.92"
      />
      <circle cx="120" cy="204" r="5" fill="#FFFFFF" opacity="0.85" />

      {/* 手臂 */}
      <ellipse cx="86" cy="206" rx="10" ry="24" fill="#FFE6D5" transform="rotate(-12 86 206)" />
      <ellipse cx="154" cy="206" rx="10" ry="24" fill="#FFE6D5" transform="rotate(12 154 206)" />

      {/* 脸 */}
      <ellipse cx="120" cy="134" rx="57" ry="53" fill="#FFE6D5" />

      {/* 刘海 */}
      <path
        d="M62 130 C58 88 86 60 120 60 C154 60 182 88 178 130 C170 108 152 96 132 100 C122 114 100 118 84 108 C74 112 66 120 62 130 Z"
        fill="url(#xp-hair)"
      />

      {/* 腮红 */}
      <ellipse cx="84" cy="157" rx="11" ry="5.5" fill="#FF9EBB" opacity="0.65" />
      <ellipse cx="156" cy="157" rx="11" ry="5.5" fill="#FF9EBB" opacity="0.65" />

      {/* 眼睛 */}
      <ellipse cx="98" cy="137" rx="11.5" ry="13.5" fill="#3C2B3B" />
      <ellipse cx="142" cy="137" rx="11.5" ry="13.5" fill="#3C2B3B" />
      <circle cx="94.5" cy="132" r="4" fill="#FFFFFF" />
      <circle cx="138.5" cy="132" r="4" fill="#FFFFFF" />
      <circle cx="102" cy="143" r="2" fill="#FFFFFF" opacity="0.8" />
      <circle cx="146" cy="143" r="2" fill="#FFFFFF" opacity="0.8" />

      {/* 微笑 */}
      <path
        d="M112 159 Q120 166 128 159"
        stroke="#C9607C"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />

      {/* 蝴蝶结 */}
      <g transform="translate(172 76) rotate(18)">
        <ellipse cx="-9" cy="0" rx="10" ry="7" fill="#FF8FB8" />
        <ellipse cx="9" cy="0" rx="10" ry="7" fill="#FF8FB8" />
        <circle cx="0" cy="0" r="4.5" fill="#FFD1E3" />
      </g>

      {/* 小星星 */}
      <path
        d="M40 92 l3 6 6 1 -4.5 4.5 1 6 -5.5 -3 -5.5 3 1 -6 -4.5 -4.5 6 -1 z"
        fill="#FFD66B"
        opacity="0.9"
      />
    </svg>
  )
}
