import { AppDatabase } from './database/database'
import { PetService } from './pet-service'

let database: AppDatabase | null = null
let petService: PetService | null = null

/**
 * 初始化桌宠状态服务（打开数据库）。
 * 在 app ready 后、注册 IPC 之前调用。
 */
export async function initPetService(dbPath: string): Promise<void> {
  database = await AppDatabase.open(dbPath)
  petService = new PetService(database)
}

/** 获取已初始化的桌宠状态服务 */
export function getPetService(): PetService {
  if (!petService) {
    throw new Error('PetService 尚未初始化')
  }
  return petService
}

/** 关闭数据库（应用退出前调用） */
export function closePetService(): void {
  database?.close()
  database = null
  petService = null
}
