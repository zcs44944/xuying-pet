import type { TeaseLevel } from '@shared/types/settings'
import { DEFAULT_BUBBLE_DURATION_MS, useBubbleStore } from '@/stores/bubble-store'
import { usePetStatusStore } from '@/stores/pet-status-store'
import { getGreetingScene, pickLine, renderLine, type ChatScene } from './lines'

/** 默认主人称呼（尚未加载到配置时兜底） */
export const DEFAULT_OWNER_NAME = '主人'

/** 当前生效的主人称呼（来自配置中心保存的桌宠资料） */
export function getOwnerName(): string {
  return usePetStatusStore.getState().snapshot?.profile.ownerName ?? DEFAULT_OWNER_NAME
}

/** 当前生效的吐槽强度（来自心情养成设置） */
export function getTeaseLevel(): TeaseLevel {
  return usePetStatusStore.getState().snapshot?.teaseLevel ?? 'normal'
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
  const line = renderLine(pickLine(scene, Math.random, getTeaseLevel()), {
    owner: getOwnerName(),
    ...vars,
  })
  useBubbleStore.getState().show(line, options.durationMs)
  return line
}

/** 直接显示一段完整文案（用于主进程推送的提醒 / 随机事件完成反馈） */
export function sayText(text: string, options: SayOptions = {}): void {
  useBubbleStore.getState().show(text, options.durationMs ?? DEFAULT_BUBBLE_DURATION_MS)
}

export { getGreetingScene, pickLine, renderLine }
export type { ChatScene }
