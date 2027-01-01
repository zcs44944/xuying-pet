/**
 * 数据库迁移脚本。
 * 版本号记录在 SQLite 的 `PRAGMA user_version` 中，启动时按版本顺序执行未应用的迁移。
 * 约定：已发布的迁移不可修改，只能追加新版本。
 */
export interface Migration {
  version: number
  statements: readonly string[]
}

/** 当前默认时间戳（Unix 毫秒），用于迁移里的默认行 */
const NOW_MS = "(CAST(strftime('%s', 'now') AS INTEGER) * 1000)"

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    statements: [
      // 桌宠资料（单行）
      `CREATE TABLE IF NOT EXISTS pet_profile (
        id              INTEGER PRIMARY KEY CHECK (id = 1),
        pet_id          TEXT    NOT NULL DEFAULT 'xuying',
        name            TEXT    NOT NULL DEFAULT '小颖',
        owner_name      TEXT    NOT NULL DEFAULT '主人',
        birthday        TEXT,
        current_costume TEXT    NOT NULL DEFAULT 'daily',
        created_at      INTEGER NOT NULL DEFAULT 0,
        updated_at      INTEGER NOT NULL DEFAULT 0
      )`,
      // 状态（单行，0~100，保留两位小数）
      `CREATE TABLE IF NOT EXISTS pet_status (
        id           INTEGER PRIMARY KEY CHECK (id = 1),
        mood         REAL    NOT NULL DEFAULT 80 CHECK (mood BETWEEN 0 AND 100),
        energy       REAL    NOT NULL DEFAULT 90 CHECK (energy BETWEEN 0 AND 100),
        fullness     REAL    NOT NULL DEFAULT 50 CHECK (fullness BETWEEN 0 AND 100),
        last_tick_at INTEGER NOT NULL,
        updated_at   INTEGER NOT NULL
      )`,
      // 库存与投喂统计（count = -1 表示无限）
      `CREATE TABLE IF NOT EXISTS pet_inventory (
        item_id      TEXT    PRIMARY KEY,
        item_type    TEXT    NOT NULL CHECK (item_type IN ('drink', 'food', 'gift')),
        count        INTEGER NOT NULL DEFAULT -1,
        times_used   INTEGER NOT NULL DEFAULT 0,
        last_used_at INTEGER
      )`,
      // 角色事件流水（仅追加）
      `CREATE TABLE IF NOT EXISTS pet_events (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        type       TEXT    NOT NULL,
        payload    TEXT    NOT NULL DEFAULT '{}',
        created_at INTEGER NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_pet_events_type_time ON pet_events (type, created_at)`,
      // 用户配置（键值对，value 为 JSON 字符串）
      `CREATE TABLE IF NOT EXISTS user_settings (
        key        TEXT    PRIMARY KEY,
        value      TEXT    NOT NULL DEFAULT '{}',
        updated_at INTEGER NOT NULL DEFAULT 0
      )`,
      // 默认行
      `INSERT OR IGNORE INTO pet_profile (id, created_at, updated_at) VALUES (1, ${NOW_MS}, ${NOW_MS})`,
      `INSERT OR IGNORE INTO pet_status (id, last_tick_at, updated_at) VALUES (1, ${NOW_MS}, ${NOW_MS})`,
    ],
  },
  {
    version: 2,
    statements: [
      // 服装资料与穿着统计
      `CREATE TABLE IF NOT EXISTS pet_costumes (
        id           TEXT    PRIMARY KEY,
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
      )`,
      // 默认角色「小颖」的 4 套服装（与 manifest.json 的 costumes 键一致）
      `INSERT OR IGNORE INTO pet_costumes
        (id, name, category, season, unlocked, favorite, wear_count, sort_order)
       VALUES
        ('daily',  '日常',   'daily',  NULL,     1, 0, 0, 0),
        ('maid',   '女仆',   'special', NULL,    1, 0, 0, 1),
        ('floral', '碎花裙', 'season', 'spring', 1, 0, 0, 2),
        ('sporty', '运动',   'season', 'summer', 1, 0, 0, 3)`,
    ],
  },
  {
    version: 3,
    statements: [
      // 天气缓存（单行）
      `CREATE TABLE IF NOT EXISTS weather_cache (
        id         INTEGER PRIMARY KEY CHECK (id = 1),
        location   TEXT    NOT NULL DEFAULT '',
        payload    TEXT    NOT NULL DEFAULT '{}',
        fetched_at INTEGER NOT NULL DEFAULT 0
      )`,
      // 生日与纪念日
      `CREATE TABLE IF NOT EXISTS birthdays (
        id            TEXT    PRIMARY KEY,
        who           TEXT    NOT NULL CHECK (who IN ('pet', 'owner', 'custom')),
        title         TEXT    NOT NULL,
        date          TEXT    NOT NULL,
        repeat_yearly INTEGER NOT NULL DEFAULT 1,
        remind_days   INTEGER NOT NULL DEFAULT 1,
        enabled       INTEGER NOT NULL DEFAULT 1
      )`,
      // 节日 / 节气自定义文案（空记录表示使用默认文案）
      `CREATE TABLE IF NOT EXISTS festival_copy (
        festival_id TEXT    PRIMARY KEY,
        copy_text   TEXT    NOT NULL,
        updated_at  INTEGER NOT NULL DEFAULT 0
      )`,
      // 自定义日程提醒（kind = 'daily'）
      `CREATE TABLE IF NOT EXISTS reminders (
        id           TEXT    PRIMARY KEY,
        kind         TEXT    NOT NULL DEFAULT 'daily',
        title        TEXT    NOT NULL,
        time_of_day  TEXT    NOT NULL,
        interval_min INTEGER,
        days_of_week TEXT,
        enabled      INTEGER NOT NULL DEFAULT 1,
        created_at   INTEGER NOT NULL DEFAULT 0
      )`,
    ],
  },
  {
    version: 4,
    statements: [
      // 新增两套服装（与 manifest.json 的 costumes 键一致）：夏日黄裙 / 校园百褶裙
      `INSERT OR IGNORE INTO pet_costumes
        (id, name, category, season, unlocked, favorite, wear_count, sort_order)
       VALUES
        ('yellow', '夏日黄裙',   'season', 'summer', 1, 0, 0, 3),
        ('tennis', '校园百褶裙', 'daily',  'spring', 1, 0, 0, 5)`,
      // 把原「运动」(sort_order=3) 顺延到校园百褶裙之后
      `UPDATE pet_costumes SET sort_order = 4 WHERE id = 'sporty'`,
    ],
  },
  {
    version: 5,
    statements: [
      // 新增 12 套服装（来自服装总表，与 manifest.json / slice-costumes.py 一致）
      `INSERT OR IGNORE INTO pet_costumes
        (id, name, category, season, unlocked, favorite, wear_count, sort_order)
       VALUES
        ('sailor',    '水手服',     'daily',    'spring', 1, 0, 0, 6),
        ('whale',     '鲸鱼抱抱',   'daily',    NULL,     1, 0, 0, 7),
        ('camisole',  '蓝色吊带裙', 'season',   'summer', 1, 0, 0, 8),
        ('party',     '黑色小礼裙', 'special',  NULL,     1, 0, 0, 9),
        ('bunny',     '兔兔睡衣',   'special',  NULL,     1, 0, 0, 10),
        ('pajama',    '猫咪睡衣',   'special',  NULL,     1, 0, 0, 11),
        ('hoodie',    '卫衣耳机',   'season',   'winter', 1, 0, 0, 12),
        ('winter',    '冬日暖装',   'season',   'winter', 1, 0, 0, 13),
        ('yukata',    '浴衣',       'festival', 'summer', 1, 0, 0, 14),
        ('sunflower', '向日葵裙',   'season',   'autumn', 1, 0, 0, 15),
        ('catgirl',   '猫耳娘',     'special',  NULL,     1, 0, 0, 16),
        ('cheer',     '应援少女',   'special',  NULL,     1, 0, 0, 17)`,
    ],
  },
]
