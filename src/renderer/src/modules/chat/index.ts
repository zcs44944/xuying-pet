import { useBubbleStore } from '@/stores/bubble-store'
import { getGreetingScene, pickLine, renderLine, type ChatScene } from './lines'

/** 默认主人称呼（后续由配置中心读取用户设置替换） */
export const DEFAULT_OWNER_NAME = '主人'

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
  const line = renderLine(pickLine(scene), { owner: DEFAULT_OWNER_NAME, ...vars })
  useBubbleStore.getState().show(line, options.durationMs)
  return line
}

export { getGreetingScene, pickLine, renderLine }
export type { ChatScene }
