import { defineConfig } from "@playwright/test";

// The picture is heavy, so the tests use the graphics card there is: Metal on a Mac, software elsewhere.
const gpu = process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
export default defineConfig({
  testDir: "tests",
  timeout: 150_000,
  fullyParallel: true,
  workers: 3,
  use: { baseURL: "http://localhost:4174", viewport: { width: 1280, height: 720 }, screenshot: "only-on-failure" },
  projects: [
    { name: "chromium", use: { channel: "chromium", launchOptions: { args: [...gpu, "--ignore-gpu-blocklist"] } } },
    { name: "webkit", use: { browserName: "webkit" } }, // npm run test:webkit: the browser of every iPhone, as near as a computer gets
  ],
  webServer: { command: "npm run build && npm run preview", url: "http://localhost:4174", reuseExistingServer: false, timeout: 120_000 },
});
