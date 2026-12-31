declare module 'lunar-javascript' {
  export class Solar {
    static fromYmd(year: number, month: number, day: number): Solar
    static fromDate(date: Date): Solar
    getFestivals(): string[]
    getLunar(): Lunar
  }

  export class Lunar {
    getFestivals(): string[]
    getOtherFestivals(): string[]
    /** 当天为节气时返回节气名，否则返回空字符串 */
    getJieQi(): string
  }
}
