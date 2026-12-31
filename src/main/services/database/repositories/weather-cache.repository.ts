import type { AppDatabase } from '../database'

interface WeatherCacheRow {
  location: string
  payload: string
  fetched_at: number
}

/** 天气缓存读写 */
export interface WeatherCacheEntry {
  location: string
  payload: string
  fetchedAt: number
}

/** weather_cache 表访问（单行，id 恒为 1） */
export class WeatherCacheRepository {
  private readonly db: AppDatabase

  constructor(db: AppDatabase) {
    this.db = db
  }

  get(): WeatherCacheEntry | null {
    const row = this.db.get<WeatherCacheRow>(
      'SELECT location, payload, fetched_at FROM weather_cache WHERE id = 1',
    )
    if (!row) {
      return null
    }
    return { location: row.location, payload: row.payload, fetchedAt: row.fetched_at }
  }

  save(location: string, payload: string, fetchedAt: number): void {
    this.db.run(
      `INSERT INTO weather_cache (id, location, payload, fetched_at) VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         location = excluded.location,
         payload = excluded.payload,
         fetched_at = excluded.fetched_at`,
      [location, payload, fetchedAt],
    )
  }
}
