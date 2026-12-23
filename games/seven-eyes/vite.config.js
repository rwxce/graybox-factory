import { defineConfig } from 'vite'
import { controlPanel } from './dev/plugin.js' // control panel

export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 8000 },
  plugins: [controlPanel({ graphs: { eyesOpen: [0, 7], rung: [0, 4] } })], // control panel
})
