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
  /** 切换并持久化当前服装 */
  petSetCostume: 'pet:set-costume',
} as const

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
