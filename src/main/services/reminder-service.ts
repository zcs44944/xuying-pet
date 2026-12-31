import { isValidTimeString } from '@shared/domain/reminder'
import type { CustomReminder, ReminderSettings, ReminderState } from '@shared/types/reminder'
import type { AppDatabase } from './database/database'
import { RemindersRepository } from './database/repositories/reminders.repository'
import type { SettingsService } from './settings-service'

export interface ReminderServiceOptions {
  clock?: () => number
}

/** 提醒服务（主进程）：提醒设置 + 自定义每日提醒 */
export class ReminderService {
  private readonly settingsService: SettingsService
  private readonly repo: RemindersRepository
  private readonly clock: () => number

  constructor(
    db: AppDatabase,
    settingsService: SettingsService,
    options: ReminderServiceOptions = {},
  ) {
    this.settingsService = settingsService
    this.repo = new RemindersRepository(db)
    this.clock = options.clock ?? (() => Date.now())
  }

  /** 读取提醒设置与自定义提醒列表 */
  getState(): ReminderState {
    return {
      settings: this.settingsService.getReminderSettings(),
      custom: this.repo.listCustom(),
    }
  }

  /** 保存提醒设置 */
  saveSettings(input: ReminderSettings): ReminderState {
    this.settingsService.saveReminderSettings(input)
    return this.getState()
  }

  /**
   * 整体替换自定义提醒列表。
   *
   * @throws 时间格式不合法时抛出异常（不修改数据）
   */
  saveCustom(list: readonly CustomReminder[]): ReminderState {
    for (const item of list) {
      if (!isValidTimeString(item.time)) {
        throw new Error(`提醒时间格式不正确：${item.time}`)
      }
    }
    this.repo.replaceCustom(list, this.clock())
    return this.getState()
  }
}
