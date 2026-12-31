import {
  BONGO_SENSITIVITIES,
  DEFAULT_BONGO_CAT_SETTINGS,
  type BongoCatSettings,
} from '@shared/types/bongocat'
import {
  APPEARANCE_LIMITS,
  DECAY_SPEEDS,
  DEFAULT_APPEARANCE,
  DEFAULT_PET_TUNING,
  FULLNESS_LIMIT_RANGE,
  type AppearanceSettings,
  type BasicSettings,
  type DecaySpeed,
  type PetTuningSettings,
  type SettingsSnapshot,
} from '@shared/types/settings'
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
    const stored = this.readJson<{ decaySpeed?: unknown; fullnessLimit?: unknown }>(
      'pet-tuning',
      {},
    )
    const decaySpeed = DECAY_SPEEDS.includes(stored.decaySpeed as DecaySpeed)
      ? (stored.decaySpeed as DecaySpeed)
      : DEFAULT_PET_TUNING.decaySpeed
    const fullnessLimit =
      typeof stored.fullnessLimit === 'number'
        ? Math.round(
            clamp(stored.fullnessLimit, FULLNESS_LIMIT_RANGE.min, FULLNESS_LIMIT_RANGE.max),
          )
        : DEFAULT_PET_TUNING.fullnessLimit
    return { decaySpeed, fullnessLimit }
  }

  /** 保存心情 / 喂养参数 */
  savePetTuning(input: PetTuningSettings): SettingsSnapshot {
    this.writeJson('pet-tuning', input, this.clock())
    return this.getSnapshot()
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
    }
  }

  /** 保存 BongoCat 设置（越权开启的校验由调用方 / 控制器负责） */
  saveBongoCat(input: BongoCatSettings): void {
    this.writeJson('bongocat', input, this.clock())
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
