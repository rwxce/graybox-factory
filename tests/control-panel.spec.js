import { expect, test } from "@playwright/test";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build, createServer } from "vite";

const root = join(import.meta.dirname, "..");
const template = join(root, "skills/make-game/template");

// A copy, because saving writes to disk. It stays inside the repo so it finds node_modules.
function copyTemplate(info) {
  const dir = info.outputPath("game");
  cpSync(template, dir, { recursive: true, filter: (src) => !/node_modules|dist$|test-results/.test(src) });
  return dir;
}

async function serve(dir, port) {
  const server = await createServer({ root: dir, configFile: join(dir, "vite.config.js"), cacheDir: join(dir, ".vite"), logLevel: "error", server: { port, strictPort: true } });
  await server.listen();
  return server;
}

const ready = (page) => page.waitForFunction(() => window.__game?.tuning);

test("the control panel changes the game live, and saving writes only the value", async ({ page }, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const dir = copyTemplate(info);
  const server = await serve(dir, 4181);
  const tuning = () => JSON.parse(readFileSync(join(dir, "src/tuning.json"), "utf8"));
  try {
    await page.goto("http://localhost:4181/");
    await ready(page);
    const panel = page.locator("#control-panel");
    await expect(panel).toBeVisible();
    await expect(panel.getByText("Speed (m/s)")).toBeVisible();

    // Type a speed, as a person would: the game follows, and the keys do not drive it.
    const speed = panel.locator(".tp-lblv", { hasText: "Speed (m/s)" }).locator("input");
    await speed.fill("12");
    await speed.press("Enter");
    expect(await page.evaluate(() => window.__game.tuning.changed())).toEqual({ speed: 12 });
    // Faster than the saved 6 m/s can go. Measured in physics steps of 1/60 s, so a slow machine does not matter.
    await page.evaluate(() => window.__game.setInput({ x: 1, z: 0 }));
    await page.waitForFunction(() => {
      const x = window.__game.playerPosition().x;
      const step = x - (window.lastX ?? x);
      window.lastX = x;
      return step > 0.15;
    }, null, { polling: "raf" });
    await page.evaluate(() => window.__game.setInput({ x: 0, z: 0 }));
    await page.screenshot({ path: info.outputPath("panel.png") });

    // Compare plays the saved values and comes back to mine.
    await panel.getByRole("button", { name: "Compare with saved" }).click();
    expect(await page.evaluate(() => window.__game.tuning.changed())).toEqual({});
    await panel.getByRole("button", { name: "Back to mine" }).click();
    expect(await page.evaluate(() => window.__game.tuning.changed())).toEqual({ speed: 12 });

    // Unsaved values survive a reload; agents use the same list; wrong values are refused.
    await page.reload();
    await ready(page);
    expect(await page.evaluate(() => window.__game.tuning.changed())).toEqual({ speed: 12 });
    for (const bad of [{ speed: 99 }, { speed: 6.3 }, { speed: "fast" }, { nope: 1 }]) {
      expect(await page.evaluate((v) => { try { window.__game.tuning.set(v); return "accepted"; } catch (e) { return e.message; } }, bad)).toMatch(/should be|not in tuning/);
    }

    expect(tuning().speed.value).toBe(6);
    let reloads = 0;
    page.on("load", () => (reloads += 1));
    await panel.getByRole("button", { name: "Save 1 change" }).click();
    await expect(panel.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
    const before = JSON.parse(readFileSync(join(template, "src/tuning.json"), "utf8"));
    before.speed.value = 12;
    expect(tuning()).toEqual(before);
    await page.waitForTimeout(500);
    expect(reloads, "saving keeps the game running").toBe(0);

    // Another site in the same browser cannot write to the project.
    const foreign = await page.request.post("http://localhost:4181/__tuning", { headers: { origin: "https://example.com" }, data: { speed: 3 } });
    expect(foreign.status()).toBe(403);
    const wrong = await page.request.post("http://localhost:4181/__tuning", { headers: { origin: "http://localhost:4181" }, data: { speed: 300 } });
    expect(wrong.status()).toBe(400);
    expect(tuning().speed.value).toBe(12);

    await page.keyboard.press("Backquote");
    await expect(panel).toBeHidden();
    await page.goto("http://localhost:4181/?panel=0");
    await ready(page);
    await expect(panel).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    await server.close();
  }
});

test("the control panel cannot get into a build", async ({}, info) => {
  const dir = copyTemplate(info);
  const options = { root: dir, configFile: join(dir, "vite.config.js"), logLevel: "silent" };
  const clean = await build(options);
  expect(clean.output.map((o) => o.code ?? "").join("")).not.toMatch(/tweakpane|control-panel/i);
  writeFileSync(join(dir, "src/main.js"), `import "../dev/panel.js";\n${readFileSync(join(dir, "src/main.js"), "utf8")}`);
  await expect(build(options)).rejects.toThrow(/must not ship/);
});

test("Brick Rally has its panel in dev, and the car follows it", async ({ page }, info) => {
  const server = await createServer({ configFile: join(root, "vite.config.js"), logLevel: "error", server: { port: 4182, strictPort: true } });
  await server.listen();
  try {
    await page.goto("http://localhost:4182/en/play.html");
    await ready(page);
    await expect(page.locator("#control-panel")).toBeVisible();
    expect(await page.evaluate(() => window.__game.tuning.changed()), "opening the panel changes nothing").toEqual({});
    await page.evaluate(() => {
      window.__game.tuning.set({ topSpeed: 12 });
      window.__game.skipCountdown();
      window.__game.setAutopilot(false);
      window.__game.setInput({ forward: 1 });
    });
    await page.waitForFunction(() => window.__game.state.elapsed > 3);
    expect(await page.evaluate(() => window.__game.state.speed)).toBeLessThan(14);
    expect(await page.evaluate(() => window.__game.tuning.changed())).toEqual({ topSpeed: 12 });
    await page.screenshot({ path: info.outputPath("rally-panel.png") });
    await page.goto("http://localhost:4182/en/");
    await page.waitForFunction(() => window.__game?.state);
    await expect(page.locator("#control-panel")).toHaveCount(0);
  } finally {
    await server.close();
  }
});
