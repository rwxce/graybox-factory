import { defineConfig } from 'vite'
import { controlPanel } from './dev/plugin.js' // control panel

export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 },
  plugins: [controlPanel({ graphs: { chainLength: [0, 12] } })], // control panel
})
