import type { AnimationRequestPayload } from '@shared/events'
import type { ActionDefinition, CharacterManifest, EffectName } from '@shared/types/character'

/** 动画引擎当前对外的快照（渲染层据此绘制角色） */
export interface AnimationSnapshot {
  /** 当前动作名 */
  action: string
  /** 当前帧的资源 URL（序列帧会随时间推进；单帧动作恒定） */
  imageUrl: string
  /** 全部帧的资源 URL（单帧动作长度为 1） */
  frameUrls: string[]
  /** 当前帧下标 */
  frameIndex: number
  /** 叠加的程序化动效 */
  effect: EffectName
  /** 是否循环 */
  loop: boolean
  /** 动效周期或一次性动作时长（毫秒） */
  durationMs: number
  /** 动作优先级 0~9 */
  priority: number
  /** 每次切换动作递增，用作 React key 重放 CSS 动效；同动作内切帧不递增 */
  token: number
}

/** 监听动画快照变化的回调 */
export type AnimationListener = (snapshot: AnimationSnapshot) => void

/** 相对路径 -> 资源 URL 的解析函数（便于测试注入） */
export type AssetResolver = (relativePath: string) => string

const BASE_ACTION = 'idle'
const DEFAULT_DURATION_MS = 2000
const DEFAULT_FPS = 8

/**
 * 动作状态机。
 * - 基态为 `idle`，其余动作按优先级争夺播放权；
 * - `once`（非循环）动作播放结束后自动回到 `idle`；
 * - 循环动作保持到被更高或同优先级动作打断 / 显式回到基态；
 * - 立绘解析优先级：当前服装的序列帧目录 `actions/<action>/<costume>/NNN.png`
 *   （标准动作帧架构）→ 动作自身的 `frames`（全局序列帧，如吉他）→
 *   当前服装的动作专属姿态 `actions/<action>/<costume>.png`（`perCostume` 动作）→
 *   当前服装的 `idle` 立绘（无专属姿态时回退，叠加程序化动效）。
 * - 多帧动作按 `fps` 轮播（如吉他 6 帧）；同动作内切帧不改变 `token`，避免重放 CSS 动效。
 */
export class AnimationEngine {
  private readonly manifest: CharacterManifest
  private readonly resolveAsset: AssetResolver
  private readonly listeners = new Set<AnimationListener>()
  private costumeId: string
  private current: AnimationSnapshot
  private endTimer: ReturnType<typeof setTimeout> | null = null
  private frameTimer: ReturnType<typeof setInterval> | null = null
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
   * 切换服装：`idle` / 按服装取姿态的动作 / 程序化特效动作都会立即换成新服装的立绘；
   * 真正的序列帧动作（如吉他）不受服装影响，回到基态后生效。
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
    if (!currentDefinition?.frames?.length) {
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

  /**
   * 当前服装是否拥有该动作的「按服装序列帧」。
   * 界面据此决定是否叠加程序化动效（有真帧序列时不再叠加 CSS 摆荡，避免双重运动）。
   */
  hasPerCostumeSequence(action: string): boolean {
    const definition = this.manifest.actions[action]
    return Boolean(
      definition?.perCostumeFrames?.includes(this.costumeId) && definition?.perCostumeFrameCount,
    )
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
    this.clearTimers()
    this.listeners.clear()
  }

  private getDuration(action: string): number {
    return this.manifest.actions[action]?.durationMs ?? DEFAULT_DURATION_MS
  }

  /** 尝试解析资源，缺失时返回 null 而不是抛错（用于按服装姿态的回退） */
  private tryResolve(relativePath: string): string | null {
    try {
      return this.resolveAsset(relativePath)
    } catch {
      return null
    }
  }

  /** 计算动作需要展示的帧路径列表（见类注释里的解析优先级） */
  private resolveFramePaths(action: string, definition: ActionDefinition): string[] {
    // 按服装的序列帧目录（标准动作帧架构：同一套动作姿势，逐服装重绘衣物）
    if (
      definition.perCostumeFrames?.includes(this.costumeId) &&
      definition.perCostumeFrameCount &&
      definition.perCostumeFrameCount > 0
    ) {
      const paths = Array.from(
        { length: definition.perCostumeFrameCount },
        (_, index) =>
          `actions/${action}/${this.costumeId}/${String(index + 1).padStart(3, '0')}.png`,
      )
      const first = paths[0]
      if (first && this.tryResolve(first)) {
        return paths
      }
    }
    if (definition.frames?.length) {
      return [...definition.frames]
    }
    if (action !== BASE_ACTION && definition.perCostume) {
      const costumed = `actions/${action}/${this.costumeId}.png`
      if (this.tryResolve(costumed)) {
        return [costumed]
      }
    }
    const costumeImage = this.manifest.costumes[this.costumeId]?.image
    return costumeImage ? [costumeImage] : []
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
    const framePaths = this.resolveFramePaths(action, definition)
    const first = framePaths[0]
    if (!first) {
      throw new Error(`动作 ${action} 缺少可用素材`)
    }
    const frameUrls = framePaths.map((path) => this.resolveAsset(path))
    this.token += 1
    return {
      action,
      imageUrl: frameUrls[0] ?? this.resolveAsset(first),
      frameUrls,
      frameIndex: 0,
      effect: definition.effect ?? 'none',
      loop,
      durationMs,
      priority,
      token: this.token,
    }
  }

  private apply(snapshot: AnimationSnapshot): void {
    this.clearTimers()
    this.current = snapshot
    const fps = this.manifest.actions[snapshot.action]?.fps ?? DEFAULT_FPS
    if (snapshot.frameUrls.length > 1) {
      this.frameTimer = setInterval(
        () => {
          this.advanceFrame(snapshot.frameUrls.length)
        },
        Math.max(16, Math.round(1000 / fps)),
      )
    }
    if (!snapshot.loop) {
      this.endTimer = setTimeout(() => {
        this.endTimer = null
        this.resetToBase()
      }, snapshot.durationMs)
    }
    this.notify(snapshot)
  }

  /** 推进序列帧（不回退、不改变 token，只更新当前帧） */
  private advanceFrame(frameCount: number): void {
    const nextIndex = (this.current.frameIndex + 1) % frameCount
    const url = this.current.frameUrls[nextIndex]
    if (!url) {
      return
    }
    this.current = { ...this.current, frameIndex: nextIndex, imageUrl: url }
    this.notify(this.current)
  }

  private notify(snapshot: AnimationSnapshot): void {
    for (const listener of [...this.listeners]) {
      listener(snapshot)
    }
  }

  private clearTimers(): void {
    if (this.endTimer !== null) {
      clearTimeout(this.endTimer)
      this.endTimer = null
    }
    if (this.frameTimer !== null) {
      clearInterval(this.frameTimer)
      this.frameTimer = null
    }
  }
}
