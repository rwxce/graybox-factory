import { defineConfig } from "vite";
import { controlPanel } from "./dev/plugin.js"; // control panel

export default defineConfig({
  base: "./",
  build: { chunkSizeWarningLimit: 6000, assetsInlineLimit: 0 },
  plugins: [controlPanel({ graphs: { signal: [0, 1] } })], // control panel
});
