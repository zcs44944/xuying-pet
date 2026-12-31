import { resolveCharacterAsset, xuyingManifest } from '@/core/character/assets'
import { AnimationEngine } from './animation-engine'

/** 全局唯一的动画引擎实例（默认角色 + 默认服装） */
export const animationEngine = new AnimationEngine(xuyingManifest, resolveCharacterAsset)
