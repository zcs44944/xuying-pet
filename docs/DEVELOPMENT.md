# 开发规范（DEVELOPMENT）

> 目标：任何人（包括 AI 编程工具）打开仓库都能按同一套规则写代码。
> 基线：参考《阿里巴巴前端编码规范》与 TypeScript 社区最佳实践，结合 Electron 工程实际裁剪。

---

## 1. 工程约定

| 项         | 约定                                                                |
| ---------- | ------------------------------------------------------------------- |
| 包管理器   | pnpm（锁定 `pnpm-lock.yaml`）                                       |
| 代码风格   | Prettier：单引号、无分号、行宽 100、末尾逗号 all                    |
| 静态检查   | ESLint 9 Flat Config + `typescript-eslint` 严格模式                 |
| 类型检查   | `tsc --noEmit`，禁止 `any`（确需使用须 `// eslint-disable` + 说明） |
| 测试       | Vitest（unit）/ Playwright（e2e 冒烟）                              |
| 提交前门禁 | `pnpm lint && pnpm typecheck && pnpm test`                          |

### 命名规范（阿里巴巴前端规范落地）

| 类型               | 规则                                 | 示例                                 |
| ------------------ | ------------------------------------ | ------------------------------------ |
| 目录 / 普通文件    | 小写 kebab-case                      | `animation-engine/`、`mood-rules.ts` |
| React 组件文件     | PascalCase                           | `PetCanvas.tsx`、`SettingRow.tsx`    |
| 组件名             | PascalCase                           | `PetCanvas`                          |
| 函数 / 变量        | camelCase，动词开头                  | `playAnimation`、`currentCostume`    |
| 布尔值             | `is` / `has` / `can` / `should` 前缀 | `isVisible`、`hasPermission`         |
| 常量               | UPPER_SNAKE_CASE                     | `DEFAULT_PET_SIZE`、`IPC_CHANNELS`   |
| 类型 / 接口 / 枚举 | PascalCase，接口不加 `I` 前缀        | `PetStatus`、`AnimationState`        |
| 事件名             | `模块:动作` 小驼峰                   | `feeding:completed`、`mood:changed`  |
| CSS 变量           | `--color-*` / `--radius-*`           | `--color-primary`                    |
| 表 / 列            | snake_case                           | `pet_status`、`last_tick_at`         |

### TypeScript 约定

- `strict: true`、`noUncheckedIndexedAccess: true`、`noImplicitOverride: true`。
- 导出函数必须显式声明返回类型（公共 API）；组件返回 `JSX.Element` 可省略。
- 使用 `type` 导入：`import type { PetStatus } from '@/shared/types'`。
- 禁止 `enum`（用 `as const` 对象 + 联合类型）；禁止 `namespace`；禁止 `@ts-ignore`。
- 跨进程边界的数据必须用 Zod Schema 校验（`shared/schemas.ts`），校验通过后才进入业务。
- 所有可能失败的异步操作返回 `Result<T>` 或显式 `try/catch` 并转化为用户可读错误。

### React 约定

- 组件只做展示与派发意图，**不写业务规则**；业务逻辑放 `core/` 与 `modules/`。
- 状态管理：全局用 Zustand（按域拆 store：`usePetStore`、`useSettingsStore`、`useUiStore`），严禁把所有状态塞一个 store。
- 副作用必须放进 `useEffect` 且注明依赖；事件订阅统一用 `useEventBus` Hook 自动清理。
- 列表 `key` 使用稳定 id，禁止数组下标。
- 样式使用 Tailwind CSS 类 + 设计令牌，禁止行内魔法数字颜色；复杂动效放 CSS 文件。
- 图片必须带 `alt`（装饰性图片 `alt=""`）；按钮必须可键盘触发。

### Electron 约定

- `main` 中禁止写业务逻辑；只做窗口、系统能力、IPC 路由。
- 渲染进程禁止直接 `require('fs')` 等 Node API；只能通过 `window.xuying.*`（preload 暴露）。
- IPC 通道名集中定义在 `shared/ipc/channels.ts`，禁止硬编码字符串。
- 所有 `ipcMain.handle` 处理器先校验参数，再调用 service，并统一包装返回 `{ ok: true, data } | { ok: false, error }`。
- 主进程捕获 `uncaughtException`、`unhandledRejection` 并落日志，不静默退出。
- 窗口参数：`contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`、`webSecurity: true`。

### 注释与文档

- 公共函数、Hook、复杂规则必须有 JSDoc 注释（说明做什么、参数、返回值、边界条件）。
- 注释解释"为什么"，不复述代码。
- 每个模块目录下有 `README.md` 或在文件头写模块职责（超过 3 个文件时）。

---

## 2. 提交规范（Conventional Commits）

```text
<type>(<scope>): <subject>

[body]

[footer]
```

| type       | 含义                      |
| ---------- | ------------------------- |
| `feat`     | 新功能                    |
| `fix`      | 缺陷修复                  |
| `docs`     | 文档                      |
| `style`    | 格式 / 样式（不影响逻辑） |
| `refactor` | 重构                      |
| `test`     | 测试                      |
| `chore`    | 构建、依赖、配置          |
| `ci`       | CI 配置                   |
| `assets`   | 素材与资源                |

示例：

- `docs: 初始化项目文档与 README`
- `feat(window): 新增透明悬浮桌宠窗口`
- `feat(animation): 实现动作状态机与程序化动效`
- `feat(feeding): 支持喂食与饱腹/心情联动`

粒度原则：**一个可验证的功能点一个提交**，便于回退与溯源；每个 `feat` 提交必须保证 `pnpm typecheck` 通过。

---

## 3. 分支策略

- `main` 始终可运行；每个功能一个小步提交直接推 `main`（个人项目节奏），大功能用 `feat/<name>` 分支合并。
- 不提交 `node_modules/`、`dist/`、`release/`、本地数据库、密钥。

---

## 4. 质量门禁

```bash
pnpm lint        # ESLint
pnpm typecheck   # tsc --noEmit
pnpm test        # Vitest
pnpm build       # electron-vite build
```

CI（`.github/workflows/build.yml`）：在 push / PR 时执行 lint、typecheck、test，并构建 Windows 安装包。

---

## 5. 模块开发顺序（防返工）

1. 定义事件与类型（`shared/`）→ 2. 写纯函数核心与单测（`core/`）→ 3. 写模块（`modules/`）→ 4. 接 UI → 5. 补 e2e / 手动验证。

新增功能时先回答：**它订阅什么事件、发出什么事件、依赖哪个服务**，再写代码。

---

## 6. 打包与发布

- **本地打包**：`pnpm build:win`（内置 `--publish never`，避免在打过 tag 的提交上触发 electron-builder 隐式发布），产物输出到 `release/`（`XuyingPet-Setup-<version>.exe` 安装包、`XuyingPet-Portable-<version>.zip` 便携版、`win-unpacked/` 解包目录）；
- **打包配置**：`electron-builder.yml`。要点：
  - `files` 只打包 `out/**` 与 `package.json`；
  - `asarUnpack: node_modules/sql.js/**` 把 sql.js 解包到 `app.asar.unpacked`，保证 Electron 打包后能读取 `sql-wasm.wasm`；
  - `extraResources` 把 `resources/tray/**`、`icon.ico`、`icon.png` 复制到 `process.resourcesPath`，与 `getResourcePath()` 约定一致；
  - `artifactsName`：安装包 `XuyingPet-Setup-${version}.exe`，便携版 `XuyingPet-Portable-${version}.zip`。
- **CI 构建**：`.github/workflows/build.yml` 在 push / PR 时跑 lint + typecheck + test 并构建 Windows 产物并上传 artifact；
- **发版流程**：
  1. 更新 `package.json` 版本号与 `CHANGELOG.md`（把 `Unreleased` 改为 `[x.y.z] - 日期`）；
  2. 提交并推送 `main`；
  3. 打标签并推送：`git tag vX.Y.Z && git push origin vX.Y.Z`；
  4. 工作流检测到 `v*` 标签后会自动构建并创建 GitHub Release，附上安装包与便携版。
