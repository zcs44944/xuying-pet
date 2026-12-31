import { Solar } from 'lunar-javascript'
import type { FestivalKind, FestivalOccurrence } from '@shared/types/calendar'

/** 常见节日 / 节气的默认提醒文案（可被 festival_copy 表覆盖） */
const FESTIVAL_TEXTS: Record<string, string> = {
  元旦: '新年快乐！新的一年也要一起加油呀～',
  春节: '春节快乐！新年红红火火，记得和家人吃顿好的～',
  元宵节: '元宵节快乐～记得吃碗汤圆，团团圆圆！',
  端午节: '端午节到啦，记得吃粽子哦～',
  七夕节: '七夕快乐呀～今天也要甜甜的！',
  中秋节: '中秋快乐！今晚记得抬头看看月亮，吃块月饼～',
  重阳节: '重阳节啦，记得给家里的长辈打个电话问候一下～',
  冬至: '冬至到啦，北方吃饺子、南方吃汤圆，你那边吃什么呢？',
  除夕: '除夕快乐！辞旧迎新，今晚记得吃顿团圆饭～',
  圣诞节: '圣诞快乐！今天是会收到礼物的日子哦～',
  万圣节: '万圣节快乐！不给糖就捣蛋～',
  情人节: '情人节快乐！今天也要甜甜蜜蜜的～',
  劳动节: '劳动节快乐！辛苦啦，今天好好休息一下吧～',
  国庆节: '国庆节快乐！假期玩得开心，注意安全～',
  儿童节: '儿童节快乐！今天可以理直气壮地幼稚一下～',
}

/** 单个节日 / 节气的基础信息（不含日期与自定义文案） */
export interface FestivalSeed {
  id: string
  name: string
  kind: FestivalKind
  defaultText: string
}

const FESTIVAL_ID_PREFIX: Record<FestivalKind, string> = {
  solar: 'solar',
  lunar: 'lunar',
  'solar-term': 'term',
}

function defaultTextFor(kind: FestivalKind, name: string): string {
  const preset = FESTIVAL_TEXTS[name]
  if (preset) {
    return preset
  }
  if (kind === 'solar-term') {
    return `今天是${name}，节气更替，注意添减衣物哦～`
  }
  return `今天是${name}，小颖来提醒你啦～`
}

/**
 * 取某一天的全部节日 / 节气（公历节日、农历节日、二十四节气）。
 *
 * @param date 本地日期（只取年月日）
 */
export function getFestivalSeedsOnDate(date: Date): FestivalSeed[] {
  const solar = Solar.fromYmd(date.getFullYear(), date.getMonth() + 1, date.getDate())
  const lunar = solar.getLunar()
  const seeds: FestivalSeed[] = []
  const seen = new Set<string>()
  const push = (kind: FestivalKind, name: string): void => {
    const trimmed = name.trim()
    if (trimmed.length === 0) {
      return
    }
    const id = `${FESTIVAL_ID_PREFIX[kind]}:${trimmed}`
    if (seen.has(id)) {
      return
    }
    seen.add(id)
    seeds.push({ id, name: trimmed, kind, defaultText: defaultTextFor(kind, trimmed) })
  }

  for (const name of solar.getFestivals()) {
    push('solar', name)
  }
  for (const name of [...lunar.getFestivals(), ...lunar.getOtherFestivals()]) {
    push('lunar', name)
  }
  const term = lunar.getJieQi()
  if (term.length > 0) {
    push('solar-term', term)
  }
  return seeds
}

function mergeCopy(seed: FestivalSeed, overrides: Readonly<Record<string, string>>): string | null {
  const copy = overrides[seed.id]?.trim()
  return copy && copy.length > 0 ? copy : null
}

function localDayIndex(date: Date): number {
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
}

/** 今天触发的节日 / 节气（含自定义文案合并） */
export function getTodayFestivalOccurrences(
  today: Date,
  overrides: Readonly<Record<string, string>>,
): FestivalOccurrence[] {
  const dateStr = localDateString(today)
  return getFestivalSeedsOnDate(today).map((seed) => ({
    id: seed.id,
    name: seed.name,
    kind: seed.kind,
    date: dateStr,
    daysLeft: 0,
    defaultText: seed.defaultText,
    customText: mergeCopy(seed, overrides),
  }))
}

/**
 * 未来若干天内即将到来的节日 / 节气（含今天），按日期升序。
 *
 * @param days 扫描天数，默认 45 天
 * @param limit 最多返回条数，默认 10 条
 */
export function getUpcomingFestivalOccurrences(
  today: Date,
  overrides: Readonly<Record<string, string>>,
  days = 45,
  limit = 10,
): FestivalOccurrence[] {
  const result: FestivalOccurrence[] = []
  const baseIndex = localDayIndex(today)
  for (let offset = 0; offset < days && result.length < limit; offset += 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset)
    const seeds = getFestivalSeedsOnDate(date)
    if (seeds.length === 0) {
      continue
    }
    const dateStr = localDateString(date)
    for (const seed of seeds) {
      result.push({
        id: seed.id,
        name: seed.name,
        kind: seed.kind,
        date: dateStr,
        daysLeft: localDayIndex(date) - baseIndex,
        defaultText: seed.defaultText,
        customText: mergeCopy(seed, overrides),
      })
    }
  }
  return result.slice(0, limit)
}

function localDateString(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
