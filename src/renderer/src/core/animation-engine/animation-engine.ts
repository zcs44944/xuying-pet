import type { AnimationRequestPayload } from '@shared/events'
import type { CharacterManifest, EffectName } from '@shared/types/character'

/** 动画引擎当前对外的快照（渲染层据此绘制角色） */
export interface AnimationSnapshot {
  /** 当前动作名 */
  action: string
  /** 立绘 / 序列帧首帧的资源 URL */
  imageUrl: string
  /** 叠加的程序化动效 */
  effect: EffectName
  /** 是否循环 */
  loop: boolean
  /** 动效周期或一次性动作时长（毫秒） */
  durationMs: number
  /** 动作优先级 0~9 */
  priority: number
  /** 每次切换递增，用作 React key 重放 CSS 动效 */
  token: number
}

/** 监听动画快照变化的回调 */
export type AnimationListener = (snapshot: AnimationSnapshot) => void

/** 相对路径 -> 资源 URL 的解析函数（便于测试注入） */
export type AssetResolver = (relativePath: string) => string

const BASE_ACTION = 'idle'
const DEFAULT_DURATION_MS = 2000

/**
 * 动作状态机。
 * - 基态为 `idle`，其余动作按优先级争夺播放权；
 * - `once`（非循环）动作播放结束后自动回到 `idle`；
 * - 循环动作保持到被更高或同优先级动作打断 / 显式回到基态；
 * - 基态立绘取当前服装的 `image`，其余动作优先取动作自身帧；
 * - 未提供帧的动作（如 BongoCat 敲击 / 鼠标跟随 / 伸展）沿用当前服装立绘并叠加程序化动效。
 */
export class AnimationEngine {
  private readonly manifest: CharacterManifest
  private readonly resolveAsset: AssetResolver
  private readonly listeners = new Set<AnimationListener>()
  private costumeId: string
  private current: AnimationSnapshot
  private timer: ReturnType<typeof setTimeout> | null = null
  private token = 0

  constructor(manifest: CharacterManifest, resolveAsset: AssetResolver, initialCostume?: string) {
    this.manifest = manifest
    this.resolveAsset = resolveAsset
    this.costumeId =
      initialCostume && manifest.costumes[initialCostume] ? initialCostume : manifest.defaultCostume
    this.current = this.buildSnapshot(BASE_ACTION, true, this.getDuration(BASE_ACTION), 0)
  }

  /** 当前动画快照 */
  getSnapshot(): AnimationSnapshot {
    return this.current
  }

  /** 当前服装 id */
  getCostumeId(): string {
    return this.costumeId
  }

  /**
   * 订阅快照变化。
   *
   * @returns 取消订阅函数
   */
  subscribe(listener: AnimationListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * 请求播放动作。
   *
   * @returns 是否被接受（优先级不足 / 未知动作 / 重复请求会返回 false）
   */
  request(req: AnimationRequestPayload): boolean {
    const definition = this.manifest.actions[req.action]
    if (!definition) {
      console.warn(`[animation] 未知动作: ${req.action}`)
      return false
    }
    const isBase = req.action === BASE_ACTION

    if (isBase && this.current.action === BASE_ACTION && !req.restart) {
      return false
    }
    if (!req.restart && this.current.action === req.action && !isBase) {
      return false
    }

    const priority = req.priority ?? definition.priority ?? 0
    if (!isBase && this.current.action !== BASE_ACTION && priority < this.current.priority) {
      return false
    }

    const loop = req.once ? false : (req.loop ?? definition.loop ?? isBase)
    const durationMs = req.durationMs ?? definition.durationMs ?? DEFAULT_DURATION_MS
    const snapshot = this.buildSnapshot(req.action, loop, durationMs, priority)
    this.apply(snapshot)
    return true
  }

  /**
   * 切换服装；若当前处于基态则立即换装显示，否则回到基态时生效。
   *
   * @returns 服装不存在时返回 false
   */
  setCostume(costumeId: string): boolean {
    if (!this.manifest.costumes[costumeId]) {
      return false
    }
    if (this.costumeId === costumeId) {
      return true
    }
    this.costumeId = costumeId
    const currentAction = this.current.action
    const currentDefinition = this.manifest.actions[currentAction]
    const usesCostumeArt = currentAction === BASE_ACTION || !currentDefinition?.frames?.length
    if (usesCostumeArt) {
      this.apply(
        this.buildSnapshot(
          currentAction,
          this.current.loop,
          this.current.durationMs,
          this.current.priority,
        ),
      )
    }
    return true
  }

  /** 立即回到基态动作 */
  resetToBase(): void {
    if (this.current.action === BASE_ACTION) {
      return
    }
    this.apply(this.buildSnapshot(BASE_ACTION, true, this.getDuration(BASE_ACTION), 0))
  }

  /** 释放定时器与订阅（组件卸载 / 测试清理时调用） */
  dispose(): void {
    this.clearTimer()
    this.listeners.clear()
  }

  private getDuration(action: string): number {
    return this.manifest.actions[action]?.durationMs ?? DEFAULT_DURATION_MS
  }

  private buildSnapshot(
    action: string,
    loop: boolean,
    durationMs: number,
    priority: number,
  ): AnimationSnapshot {
    const definition = this.manifest.actions[action]
    if (!definition) {
      throw new Error(`未知动作: ${action}`)
    }
    let imagePath: string | undefined
    if (action === BASE_ACTION) {
      imagePath = this.manifest.costumes[this.costumeId]?.image
    }
    imagePath ??= definition.frames?.[0]
    // 无专属帧的动作（程序化特效类）回退到当前服装立绘
    imagePath ??= this.manifest.costumes[this.costumeId]?.image
    if (!imagePath) {
      throw new Error(`动作 ${action} 缺少可用素材`)
    }
    this.token += 1
    return {
      action,
      imageUrl: this.resolveAsset(imagePath),
      effect: definition.effect ?? 'none',
      loop,
      durationMs,
      priority,
      token: this.token,
    }
  }

  private apply(snapshot: AnimationSnapshot): void {
    this.clearTimer()
    this.current = snapshot
    if (!snapshot.loop) {
      this.timer = setTimeout(() => {
        this.timer = null
        this.resetToBase()
      }, snapshot.durationMs)
    }
    for (const listener of [...this.listeners]) {
      listener(snapshot)
    }
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
  }
}
