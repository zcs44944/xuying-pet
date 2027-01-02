# 更新日志（CHANGELOG）

本项目的所有重要变更都记录在此文件。

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### Added

- **标准动作帧架构：换装只换衣服，动作全部共享（M16.12）**
  - **架构调整**：以日常白 T 牛仔裤为标准体型，一次性设计全套互动动作帧——被提拉（4 帧悬挂摆荡，含拎头发的小手）、走路（4 帧正面 cycle）、吃（4 帧捧碗吃）、喝（4 帧捧杯喝）、表情单帧（诧异捂脸 / 开心跳 / 撒娇比心 / 抱臂嘟嘴）；所有换装共用这套动作设计，后续其他服装只需按同样姿势重绘衣物帧（新增 `scripts/slice-standard-frames.py`，序列帧输出到 `actions/<动作>/<服装>/NNN.png`，同动作内共享缩放 + 底部居中锚点避免帧间跳动）；
  - **引擎支持按服装序列帧**：`ActionDefinition` 新增 `perCostumeFrames` / `perCostumeFrameCount`，解析优先级为 服装帧目录 → 全局 frames → 服装专属姿态 → 服装立绘；新增 `hasPerCostumeSequence()` 供界面判断是否叠加程序化动效；
  - **按住不松手播放真帧**：按住小颖时播放 `held` 4 帧序列（日常服），其他服装仍用 CSS 悬挂摆荡；松手回到基态；待机随机小动作加入走路 / 撒娇，单击反应加入撒娇比心；
  - **吃 / 喝接入序列帧**：喂食时食物 / 饮品道具照旧在手边亮相，日常服同时播放捧碗吃 / 捧杯喝的 4 帧序列（`eat` / `drink` fps 5、时长 2.8s）；
  - 素材：5 张标准动作帧总表已归档到 `D:/Desktop/UI素材/徐颖桌宠/标准动作帧/`（被提拉 / 走路 / 吃东西 / 喝东西 / 表情动作），轮廓蒙版同步重生成（78 张）；单测增至 228 个。

### Added

- **服装扩到 18 套 + 换装幕布 + 拎起摆荡 + 喂食道具亮相（M16.11）**
  - **服装 6 → 18 套**：新增 `scripts/slice-costumes.py`，从素材库服装总表（5 列 × 4 行白底贴纸图）按列条带切分 12 套新立绘（水手服 / 鲸鱼抱抱 / 蓝色吊带裙 / 黑色小礼裙 / 兔兔睡衣 / 猫咪睡衣 / 卫衣耳机 / 冬日暖装 / 浴衣 / 向日葵裙 / 猫耳娘 / 应援少女）；相邻格子越界的碎块按总表坐标逐格擦除；数据库迁移 v5 注册新服装，`SEASON_PREFERENCE` 同步更新；
  - **换装小幕布转场**：换装时先放下粉紫丝绒小幕布（波浪帘头），幕布合上后在幕后完成立绘切换，再拉开并撒一颗星星（新增 `costume:changing` / `costume:changed` 两段事件，切绘延迟 360ms 保证发生在幕后）；
  - **拎起摆荡**：按住小颖不松手时会惊讶一下并像被拎起来一样以头顶为轴轻轻摆荡，松手恢复；
  - **喂食道具亮相**：用图像生成制作 8 种食物 + 6 种饮品的贴纸素材（`scripts/slice-food.py` 切分），喂食时对应食物 / 饮品在小颖手边飘入入镜、轻轻晃动，被拒绝时亮出后摆摆手弹开；
  - **单击冒爱心**：单击小颖时在点击处冒出三颗随机小爱心（约 1 秒淡出）；
  - 服装轮廓蒙版同步重生成（59 张）；单测 225 个保持通过。

### Changed

- **配置中心可爱化 + 去掉喂养设置（M16.10）**
  - 独立窗口（配置中心 / 换装间）改为**透明圆角外壳**：四周 22px 圆角 + 淡紫描边，最大化时自动切换为直角铺满；标题栏右侧新增**最小化 / 最大化（还原）/ 关闭**三个圆形可爱按钮（新增 `windowControls` IPC：minimize / toggleMaximize / isMaximized / onMaximizedChange）；滚动条统一改为粉紫渐变细胶囊样式；
  - 侧边栏重做：每组图标改为**自绘马卡龙 SVG 小图标**（齿轮 / 魔法棒 / 小裙子 / 爱心 / 键盘 / 太阳云 / 灯笼 / 闹钟 / 蛋糕 / 数据库 / 气泡 i），每项圆形渐变底色 + 胶囊选中态 + 右侧小圆点；不再使用 emoji（修复 Windows 10 缺少 🪟 等新字形显示为空方框的问题）；页面标题图标同步替换；
  - 卡片更圆润（22px 圆角 + 标题小圆点装饰）、保存按钮改为粉紫渐变胶囊、开关增加柔光圈；
  - **移除「喂养设置」页面**（饱腹阈值不再提供配置界面）：投喂的设计初心是看她吃东西的动作、不做饥饿压力玩法，桌宠右键菜单投喂与吃喝动画 / 台词保持不变；
  - 单测 225 个保持通过。

### Added

- **可自定义显示的键帽、去掉键盘底座（M16.9）**
  - 桌面键盘不再画键盘底座 / 外框，只保留独立键帽（带底部厚度阴影，直接悬浮显示）；
  - 键帽按实体键盘位置错位排列：上排 Q W E R、下排 A S D F 向右错开半格；只显示部分键时也保持各自在键盘上的相对位置（例如默认 W A S D 仍是 W 在上、A S D 在下排）；
  - 设置 → BongoCat 新增「显示的按键」：可在 Q / W / E / R / A / S / D / F 中自由勾选要显示的键（默认 4 个 W A S D，至少保留 1 个、最多 8 个）；`BongoCatSettings` 新增 `keys` 字段（配置导出 / 导入、旧配置与默认值自动回退为 W A S D），主进程按键白名单扩展到 Q / W / E / R / A / S / D / F，只点亮当前显示的键帽；
  - 隐私说明、README 与架构 / 需求 / 设计文档同步更新；单测增至 225 个。

- **拖动不漂移、快捷菜单跟手、鼠标中键与滚轮（M16.8）**
  - **修复长按左键拖动时桌宠一路往右下角跑**：两个根因叠加——① Electron 在 Windows 高 DPI（如 125%）下每调用一次 `win.setPosition` 都会因 DIP 取整把窗口宽高各放大 1px 左右，逐帧拖动会让窗口越拖越大，右下角锚定的角色和右上角菜单看起来越跑越远（已用最小复现脚本确认）；现改为创建时记录固定宽高，所有移动统一用固定尺寸的 `win.setBounds`，拖动全程窗口保持 384×466 不变；② 渲染层用 `event.screenX` 累加位移在窗口移动后会产生正反馈，且拖动阈值之后才开始记录偏移会「吃掉」起步位移；现改为左键按下瞬间由主进程 `pet-window:drag-arm` 记录系统光标相对窗口的偏移，超过阈值后 `pet-window:drag-start` 按「系统光标坐标 − 偏移」每帧定位窗口（约 60fps），松手 `pet-window:drag-end` 裁剪 / 贴边 / 持久化；按下未移动或指针被取消时 `pet-window:drag-cancel` 清理会话。实测光标移动 (-111, -60) 窗口严格同步 (-111, -60)，按住不动期间位置零漂移；
  - **快捷菜单改为在右键 / 双击点击的小颖身体位置弹出**（此前固定在窗口右上角，离角色很远）：记录 `contextmenu` / 双击落点坐标，按菜单实际尺寸水平居中于落点、向上贴着落点弹出，并夹在窗口边缘内（8px 留白）；
  - **鼠标中键与滚轮支持**：鼠标道具改为左 / 中 / 右三键并排（中键为青色滚轮），点击中键亮起中键；新增 `mouse-wheel` 输入活动（`InputMonitor` 监听 uiohook `wheel`，只统计滚动次数、不读取方向与幅度，100ms 节流 + 尾部补发），滚动滚轮时中键**保持常亮**并在滚轮下方显示跳动小箭头，停止滚动约 0.48 秒后熄灭；隐私说明与全部文档同步更新（单测累计 222 个）。

- **键鼠亮键与真实按键一一对应（M16.7）**
  - BongoCat 键盘道具由 30 键改为只保留 **W / A / S / D** 四个键（W 上、A S D 下排），移除了随机选键逻辑；主进程按 libuiohook 按键码白名单（W=17、A=30、S=31、D=32）识别具体按下的键并随聚合脉冲下发 `keys`，按下哪个键就只点亮哪个键，同时按多个键则同时亮起；小颖也会朝对应按键方向轻点；
  - 鼠标道具明确分成左右两键（标有 L / R），移除「任何点击都亮左键」的逻辑：主进程按鼠标键编码区分左键（1）/ 右键（2）并下发 `buttons`，点左键亮左键（粉色）、点右键亮右键（紫色），中键 / 侧键只计数不点亮；爱心仍在点击时冒出；
  - `InputMonitor` 新增节流窗口尾部补发：键盘与鼠标点击在 120ms / 80ms 窗口结束时补发一次待发事件，保证单次按键（即使落在节流窗口内）也能及时点亮，不再等下一次输入；`stop()` 会清理补发定时器；
  - 隐私说明同步调整：只识别 W/A/S/D 与鼠标左/右键用于当次亮键，其它按键只计数不识别，不读取字符、不保存按键历史；README、架构、需求、设计规范与单元测试同步更新（累计 221 个）。

- **桌宠缩放 / 轮廓穿透 / BongoCat 键鼠跟随重做（M16.6）**
  - **修复拖动「桌宠大小」滑块时桌宠与窗口抖动、设置窗口被一起缩放**：移除 `webContents.setZoomFactor`（Chromium 的页面缩放按同源共享，开发模式设置窗与桌宠窗同源，会被一起缩放）与逐帧窗口 `setBounds` resize；桌宠窗口改为固定尺寸，缩放完全在渲染层用 CSS `transform: scale()` 以右下角为锚点完成（新增 `pet-window:appearance` 推送，`pet-window:get-state` 返回 `appearance`，不透明度继续用 `setOpacity`）；缩放时窗口位置不再变化，气泡不随缩放、始终贴在头顶；
  - **修复桌宠上方 / 四周透明区域吞点击**：新增轮廓级点击穿透——`scripts/gen_hitmasks.py` 为 47 张立绘离线生成 40×40 轮廓蒙版 `hitmasks.json`（接入 `slice-poses.py` 管线），新增 `pet-window:set-mouse-through`；渲染层按 `data-pet-hit` 与 alpha 蒙版判断指针是否在小颖轮廓 / 气泡 / 菜单 / 键鼠道具上，其余区域用 `setIgnoreMouseEvents(true, { forward: true })` 穿透到桌面，指针移出窗口自动恢复穿透；
  - **BongoCat 模式不再整张立绘抖动**：新增 `BongoDesk` 键鼠桌面道具（30 键马卡龙键盘 + 小鼠标，随桌宠一起缩放），键盘敲击时左右手交替按下对应半区键帽（快速连打一次多键并出现敲击线），鼠标滑动时小鼠标与小颖一起朝滑动方向平移 / 倾斜，鼠标点击时左键按下并冒出爱心，小颖跟随轻敲 / 按压（Web Animations API）；关闭开关或停止输入后收起道具与姿态；
  - 输入脉冲新增鼠标移动的粗粒度方向 `dirX / dirY`（±1，仅符号，取聚合窗口内最近一次非零位移），`InputMonitor` 只在内存里比较相邻位置求方向，不保存、不传递坐标或轨迹；隐私说明、README 与架构文档同步更新；
  - 修复「重置窗口位置」后渲染层拖动基准不同步（`resetPetWindowPosition` 统一广播 `pet-window:moved`）。

### Changed

- **桌宠生动化 & 素材补全（M17）**
  - 新素材管线 `scripts/slice-poses.py`：从素材库 40 张单姿态图 + 吉他 6 帧序列图自动去白底 / 擦水印 / 裁边，生成 **6 套服装 × 2~8 个专属姿态**（日常 / 女仆 / 碎花裙 / 夏日黄裙 / 运动 / 校园百褶裙，共 35 张 512px 透明立绘）+ 吉他 6 帧序列帧；`AnimationEngine` 支持「动作 × 服装」专属立绘（`perCostume`，缺失回退当前服装立绘）与多帧序列轮播（同动作切帧不重放 CSS 动效）；
  - 迁移 v4 新增「夏日黄裙」「校园百褶裙」两套服装（服装总数 6 套），季节推荐同步更新；
  - 待机随机小动作（16~38 秒随机坐下 / 探头 / 伸懒腰 / 招手 / 开心 / 惊讶，夜间更安静）、心情情绪反馈（变委屈 / 生气 / 开心时做对应动作并说话）、`drink` 复用端盘姿态；
  - 桌宠气泡改为**紧贴角色头顶**（带小尾巴），移除左下角三个数值状态胶囊；缩放 / 不透明度滑块拖动即实时生效（新增 `settings:preview-appearance`，松手 400ms 自动保存），缩放后窗口位置变化会广播到渲染进程保持拖动准确；
  - 换装间重做：**点一下服装立刻换上**（移除试穿 + 「就穿这套」二次确认），右侧只展示当前穿着；角色形象页改为衣柜网格（显示「共 N 套服装」，点击即换、可收藏）；配置中心视觉重做（左侧分组导航、放大字号与控件、标题栏只留中间拖拽区并修复关闭按钮偶发点不动）；三个窗口均使用自定义应用图标；
  - 按需求**移除 AI 设置与音频设置页**，移除快捷菜单「音乐」入口、随机事件「想听歌」及 BongoCat 之外的音乐动作触发（`music` 吉他动作保留为可被台词/资源包调用的动作）；
  - 新增 `docs/ART_GENERATION_PROMPTS.md`：素材缺口清单、生成规格与可直接复制的 AI 绘图提示词（待机眨眼 / 走路 / 吃喝 / 睡觉 / 敲键盘序列帧，新服装等）。

### Added

- V2.0 生活助手（M12–M16）：**天气管家**（`WeatherService` 基于 Open-Meteo 地理编码 + 预报接口，无需 API Key；快照缓存 30 分钟并落 `weather_cache` 表，失败保留旧缓存；`evaluateWeatherAlerts` 纯函数覆盖降雨 / 降雪 / 偏冷 / 高温 / 温差 / 大风；天气设置页支持城市搜索、实时天气展示、开关与四类提醒）；**节日与节气**（`lunar-javascript` 计算公历 / 农历节日与二十四节气；`FestivalService` 支持 45 天内列表与 `festival_copy` 自定义文案逐条覆盖；设置页可改文案 / 恢复默认 / 开关提醒）；**生日与纪念日**（迁移 v3 新增 `birthdays`、`festival_copy`、`reminders`、`weather_cache` 四表；`BirthdayService` 校验并保存记录、计算即将到来与提前提醒；设置页预设桌宠 / 主人生日 + 自定义纪念日增删、提前 1~14 天提醒、60 天内列表）；**提醒调度**（`ReminderScheduler` 每 30 秒统一轮询：整点报时、久坐、睡觉、自定义每日日程、节日、生日、天气、随机事件；跨午夜勿扰时段统一静默；同类提醒按日期 / 小时 / 间隔窗口去重；`ReminderService` + 设置页，自定义日程最多 20 条）；**随机事件与主动台词**（`RandomEventService` + `random-events` 领域：每天按日期确定性抽取 1~2 个小愿望，到点主动发布，喂食 / 听歌 / 换装 / 聊天命中后奖励心情并落 `pet_events`；`pet-tuning` 新增吐槽强度 `teaseLevel` 温和 / 正常 / 毒舌，喂食吃不下与连续投喂台词分档；桌宠窗口新增 `use-reminders` 气泡与伴随动作，`sayText` 直接展示提醒文本）；新增 51 个单元测试（累计 208 个）。

- M11 BongoCat 键鼠跟随：主进程 `InputMonitor`（基于 uiohook-napi 预编译原生库）只统计键鼠活动并按类型节流聚合，经 IPC 仅转发 `{ type, count, at }` 脉冲，不读取 / 不保存按键内容与鼠标坐标；`BongoCatController` 负责设置持久化（默认关闭）、隐私确认（未确认不可开启）、全局快捷键 `Ctrl+Alt+B` 一键开关、托盘菜单勾选开关与状态广播；`BongoCatSettings` 支持总开关、键盘跟随、鼠标跟随、灵敏度（低 / 标准 / 高）；动画引擎支持无专属帧的动作（沿用当前服装立绘 + 程序化特效），新增 `keyboard` / `keyboard_fast` / `mouse_move` / `mouse_click` / `stretch` 动作与 `type` / `type-fast` / `lean` / `stretch` 特效，停止输入约 0.9 秒回到待机，连续专注 45 分钟提醒休息；配置导出 / 导入包含 BongoCat 设置；配置中心「BongoCat」页真实可用（隐私说明、开关、灵敏度、快速关闭）；新增 27 个单元测试（累计 157 个）。

## [0.1.0] - 2026-12-31

### Added

- M10 打包发布：`electron-builder.yml`（Windows x64 NSIS 安装包 `XuyingPet-Setup-<version>.exe` + 免安装便携版 `XuyingPet-Portable-<version>.zip`，应用图标 `resources/icon.ico`，`asarUnpack` 解包 `sql.js` 以便读取 wasm，`extraResources` 复制托盘图标）；`.github/workflows/build.yml`（push / PR 执行 lint、typecheck、单测并构建安装包，推送 `v*` 标签自动创建 GitHub Release 上传安装包与便携版）；版本号定为 `0.1.0`。

- M9 数据管理：`DataService` 实现备份（导出整库字节写入 `userData/backups/xuying-pet-YYYYMMDD-HHmmss.db`，最多保留 7 份，启动时最近 24 小时无备份则自动备份）、恢复（备份文件名白名单 + SQLite 文件头与版本校验，`AppDatabase.replaceWith` 整库热替换并落盘，失败时保持原数据不变）、配置导出 / 导入（Zod 校验，覆盖基础设置、外观、心情喂养参数、服装收藏与当前服装，不含养成数值）；新增 IPC `data:get-overview/create-backup/restore-backup/export-config/import-config`（导出 / 导入走系统文件对话框）；配置中心「数据管理」页真实可用（本地数据概览、立即备份、备份列表与二次确认恢复、导出 / 导入配置）；新增 12 个单元测试（累计 130 个）。

- M8 配置中心：`SettingsService` 读写基础（桌宠名称 / 主人称呼 / 开机启动）、外观（缩放 / 不透明度）、心情喂养参数（衰减档位 slow/normal/fast、饱腹阈值 80~95），新增 IPC `settings:open/close/get/save-basic/save-appearance/save-pet-tuning`、`pet-window:reset-position`、`app:open-external`；主进程按外观设置调整桌宠窗口尺寸、页面缩放（zoomFactor）与不透明度并即时生效，启动时自动恢复；状态引擎支持衰减倍率与自定义饱腹阈值；台词里的 `{owner}` 改读已保存的主人称呼，配置修改后广播到桌宠窗口即时刷新；新增独立「配置中心」窗口（自绘标题栏 + 侧边导航 + 右侧内容，6 个页面真实可用，8 个未开放页面展示计划说明并标注 soon），快捷菜单「设置」与托盘菜单「配置中心…」均可打开；新增 8 个单元测试（累计 118 个）。

- M7 换装系统：迁移 v2 新增 `pet_costumes`（服装定义、分类 / 季节、解锁、收藏、穿着次数与最近穿着时间，默认写入日常 / 女仆 / 碎花裙 / 运动 4 套）；`src/shared/domain/costume.ts` 季节判断、本季推荐、随机换装规则；主进程 `CostumeService`（衣柜快照 / 穿上持久化 / 收藏切换 / 随机换装）；新增 IPC `wardrobe:open` / `wardrobe:close` / `costume:get-wardrobe` / `costume:equip` / `costume:toggle-favorite` / `costume:random`，换装后主进程向桌宠窗口广播 `costume:changed` 实时换立绘；新增独立「换装间」窗口（自绘标题栏、服装网格试穿预览、详情面板、收藏、随机换装、本季推荐标识、穿着统计），快捷菜单「换装」与托盘菜单「换装间…」均可打开；新增 30 个单元测试（累计 110 个）。

- M6 喂养互动 + 心情养成：`src/shared/data/feed-items.ts` 食物库（6 饮品 + 8 食物，含最爱标记）；`src/shared/domain/status-engine.ts` 状态引擎（心情五区间、按小时昼夜衰减 / 夜间精力恢复 / 饥饿与疲惫加成、24 小时离线封顶、饱腹 ≥ 90 拒绝投喂、心情低落投喂最爱额外加成、连续 3 次打趣）；主进程 `PetService` + `AppDatabase`（sql.js WASM SQLite，迁移 v1：`pet_profile` / `pet_status` / `pet_inventory` / `pet_events` / `user_settings`，原子落盘）；新增 IPC `pet:get-snapshot` / `pet:feed` / `pet:interact` / `pet:set-costume`；快捷菜单「喂食 / 饮料」可用，吃喝动作 + 场景台词 + 左下角状态胶囊，服装选择持久化；新增 53 个单元测试（累计 80 个）。

- M5 桌宠交互：快捷交互菜单（右键 / 双击打开，换装 4 套 + 听歌 + 聊天可用，未实现项显式标注 soon 并给出提示台词）、本地台词库（问候 / 点击 / 拖动 / 换装 / 音乐 / 聊天 / 菜单未开放，支持 `{owner}` 变量）、Zustand 气泡状态与自动隐藏、托盘图标随动作联动（happy / angry / sad / sleep）、Ctrl 双击防抖与点击随机反应；新增 6 个台词单测（累计 27 个）。
- M3 角色素材管线：`scripts/slice-character.py` 将动作合图切分为 4 套服装（日常 / 女仆 / 碎花裙 / 运动）与 14 个动作（idle、sit、peek、sad、wave、happy、music、gift、hug、angry、sleep、eat、drink、surprised），生成 `manifest.json`（Zod 校验）与 `preview.png`；`scripts/slice-icons.py` 切出应用图标与 6 状态托盘图标。
- M4 动画引擎：`EventBus` 类型安全事件总线、`AnimationEngine` 动作状态机（优先级、一次性动作自动回退 idle、同动作防抖 / restart、换装即时生效）、`usePetAnimation` Hook、程序化动效（breathe/bounce/sway/shake/nod/float）、点击随机反应，桌宠窗口改为展示真实小颖立绘；新增 14 个单元测试（累计 21 个）。
- M2 桌宠透明悬浮窗口：无边框透明置顶窗口、自定义拖动（区分点击）、位置记忆与多显示器工作区约束、贴边吸附、系统托盘（显示/隐藏/置顶/退出）、单实例锁、轨迹图标资源。
- 项目文档基线：README、产品需求、系统架构、数据库设计、设计规范、素材管线、开发规范、路线图。
- 赞赏码与开源协议说明。
- M1 工程脚手架：electron-vite 6 + React 19 + TypeScript 5.9 + Tailwind CSS 4、ESLint Flat Config、Prettier、Vitest、主进程/预加载/渲染进程基础骨架与 IPC 示例。

[Unreleased]: https://github.com/zcs44944/xuying-pet/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/zcs44944/xuying-pet/releases/tag/v0.1.0
