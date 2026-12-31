/**
 * IPC 通道常量。
 * 约定：`域:动作`；所有通道必须在此登记，禁止在业务代码中硬编码字符串。
 */
export const IPC_CHANNELS = {
  /** 获取应用基础信息（名称、版本、平台、运行时版本） */
  appGetInfo: 'app:get-info',
} as const

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
