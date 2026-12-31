# 数据库设计（DATABASE）

> 存储：SQLite（[sql.js](https://sql.js.org/) WASM 版，无需原生编译），仅主进程访问；
> 文件位于 `app.getPath('userData')/xuying-pet.db`。
> 迁移：`PRAGMA user_version` 版本号 + 顺序迁移脚本（`src/main/services/database/migrations.ts`）。

---

## 1. 选型说明

| 方案                         | 结论     | 原因                                                                                                                   |
| ---------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------- |
| `better-sqlite3`（原生模块） | 未采用   | Windows 用户安装需 MSVC / node-gyp 或匹配 Electron ABI 的预编译包，安装失败率高                                        |
| **`sql.js`（WASM SQLite）**  | **采用** | 真实 SQLite 引擎、纯 JS/WASM 零原生依赖、跨平台一致；单用户小数据量每次写入后整库导出并以「临时文件 + 重命名」原子落盘 |

- 运行时加载：`sql.js` 从自身所在目录读取 `sql-wasm.wasm`，Node 与 Electron 主进程均可直接使用；
- 生命周期：`app ready` 后打开数据库并执行迁移，`will-quit` 时落盘关闭；
- 一致性：每次单条写入即落盘，多语句写入包在 `transaction()` 中提交后统一落盘，异常自动回滚。

---

## 2. 已实现表（migration v1）

| 表              | 作用                                   | 状态 |
| --------------- | -------------------------------------- | ---- |
| `pet_profile`   | 桌宠资料（名称、主人称呼、当前服装等） | ✅   |
| `pet_status`    | 心情 / 精力 / 饱腹 / 结算时间          | ✅   |
| `pet_inventory` | 物品库存与投喂统计                     | ✅   |
| `pet_events`    | 角色事件流水（喂食、换装、每日加成…）  | ✅   |
| `user_settings` | 用户配置（JSON 键值，配置中心使用）    | ✅   |

> 时间字段统一为 **Unix 毫秒时间戳（INTEGER）**，避免 SQLite 本地时间字符串跨时区歧义。

### 2.1 DDL（实际执行，节选自 `migrations.ts`）

```sql
-- 桌宠资料（单行，id 恒为 1）
CREATE TABLE IF NOT EXISTS pet_profile (
  id              INTEGER PRIMARY KEY CHECK (id = 1),
  pet_id          TEXT    NOT NULL DEFAULT 'xuying',
  name            TEXT    NOT NULL DEFAULT '小颖',
  owner_name      TEXT    NOT NULL DEFAULT '主人',
  birthday        TEXT,                       -- YYYY-MM-DD
  current_costume TEXT    NOT NULL DEFAULT 'daily',
  created_at      INTEGER NOT NULL DEFAULT 0,
  updated_at      INTEGER NOT NULL DEFAULT 0
);

-- 状态（单行，0~100，保留两位小数）
CREATE TABLE IF NOT EXISTS pet_status (
  id           INTEGER PRIMARY KEY CHECK (id = 1),
  mood         REAL    NOT NULL DEFAULT 80 CHECK (mood BETWEEN 0 AND 100),
  energy       REAL    NOT NULL DEFAULT 90 CHECK (energy BETWEEN 0 AND 100),
  fullness     REAL    NOT NULL DEFAULT 50 CHECK (fullness BETWEEN 0 AND 100),
  last_tick_at INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);

-- 库存与投喂统计（count = -1 表示无限）
CREATE TABLE IF NOT EXISTS pet_inventory (
  item_id      TEXT    PRIMARY KEY,           -- 如 'bubble-tea'
  item_type    TEXT    NOT NULL CHECK (item_type IN ('drink', 'food', 'gift')),
  count        INTEGER NOT NULL DEFAULT -1,
  times_used   INTEGER NOT NULL DEFAULT 0,
  last_used_at INTEGER
);

-- 角色事件流水（仅追加）
CREATE TABLE IF NOT EXISTS pet_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  type       TEXT    NOT NULL,                -- daily:bonus | pet:interacted | feeding:eat ...
  payload    TEXT    NOT NULL DEFAULT '{}',   -- JSON
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pet_events_type_time ON pet_events (type, created_at);

-- 用户配置（键值对，value 为 JSON 字符串）
CREATE TABLE IF NOT EXISTS user_settings (
  key        TEXT    PRIMARY KEY,
  value      TEXT    NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL DEFAULT 0
);

-- 默认行
INSERT OR IGNORE INTO pet_profile (id, created_at, updated_at) VALUES (1, ..., ...);
INSERT OR IGNORE INTO pet_status (id, last_tick_at, updated_at) VALUES (1, ..., ...);
```

### 2.2 事件类型约定（`PET_EVENT_TYPES`）

| 事件 type          | 触发             | payload                       |
| ------------------ | ---------------- | ----------------------------- |
| `daily:bonus`      | 每日首次启动     | `{ gain }`                    |
| `pet:interacted`   | 点击互动恢复心情 | `{ gain }`                    |
| `feeding:eat`      | 投喂食物成功     | `{ itemId, reaction, delta }` |
| `feeding:drink`    | 投喂饮品成功     | `{ itemId, reaction, delta }` |
| `feeding:rejected` | 饱腹过高被拒绝   | `{ itemId, reason: 'full' }`  |
| `costume:changed`  | 切换服装         | `{ costumeId }`               |

### 2.3 `pet_costumes`（migration v2）

```sql
CREATE TABLE IF NOT EXISTS pet_costumes (
  id           TEXT    PRIMARY KEY,           -- 与 manifest.json 的 costumes 键一致
  name         TEXT    NOT NULL,
  category     TEXT    NOT NULL DEFAULT 'daily'
               CHECK (category IN ('daily', 'season', 'festival', 'special')),
  season       TEXT    CHECK (season IS NULL OR season IN ('spring', 'summer', 'autumn', 'winter')),
  unlocked     INTEGER NOT NULL DEFAULT 1,
  favorite     INTEGER NOT NULL DEFAULT 0,
  wear_count   INTEGER NOT NULL DEFAULT 0,
  last_worn_at INTEGER,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  updated_at   INTEGER NOT NULL DEFAULT 0
);

-- 默认写入 4 套服装：daily(日常) / maid(女仆·special) / floral(碎花裙·spring) / sporty(运动·summer)
-- 迁移 v4 追加：yellow(夏日黄裙·summer) / tennis(校园百褶裙·daily·spring)，并把 sporty 顺延到 sort_order=4
```

当前穿着的服装记录在 `pet_profile.current_costume`；本季推荐由 `src/shared/domain/costume.ts` 按当前月份计算，不落库。

---

## 3. 访问约定

- 所有 SQL 集中在 `src/main/services/database/repositories/*.ts`，业务层不写 SQL；
- 业务入口是主进程服务：`PetService`（状态）、`CostumeService`（服装）、`SettingsService`（配置），状态唯一来源在主进程，渲染进程只通过 IPC 读取与操作；
- 状态快照读取时惰性结算衰减（`applyStatusTick`），无需常驻定时器；
- `pet_events` 仅追加，后续在数据管理（M9）中做归档与备份。

---

## 4. 后续迁移规划

| 版本 | 计划新增                                                                                |
| ---- | --------------------------------------------------------------------------------------- |
| v2   | `reminders`（提醒任务）、`birthdays`（生日与纪念日）、`festival_copy`（节日自定义文案） |
| v3   | `weather_cache`（天气缓存）、`asset_manifest`（角色资源包索引）                         |

---

## 5. 备份与恢复（M9）

- **备份目录**：`userData/backups/`，文件名 `xuying-pet-YYYYMMDD-HHmmss.db`，内容为整库导出字节（标准 SQLite 文件，可用任意 SQLite 工具查看）；
- **自动备份**：应用启动时若最近 24 小时没有任何备份，自动创建一份；最多保留最近 7 份，超出部分按文件名时间顺序删除最旧的；
- **恢复**：校验文件名白名单（禁止路径分隔符）→ 校验 SQLite 文件头与 `user_version` 不超过当前版本 → `AppDatabase.replaceWith()` 整库热替换并原子落盘；任一步失败都保持原数据不变；
- **配置导出 JSON**：`{ schemaVersion, app: 'xuying-pet', exportedAt, settings: { basic, appearance, petTuning }, costumes: { currentCostumeId, favorites } }`，不含心情 / 精力 / 饱腹等养成数值；导入时 Zod 校验，未知服装 id 忽略。
