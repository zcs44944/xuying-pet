import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CharacterManifest } from '@shared/types/character'
import { AnimationEngine } from '../../src/renderer/src/core/animation-engine/animation-engine'

const manifest: CharacterManifest = {
  schemaVersion: 1,
  id: 'test-pet',
  name: '测试角色',
  version: '1.0.0',
  defaultCostume: 'daily',
  actions: {
    idle: {
      frames: ['actions/idle/001.png'],
      loop: true,
      priority: 0,
      effect: 'breathe',
      durationMs: 3200,
    },
    wave: {
      frames: ['actions/wave/001.png'],
      loop: true,
      priority: 3,
      effect: 'sway',
      durationMs: 1800,
    },
    sad: {
      frames: ['actions/sad/001.png'],
      loop: true,
      priority: 2,
      effect: 'breathe',
      durationMs: 4200,
    },
    sleep: {
      frames: ['actions/sleep/001.png'],
      loop: true,
      priority: 5,
      effect: 'breathe',
      durationMs: 4200,
    },
    surprised: {
      frames: ['actions/surprised/001.png'],
      loop: true,
      priority: 6,
      effect: 'bounce',
      durationMs: 700,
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
    expect(snapshot.effect).toBe('breathe')
    expect(snapshot.loop).toBe(true)
  })

  it('一次性动作播放完后自动回到 idle', () => {
    expect(engine.request({ action: 'wave', once: true, restart: true })).toBe(true)
    expect(engine.getSnapshot().action).toBe('wave')
    expect(engine.getSnapshot().loop).toBe(false)
    expect(engine.getSnapshot().imageUrl).toBe('asset://actions/wave/001.png')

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

  it('换装在基态立即生效；非基态时回到基态后生效', () => {
    expect(engine.setCostume('maid')).toBe(true)
    expect(engine.getSnapshot().imageUrl).toBe('asset://costumes/maid/001.png')
    expect(engine.setCostume('not-exist')).toBe(false)

    engine.request({ action: 'wave', once: true })
    expect(engine.getSnapshot().imageUrl).toBe('asset://actions/wave/001.png')
    engine.setCostume('daily')
    expect(engine.getSnapshot().imageUrl).toBe('asset://actions/wave/001.png')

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
})
