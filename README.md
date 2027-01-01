<div align="center">

# 小颖桌宠 · Xuying Pet

**一个会陪你上班、提醒你带伞、记得你生日的 Q 版桌面女友桌宠**

[![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![SQLite](https://img.shields.io/badge/SQLite-sql.js%20WASM-003B57?logo=sqlite&logoColor=white)](https://github.com/sql-js/sql.js)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11-0078D6?logo=windows&logoColor=white)](./README.md)

`纯本地运行` · `无需登录` · `不接 AI 也能活` · `不记录键盘输入内容`

</div>

---

## 这是什么？

**小颖桌宠**是一个常驻在 Windows 桌面上的透明悬浮 Q 版角色。她不只是"一张会动的图片"，而是一个有**心情、精力、饱腹感、作息和记忆**的小家伙：

- 你敲键盘、动鼠标时，她会坐到小键盘前：按 W / A / S / D 时对应键帽亮起，点鼠标左键 / 右键时对应那半边亮起，你滑动鼠标她也跟着滑过去，像一个坐在你桌角的 BongoCat；
- 到点了会提醒你喝水、带伞、加衣服、早点睡；
- 喂她奶茶她会开心，喂太多会嫌撑；
- 生日、纪念日、二十四节气她都记得；
- 心情会随时间衰减，也会因为你的互动而变好；
- 所有数据都存在本地 SQLite 里，**断网也能用，完全不联网也可以**。

> 这个项目最初是作者做给自己女朋友的：把她的 Q 版形象放进电脑里，让它陪着一起上班。
> 现在把它完整开源出来，希望它也能陪到你。

**设计原则**：纯本地规则引擎驱动（不依赖任何大模型即可完整运行）、模块事件解耦、素材与逻辑分离、默认保护隐私。

> **当前进度**：V1.0 基础桌宠版（v0.1.0）已发布；V2.0 智能生活版功能已全部落地——**BongoCat 键鼠跟随、天气管家、节日与节气、生日纪念、提醒调度、随机事件**均已可用（见 [ROADMAP](./docs/ROADMAP.md)），V3.0 资源包与多角色仍在规划中。

---

## 预览

> 🚧 实际运行截图与演示 GIF 待补充（欢迎在本地运行 `pnpm dev` 后截图贡献）。

<!-- SCREENSHOT:START -->
<!-- 截图占位：桌面悬浮窗 / 快捷交互菜单 / 配置中心 / BongoCat 模式 / 天气提醒 / 换装页 -->

_截图施工中…_
<!-- SCREENSHOT:END -->

---

## 功能特性

| 模块             | 能力                                                                                                                                                                                                                                                                                                                             | 状态        |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 🧍 桌宠窗口      | 透明无边框、置顶、自由拖动、边缘吸附、位置记忆、系统托盘六状态图标；**轮廓级点击穿透**（只有小颖轮廓 / 气泡 / 菜单 / 键鼠道具可点，其余直达桌面）；固定窗口 + CSS 缩放，拖大小滑块不抖窗                                                                                                                                         | ✅ 基础完成 |
| 🎞️ 动画引擎      | 事件总线、动作状态机（优先级 / 打断 / 自动回退）、**动作 × 服装** 专属姿态、吉他 6 帧序列帧轮播、程序化动效、随机待机小动作、情绪反馈                                                                                                                                                                                            | ✅ 基础完成 |
| 🖱️ 快捷菜单      | 右键或双击打开：喂食、饮料、换装（打开换装间）、聊天、设置可用；不含音频 / 音乐入口                                                                                                                                                                                                                                              | ✅ 基础完成 |
| 🧠 心情养成      | 心情 / 精力 / 饱腹三状态（界面不显示数值），按小时衰减与恢复（昼夜 / 饥饿 / 疲惫规则）；心情变委屈 / 生气 / 开心时会做对应动作并说话；衰减速度与吐槽强度可调                                                                                                                                                                     | ✅ 基础完成 |
| 🧋 喂养互动      | 6 种饮品 + 8 种食物（含最爱），饱腹阈值可配置（默认 90 拒绝投喂），连续投喂打趣，吃喝动画 + 台词 + 库存统计                                                                                                                                                                                                                      | ✅ 基础完成 |
| 👗 换装系统      | **6 套服装**（日常 / 女仆 / 碎花裙 / 夏日黄裙 / 运动 / 校园百褶裙，每套 2~8 个专属姿态）；换装间与角色形象页均**点一下即换**、无需确认；收藏、随机换装、本季推荐、穿着统计                                                                                                                                                       | ✅ 基础完成 |
| ⌨️ BongoCat 模式 | 桌面键鼠场景：键盘只画 W / A / S / D，**按哪个键就亮哪个键**（与真实按键一一对应，快速连打节奏更快）；鼠标分左右两键，**点左键亮左键、点右键亮右键**并冒爱心；滑动鼠标时小鼠标与她一起跟着滑；45 分钟休息提醒；灵敏度可调；默认关闭、开启前确认隐私说明，托盘与 Ctrl+Alt+B 随时关闭，**只识别 W/A/S/D 与鼠标左右键，不记录内容** | ✅ 基础完成 |
| 🌤️ 天气管家      | Open-Meteo 免费天气接口（无需 Key）、手动设置城市、实时天气、降雨 / 降温 / 高温 / 温差 / 大风 / 下雪提醒、30 分钟缓存与离线降级                                                                                                                                                                                                  | ✅ 基础完成 |
| 🏮 节日与节气    | 公历节日、农历节日与二十四节气提醒；默认文案可逐条改写（传统习俗不强制）                                                                                                                                                                                                                                                         | ✅ 基础完成 |
| ⏰ 提醒调度      | 整点报时（可设时段）、久坐提醒、睡觉提醒、自定义每日日程（最多 20 条）、跨午夜勿扰时段                                                                                                                                                                                                                                           | ✅ 基础完成 |
| 🎂 生日系统      | 桌宠生日、主人生日与自定义纪念日；当天礼物动画 + 祝福，可提前 1~14 天提醒                                                                                                                                                                                                                                                        | ✅ 基础完成 |
| 💬 本地台词      | 按场景选择台词，全部离线可用；已接入问候 / 点击 / 喂食 / 换装 / 聊天 / 休息提醒 / 情绪反馈；支持温和 / 正常 / 毒舌三档吐槽强度                                                                                                                                                                                                   | ✅ 基础完成 |
| 🎲 随机事件      | 每天按日期稳定抽取 1~2 个小愿望（奶茶 / 火锅 / 草莓 / 换新衣服 / 聊聊天），到点主动开口，完成后奖励心情                                                                                                                                                                                                                          | ✅ 基础完成 |
| 🎛️ 配置中心      | 独立窗口 + 左侧分组导航 12 个页面全部真实可用（基础 / 外观滑块实时缩放 / 角色衣柜直换 / 心情 / 喂养 / BongoCat / 天气 / 节日 / 提醒 / 生日 / 数据 / 关于）；**不含 AI 与音频**                                                                                                                                                   | ✅ 基础完成 |
| 💾 数据管理      | 本地 SQLite 持久化、每日首次启动自动备份（保留 7 份）、手动备份 / 一键恢复、配置 JSON 导出导入（基础 / 外观 / 心情喂养 / 服装收藏）                                                                                                                                                                                              | ✅ 基础完成 |
| 📦 资源包        | `.petpack` 角色资源包，换角色不用改代码                                                                                                                                                                                                                                                                                          | 🗓️ 计划中   |

> 状态图例：✅ 已完成 · 🚧 开发中 · 🗓️ 计划中

---

## 技术栈

| 层       | 选型                  | 说明                                   |
| -------- | --------------------- | -------------------------------------- |
| 桌面框架 | Electron              | 透明窗口、托盘、多窗口、系统能力       |
| 前端     | React 19 + TypeScript | 桌宠窗口与配置中心                     |
| 构建     | electron-vite（Vite） | 主进程 / 预加载 / 渲染进程统一构建     |
| 状态管理 | Zustand               | 轻量、易测试                           |
| 样式     | Tailwind CSS v4       | 原子化 + 自定义设计令牌                |
| 数据校验 | Zod                   | 配置、IPC 入参、资源包清单校验         |
| 数据库   | SQLite（sql.js WASM） | 本地数据，主进程独占访问，无需原生编译 |
| 测试     | Vitest + Playwright   | 单元测试 + 端到端冒烟                  |
| 打包     | electron-builder      | NSIS 安装包 + 便携版                   |
| 规范     | ESLint + Prettier     | 参考阿里巴巴前端编码规范制定           |

---

## 快速开始

### 下载安装（普通用户）

前往 [Releases](https://github.com/zcs44944/xuying-pet/releases) 下载最新版本：

| 文件                           | 说明                                                               |
| ------------------------------ | ------------------------------------------------------------------ |
| `XuyingPet-Setup-x.y.z.exe`    | Windows 安装程序（推荐，可选安装目录、创建桌面与开始菜单快捷方式） |
| `XuyingPet-Portable-x.y.z.zip` | 免安装便携版，解压后运行 `xuying-pet.exe`                          |

> 安装包暂未做代码签名，首次运行若出现 SmartScreen 提示，点「更多信息 → 仍要运行」即可。

### 环境要求

- Windows 10 / 11（64 位）
- Node.js ≥ 20（开发使用 22）
- pnpm ≥ 9

```bash
# 1. 克隆
git clone https://github.com/zcs44944/xuying-pet.git
cd xuying-pet

# 2. 安装依赖
pnpm install

# 3. 启动开发模式
pnpm dev

# 4. 构建
pnpm build

# 5. 打包 Windows 安装包（产物在 release/）
pnpm build:win
```

> 首次运行会看到桌宠悬浮在桌面右下角，系统托盘出现小颖的图标，右键托盘可打开「配置中心」。

---

## 项目结构

```text
xuying-pet/
├── .github/                      # Issue / PR 模板、CI 工作流
├── docs/                         # 设计文档（见下方文档导航）
│   └── assets/                   # 文档配图
├── resources/                    # 应用图标等打包资源
├── scripts/                      # 素材切图、资源包打包等脚本
├── src/
│   ├── main/                     # Electron 主进程
│   │   ├── windows/              #   窗口管理（pet / settings）
│   │   ├── tray/                 #   系统托盘与菜单
│   │   ├── ipc/                  #   IPC 处理器（白名单通道）
│   │   ├── services/             #   数据库、调度器、天气、设置
│   │   └── system/               #   开机自启、键鼠活动监听（BongoCat）
│   ├── preload/                  # 预加载脚本（contextBridge 安全 API）
│   ├── renderer/                 # React 渲染进程
│   │   ├── pet.html              #   桌宠悬浮窗入口
│   │   ├── settings.html         #   配置中心入口
│   │   └── src/
│   │       ├── components/       #   通用组件
│   │       ├── pages/            #   页面（pet / settings / wardrobe / feeding …）
│   │       ├── core/             #   动画引擎、心情引擎、事件总线
│   │       ├── modules/          #   业务模块（喂食、换装、天气、提醒…）
│   │       ├── stores/           #   Zustand 状态
│   │       ├── hooks/            #   自定义 Hooks
│   │       ├── styles/           #   全局样式与设计令牌
│   │       └── assets/           #   渲染进程静态资源
│   └── shared/                   # 主进程与渲染进程共享的类型、常量、事件名、Zod Schema
├── tests/                        # 测试（unit / e2e）
├── CHANGELOG.md
├── LICENSE
└── README.md
```

---

## 文档导航

| 文档                                                                    | 内容                                             |
| ----------------------------------------------------------------------- | ------------------------------------------------ |
| [产品需求 PRD](./docs/PRODUCT_REQUIREMENTS.md)                          | 功能模块、交互细节、验收标准                     |
| [系统架构 ARCHITECTURE](./docs/ARCHITECTURE.md)                         | 进程模型、事件总线、模块边界、IPC 协议           |
| [数据库设计 DATABASE](./docs/DATABASE.md)                               | 表结构、字段说明、初始化脚本规划                 |
| [设计规范 DESIGN_SYSTEM](./docs/DESIGN_SYSTEM.md)                       | 色板、字体、圆角、组件风格                       |
| [素材管线 ASSET_PIPELINE](./docs/ASSET_PIPELINE.md)                     | 动作清单、切图规则、`.petpack` 资源包规范        |
| [素材生成话术 ART_GENERATION_PROMPTS](./docs/ART_GENERATION_PROMPTS.md) | 还缺什么图、生成规格与可直接复制的 AI 绘图提示词 |
| [开发规范 DEVELOPMENT](./docs/DEVELOPMENT.md)                           | 代码规范、提交规范、质量门禁                     |
| [路线图 ROADMAP](./docs/ROADMAP.md)                                     | 版本规划与当前进度                               |

---

## 路线图

- **V1.0 基础桌宠版（v0.1.0 已发布）**：透明桌宠窗口、动画引擎、喂食、换装、心情养成、配置中心、数据备份、Windows 安装包
- **V2.0 智能生活版**：BongoCat 键鼠跟随、天气管家、节日节气、生日纪念日、整点报时与提醒
- **V3.0 开源生态版**：`.petpack` 资源包、主题与服装包、插件接口、更多角色、跨平台探索

详细拆解见 [ROADMAP.md](./docs/ROADMAP.md)。

---

## 自定义角色与资源包

角色素材、动作配置、服装、台词均以数据驱动，其他开发者不需要改源码就能制作自己的桌宠形象。资源包是一个 ZIP 容器：

```text
my-character.petpack
├── manifest.json          # 名称、版本、作者、动作清单、服装列表
├── character/             # 立绘与动作帧
├── animations/            # 动作定义（帧率、循环、优先级）
├── costumes/              # 服装
├── expressions/           # 表情
├── sounds/                # 音效
└── preview.png            # 预览图
```

规范细节见 [ASSET_PIPELINE.md](./docs/ASSET_PIPELINE.md)。

---

## 隐私与安全

- **BongoCat 只识别 W / A / S / D 与鼠标左右键，不记录输入内容**：监听在主进程完成，经 IPC 只向界面转发 `{ type, count, at }` 聚合脉冲（键盘只附带本次按下的 W / A / S / D 用于点亮对应键帽，鼠标点击只附带左键 / 右键，鼠标移动只附带 `dirX / dirY` 方向符号）——其它按键只计数、不识别，不读取字符、大小写或输入法内容，不保存按键历史、鼠标坐标或轨迹，不上传任何数据；默认关闭，首次开启必须阅读并确认隐私说明；开启后托盘菜单与全局快捷键 `Ctrl + Alt + B` 均可立即关闭。
- **纯本地运行**：没有账号系统，没有云端同步。除天气查询（可选、仅在开启后请求公开气象接口）外不发起任何网络请求。
- **不接入 AI**：V1 / V2 所有对话由本地台词库和规则引擎生成，不需要 API Key。
- **钥匙串安全**：如未来扩展云端能力，密钥只存系统凭据库，不写进代码仓库。
- **角色素材版权**：代码以 MIT 许可开源；**角色形象、立绘、配音等素材不随 MIT 许可授权商用**，详情见 [ASSETS_LICENSE](./docs/ASSETS_LICENSE.md)。

---

## 致谢与灵感来源

本项目在**产品创意**上参考了一些优秀的开源项目，在此郑重致谢并划清边界：

| 项目                                                                                                                                           | 参考内容                                     | 边界说明                                                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [BongoCat](https://github.com/ayangweb/BongoCat)（Apache-2.0，灵感源自 [MMmmmoko/Bongo-Cat-Mver](https://github.com/MMmmmoko/Bongo-Cat-Mver)） | 「键鼠活动实时驱动桌宠动作」的玩法与产品形态 | **仅借鉴创意**。本项目的「BongoCat 模式」为 Electron + React 独立实现，**未使用其源码、模型、贴图、字体或商标**，与 BongoCat 项目无任何关联，也未获其背书。功能名中保留 "BongoCat" 仅用于描述这一类键鼠跟随玩法，如原作者认为不妥可随时改名 |
| Neru Desktop Pet 等 Q 版桌宠作品                                                                                                               | 透明悬浮窗 + 轻量交互的桌宠形态              | 仅作为风格与体验参考，未复用任何代码或素材                                                                                                                                                                                                  |

如果你对「BongoCat 模式」感兴趣，欢迎去给原项目点个 Star；本项目在隐私上更进一步：**只识别 W/A/S/D 与鼠标左右键用于亮键，不读取、不记录、不上传任何输入内容**（见下文「隐私与安全」）。

**第三方库致谢**：键鼠活动钩子使用 [uiohook-napi](https://github.com/SnosMe/uiohook-napi)（MIT），其内置的 [libUIOHook](https://github.com/kwhat/libuiohook) 以 LGPL-3.0 许可作为动态链接的预编译原生库使用；我们只订阅事件回调，键盘只在内存里比对是否为 W / A / S / D、鼠标点击只区分左键 / 右键（其它按键只计数），鼠标移动只在内存里比较相邻两次位置得到一个方向符号，不保存字符、按键历史、坐标或轨迹。农历与二十四节气使用 [lunar-javascript](https://github.com/6tail/lunar-javascript)（MIT）。

---

## 贡献指南

欢迎 issue、PR、以及制作你自己的 `.petpack` 角色包！

1. Fork 本仓库
2. 新建分支：`feat/your-feature` 或 `fix/your-bug`
3. 遵循 [开发规范](./docs/DEVELOPMENT.md)，提交信息使用 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)
4. 确保 `pnpm lint && pnpm typecheck && pnpm test` 通过
5. 提交 Pull Request

提交前请阅读 [CONTRIBUTING.md](./CONTRIBUTING.md)。

---

## License

代码基于 [MIT License](./LICENSE) 开源。角色素材与第三方资源另有说明，见 [docs/ASSETS_LICENSE.md](./docs/ASSETS_LICENSE.md)。

---

<div align="center">

### 如果小颖陪到了你，欢迎点个 ⭐ Star，或者请她喝杯奶茶

<img src="./docs/assets/reward-code.png" width="240" alt="赞赏码：编码不易，请我喝杯咖啡吧" />

</div>
