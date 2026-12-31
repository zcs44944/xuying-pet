import { BONGO_HOTKEY, type BongoCatSettings, type BongoCatState } from '@shared/types/bongocat'
import type { InputMonitor } from './input-monitor'
import type { SettingsService } from './settings-service'

/** 全局快捷键抽象（生产环境为 Electron globalShortcut，测试可注入假实现） */
export interface BongoCatHotkey {
  register(accelerator: string, handler: () => void): boolean
  unregister(accelerator: string): void
}

export interface BongoCatControllerDeps {
  settings: SettingsService
  monitor: InputMonitor
  hotkey: BongoCatHotkey
  /** 设置 / 运行状态变化后广播给渲染进程 */
  broadcast: (state: BongoCatState) => void
}

/**
 * BongoCat 模式控制器（主进程）：
 * - 持久化设置；首次开启前必须确认隐私说明（`privacyAcknowledged`）；
 * - 按开关启停输入监听、注册 / 注销全局快捷键（随时一键关闭）；
 * - 状态变化时广播给桌宠窗口，驱动动作与设置页状态。
 */
export class BongoCatController {
  private readonly deps: BongoCatControllerDeps
  private hotkeyRegistered = false

  constructor(deps: BongoCatControllerDeps) {
    this.deps = deps
  }

  /** 当前设置与运行状态 */
  getState(): BongoCatState {
    return {
      settings: this.deps.settings.getBongoCat(),
      running: this.deps.monitor.isRunning,
    }
  }

  /** 启动时按已保存的设置恢复运行时（监听 / 快捷键） */
  init(): void {
    this.applyRuntime(this.deps.settings.getBongoCat())
  }

  /**
   * 保存设置并立即生效。
   *
   * @throws 开启时未确认隐私说明会抛出异常
   */
  save(input: BongoCatSettings): BongoCatState {
    if (input.enabled && !input.privacyAcknowledged) {
      throw new Error('开启前请先阅读并确认隐私说明')
    }
    this.deps.settings.saveBongoCat(input)
    this.applyRuntime(input)
    const state = this.getState()
    this.deps.broadcast(state)
    return state
  }

  /** 按开关切换启用状态（已确认隐私说明时才会真正开启） */
  setEnabled(enabled: boolean): BongoCatState {
    const current = this.deps.settings.getBongoCat()
    return this.save({ ...current, enabled })
  }

  /**
   * 切换开启 / 关闭（托盘菜单与全局快捷键使用）。
   * 未确认隐私说明时不会开启，原样返回当前状态。
   */
  toggle(): BongoCatState {
    const current = this.deps.settings.getBongoCat()
    if (current.enabled) {
      return this.save({ ...current, enabled: false })
    }
    if (!current.privacyAcknowledged) {
      return this.getState()
    }
    return this.save({ ...current, enabled: true })
  }

  /** 外部数据变更（导入配置 / 恢复备份）后，按当前持久化设置重新应用运行时 */
  syncFromSettings(): BongoCatState {
    const settings = this.deps.settings.getBongoCat()
    this.applyRuntime(settings)
    const state: BongoCatState = { settings, running: this.deps.monitor.isRunning }
    this.deps.broadcast(state)
    return state
  }

  /** 释放资源（应用退出前调用） */
  dispose(): void {
    this.deps.monitor.stop()
    this.unregisterHotkey()
  }

  private applyRuntime(settings: BongoCatSettings): void {
    if (settings.enabled) {
      this.deps.monitor.start()
      if (!this.hotkeyRegistered) {
        const ok = this.deps.hotkey.register(BONGO_HOTKEY, () => {
          this.toggle()
        })
        this.hotkeyRegistered = ok
        if (!ok) {
          console.warn('[bongocat] 全局快捷键注册失败，可能已被其他程序占用')
        }
      }
      return
    }
    this.deps.monitor.stop()
    this.unregisterHotkey()
  }

  private unregisterHotkey(): void {
    if (!this.hotkeyRegistered) {
      return
    }
    this.deps.hotkey.unregister(BONGO_HOTKEY)
    this.hotkeyRegistered = false
  }
}
