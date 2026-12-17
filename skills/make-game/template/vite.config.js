import { defineConfig } from "vite";
import { controlPanel } from "./dev/plugin.js"; // control panel

export default defineConfig({
  base: "./",
  build: { chunkSizeWarningLimit: 6000 },
  plugins: [controlPanel()], // control panel
});
