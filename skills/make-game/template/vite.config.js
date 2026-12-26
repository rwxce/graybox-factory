import { defineConfig } from "vite";
import { controlPanel } from "./dev/plugin.js"; // control panel

export default defineConfig({
  base: "./",
  server: { watch: { ignored: ["**/.context/**"] } }, // the copies that dev/play.mjs plays are not this game changing
  build: { chunkSizeWarningLimit: 6000 },
  plugins: [controlPanel()], // control panel
});
