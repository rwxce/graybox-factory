import { expect, test } from "@playwright/test";

test("The Thirteenth Bell opens in the visitor's language, and a held hand takes the first ember", async ({ browser }, info) => {
  test.setTimeout(240_000); // drawn without a graphics card
  const context = await browser.newContext({ locale: "es-ES" });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/thirteenth-bell/");
  await expect(page).toHaveURL(/\/es\/thirteenth-bell\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "es", { timeout: 90_000 });
  await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 90_000 });
  // Night 1, at the first fire of the street.
  await page.evaluate(() => {
    const g = window.__game;
    g.start(1, { bare: true });
    const w = g.world, { x, z } = g.home("candle");
    w.homes.candle = { ...w.homes.candle, state: "lit", left: 1 };
    Object.assign(w.player, { x: x + 1.6, z });
    g.input.yaw = Math.PI / 2;
  });
  await expect.poll(() => page.evaluate(() => window.__game.state.hand), { timeout: 60_000 }).toBe("take");
  const before = await page.evaluate(() => window.__game.state.embers);
  await page.keyboard.down("e");
  await expect.poll(() => page.evaluate(() => window.__game.state.embers), { timeout: 120_000 }).toBe(before + 1);
  await page.keyboard.up("e");
  await page.screenshot({ path: info.outputPath("thirteenth-bell.png") });
  expect(errors).toEqual([]);
  await context.close();
});
