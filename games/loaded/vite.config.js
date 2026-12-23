import { defineConfig } from 'vite'
import { controlPanel } from './dev/plugin.js' // control panel

export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 8000 },
  plugins: [controlPanel({ graphs: { suspicion: [0, 100] } })], // control panel
})
