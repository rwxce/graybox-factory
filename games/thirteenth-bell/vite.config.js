import { defineConfig } from "vite";
import { controlPanel } from "./dev/plugin.js"; // control panel

export default defineConfig({
  base: "./",
  assetsInclude: ["**/*.glb"],
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 8000, rolldownOptions: { output: { codeSplitting: false } } },
  plugins: [controlPanel({ graphs: { breath: [0, 100], water: [0, 1.6] } })], // control panel
});
