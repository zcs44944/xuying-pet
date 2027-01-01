import {
  BONGO_SENSITIVITIES,
  DEFAULT_BONGO_CAT_SETTINGS,
  type BongoCatSettings,
} from '@shared/types/bongocat'
import { normalizeBongoKeys } from '@shared/domain/bongocat'
import type { RandomEventState } from '@shared/domain/random-events'
import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from '@shared/types/reminder'
import {
  APPEARANCE_LIMITS,
  DECAY_SPEEDS,
  DEFAULT_APPEARANCE,
  DEFAULT_PET_TUNING,
  FULLNESS_LIMIT_RANGE,
  TEASE_LEVELS,
  type AppearanceSettings,
  type BasicSettings,
  type PetTuningSettings,
  type SettingsSnapshot,
} from '@shared/types/settings'
import { DEFAULT_WEATHER_SETTINGS, type WeatherSettings } from '@shared/types/weather'
import type { AppDatabase } from './database/database'
import { PetProfileRepository } from './database/repositories/pet-profile.repository'

interface SettingRow {
  value: string
}

export interface SettingsServiceOptions {
  /** 时钟注入（便于测试） */
  clock?: () => number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * 配置服务（主进程）：读写基础 / 外观 / 心情喂养设置。
 *
 * 存储位置：
 * - 桌宠名称、主人称呼存于 `pet_profile`（与状态快照同源）；
 * - 开机启动、外观、心情喂养参数以 JSON 存于 `user_settings`（键：basic / appearance / pet-tuning）。
 */
export class SettingsService {
  private readonly db: AppDatabase
  private readonly profileRepo: PetProfileRepository
  private readonly clock: () => number

  constructor(db: AppDatabase, options: SettingsServiceOptions = {}) {
    this.db = db
    this.profileRepo = new PetProfileRepository(db)
    this.clock = options.clock ?? (() => Date.now())
  }

  /** 读取全部设置 */
  getSnapshot(): SettingsSnapshot {
    return {
      basic: this.getBasic(),
      appearance: this.getAppearance(),
      petTuning: this.getPetTuning(),
    }
  }

  /** 读取基础设置 */
  getBasic(): BasicSettings {
    const profile = this.profileRepo.get()
    const stored = this.readJson<{ autoLaunch?: unknown }>('basic', {})
    return {
      petName: profile.name,
      ownerName: profile.ownerName,
      autoLaunch: stored.autoLaunch === true,
    }
  }

  /** 保存基础设置（更新桌宠资料并落库开机启动项） */
  saveBasic(input: BasicSettings): SettingsSnapshot {
    const now = this.clock()
    this.db.transaction(() => {
      this.db.run('UPDATE pet_profile SET name = ?, owner_name = ?, updated_at = ? WHERE id = 1', [
        input.petName.trim(),
        input.ownerName.trim(),
        now,
      ])
      this.writeJson('basic', { autoLaunch: input.autoLaunch }, now)
    })
    return this.getSnapshot()
  }

  /** 读取外观设置（越界值会裁剪回允许范围） */
  getAppearance(): AppearanceSettings {
    const stored = this.readJson<Partial<AppearanceSettings>>('appearance', {})
    const scale =
      typeof stored.scale === 'number'
        ? clamp(stored.scale, APPEARANCE_LIMITS.minScale, APPEARANCE_LIMITS.maxScale)
        : DEFAULT_APPEARANCE.scale
    const opacity =
      typeof stored.opacity === 'number'
        ? clamp(stored.opacity, APPEARANCE_LIMITS.minOpacity, APPEARANCE_LIMITS.maxOpacity)
        : DEFAULT_APPEARANCE.opacity
    return { scale, opacity }
  }

  /** 保存外观设置 */
  saveAppearance(input: AppearanceSettings): SettingsSnapshot {
    this.writeJson('appearance', input, this.clock())
    return this.getSnapshot()
  }

  /** 读取心情 / 喂养参数（非法存储值回退默认） */
  getPetTuning(): PetTuningSettings {
    const stored = this.readJson<{
      decaySpeed?: unknown
      fullnessLimit?: unknown
      teaseLevel?: unknown
    }>('pet-tuning', {})
    const decaySpeed =
      DECAY_SPEEDS.find((item) => item === stored.decaySpeed) ?? DEFAULT_PET_TUNING.decaySpeed
    const fullnessLimit =
      typeof stored.fullnessLimit === 'number'
        ? Math.round(
            clamp(stored.fullnessLimit, FULLNESS_LIMIT_RANGE.min, FULLNESS_LIMIT_RANGE.max),
          )
        : DEFAULT_PET_TUNING.fullnessLimit
    const teaseLevel =
      TEASE_LEVELS.find((item) => item === stored.teaseLevel) ?? DEFAULT_PET_TUNING.teaseLevel
    return { decaySpeed, fullnessLimit, teaseLevel }
  }

  /** 保存心情 / 喂养参数 */
  savePetTuning(input: PetTuningSettings): SettingsSnapshot {
    this.writeJson('pet-tuning', input, this.clock())
    return this.getSnapshot()
  }

  /** 读取天气设置（未保存过时为默认值：关闭、未设置城市） */
  getWeather(): WeatherSettings {
    const stored = this.readJson<Partial<WeatherSettings>>('weather', {})
    const alerts = stored.alerts
    return {
      enabled: stored.enabled === true,
      city: typeof stored.city === 'string' ? stored.city : DEFAULT_WEATHER_SETTINGS.city,
      latitude: typeof stored.latitude === 'number' ? stored.latitude : null,
      longitude: typeof stored.longitude === 'number' ? stored.longitude : null,
      alerts: {
        rain: alerts?.rain !== false,
        temperature: alerts?.temperature !== false,
        wind: alerts?.wind !== false,
        snow: alerts?.snow !== false,
      },
    }
  }

  /** 保存天气设置 */
  saveWeather(input: WeatherSettings): void {
    this.writeJson('weather', input, this.clock())
  }

  /** 读取提醒设置（非法存储值回退默认） */
  getReminderSettings(): ReminderSettings {
    const stored = this.readJson<Partial<ReminderSettings>>('reminders', {})
    const time = (value: unknown, fallback: string): string =>
      typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : fallback
    const int = (value: unknown, min: number, max: number, fallback: number): number =>
      typeof value === 'number' && Number.isFinite(value)
        ? Math.round(clamp(value, min, max))
        : fallback
    const bool = (value: unknown, fallback: boolean): boolean =>
      typeof value === 'boolean' ? value : fallback
    const defaults = DEFAULT_REMINDER_SETTINGS
    return {
      hourlyChime: bool(stored.hourlyChime, defaults.hourlyChime),
      hourlyStart: int(stored.hourlyStart, 0, 23, defaults.hourlyStart),
      hourlyEnd: int(stored.hourlyEnd, 0, 23, defaults.hourlyEnd),
      sitEnabled: bool(stored.sitEnabled, defaults.sitEnabled),
      sitIntervalMin: int(stored.sitIntervalMin, 15, 180, defaults.sitIntervalMin),
      sleepEnabled: bool(stored.sleepEnabled, defaults.sleepEnabled),
      sleepTime: time(stored.sleepTime, defaults.sleepTime),
      dndEnabled: bool(stored.dndEnabled, defaults.dndEnabled),
      dndStart: time(stored.dndStart, defaults.dndStart),
      dndEnd: time(stored.dndEnd, defaults.dndEnd),
      festivalEnabled: bool(stored.festivalEnabled, defaults.festivalEnabled),
      birthdayEnabled: bool(stored.birthdayEnabled, defaults.birthdayEnabled),
    }
  }

  /** 保存提醒设置 */
  saveReminderSettings(input: ReminderSettings): void {
    this.writeJson('reminders', input, this.clock())
  }

  /** 读取随机事件状态（无记录时返回空状态） */
  getRandomEvents(): RandomEventState {
    const stored = this.readJson<Partial<RandomEventState>>('random-events', {})
    if (typeof stored.date !== 'string' || !Array.isArray(stored.events)) {
      return { date: '', events: [] }
    }
    const events = stored.events
      .filter(
        (item): item is RandomEventState['events'][number] =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as { id?: unknown }).id === 'string',
      )
      .map((item) => ({
        id: item.id,
        announced: item.announced === true,
        completed: item.completed === true,
      }))
    return { date: stored.date, events }
  }

  /** 保存随机事件状态 */
  saveRandomEvents(state: RandomEventState): void {
    this.writeJson('random-events', state, this.clock())
  }

  /** 读取 BongoCat 设置（未保存过时为默认值：默认关闭、键盘与鼠标跟随开启） */
  getBongoCat(): BongoCatSettings {
    const stored = this.readJson<Partial<BongoCatSettings>>('bongocat', {})
    const sensitivity =
      BONGO_SENSITIVITIES.find((item) => item === stored.sensitivity) ??
      DEFAULT_BONGO_CAT_SETTINGS.sensitivity
    return {
      enabled: stored.enabled === true,
      keyboard: stored.keyboard !== false,
      mouse: stored.mouse !== false,
      sensitivity,
      privacyAcknowledged: stored.privacyAcknowledged === true,
      keys: normalizeBongoKeys(stored.keys),
    }
  }

  /** 保存 BongoCat 设置（越权开启的校验由调用方 / 控制器负责） */
  saveBongoCat(input: BongoCatSettings): void {
    this.writeJson('bongocat', { ...input, keys: normalizeBongoKeys(input.keys) }, this.clock())
  }

  private readJson<T>(key: string, fallback: T): T {
    const row = this.db.get<SettingRow>('SELECT value FROM user_settings WHERE key = ?', [key])
    if (!row) {
      return fallback
    }
    try {
      const parsed: unknown = JSON.parse(row.value)
      return typeof parsed === 'object' && parsed !== null ? (parsed as T) : fallback
    } catch {
      return fallback
    }
  }

  private writeJson(key: string, value: unknown, now: number): void {
    this.db.run(
      `INSERT INTO user_settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [key, JSON.stringify(value), now],
    )
  }
}
