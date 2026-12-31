import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const sharedAlias = {
  '@shared': resolve(import.meta.dirname, 'src/shared'),
}

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: { alias: sharedAlias },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: { alias: sharedAlias },
  },
  renderer: {
    root: resolve(import.meta.dirname, 'src/renderer'),
    resolve: {
      alias: {
        ...sharedAlias,
        '@': resolve(import.meta.dirname, 'src/renderer/src'),
      },
    },
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        input: {
          pet: resolve(import.meta.dirname, 'src/renderer/pet.html'),
          wardrobe: resolve(import.meta.dirname, 'src/renderer/wardrobe.html'),
          settings: resolve(import.meta.dirname, 'src/renderer/settings.html'),
        },
      },
    },
  },
})
