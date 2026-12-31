import { useBubbleStore } from '@/stores/bubble-store'
import { usePetStatusStore } from '@/stores/pet-status-store'
import { getGreetingScene, pickLine, renderLine, type ChatScene } from './lines'

/** 默认主人称呼（尚未加载到配置时兜底） */
export const DEFAULT_OWNER_NAME = '主人'

/** 当前生效的主人称呼（来自配置中心保存的桌宠资料） */
export function getOwnerName(): string {
  return usePetStatusStore.getState().snapshot?.profile.ownerName ?? DEFAULT_OWNER_NAME
}

export interface SayOptions {
  /** 气泡展示时长（毫秒） */
  durationMs?: number
}

/**
 * 按场景说一句随机台词，并显示在气泡里。
 *
 * @param scene 台词场景
 * @param vars 模板变量（如 `{ name: '女仆' }`），`owner` 默认已注入
 * @returns 实际展示的台词文本
 */
export function say(
  scene: ChatScene,
  vars: Record<string, string> = {},
  options: SayOptions = {},
): string {
  const line = renderLine(pickLine(scene), { owner: getOwnerName(), ...vars })
  useBubbleStore.getState().show(line, options.durationMs)
  return line
}

export { getGreetingScene, pickLine, renderLine }
export type { ChatScene }
