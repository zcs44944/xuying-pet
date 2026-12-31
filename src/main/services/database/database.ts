import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import initSqlJs, { type Database as SqlJsDatabase, type SqlJsStatic, type SqlValue } from 'sql.js'
import { MIGRATIONS } from './migrations'

export type SqlParam = SqlValue

let sqlJsPromise: Promise<SqlJsStatic> | null = null

/** 懒加载 sql.js（WASM）运行时；wasm 文件由 sql.js 自行从同目录定位 */
function loadSqlJs(): Promise<SqlJsStatic> {
  sqlJsPromise ??= initSqlJs()
  return sqlJsPromise
}

/**
 * 应用数据库：基于 sql.js（WASM 版 SQLite）的持久化封装。
 *
 * - 主进程独占，渲染进程只能通过 IPC 访问；
 * - 内存中操作数据库，每次写入后导出整库并以「临时文件 + 重命名」原子落盘；
 * - 迁移使用 `PRAGMA user_version` 版本号顺序执行。
 */
export class AppDatabase {
  private readonly db: SqlJsDatabase
  private readonly filePath: string | null
  private inTransaction = false
  private closed = false

  private constructor(db: SqlJsDatabase, filePath: string | null) {
    this.db = db
    this.filePath = filePath
  }

  /**
   * 打开（或创建）磁盘数据库文件。
   *
   * @param filePath 数据库文件绝对路径，如 `userData/xuying-pet.db`
   */
  static async open(filePath: string): Promise<AppDatabase> {
    const SQL = await loadSqlJs()
    const db = existsSync(filePath)
      ? new SQL.Database(new Uint8Array(readFileSync(filePath)))
      : new SQL.Database()
    const instance = new AppDatabase(db, filePath)
    instance.migrate()
    instance.persist()
    return instance
  }

  /** 打开内存数据库（单元测试用，不落盘） */
  static async openInMemory(): Promise<AppDatabase> {
    const SQL = await loadSqlJs()
    const instance = new AppDatabase(new SQL.Database(), null)
    instance.migrate()
    return instance
  }

  /** 当前迁移版本号 */
  get userVersion(): number {
    const result = this.db.exec('PRAGMA user_version')
    const value = result[0]?.values[0]?.[0]
    return typeof value === 'number' ? value : 0
  }

  /** 执行写语句（事务中不会立即落盘，提交时统一落盘） */
  run(sql: string, params: readonly SqlParam[] = []): void {
    this.db.run(sql, [...params])
    this.persist()
  }

  /** 查询单行 */
  get<T extends object>(sql: string, params: readonly SqlParam[] = []): T | null {
    const statement = this.db.prepare(sql)
    try {
      statement.bind([...params])
      if (!statement.step()) {
        return null
      }
      return statement.getAsObject() as unknown as T
    } finally {
      statement.free()
    }
  }

  /** 查询多行 */
  all<T extends object>(sql: string, params: readonly SqlParam[] = []): T[] {
    const statement = this.db.prepare(sql)
    try {
      statement.bind([...params])
      const rows: T[] = []
      while (statement.step()) {
        rows.push(statement.getAsObject() as unknown as T)
      }
      return rows
    } finally {
      statement.free()
    }
  }

  /**
   * 在事务中执行；支持嵌套调用（内层直接执行）。
   * 异常时回滚并继续抛出。
   */
  transaction<T>(task: () => T): T {
    if (this.inTransaction) {
      return task()
    }
    this.db.run('BEGIN')
    this.inTransaction = true
    try {
      const result = task()
      this.db.run('COMMIT')
      this.inTransaction = false
      this.persist()
      return result
    } catch (error) {
      this.db.run('ROLLBACK')
      this.inTransaction = false
      throw error
    }
  }

  /** 把内存数据库导出为文件（原子替换） */
  persist(): void {
    if (this.filePath === null || this.inTransaction || this.closed) {
      return
    }
    mkdirSync(dirname(this.filePath), { recursive: true })
    const tmpPath = `${this.filePath}.tmp`
    writeFileSync(tmpPath, this.db.export())
    renameSync(tmpPath, this.filePath)
  }

  /** 落盘并关闭数据库 */
  close(): void {
    if (this.closed) {
      return
    }
    this.persist()
    this.closed = true
    this.db.close()
  }

  /** 执行未应用的迁移 */
  private migrate(): void {
    this.db.run('BEGIN')
    try {
      let version = this.userVersion
      for (const migration of MIGRATIONS) {
        if (migration.version <= version) {
          continue
        }
        for (const statement of migration.statements) {
          this.db.run(statement)
        }
        version = migration.version
        this.db.run(`PRAGMA user_version = ${version}`)
      }
      this.db.run('COMMIT')
    } catch (error) {
      this.db.run('ROLLBACK')
      throw error
    }
  }
}
