# 素材管线与资源包规范（ASSET_PIPELINE）

> 回答一个问题：**一张（或一组）角色图，怎么变成桌宠里能用的动作和服装？**

---

## 1. 现状与结论

当前提供的角色素材为若干张 **AI 辅助生成的合图（网格图 / 雪碧图）**，包括：

- 白底网格图（每张约 20 个姿态，5 列 × 4 行）：适合"抠图 → 切格 → 单帧立绘"；
- 带透明 / 杂边的合图（有红紫色边缘噪点）：需要清边；
- 一张 6 帧的弹吉他连续序列帧（`c42b715b…png`）；
- 若干场景 / UI 参考图（含交互菜单、天气卡片、换装预览等界面元素）。

**结论**：素材本身不能直接逐帧播放，必须经过"切图 + 去背 + 命名"的管线处理。因此动画采用**双模式**：

| 模式                    | 适用                                     | 说明                                                          |
| ----------------------- | ---------------------------------------- | ------------------------------------------------------------- |
| `sprite` 序列帧         | 有真正多帧动作（如弹吉他）               | `frames[]` → 轮播，`fps` / `loop` 可配                        |
| `procedural` 程序化动效 | 只有单张立绘的动作（如待机、点击、开心） | 单张图 + CSS 动效（呼吸、弹跳、摇摆、抖动、漂浮、点头、旋转） |

两种模式由 `AnimationEngine` 透明切换；缺失序列帧时自动降级为程序化动效，**任何单张 Q 版立绘都能立刻"活"起来**。

---

## 2. 动作资源规范

### 2.1 目录结构

```text
assets/characters/<character-id>/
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
├── slice-grid.ts            # 把网格合图切成单帧（按行列/固定尺寸）
├── remove-background.ts     # 白底 / 杂边去除（阈值 + 边缘羽化）
├── build-character.ts       # 产出 actions/ 与 manifest.json
└── pack-petpack.ts          # 打包为 .petpack
```

处理流程：

1. **识别网格**：读取图片尺寸，按等分网格（列 × 行）切格；
2. **去背**：对白底图按"与纯白距离 < 阈值"判定背景，做 1px 羽化；对带杂边的图按色相剔除红 / 紫边缘像素；
3. **修边**：删除孤立像素噪点，裁切到内容边界并居中贴回统一画布；
4. **人工校验**：输出 `preview.png` 拼接图供肉眼检查；
5. **登记**：按动作表重命名为 `001.png`… 并写入 `manifest.json`。

> 若自动抠图质量不达标的个别帧，允许手工替换同名文件，管线不覆盖已存在的 `manual/` 覆盖目录。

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
