# 系统架构设计（ARCHITECTURE）

> 版本：v0.1
> 关键词：Electron 三进程模型 · 分层 · 事件总线 · 模块解耦 · 安全 IPC

---

## 1. 总体架构

```text
┌──────────────────────────────────────────────────────────────────────┐
│                         Electron Main Process                        │
│                                                                      │
│  ┌────────────┐  ┌─────────────┐  ┌──────────────┐  ┌────────────┐  │
│  │ WindowMgr  │  │ TrayManager │  │ IpcRouter    │  │ Scheduler  │  │
│  │ pet/       │  │ 托盘菜单     │  │ 白名单通道    │  │ 定时任务    │  │
│  │ settings   │  └─────────────┘  └──────┬───────┘  └─────┬──────┘  │
│  └─────┬──────┘                          │                │         │
│        │                                 │                │         │
│  ┌─────┴──────────────┐  ┌───────────────┴───┐  ┌─────────┴──────┐  │
│  │ Services           │  │ InputMonitor       │  │ Storage        │  │
│  │ SettingsService    │  │ (BongoCat, 默认关)  │  │ SQLite (repo)  │  │
│  │ WeatherService     │  │ 仅事件类型+时间     │  │ 备份/迁移       │  │
│  │ ReminderService    │  └───────────────────┘  └────────────────┘  │
│  │ FestivalService    │                                            │
│  └────────────────────┘                                            │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ contextBridge (preload, 白名单 API)
                                │ ipcRenderer.invoke / on
┌───────────────────────────────┴──────────────────────────────────────┐
│                    Renderer Process · Pet Window                     │
│                                                                      │
│   React UI  ──▶  Stores (Zustand)  ──▶  EventBus  ──▶  Modules       │
│                                      ▲                    │          │
│                     AnimationEngine ──┘                    ▼          │
│                     (状态机/序列帧/程序化动效)         台词/规则引擎    │
└──────────────────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────────────────┐
│                  Renderer Process · Settings Window                  │
│   React 配置中心（14 页） ──▶ IPC ──▶ SettingsService / DB            │
└──────────────────────────────────────────────────────────────────────┘
```

### 进程与职责边界

| 进程                    | 职责                                                                                                              | 禁止                                               |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| **Main**                | 窗口生命周期、托盘、全局快捷键、键鼠活动监听、定时任务、SQLite 读写、天气 HTTP 请求、系统能力（自启、电源、多屏） | 写业务规则、写 React 逻辑                          |
| **Preload**             | 通过 `contextBridge` 暴露最小化 API；参数 / 返回值校验                                                            | 暴露 `ipcRenderer` 原始对象、`fs`、`child_process` |
| **Renderer (pet)**      | 角色渲染、动画引擎、状态展示、交互菜单、喂食 / 换装 / 心情 / 天气 / 提醒等**业务模块**、事件总线                  | 直接访问 Node / 文件系统 / 网络 / 数据库           |
| **Renderer (settings)** | 配置中心 UI，通过 IPC 读写设置                                                                                    | 绕过 IPC 直接改数据                                |
| **Shared**              | 类型、事件名常量、Zod Schema、纯函数工具（无副作用、双端可用）                                                    | 引入 Node / DOM 专有 API                           |

### 安全基线

- `contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`（renderer）。
- 所有 IPC 通道在 `src/shared/ipc/channels.ts` 注册为常量；preload 仅转发白名单通道；主进程用 Zod 校验入参。
- 渲染进程设置 CSP：`default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'`。
- 天气请求只能由主进程发出，渲染进程不接触网络。
- 外部链接用 `shell.openExternal` 打开，且只允许 `https:`。

---

## 2. 分层与事件驱动

### 2.1 分层

```text
┌────────────────────────────────────────────┐
│  UI 层（pages / components）                │ 只负责展示与派发用户意图
├────────────────────────────────────────────┤
│  模块层（modules/*）                        │ 业务规则：feeding、costume、weather...
├────────────────────────────────────────────┤
│  核心层（core/*）                           │ EventBus、AnimationEngine、MoodEngine、Scheduler
├────────────────────────────────────────────┤
│  服务层（services/*，通过 IPC 触达主进程）    │ db、settings、weather、reminder
├────────────────────────────────────────────┤
│  数据层（shared/types、SQLite）              │ 类型与持久化
└────────────────────────────────────────────┘
```

### 2.2 事件总线（EventBus）

- 渲染进程内使用类型安全的 `EventBus<PetEventMap>`（泛型实现，无第三方依赖），**所有跨模块通信只能通过事件**。
- 约定：
  - 模块只 `emit` 事实事件（如 `feeding:completed`），不直接调用其他模块的方法；
  - 需要动画时 `emit('animation:request', payload)`，由 `AnimationEngine` 统一决策；
  - 主进程事件（如 `input:keyboard`、`reminder:triggered`）经 IPC 转发到渲染进程事件总线。
- 事件命名：`模块:动作`（小驼峰动作），见 `src/shared/events.ts`。

### 2.3 数据流示例：用户点击"珍珠奶茶"

```text
用户点击奶茶
   │
   ▼
FeedingModule.feed('bubble-tea')
   │  emit('feeding:requested', { item })
   ▼
MoodEngine.applyEffect(...)  ──▶ 持久化（IPC: db:patch-status）
   │  emit('mood:changed', { mood, energy, fullness })
   ▼
AnimationEngine.play('drink')          // 由 animation:request 驱动
   │
   ▼
ChatModule.pick('feeding')  ──▶ 气泡显示台词
```

**不变量**：任何模块都不能直接操作数据库或直接改 DOM；数值变化必须经由 `MoodEngine` / `StatusService`，动画切换必须经由 `AnimationEngine`。

### 2.4 模块边界

| 模块              | 拥有                              | 依赖（仅事件 / 服务）       | 不允许               |
| ----------------- | --------------------------------- | --------------------------- | -------------------- |
| `AnimationEngine` | 动作状态机、帧缓存                | 事件 `animation:request`    | 读业务数据           |
| `MoodEngine`      | mood / energy / fullness 计算规则 | `db` 服务、事件总线         | 直接改动画           |
| `FeedingModule`   | 食物库、投喂规则、台词选择        | EventBus、MoodEngine 事件   | 写库、操作 DOM       |
| `CostumeModule`   | 服装目录、当前服装、推荐规则      | settings、事件总线          | 直接改窗口           |
| `BongoCatModule`  | 输入活动 → 动作映射、节流         | 主进程 `InputMonitor` 事件  | 记录按键内容         |
| `WeatherModule`   | 天气状态、提醒规则                | `weather` 服务、EventBus    | 直接请求 HTTP        |
| `FestivalModule`  | 节日 / 节气 / 纪念日计算          | `calendar` 纯函数、settings | —                    |
| `ReminderModule`  | 提醒触发后的行为                  | 主进程 `Scheduler` 通知     | 自行计时（统一调度） |
| `ChatModule`      | 台词库、变量替换                  | `shared/locales`            | 依赖网络             |
| `SettingsPage`    | 表单展示与保存                    | IPC api                     | 直接写 SQLite        |

---

## 3. 核心引擎设计

### 3.1 AnimationEngine（动作状态机）

- 输入：`animation:request { state, options?: { once?, loop?, priority?, durationMs? } }`
- 状态：`current`（正在播放）、`queue`（等待队列，最多 1 个低优先级）、`base`（通常为 `idle`）。
- 规则：
  - 请求优先级 < 当前动作优先级且当前动作不可打断 → 忽略；
  - 一次性动作（`once`）结束后回到 `base`；
  - 同一状态重复请求默认不重启（可 `restart: true` 强制）。
- 渲染层两种实现：
  1. **序列帧模式**：`frames` 数组 + `fps` + `loop`，用 `<img>` 轮播或 sprite sheet `background-position`；
  2. **程序化动效模式（降级）**：单张立绘 + 预设动效（呼吸 `breathe`、弹跳 `bounce`、摇摆 `sway`、抖动 `shake`、漂浮 `float`、点头 `nod`）+ 参数（时长、幅度）。
     资源缺失时自动降级到程序化动效，保证任何角色素材都能"动起来"。

### 3.2 MoodEngine

- 纯函数 + 时间戳：`reduce(state, event, now)`，便于单测。
- 每 60s tick 一次：按 `deltaHours` 计算衰减 / 恢复。
- 规则表集中在 `src/renderer/src/core/mood-engine/rules.ts`，可读可测。

### 3.3 Scheduler（主进程）

- 负责整点、每日、间隔（久坐）、一次性提醒；使用 `setTimeout` 链 + 每分钟校正，避免累积漂移。
- 触发时通过 IPC `reminder:triggered` 推送给渲染进程，由 `ReminderModule` 决定展示方式。
- 勿扰时段在主进程过滤。

### 3.4 InputMonitor（主进程，V2.0）

- Windows 使用 `uiohook-napi`（或等价原生模块）监听 keydown / mousedown / mousemove **事件类型**。
- 只向上转发 `{ type: 'key' | 'mouse' | 'move' | 'idle', at: number }`，**不携带 keycode**；`keycode` 字段在监听回调入口即被丢弃。
- 提供 `start()` / `stop()`，默认关闭；通过 IPC `bongocat:set-enabled` 控制。

---

## 4. IPC 协议

通道常量集中定义在 `src/shared/ipc/channels.ts`，命名规则：`域:动作`。

| 通道                                            | 方向          | 载荷                 | 说明                        |
| ----------------------------------------------- | ------------- | -------------------- | --------------------------- |
| `app:get-info`                                  | invoke        | —                    | 版本、平台                  |
| `settings:get`                                  | invoke        | —                    | 读取全部设置                |
| `settings:update`                               | invoke        | `Partial<Settings>`  | 更新设置（Zod 校验）        |
| `pet:get-profile` / `pet:update-profile`        | invoke        | `PetProfile`         | 角色资料                    |
| `status:get` / `status:patch`                   | invoke        | `StatusPatch`        | 心情 / 精力 / 饱腹          |
| `pet:move` / `pet:set-position`                 | send          | `{ x, y }`           | 拖动与位置持久化            |
| `pet:set-ignore-mouse`                          | send          | `boolean`            | 鼠标穿透                    |
| `window:open-settings` / `window:hide-pet`      | send          | —                    | 窗口控制                    |
| `costume:list` / `costume:equip`                | invoke        | `costumeId`          | 换装（V1.0）                |
| `bongocat:set-enabled`                          | invoke        | `boolean`            | 开关键鼠监听（V2.0）        |
| `bongocat:event`                                | main→renderer | `InputActivityEvent` | 输入活动事件（不含内容）    |
| `weather:get`                                   | invoke        | —                    | 读取缓存 / 触发刷新（V2.0） |
| `weather:updated`                               | main→renderer | `WeatherSnapshot`    | 天气更新推送                |
| `reminder:triggered`                            | main→renderer | `ReminderEvent`      | 提醒触达（V2.0）            |
| `input:keyboard` / `input:mouse` / `input:idle` | main→renderer | `InputActivityEvent` | 转发为渲染层事件            |
| `db:backup` / `db:restore`                      | invoke        | —                    | 数据备份恢复                |

> 所有 invoke 通道在主进程处理器入口使用 Zod Schema 校验，校验失败返回结构化错误 `{ ok: false, error }`，不抛出未捕获异常。

---

## 5. 项目目录约定

```text
src/
├── main/
│   ├── index.ts                 # 应用入口：单实例锁、app 生命周期
│   ├── windows/                 # createPetWindow / createSettingsWindow
│   ├── tray/                    # 托盘与菜单
│   ├── ipc/                     # registerXxxHandlers
│   ├── services/                # pet-service, database（sql.js 仓储 / 迁移）, window-state
│   └── system/                  # auto-launch, input-monitor, display
├── preload/
│   └── index.ts                 # contextBridge 暴露 window.xuying
├── renderer/
│   ├── pet.html
│   ├── wardrobe.html
│   ├── settings.html
│   └── src/
│       ├── entries/             # pet.tsx / settings.tsx 两个入口
│       ├── pages/               # PetHome, Settings, Wardrobe, Feeding …
│       ├── components/          # 通用组件（Button, Card, Slider, Toggle…）
│       ├── core/                # event-bus, animation-engine, mood-engine, chat
│       ├── modules/             # feeding, costume, bongocat, weather, festival, birthday, reminder
│       ├── stores/              # Zustand
│       ├── hooks/
│       ├── data/                # 本地规则数据（食物、台词、服装清单）
│       └── styles/
└── shared/
    ├── types/                   # PetProfile, PetStatus, Settings …
    ├── data/                    # 本地目录数据（喂食物品等）
    ├── domain/                  # 纯函数规则（状态引擎等，主进程 / 渲染进程 / 测试共用）
    ├── ipc/                     # channels.ts、api 类型
    ├── events.ts                # 事件名与 payload 类型
    ├── schemas.ts               # Zod Schema
    └── constants.ts
src/renderer/src/assets/characters/xuying/   # 默认角色素材（动作帧 / 服装 / manifest / preview）
```

---

## 6. 关键设计决策（ADR 摘要）

| 编号    | 决策                                   | 理由                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ADR-001 | Electron 而非 Tauri                    | 团队与 AI 工具熟悉、透明窗口 / 托盘 / 多窗口生态成熟；后续可再评估 Tauri                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ADR-002 | electron-vite 统一构建三端             | 开发 HMR 快，配置少，产物清晰                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ADR-003 | 业务逻辑放渲染进程、系统能力放主进程   | 渲染层热更新方便，主进程保持薄；数据库由主进程独占避免并发写                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ADR-004 | 自研轻量 EventBus                      | 零依赖、类型安全、易单测；无需引入 RxJS                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ADR-005 | sql.js（WASM SQLite）持久化            | 真实 SQLite 且无原生编译，Windows 用户安装零门槛；小数据量每次写入整库原子落盘即可                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ADR-006 | 首版不接 AI                            | 用户明确选择纯本地规则；台词与事件全部离线，体积小、隐私好；未来作为可选模块预留接口                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ADR-007 | 动效双模式（序列帧 / 程序化）          | 当前素材以整张立绘 / 网格图为主，程序化动效保证任何素材立即可用，序列帧按需补充                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ADR-008 | 所有可变数据经 Zod 校验                | 配置来自用户 JSON 导入 / 资源包，必须防御非法输入                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ADR-009 | 键鼠活动监听放主进程、只传活动脉冲     | 渲染进程无法全局感知输入；主进程用 uiohook-napi 只在内存里比对白名单（键盘 W/A/S/D、鼠标左/右/中键，其它键只计数），经 IPC 只发 `{ type, count, at }` + `keys` / `buttons`（仅白名单键名）与鼠标方向 `dirX / dirY`；滚轮只发 `mouse-wheel` 活动表示「正在滚动」，不读取方向与幅度；键盘 / 点击 / 滚轮在节流窗口尾部补发，默认关闭且需隐私确认                                                                                                                                                                                                                |
| ADR-010 | 生活助手由主进程调度器统一投递         | 天气 / 节日 / 生日 / 提醒 / 随机事件统一由 30 秒轮询的 `ReminderScheduler` 产出消息，经 `reminder:fired` 推给桌宠窗口；勿扰时段统一静默，同类提醒按日期去重                                                                                                                                                                                                                                                                                                                                                                                                  |
| ADR-011 | 桌宠窗口固定尺寸 + CSS 缩放 + 轮廓穿透 | 缩放不再 resize 窗口或 `setZoomFactor`（避免抖动与同源共享缩放），改为渲染层 `transform: scale()` 以右下角为锚点；轮廓外点穿透用离线轮廓蒙版 `hitmasks.json` + 渲染层 `elementFromPoint` 判定，经 `pet-window:set-mouse-through` 切换 `setIgnoreMouseEvents(true, { forward: true })`；拖动由主进程按 `screen.getCursorScreenPoint()` 逐帧定位（按下 `drag-arm` 记偏移、过阈值 `drag-start` 跟随、`drag-end` 提交），所有移动统一用固定宽高的 `setBounds`（Electron 在 Windows 高 DPI 下 `setPosition` 会逐次把窗口放大 1px），快捷菜单按右键 / 双击落点定位 |
| ADR-012 | BongoCat 键鼠场景在渲染层合成          | 主进程只给活动脉冲（白名单键名 / 鼠标左·右·中键 / 滚轮活动 / 方向符号）；`BongoDesk`（WASD 四键键盘 + 左中右三键鼠标的 SVG 道具）与 `useBongoCat` 视觉状态负责真实按键对应的键帽 / 鼠标键亮起、滚动时中键常亮、鼠标滑动、点击爱心与小颖跟随，不再用整张立绘抖动特效                                                                                                                                                                                                                                                                                          |

---

## 7. 错误处理与降级

- 天气接口失败：保留上一次缓存，超时 8s，静默失败并记录日志，不弹错误框。
- 数据库损坏：启动时完整性检查，自动回退到最近备份；备份不可用则重建库。
- 资源缺失：动作降级到 `idle` 程序化动效，不白屏。
- IPC 异常：统一包装为 `Result<T>` 返回，界面 toast 提示，不崩溃。
- 崩溃恢复：`app.on('render-process-gone')` 重建桌宠窗口；`uncaughtException` 写日志。
