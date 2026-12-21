import { expect, test } from "@playwright/test";

test("an AI player collects every coin", async ({ page }, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.waitForFunction(() => window.__game?.state.ready);

  // The title screen, like a player: look at it, open Settings and come back, then Play.
  expect(await page.evaluate(() => window.__game.state.screen)).toBe("title");
  await page.screenshot({ path: info.outputPath("title.png") });
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("slider", { name: "Effects" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Play" }).click();
  await page.waitForFunction(() => window.__game.state.screen === "play");

  for (let step = 0; step < 400; step++) {
    const done = await page.evaluate(() => {
      const g = window.__game;
      const [coin] = g.coinPositions();
      if (!coin) return true;
      const p = g.playerPosition();
      const dx = coin.x - p.x;
      const dz = coin.z - p.z;
      const len = Math.hypot(dx, dz) || 1;
      g.setInput({ x: dx / len, z: dz / len });
      return false;
    });
    if (done) break;
    await page.waitForTimeout(50);
  }

  await page.screenshot({ path: info.outputPath("end.png") });
  await expect(page.getByRole("button", { name: "Play again" })).toBeVisible();
  const state = await page.evaluate(() => ({ ...window.__game.state }));
  expect(state.score).toBe(state.total);
  expect(state.won).toBe(true);
  // Feel: every event fired, and none of them happened in silence or without something to see.
  const feel = await page.evaluate(() => ({ counts: { ...window.__game.feel.counts }, missing: window.__game.feel.missing() }));
  expect(feel.missing).toEqual([]);
  for (const [event, times] of Object.entries(feel.counts)) expect(times, `${event} never fired`).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("Escape pauses the game and Resume carries on", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__game?.state.ready);
  await page.getByRole("button", { name: "Play" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Resume" })).toBeFocused();
  const before = await page.evaluate(() => window.__game.state.elapsed);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__game.state.elapsed)).toBe(before);
  await page.getByRole("button", { name: "Resume" }).click();
  await page.waitForFunction((t) => window.__game.state.elapsed > t, before);
});
