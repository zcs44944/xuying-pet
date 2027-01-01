import { useEffect } from 'react'
import { animationEngine } from '@/core/animation-engine/instance'
import { xuyingManifest } from '@/core/character/assets'
import { eventBus } from '@/core/event-bus'
import { usePetStatusStore } from '@/stores/pet-status-store'

/** 状态刷新间隔（毫秒）：让界面上的心情 / 精力 / 饱腹随时间更新 */
const STATUS_REFRESH_INTERVAL_MS = 60_000

/**
 * 桌宠状态接线：
 * - 启动时从主进程加载状态快照，并把上次保存的服装同步到动画引擎；
 * - 每分钟刷新一次数值（主进程按时间结算衰减）；
 * - 单击桌宠时上报一次互动（恢复少量心情，主进程带冷却）。
 */
/** 幕布从放下到拉开的总时长（毫秒）：换装立绘在这段时间内于幕后完成切换 */
const COSTUME_CURTAIN_MS = 360

export function usePetStatus(): void {
  useEffect(() => {
    let disposed = false
    const { hydrate, refresh, interact } = usePetStatusStore.getState()

    void hydrate()
      .then(() => {
        if (disposed) {
          return
        }
        const costumeId = usePetStatusStore.getState().snapshot?.profile.currentCostume
        if (costumeId && xuyingManifest.costumes[costumeId]) {
          animationEngine.setCostume(costumeId)
        }
      })
      .catch((error: unknown) => {
        console.error('[pet] 读取桌宠状态失败', error)
      })

    const timer = setInterval(() => {
      void refresh().catch((error: unknown) => {
        console.error('[pet] 刷新桌宠状态失败', error)
      })
    }, STATUS_REFRESH_INTERVAL_MS)

    const offClick = eventBus.on('pet:clicked', () => {
      void interact().catch((error: unknown) => {
        console.error('[pet] 上报点击互动失败', error)
      })
    })

    // 换装间窗口换装后，主进程会广播到桌宠窗口：先放下小幕布，幕布合上后再切立绘
    const offCostumeChanged = window.xuying.wardrobe.onCostumeChanged(({ costumeId }) => {
      eventBus.emit('costume:changing', { costumeId })
      window.setTimeout(() => {
        eventBus.emit('costume:changed', { costumeId })
        void refresh().catch((error: unknown) => {
          console.error('[pet] 同步服装后刷新状态失败', error)
        })
        void window.xuying.randomEvent
          .reportActivity({ kind: 'costume' })
          .catch((error: unknown) => {
            console.error('[pet] 上报换装行为失败', error)
          })
      }, COSTUME_CURTAIN_MS)
    })

    // 配置中心修改桌宠名称 / 主人称呼后，主进程会广播到桌宠窗口：刷新资料
    const offProfileChanged = window.xuying.pet.onProfileChanged(() => {
      void refresh().catch((error: unknown) => {
        console.error('[pet] 刷新桌宠资料失败', error)
      })
    })

    return () => {
      disposed = true
      clearInterval(timer)
      offClick()
      offCostumeChanged()
      offProfileChanged()
    }
  }, [])
}
