import { expect, test } from "@playwright/test";
import { squashed } from "./squashed.js";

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

test("with a thumb on the stick, every button answers the other hand", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "WebKit gives us no finger");
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto("/");
  await page.waitForFunction(() => window.__game?.state.ready);
  await page.getByRole("button", { name: "Play" }).tap();
  await expect(page.locator("#touch")).toBeVisible();
  const cdp = await context.newCDPSession(page);
  const send = (type, ...touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const thumb = { x: 80, y: 270, id: 1 };
  await send("touchStart", { ...thumb, y: 300 });
  await send("touchMove", thumb);
  // A tap of 70 ms, as people do. The thumb never lifts.
  const tap = async (button) => {
    const r = await button.boundingBox(), other = { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 2 };
    await send("touchStart", thumb, other);
    await page.waitForTimeout(70);
    await send("touchEnd", other);
  };
  // Your verbs: what each one changes in the state, so that a tap which is over too soon shows. A line for each button:
  //   jump: () => page.waitForFunction(() => window.__game.state.jumps > 0),
  const DOES = {};
  for (const name of await page.locator("#touch button[data-name]").evaluateAll((all) => all.map((b) => b.dataset.name))) {
    expect(Object.keys(DOES), `say in DOES what "${name}" does`).toContain(name);
    await tap(page.locator(`#touch [data-name="${name}"]`));
    await DOES[name]();
  }
  const screen = (name) => page.waitForFunction((name) => window.__game.state.screen === name, name, { timeout: 10_000 });
  await tap(page.getByRole("button", { name: "Pause" }));
  await screen("pause");
  await tap(page.getByRole("button", { name: "Settings" }));
  await screen("settings");
  await tap(page.getByRole("button", { name: "Back" }));
  await screen("pause");
  await tap(page.getByRole("button", { name: "Resume" }));
  await screen("play");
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

// Every panel the game can open. The menus come by themselves; a shop, a map, a dialogue or a verdict opened some other way
// needs its line here:  shop: (page) => page.evaluate(() => window.__game.openShop())
async function panels(page) {
  const names = await page.evaluate(() => window.__game.menu.names);
  return Object.fromEntries(names.map((name) => [name, async () => {
    await page.evaluate((name) => {
      window.__game.menu.close();
      window.__game.menu.open(name);
    }, name);
    await page.waitForFunction((name) => window.__game.state.screen === name, name);
  }]));
}
const PRESSABLE = "button, input, select, a[href], [role=button]";

test("a press slid off a button does nothing", async ({ browser, browserName }) => {
  // With a finger too: the button it began on hears it lift wherever that is, and a mouse never shows it. WebKit gives us no finger.
  const faults = [];
  for (const touch of browserName === "chromium" ? [true, false] : [false]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    await page.goto("/");
    await page.waitForFunction(() => window.__game?.state.ready);
    const cdp = touch ? await context.newCDPSession(page) : null;
    const finger = (type, at) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ x: at[0], y: at[1], id: 0 }] : [] });
    // What a button could change. Add what yours do: a card taken, coins spent, a verdict given.
    const now = () => page.evaluate(() => { const { screen, score, won } = window.__game.state; return { screen, score, won }; });
    for (const [name, open] of Object.entries(await panels(page))) {
      await open();
      const buttons = await page.locator("button:visible").evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return { text: b.textContent, at: [r.x + r.width / 2, r.y + r.height / 2] }; }));
      expect(buttons.length, `${name} has a button`).toBeGreaterThan(0);
      for (const [i, { text, at }] of buttons.entries()) {
        await open();
        const before = await now();
        const off = buttons.length > 1 ? buttons[(i + 1) % buttons.length].at : [4, 4]; // let go on the next one: that one was not pressed either
        if (touch) {
          await finger("touchStart", at);
          await finger("touchMove", off);
          await finger("touchEnd");
        } else {
          await page.mouse.move(...at);
          await page.mouse.down();
          await page.mouse.move(...off);
          await page.mouse.up();
        }
        await page.waitForTimeout(80);
        const after = await now();
        if (JSON.stringify(after) !== JSON.stringify(before)) faults.push(`${name}: "${text}" slid off with a ${touch ? "finger" : "mouse"}: ${JSON.stringify(before)} became ${JSON.stringify(after)}`);
      }
    }
    await context.close();
  }
  expect(faults).toEqual([]);
});

test("nothing drawn is squashed, whatever the screen and the moment", async ({ page }) => {
  // The moments when the page changes shape. Yours go here: somebody talks, a card opens, a row of buttons appears.
  const moments = { play: () => page.evaluate(() => window.__game.start()) };
  const faults = [];
  await page.goto("/");
  await page.waitForFunction(() => window.__game?.state.ready);
  // The same page all the time, as when a phone is turned.
  for (const [width, height] of [[1280, 720], [390, 690], [360, 640], [844, 390], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    for (const [name, open] of Object.entries({ ...await panels(page), ...moments })) {
      await open();
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      faults.push(...(await page.evaluate(squashed)).map((fault) => `${name} at ${width}x${height}: ${fault}`));
    }
  }
  expect(faults).toEqual([]);
});

test("every panel fits a phone and hides nothing the player judges by", async ({ browser }) => {
  // What has to be read or looked at to choose. Add yours; for things drawn in the canvas, let window.__game say where they are.
  const JUDGED = ".logo, .screen h2, .screen p, .fields span, #hud";
  const context = await browser.newContext({ hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto("/");
  await page.waitForFunction(() => window.__game?.state.ready);
  const faults = [];
  for (const [width, height] of [[844, 390], [667, 375], [360, 640]]) {
    await page.setViewportSize({ width, height });
    for (const [name, open] of Object.entries(await panels(page))) {
      await open();
      const found = await page.evaluate(([pressable, judged]) => {
        const seen = (selector) => [...document.querySelectorAll(selector)].filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 0);
        const box = (e) => { const r = e.getBoundingClientRect(); return { e, name: (e.textContent || e.id || e.type).trim().slice(0, 24), l: r.left, t: r.top, r: r.right, b: r.bottom }; };
        const cross = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
        const buttons = seen(pressable).map(box);
        const out = [...buttons, ...seen(judged).map(box)].filter((a) => a.l < -1 || a.t < -1 || a.r > innerWidth + 1 || a.b > innerHeight + 1).map((a) => `"${a.name}" is off the page`);
        const over = buttons.flatMap((a, i) => [...buttons.slice(i + 1), ...seen(judged).map(box).filter((j) => !j.e.contains(a.e) && !a.e.contains(j.e))].filter((b) => cross(a, b)).map((b) => `"${a.name}" is over "${b.name}"`));
        return [...out, ...over];
      }, [PRESSABLE, JUDGED]);
      faults.push(...found.map((f) => `${name} at ${width}x${height}: ${f}`));
    }
  }
  expect(faults).toEqual([]);
  await context.close();
});
