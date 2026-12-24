import { defineConfig } from "@playwright/test";

// The picture is heavy, so the tests use the graphics card there is: Metal on a Mac, software elsewhere.
const gpu = process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const port = Number(process.env.PORT ?? 4174); // another one when somebody else on this computer has it
export default defineConfig({
  testDir: "tests",
  timeout: 150_000,
  fullyParallel: true,
  workers: 3,
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 1280, height: 720 }, screenshot: "only-on-failure" },
  projects: [
    { name: "chromium", use: { channel: "chromium", launchOptions: { args: [...gpu, "--ignore-gpu-blocklist"] } } },
    { name: "webkit", use: { browserName: "webkit" } }, // npm run test:webkit: the browser of every iPhone, as near as a computer gets
  ],
  webServer: { command: `npm run build && npx vite preview --port ${port} --strictPort`, url: `http://localhost:${port}`, reuseExistingServer: false, timeout: 120_000 },
});
