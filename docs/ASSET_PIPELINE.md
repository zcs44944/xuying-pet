# 素材管线与资源包规范（ASSET_PIPELINE）

> 回答一个问题：**一张（或一组）角色图，怎么变成桌宠里能用的动作和服装？**

---

## 1. 现状与结论

当前提供的角色素材为若干张 **AI 辅助生成的合图（网格图 / 雪碧图）** 与 1 张图标设计稿：

- `b5561057-…png`（1254×1254，RGBA）：**主素材**，6 列 × 4 行全身姿态 + 底部小道具。已通过 `scripts/slice-character.py` 自动切分为 4 套服装（日常 / 女仆 / 碎花裙 / 运动）与 14 个动作，输出到 `src/renderer/src/assets/characters/xuying/`；
- 其余白底 / 半透明网格图（表情、季节服装、道具等）作为后续扩展素材，按同一管线增量处理；
- `d227f1cc-…png`（1536×1024）：图标设计稿，已通过 `scripts/slice-icons.py` 切出桌面应用图标（`resources/icon.ico`、`resources/icon.png`）与 6 个托盘状态图标（`resources/tray/tray-*.png`）；
- `3fcf9279-…png`：UI 设计参考图（交互菜单、天气卡片、换装预览等），用于界面还原；
- 其余场景 / 动画 GIF 为参考素材，不作为程序直接依赖。

**结论**：素材本身不能直接逐帧播放，必须经过"切图 + 去背 + 命名"的管线处理。因此动画采用**双模式**：

| 模式                    | 适用                                   | 说明                                                    |
| ----------------------- | -------------------------------------- | ------------------------------------------------------- |
| `sprite` 序列帧         | 有真正多帧动作（如弹吉他）             | `frames[]` → 轮播，`fps` / `loop` 可配                  |
| `procedural` 程序化动效 | 只有单张立绘的动作（当前绝大多数动作） | 单张图 + CSS 动效（呼吸、弹跳、摇摆、抖动、点头、漂浮） |

两种模式由 `AnimationEngine` 透明切换；缺失序列帧时自动降级为程序化动效，**任何单张 Q 版立绘都能立刻"活"起来**。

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
├── slice-character.py       # 角色合图 -> 动作帧 / 服装立绘 / 预览图（已实现）
├── slice-icons.py           # 图标设计稿 -> 应用图标 / 托盘状态图标（已实现）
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
