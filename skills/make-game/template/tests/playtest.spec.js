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

  // Count the game's own seconds, not the clock on the wall: a busy machine draws a few frames a second.
  const inTime = () => page.evaluate(() => window.__game.state.elapsed < 40);
  while (await inTime()) {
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
  // Nothing looks chosen until the player moves; then the arrows find the first option.
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  await expect(page.locator("button:focus")).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("button", { name: "Resume" })).toBeFocused();
  const before = await page.evaluate(() => window.__game.state.elapsed);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__game.state.elapsed)).toBe(before);
  await page.getByRole("button", { name: "Resume" }).click();
  await page.waitForFunction((t) => window.__game.state.elapsed > t, before);
});

test("a thumb walks on a phone, whatever number the phone gives the finger", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto("/");
  await page.waitForFunction(() => window.__game?.state.ready);
  await page.getByRole("button", { name: "Play" }).tap();
  await expect(page.locator("#touch")).toBeVisible();

  // Emulated phones only give small positive ids; real ones also give these.
  for (const id of [1, 0, -1, -1258183405]) {
    const finger = (type, x) => page.evaluate(([type, x, pointerId]) => {
      document.elementFromPoint(x, 560).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: "touch", pointerId, clientX: x, clientY: 560 }));
    }, [type, x, id]);
    const from = await page.evaluate(() => window.__game.playerPosition().x);
    await finger("pointerdown", 80);
    await finger("pointermove", 124);
    await page.waitForFunction((x) => window.__game.playerPosition().x > x + 0.5, from, { timeout: 15_000 });
    await finger("pointerup", 124);
    expect(await page.evaluate(() => window.__game.input.x), `finger ${id} lets go`).toBe(0);
    await page.evaluate(() => window.__game.start());
  }
  await page.getByRole("button", { name: "Pause" }).tap();
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  await context.close();
});

test("no on-screen control touches another or leaves the screen", async ({ browser }) => {
  for (const viewport of [{ width: 360, height: 640 }, { width: 375, height: 667 }, { width: 667, height: 375 }]) {
    const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto("/");
    await page.waitForFunction(() => window.__game?.state.ready);
    await page.getByRole("button", { name: "Play" }).tap();
    await expect(page.locator("#touch")).toBeVisible();
    const faults = await page.locator("#touch .stick, #touch button").evaluateAll((nodes) => {
      const all = nodes.map((n) => { const b = n.getBoundingClientRect(); return { name: n.dataset.name ?? "stick", x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 }; });
      return all.flatMap((a, i) => [
        ...(a.x - a.r < 0 || a.y - a.r < 0 || a.x + a.r > innerWidth || a.y + a.r > innerHeight ? [`${a.name} is off the screen`] : []),
        ...all.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r).map((b) => `${a.name} touches ${b.name}`),
      ]);
    });
    expect(faults, `${viewport.width}x${viewport.height}`).toEqual([]);
    await context.close();
  }
});

test("?probe writes on the screen what the device sends", async ({ page }) => {
  await page.goto("/?probe");
  await page.waitForFunction(() => window.__game?.state.ready);
  await page.evaluate(() => document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch", pointerId: -5 })));
  await expect(page.locator("#probe")).toContainText("finger ids are below zero");
});
