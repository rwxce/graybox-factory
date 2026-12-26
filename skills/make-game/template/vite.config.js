import { defineConfig } from "vite";
import { controlPanel } from "./dev/plugin.js"; // control panel

export default defineConfig({
  base: "./",
  server: { watch: { ignored: ["**/.context/**"] } }, // tools keep copies of the build there: not this game changing
  build: { chunkSizeWarningLimit: 6000 },
  plugins: [controlPanel()], // control panel
});
