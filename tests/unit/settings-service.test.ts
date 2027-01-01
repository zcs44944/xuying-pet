import { describe, expect, it } from 'vitest'
import { DEFAULT_BONGO_CAT_SETTINGS } from '@shared/types/bongocat'
import { APPEARANCE_LIMITS, DEFAULT_APPEARANCE, DEFAULT_PET_TUNING } from '@shared/types/settings'
import { AppDatabase } from '../../src/main/services/database/database'
import { PetProfileRepository } from '../../src/main/services/database/repositories/pet-profile.repository'
import { SettingsService } from '../../src/main/services/settings-service'

/** 2027-01-15 10:00 本地时间 */
const TIME = new Date(2027, 0, 15, 10, 0, 0, 0).getTime()

describe('SettingsService', () => {
  it('默认设置：资料来自 pet_profile，外观与参数为默认值', async () => {
    const db = await AppDatabase.openInMemory()
    const service = new SettingsService(db, { clock: () => TIME })
    const snapshot = service.getSnapshot()
    expect(snapshot.basic).toEqual({ petName: '小颖', ownerName: '主人', autoLaunch: false })
    expect(snapshot.appearance).toEqual(DEFAULT_APPEARANCE)
    expect(snapshot.petTuning).toEqual(DEFAULT_PET_TUNING)
    db.close()
  })

  it('保存基础设置会去空格、更新资料并持久化开机启动', async () => {
    const db = await AppDatabase.openInMemory()
    const service = new SettingsService(db, { clock: () => TIME })
    const next = service.saveBasic({ petName: ' 小颖酱 ', ownerName: ' 宝宝 ', autoLaunch: true })
    expect(next.basic).toEqual({ petName: '小颖酱', ownerName: '宝宝', autoLaunch: true })

    const profile = new PetProfileRepository(db).get()
    expect(profile.name).toBe('小颖酱')
    expect(profile.ownerName).toBe('宝宝')
    expect(profile.updatedAt).toBe(TIME)

    const reopened = new SettingsService(db)
    expect(reopened.getBasic()).toEqual({
      petName: '小颖酱',
      ownerName: '宝宝',
      autoLaunch: true,
    })
    db.close()
  })

  it('外观保存后重新打开仍然生效，越界值会被裁剪', async () => {
    const db = await AppDatabase.openInMemory()
    const service = new SettingsService(db, { clock: () => TIME })
    service.saveAppearance({ scale: 1.25, opacity: 0.7 })
    expect(new SettingsService(db).getAppearance()).toEqual({ scale: 1.25, opacity: 0.7 })

    db.run(`UPDATE user_settings SET value = '{"scale":9,"opacity":-1}' WHERE key = 'appearance'`)
    expect(service.getAppearance()).toEqual({
      scale: APPEARANCE_LIMITS.maxScale,
      opacity: APPEARANCE_LIMITS.minOpacity,
    })
    db.close()
  })

  it('心情 / 喂养参数持久化，非法存储值回退默认或裁剪', async () => {
    const db = await AppDatabase.openInMemory()
    const service = new SettingsService(db, { clock: () => TIME })
    const next = service.savePetTuning({
      decaySpeed: 'fast',
      fullnessLimit: 85,
      teaseLevel: 'normal',
    })
    expect(next.petTuning).toEqual({ decaySpeed: 'fast', fullnessLimit: 85, teaseLevel: 'normal' })
    expect(new SettingsService(db).getPetTuning()).toEqual({
      decaySpeed: 'fast',
      fullnessLimit: 85,
      teaseLevel: 'normal',
    })

    db.run(
      `UPDATE user_settings SET value = '{"decaySpeed":"turbo","fullnessLimit":200}' WHERE key = 'pet-tuning'`,
    )
    expect(service.getPetTuning()).toEqual({
      decaySpeed: 'normal',
      fullnessLimit: 95,
      teaseLevel: 'normal',
    })

    db.run(`UPDATE user_settings SET value = 'not-json' WHERE key = 'pet-tuning'`)
    expect(service.getPetTuning()).toEqual(DEFAULT_PET_TUNING)
    db.close()
  })

  it('BongoCat 设置默认关闭且不记录隐私确认，保存后可重新读取', async () => {
    const db = await AppDatabase.openInMemory()
    const service = new SettingsService(db, { clock: () => TIME })
    expect(service.getBongoCat()).toEqual(DEFAULT_BONGO_CAT_SETTINGS)
    expect(service.getBongoCat().enabled).toBe(false)

    service.saveBongoCat({
      enabled: true,
      keyboard: false,
      mouse: true,
      sensitivity: 'high',
      privacyAcknowledged: true,
      keys: ['q', 'w', 'a', 's'],
    })
    expect(new SettingsService(db).getBongoCat()).toEqual({
      enabled: true,
      keyboard: false,
      mouse: true,
      sensitivity: 'high',
      privacyAcknowledged: true,
      keys: ['q', 'w', 'a', 's'],
    })

    db.run(`UPDATE user_settings SET value = '{"sensitivity":"turbo"}' WHERE key = 'bongocat'`)
    expect(service.getBongoCat()).toEqual({
      enabled: false,
      keyboard: true,
      mouse: true,
      sensitivity: 'normal',
      privacyAcknowledged: false,
      keys: ['w', 'a', 's', 'd'],
    })
    db.close()
  })
})
