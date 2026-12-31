/** 天气提醒开关 */
export interface WeatherAlertSettings {
  /** 降雨 / 降雪提醒 */
  rain: boolean
  /** 降温 / 高温 / 温差提醒 */
  temperature: boolean
  /** 大风提醒 */
  wind: boolean
  /** 下雪提醒 */
  snow: boolean
}

/** 天气设置（user_settings key: weather） */
export interface WeatherSettings {
  /** 是否开启天气管家（包含定时拉取与主动提醒） */
  enabled: boolean
  /** 手动设置的城市名称 */
  city: string
  /** 城市纬度（由城市名地理编码得到） */
  latitude: number | null
  /** 城市经度 */
  longitude: number | null
  alerts: WeatherAlertSettings
}

export const DEFAULT_WEATHER_SETTINGS: WeatherSettings = {
  enabled: false,
  city: '',
  latitude: null,
  longitude: null,
  alerts: { rain: true, temperature: true, wind: true, snow: true },
}

/** 当前天气（Open-Meteo current） */
export interface WeatherCurrent {
  temperature: number
  apparentTemperature: number
  humidity: number
  windSpeed: number
  precipitation: number
  weatherCode: number
  isDay: boolean
}

/** 未来逐小时预报（展示用，最多取 12 条） */
export interface WeatherHourPoint {
  /** ISO 时间字符串（城市本地时间） */
  time: string
  temperature: number
  precipitationProbability: number
  precipitation: number
  weatherCode: number
}

/** 天气快照（缓存到 weather_cache 表） */
export interface WeatherSnapshot {
  locationName: string
  latitude: number
  longitude: number
  fetchedAt: number
  current: WeatherCurrent
  hourly: WeatherHourPoint[]
  daily: {
    maxTemp: number
    minTemp: number
  }
}

/** 天气提醒（由快照推导出的纯数据） */
export interface WeatherAlert {
  code: WeatherAlertCode
  text: string
}

export type WeatherAlertCode = 'rain' | 'snow' | 'cold' | 'hot' | 'temp-gap' | 'wind'

/** 天气页面状态（IPC 返回） */
export interface WeatherState {
  settings: WeatherSettings
  snapshot: WeatherSnapshot | null
  /** 快照是否已过期（超过缓存时间或强制刷新失败） */
  stale: boolean
}
