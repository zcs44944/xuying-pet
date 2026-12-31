import { isInDnd, localDateKey, localHourKey, localTimeKey } from '@shared/domain/reminder'
import type { ReminderMessage } from '@shared/types/reminder'
import type { BirthdayService } from './birthday-service'
import type { FestivalService } from './festival-service'
import type { RandomEventService } from './random-event-service'
import type { ReminderService } from './reminder-service'
import type { SettingsService } from './settings-service'
import type { WeatherService } from './weather-service'

export interface ReminderSchedulerDeps {
  settingsService: SettingsService
  reminderService: ReminderService
  birthdayService: BirthdayService
  festivalService: FestivalService
  weatherService: WeatherService
  randomEventService: RandomEventService
  /** 把提醒消息投递给桌宠窗口 */
  deliver: (message: ReminderMessage) => void
  clock?: () => number
  /** 轮询间隔（毫秒），默认 30 秒 */
  pollIntervalMs?: number
}

/** 启动后首次 tick 的延迟（留出渲染进程加载时间） */
const BOOTSTRAP_DELAY_MS = 4000

const DEFAULT_POLL_INTERVAL_MS = 30_000

/**
 * 提醒调度器（主进程）：每 30 秒检查一次当前时间，触发
 * 整点报时、久坐提醒、睡觉提醒、自定义日程、节日节气、生日纪念、天气提醒与随机事件。
 *
 * - 勿扰时段内静默全部主动消息（整点 / 久坐 / 自定义 / 节日 / 生日 / 天气 / 随机事件）；
 * - 同类提醒用「日期 / 小时 / 间隔窗口」作为去重键，保证只触发一次；
 * - 单次 tick 内出现异常不会中断后续调度。
 */
export class ReminderScheduler {
  private readonly deps: ReminderSchedulerDeps
  private readonly clock: () => number
  private readonly pollIntervalMs: number
  private readonly firedKeys = new Set<string>()
  private intervalTimer: ReturnType<typeof setInterval> | null = null
  private bootstrapTimer: ReturnType<typeof setTimeout> | null = null
  private lastSitAt: number | null = null
  private ticking = false

  constructor(deps: ReminderSchedulerDeps) {
    this.deps = deps
    this.clock = deps.clock ?? (() => Date.now())
    this.pollIntervalMs = deps.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS
  }

  /** 启动调度：延迟数秒后执行首次 tick，之后定时轮询 */
  start(): void {
    if (this.intervalTimer !== null) {
      return
    }
    this.bootstrapTimer = setTimeout(() => {
      this.bootstrapTimer = null
      void this.tick()
    }, BOOTSTRAP_DELAY_MS)
    this.intervalTimer = setInterval(() => {
      void this.tick()
    }, this.pollIntervalMs)
  }

  /** 停止调度 */
  stop(): void {
    if (this.bootstrapTimer !== null) {
      clearTimeout(this.bootstrapTimer)
      this.bootstrapTimer = null
    }
    if (this.intervalTimer !== null) {
      clearInterval(this.intervalTimer)
      this.intervalTimer = null
    }
  }

  /** 执行一次检查（测试可直接 await 调用） */
  async tick(now = this.clock()): Promise<void> {
    if (this.ticking) {
      return
    }
    this.ticking = true
    try {
      await this.runTick(now)
    } catch (error) {
      console.error('[reminder] 调度执行失败', error)
    } finally {
      this.ticking = false
    }
  }

  private fire(key: string): boolean {
    if (this.firedKeys.has(key)) {
      return false
    }
    this.firedKeys.add(key)
    return true
  }

  private async runTick(now: number): Promise<void> {
    const date = new Date(now)
    const dateKey = localDateKey(date)
    const timeKey = localTimeKey(date)
    const hour = date.getHours()
    const { settingsService, reminderService, deliver } = this.deps
    const settings = settingsService.getReminderSettings()
    const { custom } = reminderService.getState()

    // 久坐计时：无论是否勿扰都持续推进；关闭久坐提醒时重置
    if (!settings.sitEnabled) {
      this.lastSitAt = null
    } else {
      this.lastSitAt ??= now
    }

    // 勿扰时段：静默全部主动提醒
    if (isInDnd(date, settings.dndEnabled, settings.dndStart, settings.dndEnd)) {
      return
    }

    // 1. 整点报时
    if (settings.hourlyChime && date.getMinutes() === 0) {
      if (hour >= settings.hourlyStart && hour <= settings.hourlyEnd) {
        const key = `hourly:${localHourKey(date)}`
        if (this.fire(key)) {
          deliver({
            kind: 'hourly',
            text: `${hour} 点整啦～记得喝口水，顺便让眼睛休息一下吧！`,
            action: 'wave',
          })
        }
      }
    }

    // 2. 久坐提醒
    if (settings.sitEnabled && this.lastSitAt !== null) {
      const intervalMs = settings.sitIntervalMin * 60_000
      if (now - this.lastSitAt >= intervalMs) {
        const key = `sit:${String(Math.floor(now / intervalMs))}`
        if (this.fire(key)) {
          this.lastSitAt = now
          deliver({
            kind: 'sit',
            text: `已经坐了 ${settings.sitIntervalMin} 分钟啦，起来活动活动肩颈吧～`,
            action: 'stretch',
          })
        }
      }
    }

    // 3. 睡觉提醒
    if (settings.sleepEnabled && timeKey === settings.sleepTime) {
      const key = `sleep:${dateKey}`
      if (this.fire(key)) {
        deliver({
          kind: 'sleep',
          text: '时间不早啦，该准备睡觉了哦～晚安，明天见！',
          action: 'sleep',
        })
      }
    }

    // 4. 自定义日程
    for (const reminder of custom) {
      if (!reminder.enabled || reminder.time !== timeKey) {
        continue
      }
      const key = `custom:${reminder.id}:${dateKey}`
      if (this.fire(key)) {
        deliver({ kind: 'custom', text: reminder.title, action: 'wave' })
      }
    }

    // 5. 节日 / 节气
    if (settings.festivalEnabled) {
      const key = `festival:${dateKey}`
      if (this.fire(key)) {
        const message = this.deps.festivalService.getTodayMessage(now)
        if (message) {
          deliver({ kind: 'festival', text: message, action: 'wave' })
        }
      }
    }

    // 6. 生日 / 纪念日（当天 + 提前提醒）
    if (settings.birthdayEnabled) {
      for (const item of this.deps.birthdayService.getToday(now)) {
        const key = `birthday:${item.record.id}:${dateKey}`
        if (this.fire(key)) {
          deliver({
            kind: 'birthday',
            text: `今天是「${item.record.title}」！生日快乐呀～今天也要开开心心的！`,
            action: 'gift',
          })
        }
      }
      for (const item of this.deps.birthdayService.getAdvanceReminders(now)) {
        const key = `birthday-remind:${item.record.id}:${dateKey}`
        if (this.fire(key)) {
          deliver({
            kind: 'birthday',
            text: `再过 ${item.daysLeft} 天就是「${item.record.title}」啦，记得提前准备一下哦～`,
            action: 'wave',
          })
        }
      }
    }

    // 7. 天气提醒（天气服务内部有 30 分钟缓存）
    const alerts = await this.deps.weatherService.getAlerts(now)
    for (const alert of alerts) {
      const key = `weather:${alert.code}:${dateKey}`
      if (this.fire(key)) {
        deliver({ kind: 'weather', text: alert.text, action: 'surprised' })
      }
    }

    // 8. 随机事件：到点主动发布
    this.deps.randomEventService.tick(now)
  }
}
