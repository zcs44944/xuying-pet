import { describe, expect, it } from 'vitest'
import { BONGO_HOTKEY, type BongoCatSettings, type BongoCatState } from '@shared/types/bongocat'
import { BongoCatController } from '../../src/main/services/bongocat-controller'
import { AppDatabase } from '../../src/main/services/database/database'
import type { InputMonitor } from '../../src/main/services/input-monitor'
import { SettingsService } from '../../src/main/services/settings-service'

const ACKED_SETTINGS: BongoCatSettings = {
  enabled: true,
  keyboard: true,
  mouse: true,
  sensitivity: 'normal',
  privacyAcknowledged: true,
  keys: ['w', 'a', 's', 'd'],
}

interface FakeMonitor {
  isRunning: boolean
  startCount: number
  stopCount: number
  start(): boolean
  stop(): void
}

function createFakeMonitor(): FakeMonitor {
  const monitor: FakeMonitor = {
    isRunning: false,
    startCount: 0,
    stopCount: 0,
    start: () => {
      if (monitor.isRunning) {
        return false
      }
      monitor.isRunning = true
      monitor.startCount += 1
      return true
    },
    stop: () => {
      if (monitor.isRunning) {
        monitor.isRunning = false
        monitor.stopCount += 1
      }
    },
  }
  return monitor
}

async function createHarness(): Promise<{
  db: AppDatabase
  settings: SettingsService
  monitor: FakeMonitor
  hotkey: {
    registered: string[]
    handler: (() => void) | null
    register: (accelerator: string, handler: () => void) => boolean
    unregister: (accelerator: string) => void
  }
  broadcasts: BongoCatState[]
  controller: BongoCatController
}> {
  const db = await AppDatabase.openInMemory()
  const settings = new SettingsService(db, { clock: () => 1_800_000_000_000 })
  const monitor = createFakeMonitor()
  const registered: string[] = []
  const hotkey = {
    registered,
    handler: null as (() => void) | null,
    register: (accelerator: string, handler: () => void): boolean => {
      registered.push(accelerator)
      hotkey.handler = handler
      return true
    },
    unregister: (accelerator: string): void => {
      const index = registered.indexOf(accelerator)
      if (index >= 0) {
        registered.splice(index, 1)
      }
    },
  }
  const broadcasts: BongoCatState[] = []
  const controller = new BongoCatController({
    settings,
    monitor: monitor as unknown as InputMonitor,
    hotkey,
    broadcast: (state) => {
      broadcasts.push(state)
    },
  })
  return { db, settings, monitor, hotkey, broadcasts, controller }
}

describe('BongoCatController', () => {
  it('默认关闭：初始化不启动监听也不注册快捷键', async () => {
    const harness = await createHarness()
    harness.controller.init()
    expect(harness.monitor.startCount).toBe(0)
    expect(harness.hotkey.registered).toHaveLength(0)
    const state = harness.controller.getState()
    expect(state.settings.enabled).toBe(false)
    expect(state.running).toBe(false)
    harness.db.close()
  })

  it('未确认隐私说明时拒绝开启', async () => {
    const harness = await createHarness()
    expect(() =>
      harness.controller.save({ ...ACKED_SETTINGS, privacyAcknowledged: false }),
    ).toThrow('隐私说明')
    expect(harness.settings.getBongoCat().enabled).toBe(false)
    expect(harness.monitor.startCount).toBe(0)
    harness.db.close()
  })

  it('确认隐私说明后开启：启动监听、注册全局快捷键并广播运行状态', async () => {
    const harness = await createHarness()
    const state = harness.controller.save(ACKED_SETTINGS)
    expect(state.settings.enabled).toBe(true)
    expect(state.running).toBe(true)
    expect(harness.monitor.startCount).toBe(1)
    expect(harness.hotkey.registered).toEqual([BONGO_HOTKEY])
    expect(harness.broadcasts).toHaveLength(1)
    expect(harness.broadcasts[0]?.running).toBe(true)
    expect(harness.settings.getBongoCat().enabled).toBe(true)
    harness.db.close()
  })

  it('全局快捷键一键关闭：停止监听、注销快捷键并持久化', async () => {
    const harness = await createHarness()
    harness.controller.save(ACKED_SETTINGS)
    expect(harness.hotkey.handler).not.toBeNull()

    harness.hotkey.handler?.()
    const state = harness.controller.getState()
    expect(state.settings.enabled).toBe(false)
    expect(state.running).toBe(false)
    expect(harness.monitor.stopCount).toBe(1)
    expect(harness.hotkey.registered).toHaveLength(0)
    expect(harness.settings.getBongoCat().enabled).toBe(false)
    expect(harness.broadcasts.at(-1)?.running).toBe(false)
    harness.db.close()
  })

  it('未确认隐私说明时 toggle 不会开启', async () => {
    const harness = await createHarness()
    const state = harness.controller.toggle()
    expect(state.settings.enabled).toBe(false)
    expect(harness.monitor.startCount).toBe(0)
    harness.db.close()
  })

  it('已确认隐私说明后 toggle 可在关闭状态下开启', async () => {
    const harness = await createHarness()
    harness.settings.saveBongoCat({ ...ACKED_SETTINGS, enabled: false })
    const state = harness.controller.toggle()
    expect(state.settings.enabled).toBe(true)
    expect(state.running).toBe(true)
    expect(harness.hotkey.registered).toEqual([BONGO_HOTKEY])
    harness.db.close()
  })

  it('导入配置等外部修改后 syncFromSettings 会重新应用运行时', async () => {
    const harness = await createHarness()
    harness.settings.saveBongoCat(ACKED_SETTINGS)
    harness.controller.syncFromSettings()
    expect(harness.monitor.startCount).toBe(1)
    expect(harness.hotkey.registered).toEqual([BONGO_HOTKEY])
    expect(harness.broadcasts.at(-1)?.running).toBe(true)
    harness.db.close()
  })

  it('dispose 会停止监听并注销快捷键', async () => {
    const harness = await createHarness()
    harness.controller.save(ACKED_SETTINGS)
    harness.controller.dispose()
    expect(harness.monitor.isRunning).toBe(false)
    expect(harness.hotkey.registered).toHaveLength(0)
    harness.db.close()
  })
})
