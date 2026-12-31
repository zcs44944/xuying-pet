import { describe, expect, it, vi } from 'vitest'
import {
  evaluateWeatherAlerts,
  findNextHourlyIndex,
  getWeatherCondition,
  isSnowCode,
} from '@shared/domain/weather'
import type { WeatherSnapshot } from '@shared/types/weather'
import { AppDatabase } from '../../src/main/services/database/database'
import { SettingsService } from '../../src/main/services/settings-service'
import {
  WEATHER_CACHE_TTL_MS,
  WeatherService,
  parseForecastPayload,
} from '../../src/main/services/weather-service'

function makeSnapshot(patch: Partial<WeatherSnapshot> = {}): WeatherSnapshot {
  const base: WeatherSnapshot = {
    locationName: '北京',
    latitude: 39.9,
    longitude: 116.4,
    fetchedAt: 1000,
    current: {
      temperature: 20,
      apparentTemperature: 20,
      humidity: 50,
      windSpeed: 3,
      precipitation: 0,
      weatherCode: 1,
      isDay: true,
    },
    hourly: Array.from({ length: 6 }, (_, index) => ({
      time: `2027-01-15T${String(10 + index).padStart(2, '0')}:00`,
      temperature: 20,
      precipitationProbability: 10,
      precipitation: 0,
      weatherCode: 1,
    })),
    daily: { maxTemp: 24, minTemp: 18 },
  }
  return {
    ...base,
    ...patch,
    current: { ...base.current, ...(patch.current ?? {}) },
    hourly: patch.hourly ?? base.hourly,
    daily: { ...base.daily, ...(patch.daily ?? {}) },
  }
}

const ALL_ALERTS = { rain: true, temperature: true, wind: true, snow: true }

describe('天气代码与工具函数', () => {
  it('常见天气代码有对应文案，未知代码有兜底', () => {
    expect(getWeatherCondition(0).label).toBe('晴')
    expect(getWeatherCondition(61).label).toBe('小雨')
    expect(getWeatherCondition(999).label).toBe('未知天气')
  })

  it('识别降雪类代码', () => {
    expect(isSnowCode(71)).toBe(true)
    expect(isSnowCode(86)).toBe(true)
    expect(isSnowCode(61)).toBe(false)
  })

  it('findNextHourlyIndex 找到不早于当前时间的第一个小时', () => {
    const times = ['2027-01-15T09:00', '2027-01-15T10:00', '2027-01-15T11:00']
    expect(findNextHourlyIndex(times, '2027-01-15T10:15')).toBe(1)
    expect(findNextHourlyIndex(times, '2027-01-15T08:00')).toBe(0)
    expect(findNextHourlyIndex(times, '2027-01-15T23:00')).toBe(0)
  })
})

describe('evaluateWeatherAlerts', () => {
  it('降雨概率高时提醒带伞，关闭开关后不提醒', () => {
    const snapshot = makeSnapshot()
    snapshot.hourly[1] = { ...snapshot.hourly[1]!, precipitationProbability: 70 }
    const alerts = evaluateWeatherAlerts(snapshot, ALL_ALERTS)
    expect(alerts.some((alert) => alert.code === 'rain' && alert.text.includes('带伞'))).toBe(true)
    expect(
      evaluateWeatherAlerts(snapshot, { ...ALL_ALERTS, rain: false }).some(
        (a) => a.code === 'rain',
      ),
    ).toBe(false)
  })

  it('下雪时不重复提示下雨，关闭下雪开关后不提醒', () => {
    const snapshot = makeSnapshot({ current: { ...makeSnapshot().current, weatherCode: 71 } })
    snapshot.hourly[0] = { ...snapshot.hourly[0]!, precipitationProbability: 90 }
    const alerts = evaluateWeatherAlerts(snapshot, ALL_ALERTS)
    expect(alerts.some((alert) => alert.code === 'snow')).toBe(true)
    expect(alerts.some((alert) => alert.code === 'rain')).toBe(false)
    expect(
      evaluateWeatherAlerts(snapshot, { ...ALL_ALERTS, snow: false }).some(
        (a) => a.code === 'snow',
      ),
    ).toBe(false)
  })

  it('体感偏冷 / 偏热 / 温差大分别给出提醒', () => {
    const cold = makeSnapshot({ current: { ...makeSnapshot().current, apparentTemperature: 5 } })
    expect(evaluateWeatherAlerts(cold, ALL_ALERTS).some((a) => a.code === 'cold')).toBe(true)

    const hot = makeSnapshot({ current: { ...makeSnapshot().current, apparentTemperature: 34 } })
    expect(evaluateWeatherAlerts(hot, ALL_ALERTS).some((a) => a.code === 'hot')).toBe(true)

    const gap = makeSnapshot({ daily: { maxTemp: 30, minTemp: 16 } })
    expect(evaluateWeatherAlerts(gap, ALL_ALERTS).some((a) => a.code === 'temp-gap')).toBe(true)

    expect(
      evaluateWeatherAlerts(cold, { ...ALL_ALERTS, temperature: false }).some(
        (a) => a.code === 'cold',
      ),
    ).toBe(false)
  })

  it('大风提醒阈值', () => {
    const windy = makeSnapshot({ current: { ...makeSnapshot().current, windSpeed: 9 } })
    expect(evaluateWeatherAlerts(windy, ALL_ALERTS).some((a) => a.code === 'wind')).toBe(true)
    const calm = makeSnapshot({ current: { ...makeSnapshot().current, windSpeed: 4 } })
    expect(evaluateWeatherAlerts(calm, ALL_ALERTS).some((a) => a.code === 'wind')).toBe(false)
  })
})

describe('parseForecastPayload', () => {
  it('解析当前天气、未来 12 小时与今日高低温', () => {
    const payload = {
      current: {
        time: '2027-01-15T10:15',
        temperature_2m: 12.5,
        apparent_temperature: 10,
        relative_humidity_2m: 55,
        precipitation: 0,
        weather_code: 3,
        wind_speed_10m: 4.2,
        is_day: 1,
      },
      hourly: {
        time: Array.from(
          { length: 24 },
          (_, hour) => `2027-01-15T${String(hour).padStart(2, '0')}:00`,
        ),
        temperature_2m: Array.from({ length: 24 }, (_, hour) => hour),
        precipitation_probability: Array.from({ length: 24 }, (_, hour) => hour * 2),
        precipitation: Array.from({ length: 24 }, () => 0),
        weather_code: Array.from({ length: 24 }, () => 2),
      },
      daily: { temperature_2m_max: [18], temperature_2m_min: [6] },
    }
    const snapshot = parseForecastPayload(payload, '北京', 39.9, 116.4, 1000)
    expect(snapshot.current.temperature).toBe(12.5)
    expect(snapshot.current.apparentTemperature).toBe(10)
    expect(snapshot.current.isDay).toBe(true)
    expect(snapshot.daily).toEqual({ maxTemp: 18, minTemp: 6 })
    expect(snapshot.hourly).toHaveLength(12)
    expect(snapshot.hourly[0]?.time).toBe('2027-01-15T10:00')
    expect(snapshot.hourly[0]?.precipitationProbability).toBe(20)
  })

  it('字段缺失时给出安全兜底', () => {
    const snapshot = parseForecastPayload({}, '未知', 0, 0, 1000)
    expect(snapshot.current.temperature).toBe(0)
    expect(snapshot.hourly).toEqual([])
    expect(snapshot.daily).toEqual({ maxTemp: 0, minTemp: 0 })
  })
})

interface MockFetchCall {
  url: string
}

function createMockFetch(forecast: Record<string, unknown>): {
  fetchImpl: typeof fetch
  calls: MockFetchCall[]
} {
  const calls: MockFetchCall[] = []
  const fetchImpl = ((input: string | URL | Request) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    calls.push({ url })
    const respond = (data: unknown): Promise<Response> =>
      Promise.resolve({ ok: true, json: () => Promise.resolve(data) } as unknown as Response)
    if (url.includes('/v1/search')) {
      if (url.includes(encodeURIComponent('火星'))) {
        return respond({ results: [] })
      }
      return respond({ results: [{ name: '北京', latitude: 39.9, longitude: 116.4 }] })
    }
    return respond(forecast)
  }) as unknown as typeof fetch
  return { fetchImpl, calls }
}

const FORECAST_FIXTURE = {
  current: {
    time: '2027-01-15T10:00',
    temperature_2m: 12,
    apparent_temperature: 6,
    relative_humidity_2m: 50,
    precipitation: 0.5,
    weather_code: 61,
    wind_speed_10m: 5,
    is_day: 1,
  },
  hourly: {
    time: Array.from(
      { length: 6 },
      (_, index) => `2027-01-15T${String(10 + index).padStart(2, '0')}:00`,
    ),
    temperature_2m: [12, 13, 14, 15, 14, 13],
    precipitation_probability: [80, 70, 40, 20, 10, 10],
    precipitation: [0.8, 0.4, 0, 0, 0, 0],
    weather_code: [61, 61, 3, 3, 2, 1],
  },
  daily: { temperature_2m_max: [16], temperature_2m_min: [5] },
}

async function createHarness(): Promise<{
  db: AppDatabase
  settings: SettingsService
  weather: WeatherService
  calls: MockFetchCall[]
  setNow: (value: number) => void
}> {
  const db = await AppDatabase.openInMemory()
  let now = 1_800_000_000_000
  const settings = new SettingsService(db, { clock: () => now })
  const mock = createMockFetch(FORECAST_FIXTURE)
  const weather = new WeatherService(db, settings, {
    fetchImpl: mock.fetchImpl,
    clock: () => now,
  })
  return {
    db,
    settings,
    weather,
    calls: mock.calls,
    setNow: (value: number) => {
      now = value
    },
  }
}

describe('WeatherService', () => {
  it('按城市查询坐标并保存，随后拉取一次天气', async () => {
    const harness = await createHarness()
    const state = await harness.weather.updateCity('北京')
    expect(state.settings.city).toBe('北京')
    expect(state.settings.latitude).toBe(39.9)
    expect(state.settings.longitude).toBe(116.4)
    expect(state.snapshot?.locationName).toBe('北京')
    expect(state.snapshot?.current.weatherCode).toBe(61)
    expect(harness.calls).toHaveLength(2)
    harness.db.close()
  })

  it('查不到城市时抛出可读异常且不修改设置', async () => {
    const harness = await createHarness()
    await expect(harness.weather.updateCity('火星')).rejects.toThrow('没有找到这个城市')
    expect(harness.weather.getSettings().city).toBe('')
    harness.db.close()
  })

  it('30 分钟内复用缓存，force 或过期后重新请求', async () => {
    const harness = await createHarness()
    await harness.weather.updateCity('北京')
    expect(harness.calls).toHaveLength(2)

    await harness.weather.refresh()
    expect(harness.calls).toHaveLength(2)

    harness.setNow(1_800_000_000_000 + WEATHER_CACHE_TTL_MS + 1)
    await harness.weather.refresh()
    expect(harness.calls).toHaveLength(3)

    await harness.weather.refresh(true)
    expect(harness.calls).toHaveLength(4)
    harness.db.close()
  })

  it('请求失败时保留上一次缓存并标记过期', async () => {
    const harness = await createHarness()
    await harness.weather.updateCity('北京')
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    harness.setNow(1_800_000_000_000 + WEATHER_CACHE_TTL_MS + 1)
    // 模拟网络失败：替换 fetch 为抛错实现
    const failingWeather = new WeatherService(harness.db, harness.settings, {
      fetchImpl: (() => Promise.reject(new Error('网络不可用'))) as unknown as typeof fetch,
      clock: () => 1_800_000_000_000 + WEATHER_CACHE_TTL_MS + 1,
    })
    const snapshot = await failingWeather.refresh()
    expect(snapshot?.locationName).toBe('北京')
    const state = failingWeather.getState()
    expect(state.stale).toBe(true)
    errorSpy.mockRestore()
    harness.db.close()
  })

  it('未开启天气管家时不产生提醒', async () => {
    const harness = await createHarness()
    await harness.weather.updateCity('北京')
    expect(await harness.weather.getAlerts()).toEqual([])
    harness.db.close()
  })

  it('开启后根据快照产生天气提醒', async () => {
    const harness = await createHarness()
    await harness.weather.updateCity('北京')
    const settings = harness.weather.getSettings()
    harness.weather.saveSettings({ ...settings, enabled: true })
    const alerts = await harness.weather.getAlerts()
    const codes = alerts.map((alert) => alert.code)
    expect(codes).toContain('rain')
    expect(codes).toContain('cold')
    expect(codes).toContain('temp-gap')
    harness.db.close()
  })
})
