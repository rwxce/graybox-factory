import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  timeout: 90_000,
  use: {
    baseURL: "http://localhost:4174",
    viewport: { width: 1280, height: 720 },
    video: { mode: "on", size: { width: 1280, height: 720 } },
  },
  projects: [
    { name: "chromium", use: { launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } } },
    { name: "webkit", use: { browserName: "webkit" } }, // npm run test:webkit: the browser of every iPhone, as near as a computer gets
  ],
  webServer: { command: "npm run build && npm run preview", url: "http://localhost:4174", reuseExistingServer: false, timeout: 120_000 },
});
