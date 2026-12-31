import { evaluateWeatherAlerts, findNextHourlyIndex } from '@shared/domain/weather'
import type {
  WeatherAlert,
  WeatherCurrent,
  WeatherHourPoint,
  WeatherSettings,
  WeatherSnapshot,
  WeatherState,
} from '@shared/types/weather'
import type { AppDatabase } from './database/database'
import { WeatherCacheRepository } from './database/repositories/weather-cache.repository'
import type { SettingsService } from './settings-service'

const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search'
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
const REQUEST_TIMEOUT_MS = 8000

/** 天气缓存有效期（毫秒） */
export const WEATHER_CACHE_TTL_MS = 30 * 60_000

/** 最多保留的未来逐小时预报条数 */
const HOURLY_LIMIT = 12

export type FetchLike = typeof fetch

export interface WeatherServiceOptions {
  /** 注入 fetch 便于测试 */
  fetchImpl?: FetchLike
  /** 时钟注入 */
  clock?: () => number
}

interface GeocodeResult {
  name?: unknown
  latitude?: unknown
  longitude?: unknown
}

interface GeocodeResponse {
  results?: GeocodeResult[]
}

interface ForecastPayload {
  current?: {
    time?: unknown
    temperature_2m?: unknown
    apparent_temperature?: unknown
    relative_humidity_2m?: unknown
    wind_speed_10m?: unknown
    precipitation?: unknown
    weather_code?: unknown
    is_day?: unknown
  }
  hourly?: {
    time?: unknown
    temperature_2m?: unknown
    precipitation_probability?: unknown
    precipitation?: unknown
    weather_code?: unknown
  }
  daily?: {
    temperature_2m_max?: unknown
    temperature_2m_min?: unknown
  }
}

function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)) : []
}

function numArray(value: unknown): number[] {
  return Array.isArray(value) ? value.map((item) => num(item)) : []
}

/** 把 Open-Meteo 预报响应解析为天气快照（容错处理缺失字段） */
export function parseForecastPayload(
  payload: unknown,
  locationName: string,
  latitude: number,
  longitude: number,
  fetchedAt: number,
): WeatherSnapshot {
  const data = (payload ?? {}) as ForecastPayload
  const currentRaw = data.current ?? {}
  const current: WeatherCurrent = {
    temperature: num(currentRaw.temperature_2m),
    apparentTemperature: num(currentRaw.apparent_temperature, num(currentRaw.temperature_2m)),
    humidity: num(currentRaw.relative_humidity_2m),
    windSpeed: num(currentRaw.wind_speed_10m),
    precipitation: num(currentRaw.precipitation),
    weatherCode: Math.round(num(currentRaw.weather_code)),
    isDay: num(currentRaw.is_day, 1) === 1,
  }

  const hourly = data.hourly ?? {}
  const times = strArray(hourly.time)
  const temperatures = numArray(hourly.temperature_2m)
  const probabilities = numArray(hourly.precipitation_probability)
  const precipitations = numArray(hourly.precipitation)
  const codes = numArray(hourly.weather_code)
  const currentTime = typeof currentRaw.time === 'string' ? currentRaw.time : (times[0] ?? '')
  const startIndex = times.length > 0 ? findNextHourlyIndex(times, currentTime) : 0
  const points: WeatherHourPoint[] = []
  for (let offset = 0; offset < HOURLY_LIMIT; offset += 1) {
    const index = startIndex + offset
    const time = times[index]
    if (time === undefined) {
      break
    }
    points.push({
      time,
      temperature: temperatures[index] ?? current.temperature,
      precipitationProbability: probabilities[index] ?? 0,
      precipitation: precipitations[index] ?? 0,
      weatherCode: Math.round(codes[index] ?? current.weatherCode),
    })
  }

  const daily = data.daily ?? {}
  const maxTemps = numArray(daily.temperature_2m_max)
  const minTemps = numArray(daily.temperature_2m_min)

  return {
    locationName,
    latitude,
    longitude,
    fetchedAt,
    current,
    hourly: points,
    daily: {
      maxTemp: maxTemps[0] ?? current.temperature,
      minTemp: minTemps[0] ?? current.temperature,
    },
  }
}

/**
 * 天气管家服务（主进程）：
 * - 通过 Open-Meteo 的免费接口（无需 API Key）做城市地理编码与天气查询；
 * - 快照缓存到 `weather_cache` 表，30 分钟内不重复请求；
 * - 请求失败时保留上一次缓存（标记为过期），不影响桌宠其余功能；
 * - 设置关闭或未设置城市时不发起任何网络请求。
 */
export class WeatherService {
  private readonly settingsService: SettingsService
  private readonly cacheRepo: WeatherCacheRepository
  private readonly fetchImpl: FetchLike
  private readonly clock: () => number

  constructor(
    db: AppDatabase,
    settingsService: SettingsService,
    options: WeatherServiceOptions = {},
  ) {
    this.settingsService = settingsService
    this.cacheRepo = new WeatherCacheRepository(db)
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init))
    this.clock = options.clock ?? (() => Date.now())
  }

  /** 当前天气设置 */
  getSettings(): WeatherSettings {
    return this.settingsService.getWeather()
  }

  /** 保存天气设置（不含地理编码） */
  saveSettings(input: WeatherSettings): WeatherState {
    this.settingsService.saveWeather(input)
    return this.getState()
  }

  /** 读取缓存快照与是否过期 */
  getCachedSnapshot(): { snapshot: WeatherSnapshot | null; stale: boolean } {
    const entry = this.cacheRepo.get()
    if (!entry) {
      return { snapshot: null, stale: true }
    }
    try {
      const parsed: unknown = JSON.parse(entry.payload)
      if (typeof parsed !== 'object' || parsed === null) {
        return { snapshot: null, stale: true }
      }
      const snapshot = parsed as WeatherSnapshot
      const stale = this.clock() - snapshot.fetchedAt > WEATHER_CACHE_TTL_MS
      return { snapshot, stale }
    } catch {
      return { snapshot: null, stale: true }
    }
  }

  /** 天气页面状态：设置 + 缓存快照 */
  getState(): WeatherState {
    const settings = this.getSettings()
    const { snapshot, stale } = this.getCachedSnapshot()
    return { settings, snapshot, stale }
  }

  /**
   * 按城市名查询坐标并保存，然后立即拉取一次天气。
   *
   * @throws 城市未找到或网络失败时抛出可读异常
   */
  async updateCity(city: string): Promise<WeatherState> {
    const place = await this.geocode(city)
    const next: WeatherSettings = {
      ...this.getSettings(),
      city: place.name,
      latitude: place.latitude,
      longitude: place.longitude,
    }
    this.settingsService.saveWeather(next)
    await this.refresh(true)
    return this.getState()
  }

  /**
   * 拉取天气（30 分钟缓存；`force = true` 强制刷新）。
   * 失败时不抛异常，返回上一次缓存（可能为 null）。
   */
  async refresh(force = false): Promise<WeatherSnapshot | null> {
    const settings = this.getSettings()
    const { snapshot: cached, stale } = this.getCachedSnapshot()
    if (!force && cached && !stale) {
      return cached
    }
    if (settings.latitude === null || settings.longitude === null) {
      return cached
    }
    try {
      const url = new URL(FORECAST_URL)
      url.searchParams.set('latitude', String(settings.latitude))
      url.searchParams.set('longitude', String(settings.longitude))
      url.searchParams.set(
        'current',
        'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,is_day',
      )
      url.searchParams.set(
        'hourly',
        'temperature_2m,precipitation_probability,precipitation,weather_code',
      )
      url.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min')
      url.searchParams.set('timezone', 'auto')
      url.searchParams.set('forecast_days', '2')

      const response = await this.fetchImpl(url.toString(), {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      const payload: unknown = await response.json()
      const snapshot = parseForecastPayload(
        payload,
        settings.city,
        settings.latitude,
        settings.longitude,
        this.clock(),
      )
      this.cacheRepo.save(settings.city, JSON.stringify(snapshot), snapshot.fetchedAt)
      return snapshot
    } catch (error) {
      console.error('[weather] 获取天气失败，保留上一次缓存', error)
      return cached
    }
  }

  /**
   * 依据当前缓存 / 最新快照推导天气提醒；关闭或未设置城市时返回空数组。
   */
  async getAlerts(now = this.clock()): Promise<WeatherAlert[]> {
    const settings = this.getSettings()
    if (!settings.enabled || settings.latitude === null || settings.longitude === null) {
      return []
    }
    const snapshot = await this.refresh()
    if (!snapshot) {
      return []
    }
    void now
    return evaluateWeatherAlerts(snapshot, settings.alerts)
  }

  private async geocode(
    city: string,
  ): Promise<{ name: string; latitude: number; longitude: number }> {
    let payload: GeocodeResponse
    try {
      const url = new URL(GEOCODE_URL)
      url.searchParams.set('name', city)
      url.searchParams.set('count', '1')
      url.searchParams.set('language', 'zh')
      url.searchParams.set('format', 'json')
      const response = await this.fetchImpl(url.toString(), {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      payload = (await response.json()) as GeocodeResponse
    } catch (error) {
      console.error('[weather] 城市查询失败', error)
      throw new Error('查询城市失败，请检查网络后重试', { cause: error })
    }
    const first = payload.results?.[0]
    if (!first || typeof first.name !== 'string') {
      throw new Error('没有找到这个城市，换个写法试试？')
    }
    return {
      name: first.name,
      latitude: num(first.latitude),
      longitude: num(first.longitude),
    }
  }
}
