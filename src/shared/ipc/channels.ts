/**
 * IPC 通道常量。
 * 约定：`域:动作`；所有通道必须在此登记，禁止在业务代码中硬编码字符串。
 */
export const IPC_CHANNELS = {
  /** 获取应用基础信息（名称、版本、平台、运行时版本） */
  appGetInfo: 'app:get-info',

  /** 读取桌宠窗口状态（位置、置顶、可见性） */
  petWindowGetState: 'pet-window:get-state',
  /** 准备拖动（按下左键）：主进程记录按下瞬间光标相对窗口的偏移，尚未移动窗口 */
  petWindowDragArm: 'pet-window:drag-arm',
  /** 开始拖动：确认已超过拖动阈值，按已记录的偏移跟随光标移动窗口 */
  petWindowDragStart: 'pet-window:drag-start',
  /** 拖动结束：按当前窗口位置裁剪、贴边吸附并持久化，返回最终位置 */
  petWindowDragEnd: 'pet-window:drag-end',
  /** 取消拖动：停止跟随光标（不改变窗口位置） */
  petWindowDragCancel: 'pet-window:drag-cancel',
  /** 设置窗口是否置顶 */
  petWindowSetAlwaysOnTop: 'pet-window:set-always-on-top',
  /** 设置鼠标是否穿透窗口（true 时仅透传 mousemove 用于轮廓悬停检测） */
  petWindowSetMouseThrough: 'pet-window:set-mouse-through',
  /** 主进程 -> 渲染进程：窗口位置被主进程调整（如重置到右下角） */
  petWindowMoved: 'pet-window:moved',
  /** 主进程 -> 渲染进程：外观设置变更（缩放由渲染层 CSS 实时应用，不改变窗口尺寸） */
  petWindowAppearance: 'pet-window:appearance',

  /** 切换托盘图标状态（正常 / 睡觉 / 开心 / 生气 / 委屈 / 后台隐藏） */
  traySetState: 'tray:set-state',

  /** 读取桌宠状态快照（资料 / 心情 / 精力 / 饱腹） */
  petGetSnapshot: 'pet:get-snapshot',
  /** 投喂食物或饮品 */
  petFeed: 'pet:feed',
  /** 点击互动（恢复少量心情，带冷却） */
  petInteract: 'pet:interact',

  /** 打开换装间窗口 */
  wardrobeOpen: 'wardrobe:open',
  /** 关闭换装间窗口 */
  wardrobeClose: 'wardrobe:close',
  /** 读取衣柜快照（服装列表 / 当前服装 / 本季推荐） */
  costumeGetWardrobe: 'costume:get-wardrobe',
  /** 穿上指定服装并持久化 */
  costumeEquip: 'costume:equip',
  /** 切换服装收藏状态 */
  costumeToggleFavorite: 'costume:toggle-favorite',
  /** 随机换装 */
  costumeRandom: 'costume:random',
  /** 主进程 -> 渲染进程：服装已变更（广播给桌宠窗口） */
  costumeChanged: 'costume:changed',

  /** 通用窗口控制（配置中心 / 换装间等独立窗口）：最小化 */
  windowMinimize: 'window:minimize',
  /** 通用窗口控制：最大化 / 还原切换 */
  windowToggleMaximize: 'window:toggle-maximize',
  /** 通用窗口控制：查询当前是否最大化 */
  windowIsMaximized: 'window:is-maximized',
  /** 主进程 -> 渲染进程：窗口最大化状态变化 */
  windowMaximizedChanged: 'window:maximized-changed',

  /** 打开配置中心窗口 */
  settingsOpen: 'settings:open',
  /** 关闭配置中心窗口 */
  settingsClose: 'settings:close',
  /** 读取全部设置 */
  settingsGet: 'settings:get',
  /** 保存基础设置（桌宠名称 / 主人称呼 / 开机启动） */
  settingsSaveBasic: 'settings:save-basic',
  /** 保存外观设置（缩放 / 透明度） */
  settingsSaveAppearance: 'settings:save-appearance',
  /** 实时预览外观设置（不落库，拖动滑块时立即生效） */
  settingsPreviewAppearance: 'settings:preview-appearance',
  /** 保存心情 / 喂养参数 */
  settingsSavePetTuning: 'settings:save-pet-tuning',
  /** 重置桌宠窗口位置到主屏右下角 */
  petWindowResetPosition: 'pet-window:reset-position',
  /** 用系统浏览器打开外部链接（仅允许项目 GitHub 地址） */
  appOpenExternal: 'app:open-external',
  /** 主进程 -> 渲染进程：桌宠资料已更新（配置中心修改后通知桌宠窗口） */
  petProfileUpdated: 'pet:profile-updated',

  /** 读取数据管理概览（数据库信息与备份列表） */
  dataGetOverview: 'data:get-overview',
  /** 立即创建一份数据库备份 */
  dataCreateBackup: 'data:create-backup',
  /** 用指定备份恢复数据库 */
  dataRestoreBackup: 'data:restore-backup',
  /** 导出配置 JSON（弹出保存对话框） */
  dataExportConfig: 'data:export-config',
  /** 导入配置 JSON（弹出打开对话框） */
  dataImportConfig: 'data:import-config',

  /** 读取 BongoCat 设置与运行状态 */
  bongoCatGet: 'bongocat:get',
  /** 保存 BongoCat 设置 */
  bongoCatSave: 'bongocat:save',
  /** 主进程 -> 渲染进程：BongoCat 设置 / 运行状态变更 */
  bongoCatChanged: 'bongocat:changed',
  /** 主进程 -> 渲染进程：键鼠活动脉冲（仅类型 / 次数 / 时间） */
  inputActivity: 'input:activity',

  /** 读取天气状态（设置 + 缓存快照） */
  weatherGet: 'weather:get',
  /** 保存天气设置 */
  weatherSave: 'weather:save',
  /** 按城市名查询坐标并保存 */
  weatherSetCity: 'weather:set-city',
  /** 强制刷新天气 */
  weatherRefresh: 'weather:refresh',
  /** 读取近期节日与节气（含自定义文案） */
  festivalGetUpcoming: 'festival:get-upcoming',
  /** 保存节日自定义文案（null 恢复默认） */
  festivalSetCopy: 'festival:set-copy',
  /** 读取生日与纪念日列表 */
  birthdayGet: 'birthday:get',
  /** 整体保存生日与纪念日列表 */
  birthdaySave: 'birthday:save',
  /** 读取近期即将到来的生日 / 纪念日 */
  birthdayGetUpcoming: 'birthday:get-upcoming',
  /** 读取提醒设置与自定义提醒 */
  reminderGet: 'reminder:get',
  /** 保存提醒设置 */
  reminderSave: 'reminder:save',
  /** 整体保存自定义提醒列表 */
  reminderSaveCustom: 'reminder:save-custom',
  /** 上报用户行为以完成随机事件 */
  randomEventActivity: 'random-event:activity',
  /** 主进程 -> 渲染进程：主动提醒消息（整点 / 久坐 / 节日 / 生日 / 天气 / 随机事件） */
  reminderFired: 'reminder:fired',
} as const

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
