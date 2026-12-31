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
  'data',
  'about',
] as const

export type SettingsSectionId = (typeof SETTINGS_SECTION_IDS)[number]

/** 侧边导航分组 */
export const SETTINGS_GROUPS = {
  pet: '桌宠',
  life: '生活助手',
  system: '系统',
} as const

export type SettingsGroupId = keyof typeof SETTINGS_GROUPS

export interface SettingsSectionMeta {
  id: SettingsSectionId
  icon: string
  label: string
  description: string
  /** 所属导航分组 */
  group: SettingsGroupId
}

/** 配置中心全部页面元信息（AI 对话与音频按需求不提供，项目为纯本地规则、无音频） */
export const SETTINGS_SECTIONS: readonly SettingsSectionMeta[] = [
  {
    id: 'basic',
    group: 'pet',
    icon: '⚙️',
    label: '基础设置',
    description: '小颖的名字、她对你的称呼，以及开机启动。',
  },
  {
    id: 'appearance',
    group: 'pet',
    icon: '🪟',
    label: '桌宠外观',
    description: '调整桌宠大小与不透明度，也可以把跑远的她叫回屏幕右下角。',
  },
  {
    id: 'character',
    group: 'pet',
    icon: '👗',
    label: '角色形象',
    description: '查看全部服装并直接点击换上。',
  },
  {
    id: 'mood',
    group: 'pet',
    icon: '🧠',
    label: '心情养成',
    description: '调整心情 / 精力 / 饱腹随时间的衰减速度与吐槽强度。',
  },
  {
    id: 'feeding',
    group: 'pet',
    icon: '🍚',
    label: '喂养设置',
    description: '设定小颖"吃不下啦"的饱腹阈值。',
  },
  {
    id: 'bongocat',
    group: 'pet',
    icon: '⌨️',
    label: 'BongoCat',
    description: '键鼠活动跟随开关、灵敏度与隐私边界。',
  },
  {
    id: 'weather',
    group: 'life',
    icon: '🌤️',
    label: '天气设置',
    description: '城市、实时天气与降雨 / 降温 / 大风 / 下雪提醒。',
  },
  {
    id: 'festival',
    group: 'life',
    icon: '🏮',
    label: '节日节气',
    description: '公历节日、农历节日、二十四节气与自定义文案。',
  },
  {
    id: 'timer',
    group: 'life',
    icon: '⏰',
    label: '时间提醒',
    description: '整点报时、久坐提醒、自定义日程与勿扰时段。',
  },
  {
    id: 'birthday',
    group: 'life',
    icon: '🎂',
    label: '生日纪念',
    description: '桌宠生日、主人生日与相识纪念日。',
  },
  {
    id: 'data',
    group: 'system',
    icon: '💾',
    label: '数据管理',
    description: '本地数据、备份恢复与配置导入导出。',
  },
  {
    id: 'about',
    group: 'system',
    icon: 'ℹ️',
    label: '关于',
    description: '版本信息、开源协议与项目地址。',
  },
]
