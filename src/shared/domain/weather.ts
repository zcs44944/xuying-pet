import type { WeatherAlert, WeatherAlertSettings, WeatherSnapshot } from '@shared/types/weather'

/** 天气状况文案与图标 */
export interface WeatherConditionMeta {
  label: string
  emoji: string
}

const WEATHER_CONDITIONS: Record<number, WeatherConditionMeta> = {
  0: { label: '晴', emoji: '☀️' },
  1: { label: '晴间多云', emoji: '🌤️' },
  2: { label: '多云', emoji: '⛅' },
  3: { label: '阴', emoji: '☁️' },
  45: { label: '有雾', emoji: '🌫️' },
  48: { label: '雾凇', emoji: '🌫️' },
  51: { label: '小毛毛雨', emoji: '🌦️' },
  53: { label: '毛毛雨', emoji: '🌦️' },
  55: { label: '大毛毛雨', emoji: '🌦️' },
  56: { label: '冻毛毛雨', emoji: '🌧️' },
  57: { label: '强冻毛毛雨', emoji: '🌧️' },
  61: { label: '小雨', emoji: '🌦️' },
  63: { label: '中雨', emoji: '🌧️' },
  65: { label: '大雨', emoji: '🌧️' },
  66: { label: '冻雨', emoji: '🌧️' },
  67: { label: '强冻雨', emoji: '🌧️' },
  71: { label: '小雪', emoji: '🌨️' },
  73: { label: '中雪', emoji: '🌨️' },
  75: { label: '大雪', emoji: '❄️' },
  77: { label: '米雪', emoji: '🌨️' },
  80: { label: '阵雨', emoji: '🌦️' },
  81: { label: '强阵雨', emoji: '🌧️' },
  82: { label: '暴雨', emoji: '⛈️' },
  85: { label: '阵雪', emoji: '🌨️' },
  86: { label: '强阵雪', emoji: '❄️' },
  95: { label: '雷阵雨', emoji: '⛈️' },
  96: { label: '雷阵雨伴冰雹', emoji: '⛈️' },
  99: { label: '强雷阵雨伴冰雹', emoji: '⛈️' },
}

/** 按 WMO 天气代码取文案与图标 */
export function getWeatherCondition(code: number): WeatherConditionMeta {
  return WEATHER_CONDITIONS[code] ?? { label: '未知天气', emoji: '🌡️' }
}

/** 是否为降雪类天气代码 */
export function isSnowCode(code: number): boolean {
  return code === 71 || code === 73 || code === 75 || code === 77 || code === 85 || code === 86
}

/**
 * 在逐小时时间序列中找到不早于 `currentTime` 的第一个小时下标。
 * 时间格式均为 Open-Meteo 的本地 ISO 字符串（`YYYY-MM-DDTHH:mm`）。
 */
export function findNextHourlyIndex(times: readonly string[], currentTime: string): number {
  const currentHour = `${currentTime.slice(0, 13)}:00`
  const index = times.findIndex((time) => time >= currentHour)
  return index >= 0 ? index : 0
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * 根据天气快照与提醒开关推导天气提醒（纯函数）。
 * 只返回已启用类别中触发的提醒，按 雨 / 雪 / 冷 / 热 / 温差 / 风 顺序输出。
 */
export function evaluateWeatherAlerts(
  snapshot: WeatherSnapshot,
  flags: WeatherAlertSettings,
): WeatherAlert[] {
  const alerts: WeatherAlert[] = []
  const upcoming = snapshot.hourly.slice(0, 6)
  const maxRainProbability = upcoming.reduce(
    (max, point) => Math.max(max, point.precipitationProbability),
    0,
  )
  const rainSum = upcoming.reduce((sum, point) => sum + point.precipitation, 0)
  const willSnow =
    isSnowCode(snapshot.current.weatherCode) ||
    upcoming.some((point) => isSnowCode(point.weatherCode))

  if (flags.snow && willSnow) {
    alerts.push({ code: 'snow', text: '外面可能会下雪，注意保暖、小心路滑哦～' })
  }
  if (flags.rain && !willSnow && (maxRainProbability >= 60 || rainSum >= 1)) {
    alerts.push({ code: 'rain', text: '接下来几个小时内可能会下雨，出门记得带伞呀！' })
  }

  if (flags.temperature) {
    const feelsLike = snapshot.current.apparentTemperature
    if (feelsLike <= 8) {
      alerts.push({
        code: 'cold',
        text: `现在体感只有 ${round1(feelsLike)}°C，多穿一件衣服再出门呀～`,
      })
    } else if (feelsLike >= 32) {
      alerts.push({
        code: 'hot',
        text: `今天好热呀（体感 ${round1(feelsLike)}°C），记得及时补水、注意防暑～`,
      })
    }
    const gap = snapshot.daily.maxTemp - snapshot.daily.minTemp
    if (gap >= 10) {
      alerts.push({
        code: 'temp-gap',
        text: `今天早晚温差有 ${round1(gap)}°C，出门注意增减衣物～`,
      })
    }
  }

  if (flags.wind && snapshot.current.windSpeed >= 8) {
    alerts.push({
      code: 'wind',
      text: `外面风有点大（${round1(snapshot.current.windSpeed)} m/s），出门注意安全～`,
    })
  }

  return alerts
}
