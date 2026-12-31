import {
  getTodayFestivalOccurrences,
  getUpcomingFestivalOccurrences,
} from '@shared/domain/festival'
import type { FestivalOccurrence } from '@shared/types/calendar'
import type { AppDatabase } from './database/database'
import { FestivalCopyRepository } from './database/repositories/festival-copy.repository'

export interface FestivalServiceOptions {
  clock?: () => number
}

/** 节日与节气服务（主进程）：公历 / 农历节日、二十四节气与自定义文案 */
export class FestivalService {
  private readonly copyRepo: FestivalCopyRepository
  private readonly clock: () => number

  constructor(db: AppDatabase, options: FestivalServiceOptions = {}) {
    this.copyRepo = new FestivalCopyRepository(db)
    this.clock = options.clock ?? (() => Date.now())
  }

  /** 全部自定义文案覆盖（festivalId -> text） */
  getCopyOverrides(): Record<string, string> {
    return this.copyRepo.getAll()
  }

  /** 今天的节日 / 节气（含自定义文案合并） */
  getTodayOccurrences(now = this.clock()): FestivalOccurrence[] {
    return getTodayFestivalOccurrences(new Date(now), this.getCopyOverrides())
  }

  /** 未来 days 天内即将到来的节日 / 节气 */
  getUpcoming(now = this.clock(), days = 45, limit = 10): FestivalOccurrence[] {
    return getUpcomingFestivalOccurrences(new Date(now), this.getCopyOverrides(), days, limit)
  }

  /**
   * 保存节日自定义文案（text 为空时恢复默认文案）。
   *
   * @returns 更新后的近期节日列表
   */
  setCopy(festivalId: string, text: string | null, now = this.clock()): FestivalOccurrence[] {
    this.copyRepo.setCopy(festivalId, text, now)
    return this.getUpcoming(now)
  }

  /** 今天第一条节日 / 节气的提醒文案（优先自定义文案）；今天没有节日时返回 null */
  getTodayMessage(now = this.clock()): string | null {
    const first = this.getTodayOccurrences(now)[0]
    if (!first) {
      return null
    }
    return first.customText ?? first.defaultText
  }
}
