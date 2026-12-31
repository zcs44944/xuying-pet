# 数据库设计（DATABASE）

> 存储：SQLite（`better-sqlite3`），仅主进程访问；文件位于 `app.getPath('userData')/xuying-pet.db`。
> 迁移：`user_version` 版本号 + 顺序迁移脚本（`src/main/services/database/migrations`）。

---

## 1. 表清单

| 表                  | 作用                                   | 版本 |
| ------------------- | -------------------------------------- | ---- |
| `pet_profile`       | 桌宠基础资料（名称、生日、当前服装等） | V1.0 |
| `user_profile`      | 主人资料（称呼、生日）                 | V1.0 |
| `pet_status`        | 当前心情 / 精力 / 饱腹 / 更新时间      | V1.0 |
| `pet_costumes`      | 服装定义与解锁状态                     | V1.0 |
| `pet_inventory`     | 食物 / 道具库存与投喂统计              | V1.0 |
| `pet_events`        | 角色事件流水（喂食、换装、心情变化…）  | V1.0 |
| `user_settings`     | 用户配置（JSON 键值）                  | V1.0 |
| `reminders`         | 提醒任务                               | V2.0 |
| `birthdays`         | 生日与纪念日                           | V2.0 |
| `weather_cache`     | 天气缓存                               | V2.0 |
| `festival_copy`     | 节日 / 节气自定义文案                  | V2.0 |
| `asset_manifest`    | 已安装角色资源包与动作索引             | V3.0 |
| `schema_migrations` | 迁移记录（与 `user_version` 双保险）   | V1.0 |

---

## 2. DDL 草案（v1）

```sql
-- 桌宠资料（单行，id 恒为 1）
CREATE TABLE IF NOT EXISTS pet_profile (
  id                INTEGER PRIMARY KEY CHECK (id = 1),
  pet_id            TEXT    NOT NULL DEFAULT 'xuying',
  name              TEXT    NOT NULL DEFAULT '小颖',
  owner_name        TEXT    NOT NULL DEFAULT '主人',
  birthday          TEXT,                       -- YYYY-MM-DD
  current_costume   TEXT    NOT NULL DEFAULT 'daily',
  current_animation TEXT    NOT NULL DEFAULT 'idle',
  created_at        TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at        TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 主人资料（单行）
CREATE TABLE IF NOT EXISTS user_profile (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
  nickname    TEXT    NOT NULL DEFAULT '主人',
  birthday    TEXT,                             -- YYYY-MM-DD
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 状态（单行）
CREATE TABLE IF NOT EXISTS pet_status (
  id           INTEGER PRIMARY KEY CHECK (id = 1),
  mood         INTEGER NOT NULL DEFAULT 80 CHECK (mood BETWEEN 0 AND 100),
  energy       INTEGER NOT NULL DEFAULT 90 CHECK (energy BETWEEN 0 AND 100),
  fullness     INTEGER NOT NULL DEFAULT 50 CHECK (fullness BETWEEN 0 AND 100),
  last_tick_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 服装
CREATE TABLE IF NOT EXISTS pet_costumes (
  id           TEXT    PRIMARY KEY,             -- 如 'spring-sakura'
  name         TEXT    NOT NULL,                -- 如 '春·樱花'
  category     TEXT    NOT NULL DEFAULT 'season', -- season | festival | daily | special
  unlocked     INTEGER NOT NULL DEFAULT 1,
  favorite     INTEGER NOT NULL DEFAULT 0,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

-- 投喂 / 道具库存与统计
CREATE TABLE IF NOT EXISTS pet_inventory (
  item_id      TEXT    PRIMARY KEY,             -- 如 'bubble-tea'
  item_type    TEXT    NOT NULL CHECK (item_type IN ('drink', 'food', 'gift')),
  count        INTEGER NOT NULL DEFAULT 0,      -- -1 表示无限
  last_used_at TEXT
);

-- 事件流水（用于"回忆 / 相册 / 统计"）
CREATE TABLE IF NOT EXISTS pet_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT    NOT NULL,                 -- feeding:drink | costume:changed | mood:changed ...
  payload     TEXT    NOT NULL DEFAULT '{}',    -- JSON
  created_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);
CREATE INDEX IF NOT EXISTS idx_pet_events_type_time ON pet_events (type, created_at);

-- 用户设置（键值对，value 为 JSON 字符串）
CREATE TABLE IF NOT EXISTS user_settings (
  key         TEXT    PRIMARY KEY,              -- 如 'appearance', 'weather', 'bongocat'
  value       TEXT    NOT NULL DEFAULT '{}',
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 提醒（V2.0）
CREATE TABLE IF NOT EXISTS reminders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  kind         TEXT    NOT NULL,                -- hourly | daily | interval | once | sit | sleep
  title        TEXT    NOT NULL,
  time_of_day  TEXT,                            -- HH:mm（daily / once）
  interval_min INTEGER,                         -- interval / sit
  days_of_week TEXT,                            -- 如 '1,2,3,4,5'（1=周一）
  enabled      INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 生日与纪念日（V2.0）
CREATE TABLE IF NOT EXISTS birthdays (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  who          TEXT    NOT NULL CHECK (who IN ('pet', 'owner', 'custom')),
  title        TEXT    NOT NULL,
  date         TEXT    NOT NULL,                -- YYYY-MM-DD
  repeat_yearly INTEGER NOT NULL DEFAULT 1,
  remind_days  INTEGER NOT NULL DEFAULT 1,      -- 提前几天提醒
  enabled      INTEGER NOT NULL DEFAULT 1
);

-- 天气缓存（V2.0）
CREATE TABLE IF NOT EXISTS weather_cache (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
  location    TEXT    NOT NULL DEFAULT '',
  payload     TEXT    NOT NULL DEFAULT '{}',    -- JSON: WeatherSnapshot
  fetched_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 节日自定义文案（V2.0）
CREATE TABLE IF NOT EXISTS festival_copy (
  festival_id TEXT    PRIMARY KEY,
  enabled     INTEGER NOT NULL DEFAULT 1,
  copy_text   TEXT,
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);
```

---

## 3. 初始化默认数据

```sql
INSERT OR IGNORE INTO pet_profile (id) VALUES (1);
INSERT OR IGNORE INTO user_profile (id) VALUES (1);
INSERT OR IGNORE INTO pet_status (id) VALUES (1);
INSERT OR IGNORE INTO weather_cache (id) VALUES (1);
```

默认设置项（`user_settings`）首次启动写入，结构见 `src/shared/types/settings.ts`。

---

## 4. 访问约定

- 所有 SQL 集中在 `src/main/services/database/repositories/*.ts`，业务层不写 SQL。
- 读多写少的小表（profile、status）可在主进程做内存缓存，写后同步落盘。
- `pet_events` 仅追加，定期（每 90 天或超过 5000 条）归档到备份文件。
- 备份：`VACUUM INTO ?` 生成一致性快照文件，存放于 `userData/backups/xuying-pet-YYYYMMDD.db`，保留 7 份。
