/// <reference types="vite/client" />

import type { XuyingApi } from '@shared/ipc/api'

declare global {
  interface Window {
    /** preload 通过 contextBridge 暴露的桌宠 API */
    xuying: XuyingApi
  }
}

export {}
