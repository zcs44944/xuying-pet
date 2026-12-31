/**
 * IPC 通道常量。
 * 约定：`域:动作`；所有通道必须在此登记，禁止在业务代码中硬编码字符串。
 */
export const IPC_CHANNELS = {
  /** 获取应用基础信息（名称、版本、平台、运行时版本） */
  appGetInfo: 'app:get-info',

  /** 读取桌宠窗口状态（位置、置顶、可见性） */
  petWindowGetState: 'pet-window:get-state',
  /** 拖动过程中实时移动窗口（send，无需返回值） */
  petWindowMove: 'pet-window:move',
  /** 拖动结束：提交位置、贴边吸附并持久化 */
  petWindowCommitPosition: 'pet-window:commit-position',
  /** 设置窗口是否置顶 */
  petWindowSetAlwaysOnTop: 'pet-window:set-always-on-top',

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
} as const

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
