/** 解析 HH:mm 为当天分钟数（非法格式返回 null） */
export function parseTimeToMinutes(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim())
  if (!match) {
    return null
  }
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null
  }
  return hours * 60 + minutes
}

/** 是否为合法的两位 HH:mm 时间字符串（与设置页 / 表单校验保持一致） */
export function isValidTimeString(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
}

/**
 * 判断当前时间是否处于勿扰时段（支持跨午夜，如 22:30 ~ 07:30）。
 * 起止时间相同视为未设置时段（不生效）。
 */
export function isInDnd(now: Date, enabled: boolean, start: string, end: string): boolean {
  if (!enabled) {
    return false
  }
  const startMinutes = parseTimeToMinutes(start)
  const endMinutes = parseTimeToMinutes(end)
  if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) {
    return false
  }
  const current = now.getHours() * 60 + now.getMinutes()
  if (startMinutes < endMinutes) {
    return current >= startMinutes && current < endMinutes
  }
  return current >= startMinutes || current < endMinutes
}

/** 本地日期键 YYYY-MM-DD */
export function localDateKey(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 本地小时键 YYYY-MM-DDTHH */
export function localHourKey(date: Date): string {
  return `${localDateKey(date)}T${String(date.getHours()).padStart(2, '0')}`
}

/** 本地时间 HH:mm */
export function localTimeKey(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}
