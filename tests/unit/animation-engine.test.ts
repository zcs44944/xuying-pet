import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CharacterManifest } from '@shared/types/character'
import { AnimationEngine } from '../../src/renderer/src/core/animation-engine/animation-engine'

const manifest: CharacterManifest = {
  schemaVersion: 1,
  id: 'test-pet',
  name: '测试角色',
  version: '2.0.0',
  defaultCostume: 'daily',
  actions: {
    idle: {
      perCostume: true,
      loop: true,
      priority: 0,
      effect: 'breathe',
      durationMs: 3200,
    },
    wave: {
      perCostume: true,
      loop: true,
      priority: 3,
      effect: 'sway',
      durationMs: 1800,
    },
    sad: {
      perCostume: true,
      loop: true,
      priority: 2,
      effect: 'breathe',
      durationMs: 4200,
    },
    sleep: {
      perCostume: true,
      loop: true,
      priority: 5,
      effect: 'breathe',
      durationMs: 4200,
    },
    surprised: {
      perCostume: true,
      loop: true,
      priority: 6,
      effect: 'bounce',
      durationMs: 700,
    },
    music: {
      frames: ['actions/music/001.png', 'actions/music/002.png', 'actions/music/003.png'],
      fps: 10,
      loop: true,
      priority: 4,
      effect: 'sway',
      durationMs: 1000,
    },
    held: {
      perCostume: true,
      perCostumeFrames: ['daily'],
      perCostumeFrameCount: 4,
      loop: true,
      priority: 5,
      effect: 'none',
      durationMs: 4000,
      fps: 5,
    },
    keyboard: {
      loop: true,
      priority: 8,
      effect: 'type',
      durationMs: 220,
    },
  },
  costumes: {
    daily: { name: '日常', image: 'costumes/daily/001.png' },
    maid: { name: '女仆', image: 'costumes/maid/001.png' },
  },
}

const resolveAsset = (path: string): string => `asset://${path}`

describe('AnimationEngine', () => {
  let engine: AnimationEngine

  beforeEach(() => {
    vi.useFakeTimers()
    engine = new AnimationEngine(manifest, resolveAsset)
  })

  afterEach(() => {
    engine.dispose()
    vi.useRealTimers()
  })

  it('初始处于 idle 基态，使用默认服装立绘', () => {
    const snapshot = engine.getSnapshot()
    expect(snapshot.action).toBe('idle')
    expect(snapshot.imageUrl).toBe('asset://costumes/daily/001.png')
    expect(snapshot.frameUrls).toEqual(['asset://costumes/daily/001.png'])
    expect(snapshot.effect).toBe('breathe')
    expect(snapshot.loop).toBe(true)
  })

  it('一次性动作播放完后自动回到 idle', () => {
    expect(engine.request({ action: 'wave', once: true, restart: true })).toBe(true)
    expect(engine.getSnapshot().action).toBe('wave')
    expect(engine.getSnapshot().loop).toBe(false)
    expect(engine.getSnapshot().imageUrl).toBe('asset://actions/wave/daily.png')

    vi.advanceTimersByTime(1799)
    expect(engine.getSnapshot().action).toBe('wave')

    vi.advanceTimersByTime(1)
    expect(engine.getSnapshot().action).toBe('idle')
    expect(engine.getSnapshot().imageUrl).toBe('asset://costumes/daily/001.png')
  })

  it('低优先级动作无法打断正在播放的高优先级动作', () => {
    expect(engine.request({ action: 'sleep' })).toBe(true)
    expect(engine.request({ action: 'sad' })).toBe(false)
    expect(engine.getSnapshot().action).toBe('sleep')
  })

  it('高优先级动作可以打断低优先级动作', () => {
    expect(engine.request({ action: 'sleep' })).toBe(true)
    expect(engine.request({ action: 'surprised', once: true })).toBe(true)
    expect(engine.getSnapshot().action).toBe('surprised')
    vi.advanceTimersByTime(700)
    expect(engine.getSnapshot().action).toBe('idle')
  })

  it('相同动作默认不重复触发，restart 可强制重播', () => {
    expect(engine.request({ action: 'sad' })).toBe(true)
    expect(engine.request({ action: 'sad' })).toBe(false)
    expect(engine.request({ action: 'sad', restart: true })).toBe(true)
  })

  it('未知动作返回 false 且不改变当前状态', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    // @ts-expect-error 故意传入非法动作名
    expect(engine.request({ action: 'not-exist' })).toBe(false)
    expect(engine.getSnapshot().action).toBe('idle')
    warnSpy.mockRestore()
  })

  it('换装立即刷新当前动作立绘（按服装取姿态）', () => {
    expect(engine.setCostume('maid')).toBe(true)
    expect(engine.getSnapshot().imageUrl).toBe('asset://costumes/maid/001.png')
    expect(engine.setCostume('not-exist')).toBe(false)

    engine.request({ action: 'wave', once: true })
    expect(engine.getSnapshot().imageUrl).toBe('asset://actions/wave/maid.png')
    engine.setCostume('daily')
    expect(engine.getSnapshot().action).toBe('wave')
    expect(engine.getSnapshot().imageUrl).toBe('asset://actions/wave/daily.png')

    vi.advanceTimersByTime(1800)
    expect(engine.getSnapshot().action).toBe('idle')
    expect(engine.getSnapshot().imageUrl).toBe('asset://costumes/daily/001.png')
  })

  it('订阅者收到快照变化，取消订阅后不再收到', () => {
    const listener = vi.fn()
    const unsubscribe = engine.subscribe(listener)
    engine.request({ action: 'sad' })
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    engine.request({ action: 'idle' })
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('dispose 后不再触发定时回退', () => {
    const listener = vi.fn()
    engine.subscribe(listener)
    engine.request({ action: 'wave', once: true })
    expect(listener).toHaveBeenCalledTimes(1)
    engine.dispose()
    vi.advanceTimersByTime(5000)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('无专属帧的动作沿用当前服装立绘并叠加程序化特效', () => {
    expect(engine.request({ action: 'keyboard', loop: true, priority: 8 })).toBe(true)
    const snapshot = engine.getSnapshot()
    expect(snapshot.action).toBe('keyboard')
    expect(snapshot.effect).toBe('type')
    expect(snapshot.loop).toBe(true)
    expect(snapshot.imageUrl).toBe('asset://costumes/daily/001.png')
  })

  it('无帧动作播放期间换装会立即刷新立绘', () => {
    expect(engine.request({ action: 'keyboard', loop: true, priority: 8 })).toBe(true)
    expect(engine.setCostume('maid')).toBe(true)
    expect(engine.getSnapshot().action).toBe('keyboard')
    expect(engine.getSnapshot().imageUrl).toBe('asset://costumes/maid/001.png')
  })

  it('服装缺少该动作姿态时回退到当前服装立绘', () => {
    const strictEngine = new AnimationEngine(manifest, (path) => {
      if (path.startsWith('actions/') && !path.startsWith('actions/music/')) {
        throw new Error(`缺少资源 ${path}`)
      }
      return `asset://${path}`
    })
    expect(strictEngine.request({ action: 'wave', once: true })).toBe(true)
    expect(strictEngine.getSnapshot().imageUrl).toBe('asset://costumes/daily/001.png')
    strictEngine.dispose()
  })

  it('多帧动作按 fps 轮播，切换帧不改变 token，且循环播放', () => {
    const listener = vi.fn()
    engine.subscribe(listener)
    expect(engine.request({ action: 'music', loop: true })).toBe(true)
    const start = engine.getSnapshot()
    expect(start.frameUrls).toHaveLength(3)
    expect(start.imageUrl).toBe('asset://actions/music/001.png')

    vi.advanceTimersByTime(100)
    expect(engine.getSnapshot().frameIndex).toBe(1)
    expect(engine.getSnapshot().imageUrl).toBe('asset://actions/music/002.png')
    expect(engine.getSnapshot().token).toBe(start.token)

    vi.advanceTimersByTime(100)
    expect(engine.getSnapshot().frameIndex).toBe(2)
    vi.advanceTimersByTime(100)
    expect(engine.getSnapshot().frameIndex).toBe(0)
    expect(engine.getSnapshot().imageUrl).toBe('asset://actions/music/001.png')
    expect(listener).toHaveBeenCalledTimes(4)

    vi.advanceTimersByTime(1000)
    expect(engine.getSnapshot().action).toBe('music')
  })

  it('序列帧动作不受换装影响（等回到基态再生效）', () => {
    expect(engine.request({ action: 'music', loop: true })).toBe(true)
    expect(engine.setCostume('maid')).toBe(true)
    expect(engine.getSnapshot().action).toBe('music')
    expect(engine.getSnapshot().imageUrl).toBe('asset://actions/music/001.png')

    engine.resetToBase()
    expect(engine.getSnapshot().imageUrl).toBe('asset://costumes/maid/001.png')
  })
  it('按服装序列帧：拥有帧目录的服装用多帧序列播放', () => {
    engine.request({ action: 'held', loop: true, restart: true })
    const snapshot = engine.getSnapshot()
    expect(snapshot.action).toBe('held')
    expect(snapshot.frameUrls).toHaveLength(4)
    expect(snapshot.frameUrls[0]).toBe('asset://actions/held/daily/001.png')
    expect(snapshot.imageUrl).toBe('asset://actions/held/daily/001.png')
    expect(engine.hasPerCostumeSequence('held')).toBe(true)
  })

  it('按服装序列帧：没有帧目录的服装回退到服装立绘', () => {
    const strictEngine = new AnimationEngine(manifest, (path) => {
      if (path === 'actions/held/maid.png') {
        // 女仆没有 held 专属姿态图
        throw new Error(`缺少资源 ${path}`)
      }
      return `asset://${path}`
    })
    strictEngine.setCostume('maid')
    strictEngine.request({ action: 'held', loop: true, restart: true })
    const snapshot = strictEngine.getSnapshot()
    expect(snapshot.frameUrls).toEqual(['asset://costumes/maid/001.png'])
    expect(strictEngine.hasPerCostumeSequence('held')).toBe(false)
    strictEngine.dispose()
  })

  it('换装后按服装序列帧重新解析，帧目录随服装切换', () => {
    const strictEngine = new AnimationEngine(manifest, (path) => {
      if (path === 'actions/held/maid.png') {
        // 女仆没有 held 专属姿态图
        throw new Error(`缺少资源 ${path}`)
      }
      return `asset://${path}`
    })
    strictEngine.request({ action: 'held', loop: true, restart: true })
    expect(strictEngine.getSnapshot().frameUrls[0]).toBe('asset://actions/held/daily/001.png')
    strictEngine.setCostume('maid')
    expect(strictEngine.getSnapshot().frameUrls).toEqual(['asset://costumes/maid/001.png'])
    strictEngine.setCostume('daily')
    expect(strictEngine.getSnapshot().frameUrls[0]).toBe('asset://actions/held/daily/001.png')
    strictEngine.dispose()
  })
})
