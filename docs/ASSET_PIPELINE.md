# 素材管线与资源包规范（ASSET_PIPELINE）

> 回答一个问题：**一张（或一组）角色图，怎么变成桌宠里能用的动作和服装？**

---

## 1. 现状与结论

当前素材目录（`D://Desktop//UI素材//徐颖桌宠`）包含：

- `桌宠动态效果制作方法 (n).png`（40 张，1536×1536 白底单姿态图）：**小颖的高清单图素材**，覆盖 6 套服装（日常 / 女仆 / 碎花裙 / 夏日黄裙 / 运动 / 校园百褶裙）的 2~8 个姿态；已由 `scripts/slice-poses.py` 自动去白底、擦右下角水印、裁边，统一输出为 512×512 透明画布到 `actions/<action>/<costume>.png` 与 `costumes/<costume>/001.png`；
- `弹吉他动作.png`（2126×740，6 帧横排、棋盘底）：切片后作为 `music` 动作的 6 帧序列（`actions/music/001..006.png`，fps 6 循环）；
- `b5561057-…png`（1254×1254 网格合图）：旧版 4×6 姿态合图，当前仅用来补「运动」服装的正面站姿（`actions/idle/sporty.png`），`scripts/slice-character.py` 保留作为合图切分工具；
- `d227f1cc-…png`（1536×1024）：图标设计稿 → `scripts/slice-icons.py` → 桌面图标 `resources/icon.ico`/`icon.png` 与 6 个托盘状态图标 `resources/tray/tray-*.png`；
- `键盘鼠标示例图.png`、`1bff0cd9-…`/`3fcf9279-…` 等合图：BongoCat 模式与换装 / 节日服装的 UI 参考，不是小颖本人，不作为程序素材；
- 25 个八格 / 九格 GIF（384~443 px 宽）：每帧是**不同姿态的轮播展示**，分辨率低，仅作风格参考，不能当连续序列帧。

**结论**：现有素材除吉他外都是单张姿态，没有连续动作帧。因此动画引擎采用 **姿态 + 程序化动效 + 随机小动作** 的组合：

| 模式                    | 适用                        | 说明                                                                  |
| ----------------------- | --------------------------- | --------------------------------------------------------------------- |
| `frames` 序列帧         | 多帧连续动作（吉他 6 帧）   | `frames[]` 按 `fps` 轮播，`loop` 可配                                 |
| `perCostume` 按服装姿态 | 各动作的专属姿态            | `actions/<action>/<costume>.png`，缺失时回退当前服装立绘              |
| 程序化动效              | 无专属姿态的动作 / 键鼠跟随 | 单张立绘 + CSS 动效（呼吸、弹跳、摇摆、抖动、点头、漂浮、敲击、伸展） |

待机时由 `use-pet-idle-behavior` 每 16~38 秒随机做一个小动作（坐 / 探头 / 伸懒腰 / 招手 / 开心 / 惊讶），心情变化时由 `use-mood-reaction` 做委屈 / 生气 / 开心反馈，避免「像贴纸」。

此外，`scripts/gen_hitmasks.py`（已接入 `slice-poses.py` 末尾自动执行）会为 `actions/` 与 `costumes/` 下每张立绘生成 40 × 40 的轮廓点击蒙版并写入 `hitmasks.json`（`{ grid, masks: { 相对路径: hex 位图 } }`），供桌宠窗口判断指针是否落在角色轮廓上、实现轮廓外点击穿透；新增或替换立绘后务必重新生成。

**还缺什么、需要生成什么**：见 [ART_GENERATION_PROMPTS.md](./ART_GENERATION_PROMPTS.md)（含生成规格与可复制提示词）。

## 2. 动作资源规范

### 2.1 目录结构

```text
src/renderer/src/assets/characters/<character-id>/
├── manifest.json                # 角色清单（名称、版本、作者、动作表、服装表）
├── actions/
│   ├── idle/
│   │   ├── 001.png
│   │   └── 002.png
│   ├── happy/
│   │   └── 001.png
│   ├── drink/
│   └── guitar/
│       ├── 001.png … 006.png
└── costumes/
    ├── daily/001.png            # 每个服装只需一张立绘（或自己的动作子集）
    ├── spring-sakura/001.png
    └── ...
```

- 文件名规则：动作目录下 `001.png`、`002.png`… 三位数字，按播放顺序命名；单帧动作也保留 `001.png`。
- 动作与服装名：小写 kebab-case，与 `src/shared/constants` 中的枚举一致。
- 图片：PNG，透明底，单帧统一画布尺寸（如 512×512），角色脚底对齐画布底部中心。

### 2.2 动作定义（`manifest.json` 片段）

```json
{
  "id": "xuying",
  "name": "小颖",
  "version": "1.0.0",
  "actions": {
    "idle": { "mode": "procedural", "effect": "breathe", "durationMs": 3200, "loop": true },
    "click": {
      "mode": "procedural",
      "effect": "bounce",
      "durationMs": 700,
      "loop": false,
      "priority": 6
    },
    "drag": {
      "mode": "procedural",
      "effect": "sway",
      "durationMs": 900,
      "loop": true,
      "priority": 7
    },
    "happy": {
      "frames": ["happy/001.png"],
      "fps": 1,
      "loop": true,
      "priority": 3,
      "effect": "bounce"
    },
    "drink": {
      "frames": ["drink/001.png"],
      "fps": 2,
      "loop": false,
      "priority": 6,
      "durationMs": 2600,
      "effect": "nod"
    },
    "guitar": {
      "frames": ["guitar/001.png", "…", "guitar/006.png"],
      "fps": 6,
      "loop": true,
      "priority": 4
    }
  },
  "costumes": {
    "daily": { "name": "日常", "image": "costumes/daily/001.png" },
    "spring-sakura": { "name": "春·樱花", "image": "costumes/spring-sakura/001.png" }
  }
}
```

字段说明：

| 字段            | 必填        | 说明                                                               |
| --------------- | ----------- | ------------------------------------------------------------------ |
| `mode`          | 否          | `sprite` / `procedural`，缺省时按有无 `frames` 推断                |
| `frames`        | sprite 必填 | 相对 `actions/` 的图片路径数组                                     |
| `fps`           | 否          | 默认 8                                                             |
| `loop`          | 否          | 默认 `false`（`idle` 等常驻动作默认 `true`）                       |
| `priority`      | 否          | 0~9，越高越优先（见 PRD 动作优先级表）                             |
| `durationMs`    | 否          | 一次性动作时长 / 程序化动效周期                                    |
| `effect`        | 否          | 程序化动效：`breathe` `bounce` `sway` `shake` `float` `nod` `none` |
| `interruptible` | 否          | 是否允许被低优先级动作打断，默认 `false`                           |

---

## 3. 切图管线（scripts/）

> 实施于 M2 素材处理步骤；脚本以 Node（sharp）实现，可重复执行。

```text
scripts/
├── slice-poses.py           # 单姿态图 + 吉他序列 -> actions/<action>/<costume>.png + manifest（当前主用）
├── slice-character.py       # 网格合图 -> 动作帧 / 服装立绘（旧管线，保留）
├── slice-icons.py           # 图标设计稿 -> 应用图标 / 托盘状态图标
└── pack-petpack.ts          # 打包为 .petpack（V3.0）
```

处理流程（已落地于 `slice-character.py`）：

1. **识别网格**：按 alpha 投影自动检测每行的 6 个角色列区间（不依赖固定等分，容忍轻微错位）；
2. **去背 / 清噪点**：将 alpha < 48 的半透明边缘噪点置零（合图自带低透明度杂边）；
3. **修边**：按 alpha 裁剪到内容包围盒，居中贴回正方形透明画布；
4. **人工校验**：输出 `preview.png` 拼接图供肉眼检查；
5. **登记**：按 `ROW_SPECS`（行 → 服装、列 → 动作）重命名为 `actions/<action>/001.png`、`costumes/<costume>/001.png`，并写入 `manifest.json`。

> 若自动抠图质量不达标的个别帧，允许手工替换同名文件重新执行后续步骤。

---

## 4. 资源包格式 `.petpack`（V3.0）

`.petpack` 是一个 ZIP 容器（后缀改名），解压后结构：

```text
my-character.petpack
├── manifest.json          # 必填：id / name / version / author / actions / costumes
├── character/             # 角色立绘与素材（manifest 中路径相对于包根）
├── animations/            # 动作定义（可拆分文件，manifest 引用）
├── costumes/              # 服装
├── expressions/           # 表情变体
├── sounds/                # 可选音效
└── preview.png            # 必填：预览图（≥ 256×256）
```

示例 `manifest.json`：

```json
{
  "schemaVersion": 1,
  "id": "xuying",
  "name": "小颖",
  "version": "1.0.0",
  "author": "zcs44944",
  "description": "一个会陪你上班的 Q 版桌宠",
  "preview": "preview.png",
  "actions": { "...": "同 2.2" },
  "costumes": { "...": "同 2.2" }
}
```

校验规则（Zod）：`schemaVersion === 1`、`id` 为 `^[a-z0-9-]{2,32}$`、`name` 长度 1~24、`actions` 至少包含 `idle`、所有引用路径不得越出包根（禁止 `..` 绝对路径）、单包解压后 ≤ 200MB。

导入流程：选择 `.petpack` → 解压到 `userData/packs/<id>/` → Zod 校验 manifest → 校验图片存在 → 写入 `asset_manifest` → 切换角色。

---

## 5. 素材来源与版权

- 默认角色「小颖」素材为项目作者提供，版权归作者，使用边界见 [ASSETS_LICENSE.md](./ASSETS_LICENSE.md)。
- 第三方角色包由制作者自负版权责任；仓库只提供规范与校验，不分发未授权素材。
- README 的演示 GIF 使用本仓库默认角色素材录制。

## 服装总表与喂食道具

- `scripts/slice-costumes.py`：从素材目录的服装总表（5 列 × 4 行白底贴纸图）切出服装立绘到
  `costumes/<id>/001.png`。相邻格子的越界碎块（头发 / 鞋子 / 道具边角）按总表坐标记录在
  `ERASE_RECTS` 里逐格擦除；新格子接入时在 `SHEET_CELLS` 加映射、在 `slice-poses.py` 的
  `COSTUME_META` 补名称 / 分类 / 季节 / 排序，并加一条数据库迁移。
- `scripts/slice-food.py`：从 `.tmp/food-sheet.png`（4 列 × 2 行）与 `.tmp/drink-sheet.png`
  （3 列 × 2 行）两张生成贴纸总表切出 8 种食物 + 6 种饮品到 `items/<food|drink>/<id>.png`
  （160 画布、居中），顺序数组按列优先排列；喂食时由 `use-feed-item` 在小颖手边展示。

## 标准动作帧（换装只换衣服）

- **架构**：以日常白 T 牛仔裤为标准体型，动作设计一次（被提拉 4 帧 / 走路 4 帧 / 吃 4 帧 /
  喝 4 帧 / 表情单帧），所有换装共用同一套动作姿势；其他服装接入时用其立绘做参考图、
  按**相同姿势描述**重新生成贴纸表，输出到 `actions/<动作>/<服装>/NNN.png` 即可，
  引擎按 `perCostumeFrames` / `perCostumeFrameCount`（manifest）自动识别播放。
- `scripts/slice-standard-frames.py`：从 `D:/Desktop/UI素材/徐颖桌宠/标准动作帧/` 的
  6 张贴纸总表（被提拉 / 走路 / 吃东西 / 喝东西 / 表情动作 / 微动作）切出序列帧与表情单帧。
  **尺寸归一化**：以 `actions/idle/daily.png` 的内容包围盒为基准——所有帧统一缩放到与立绘
  相同的内容高度、底边同基线；held 按内容宽度对齐（拎头发的手只增加高度不增加宽度），
  超出画布顶部的手用负坐标粘贴自然裁掉；序列帧在动作内共享同一缩放系数（帧间不跳动）。
  运行顺序：先 `slice-poses.py`（重建平铺姿态 + manifest，只清理经典服装展示目录的多余文件），
  再 `slice-standard-frames.py`（覆盖 daily 的表情平铺图、写入微动作与序列帧目录）。
- 引擎解析优先级：服装帧目录 → 全局 `frames`（吉他）→ 服装专属姿态 → 服装立绘。
