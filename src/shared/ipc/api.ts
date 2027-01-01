import type { FeedItemId } from '../data/feed-items'
import type { RandomEventActivity } from '../domain/random-events'
import type { AppInfo } from '../types/app'
import type { BirthdayRecord, FestivalOccurrence, UpcomingCelebration } from '../types/calendar'
import type { BongoCatSettings, BongoCatState, InputActivityPayload } from '../types/bongocat'
import type { WardrobeSnapshot } from '../types/costume'
import type { DataOverview, ExportConfigResult, ImportConfigResult } from '../types/data'
import type { FeedOutcome, PetSnapshot } from '../types/pet'
import type { PetPosition, PetWindowState } from '../types/pet-window'
import type {
  AppearanceSettings,
  BasicSettings,
  PetTuningSettings,
  SettingsSnapshot,
} from '../types/settings'
import type {
  CustomReminder,
  ReminderMessage,
  ReminderSettings,
  ReminderState,
} from '../types/reminder'
import type { TrayState } from '../types/tray'
import type { WeatherSettings, WeatherState } from '../types/weather'

/** 服装变更广播载荷 */
export interface CostumeChangedPayload {
  costumeId: string
}

/**
 * preload 通过 contextBridge 暴露给渲染进程的 API。
 * 渲染进程只能通过 `window.xuying` 访问主进程能力。
 */
export interface XuyingApi {
  /** 获取应用基础信息 */
  getAppInfo: () => Promise<AppInfo>

  /** 桌宠窗口相关能力 */
  petWindow: {
    /** 读取窗口当前状态 */
    getState: () => Promise<PetWindowState>
    /** 准备拖动：左键按下时记录光标抓取偏移（此时还不移动窗口） */
    dragArm: () => void
    /** 开始拖动：超过拖动阈值后让窗口按已记录的偏移逐帧跟随光标 */
    dragStart: () => void
    /** 拖动结束：裁剪 / 贴边吸附并持久化当前位置，返回最终位置 */
    dragEnd: (snap?: boolean) => Promise<PetPosition>
    /** 取消拖动：停止跟随光标（不改变窗口位置） */
    dragCancel: () => void
    /** 设置是否置顶，返回设置后的值 */
    setAlwaysOnTop: (value: boolean) => Promise<boolean>
    /** 把桌宠窗口重置到主屏工作区右下角，返回最终位置 */
    resetPosition: () => Promise<PetPosition>
    /**
     * 设置鼠标穿透：`true` 时窗口只转发 mousemove 用于轮廓悬停检测，点击落到桌面；
     * `false` 时窗口正常接收点击（悬浮在小颖轮廓 / 气泡 / 菜单 / 键鼠道具上）。
     */
    setMouseThrough: (through: boolean) => void
    /** 订阅主进程调整窗口位置（如重置到右下角）的事件，返回取消订阅函数 */
    onMoved: (listener: (position: PetPosition) => void) => () => void
    /** 订阅外观设置变更（缩放 / 不透明度），返回取消订阅函数 */
    onAppearance: (listener: (appearance: AppearanceSettings) => void) => () => void
  }

  /** 系统托盘相关能力 */
  tray: {
    /** 切换托盘图标状态（后续由心情引擎 / 作息模块驱动） */
    setState: (state: TrayState) => Promise<TrayState>
  }

  /** 桌宠状态与互动（主进程为状态唯一来源，数据落 SQLite） */
  pet: {
    /** 读取状态快照（顺带结算到当前时间的衰减） */
    getSnapshot: () => Promise<PetSnapshot>
    /** 投喂一次食物或饮品，返回反馈与最新状态 */
    feed: (itemId: FeedItemId) => Promise<FeedOutcome>
    /** 点击互动：恢复少量心情（带冷却） */
    interact: () => Promise<PetSnapshot>
    /** 订阅主进程广播的"桌宠资料已更新"事件（配置中心修改名称 / 称呼后），返回取消订阅函数 */
    onProfileChanged: (listener: () => void) => () => void
  }

  /** 换装系统（服装目录 / 收藏 / 穿着统计落库） */
  costume: {
    /** 读取衣柜快照 */
    getWardrobe: () => Promise<WardrobeSnapshot>
    /** 穿上指定服装并持久化，返回最新衣柜快照 */
    equip: (costumeId: string) => Promise<WardrobeSnapshot>
    /** 切换收藏状态，返回最新衣柜快照 */
    toggleFavorite: (costumeId: string) => Promise<WardrobeSnapshot>
    /** 随机换装（自动避开当前服装），返回最新衣柜快照 */
    random: () => Promise<WardrobeSnapshot>
  }

  /** 换装间窗口与跨窗口事件 */
  wardrobe: {
    /** 打开换装间窗口 */
    open: () => Promise<void>
    /** 关闭当前换装间窗口 */
    close: () => Promise<void>
    /** 订阅主进程广播的服装变更事件，返回取消订阅函数 */
    onCostumeChanged: (listener: (payload: CostumeChangedPayload) => void) => () => void
  }

  /** 独立窗口（配置中心 / 换装间）的最小化、最大化控制 */
  windowControls: {
    /** 最小化当前窗口 */
    minimize: () => void
    /** 最大化 / 还原当前窗口 */
    toggleMaximize: () => void
    /** 当前是否处于最大化 */
    isMaximized: () => Promise<boolean>
    /** 订阅最大化状态变化，返回取消订阅函数 */
    onMaximizedChange: (listener: (maximized: boolean) => void) => () => void
  }

  /** 配置中心（基础 / 外观 / 心情喂养设置） */
  settings: {
    /** 打开配置中心窗口 */
    open: () => Promise<void>
    /** 关闭当前配置中心窗口 */
    close: () => Promise<void>
    /** 读取全部设置 */
    get: () => Promise<SettingsSnapshot>
    /** 保存基础设置 */
    saveBasic: (value: BasicSettings) => Promise<SettingsSnapshot>
    /** 保存外观设置（主进程会立即应用到桌宠窗口） */
    saveAppearance: (value: AppearanceSettings) => Promise<SettingsSnapshot>
    /** 实时预览外观设置（拖动滑块时调用，不落库） */
    previewAppearance: (value: AppearanceSettings) => Promise<void>
    /** 保存心情 / 喂养参数 */
    savePetTuning: (value: PetTuningSettings) => Promise<SettingsSnapshot>
  }

  /** 数据管理：备份 / 恢复 / 配置导入导出 */
  data: {
    /** 读取数据管理概览 */
    getOverview: () => Promise<DataOverview>
    /** 立即创建一份备份并返回最新概览 */
    createBackup: () => Promise<DataOverview>
    /** 用指定备份恢复数据库并返回最新概览 */
    restoreBackup: (fileName: string) => Promise<DataOverview>
    /** 弹出保存对话框导出配置 JSON */
    exportConfig: () => Promise<ExportConfigResult>
    /** 弹出打开对话框导入配置 JSON */
    importConfig: () => Promise<ImportConfigResult>
  }

  /** BongoCat 键鼠跟随（默认关闭；只感知"有没有输入"，不记录任何按键内容） */
  bongoCat: {
    /** 读取设置与运行状态 */
    getState: () => Promise<BongoCatState>
    /** 保存设置（开启前需 privacyAcknowledged=true），返回最新状态 */
    save: (value: BongoCatSettings) => Promise<BongoCatState>
    /** 订阅设置 / 运行状态变更，返回取消订阅函数 */
    onChanged: (listener: (state: BongoCatState) => void) => () => void
    /** 订阅键鼠活动脉冲（只含类型 / 次数 / 时间），返回取消订阅函数 */
    onActivity: (listener: (payload: InputActivityPayload) => void) => () => void
  }

  /** 天气管家（Open-Meteo 免费接口，需联网） */
  weather: {
    /** 读取天气状态（设置 + 缓存快照） */
    get: () => Promise<WeatherState>
    /** 保存天气设置（开关 / 提醒类别） */
    save: (value: WeatherSettings) => Promise<WeatherState>
    /** 按城市名查询坐标并保存，随后拉取一次天气 */
    setCity: (city: string) => Promise<WeatherState>
    /** 强制刷新天气 */
    refresh: () => Promise<WeatherState>
  }

  /** 节日与节气 */
  festival: {
    /** 读取近期节日 / 节气（含自定义文案覆盖情况） */
    getUpcoming: () => Promise<FestivalOccurrence[]>
    /** 保存自定义文案；text 为 null 时恢复默认文案 */
    setCopy: (id: string, text: string | null) => Promise<FestivalOccurrence[]>
  }

  /** 生日与纪念日 */
  birthday: {
    /** 读取全部记录 */
    get: () => Promise<BirthdayRecord[]>
    /** 整体保存记录（返回最新列表） */
    save: (records: BirthdayRecord[]) => Promise<BirthdayRecord[]>
    /** 读取近期即将到来的生日 / 纪念日 */
    getUpcoming: () => Promise<UpcomingCelebration[]>
  }

  /** 提醒调度 */
  reminder: {
    /** 读取提醒设置与自定义提醒 */
    get: () => Promise<ReminderState>
    /** 保存提醒设置 */
    save: (value: ReminderSettings) => Promise<ReminderState>
    /** 整体保存自定义提醒列表 */
    saveCustom: (list: CustomReminder[]) => Promise<ReminderState>
    /** 订阅主进程推送的主动提醒消息，返回取消订阅函数 */
    onFired: (listener: (message: ReminderMessage) => void) => () => void
  }

  /** 随机事件 */
  randomEvent: {
    /** 上报用户行为（喂食指定食物 / 听歌 / 换装 / 聊天），完成当天事件可获得心情奖励 */
    reportActivity: (activity: RandomEventActivity) => Promise<void>
  }

  /** 用系统浏览器打开外部链接（仅允许项目 GitHub 地址） */
  openExternal: (url: string) => Promise<void>
}
