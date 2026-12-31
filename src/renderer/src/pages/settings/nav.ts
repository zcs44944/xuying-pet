/** 配置中心页面 id（顺序即侧边导航顺序） */
export const SETTINGS_SECTION_IDS = [
  'basic',
  'appearance',
  'character',
  'mood',
  'feeding',
  'bongocat',
  'weather',
  'festival',
  'timer',
  'birthday',
  'ai',
  'audio',
  'data',
  'about',
] as const

export type SettingsSectionId = (typeof SETTINGS_SECTION_IDS)[number]

export interface SettingsSectionMeta {
  id: SettingsSectionId
  icon: string
  label: string
  description: string
  /** 是否已经可用（false 的页面展示计划说明，不放假开关） */
  ready: boolean
  /** 未完成页面的计划说明 */
  note?: string
}

/** 配置中心全部页面元信息 */
export const SETTINGS_SECTIONS: readonly SettingsSectionMeta[] = [
  {
    id: 'basic',
    icon: '⚙️',
    label: '基础设置',
    description: '小颖的名字、她对你的称呼，以及开机启动。',
    ready: true,
  },
  {
    id: 'appearance',
    icon: '🪟',
    label: '桌宠外观',
    description: '调整桌宠大小与不透明度，也可以把跑远的她叫回屏幕右下角。',
    ready: true,
  },
  {
    id: 'character',
    icon: '👗',
    label: '角色形象',
    description: '当前角色与穿着的服装，换装请前往换装间。',
    ready: true,
  },
  {
    id: 'mood',
    icon: '🧠',
    label: '心情养成',
    description: '调整心情 / 精力 / 饱腹随时间的衰减速度。',
    ready: true,
  },
  {
    id: 'feeding',
    icon: '🍚',
    label: '喂养设置',
    description: '设定小颖"吃不下啦"的饱腹阈值。',
    ready: true,
  },
  {
    id: 'bongocat',
    icon: '⌨️',
    label: 'BongoCat',
    description: '键鼠活动跟随开关与隐私边界。',
    ready: false,
    note: '键盘 / 鼠标活动跟随（致敬 BongoCat 的玩法）：默认关闭，首次开启会弹出隐私说明；只感知"有没有输入"，不记录具体按键内容，不上传任何数据。计划随 V2.0 智能生活版上线。',
  },
  {
    id: 'weather',
    icon: '🌤️',
    label: '天气设置',
    description: '城市、实时天气与降雨 / 降温 / 大风 / 下雪提醒。',
    ready: true,
  },
  {
    id: 'festival',
    icon: '🏮',
    label: '节日节气',
    description: '公历节日、农历节日、二十四节气与自定义文案。',
    ready: true,
  },
  {
    id: 'timer',
    icon: '⏰',
    label: '时间提醒',
    description: '整点报时、久坐提醒、自定义日程与勿扰时段。',
    ready: true,
  },
  {
    id: 'birthday',
    icon: '🎂',
    label: '生日纪念',
    description: '桌宠生日、主人生日与相识纪念日。',
    ready: true,
  },
  {
    id: 'ai',
    icon: '🤖',
    label: 'AI 设置',
    description: '本版本不接入任何 AI 服务。',
    ready: false,
    note: '按你的选择，小颖是纯本地规则驱动的桌宠：台词、状态与事件全部在本机完成，不需要也不支持接入任何 AI 服务，不会上传你的数据。这个页面会保持关闭。',
  },
  {
    id: 'audio',
    icon: '🔊',
    label: '音频设置',
    description: '背景音乐、音效与音量。',
    ready: false,
    note: '声音设置：背景音乐、提示音效与音量控制。目前还没有确定音效素材，等素材到位后开放。',
  },
  {
    id: 'data',
    icon: '💾',
    label: '数据管理',
    description: '本地数据、备份恢复与配置导入导出。',
    ready: true,
  },
  {
    id: 'about',
    icon: 'ℹ️',
    label: '关于',
    description: '版本信息、开源协议与项目地址。',
    ready: true,
  },
]
