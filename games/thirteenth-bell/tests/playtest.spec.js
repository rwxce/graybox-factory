import { expect, test } from "@playwright/test";
test.beforeEach(() => { mouse = { x: 640, y: 360 }; });

const open = async (page, query = "?lang=en&seed=7") => {
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`/${query}`); await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60_000 }); await page.mouse.move(640, 360); mouse = { x: 640, y: 360 }; return errors;
};
const state = (page) => page.evaluate(() => ({ ...window.__game.state }));
const on = (page, screen) => page.waitForFunction((s) => window.__game.menu.screen === s, screen, { timeout: 60_000 });
/** A click like a person's. While the game holds the mouse it has a pointer of its own: that one is moved over the button. */
let mouse = { x: 640, y: 360 };
const click = async (page, target) => {
  await target.waitFor(); await page.waitForTimeout(120); const box = await target.boundingBox(), to = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const own = await page.evaluate(() => { const m = document.getElementById("pointer"); if (!document.pointerLockElement || m.hidden) return null; const [, x, y] = m.style.transform.match(/translate\((-?[\d.]+)px, (-?[\d.]+)px/); return { x: +x, y: +y }; });
  mouse = own ? { x: mouse.x + to.x - own.x, y: mouse.y + to.y - own.y } : to; await page.mouse.move(mouse.x, mouse.y); await page.waitForTimeout(60); await page.mouse.down(); await page.mouse.up();
};
const press = async (page, name) => { await page.waitForTimeout(450); await click(page, page.getByRole("button", { name, exact: true })); };
/** Out of the opening with its button. */
const skip = async (page) => { await page.waitForTimeout(950); await click(page, page.locator(".screen-film .skip")); };
/** The scripted player plays the night that is on, many steps a picture. */
const playNight = async (page, bot = {}) => {
  await page.evaluate((b) => { window.__game.hurry(14); window.__game.ghost({ reads: 1, slip: 0.03, dither: 0.3, greed: 5, margin: 40, ...b }); }, bot);
  await page.waitForFunction(() => window.__game.state.mode !== "night" || (window.__game.world?.alive && !window.__game.wasAlive), null, { timeout: 120_000 });
  await page.evaluate(() => { window.__game.hurry(1); window.__game.ghost(null); });
};

test("the whole story, from the title to an ending", async ({ page }, info) => {
  const errors = await open(page); await expect(page.locator("button:focus")).toHaveCount(0); await page.screenshot({ path: info.outputPath("title.png") });
  await press(page, "Settings"); await expect(page.getByRole("slider").first()).toBeVisible(); await press(page, "Back");
  await press(page, "Go down"); await on(page, "film"); await skip(page); await on(page, "play");
  for (let night = 1; night <= 5; night++) {
    await page.waitForFunction((n) => window.__game.state.night === n && window.__game.world?.time < 8, night); await playNight(page);
    if (night === 4) { // the bell turned: the other city is alive, and her own door is in the market
      await on(page, "play"); expect((await page.evaluate(() => window.__game.world?.alive))).toBe(true); await page.screenshot({ path: info.outputPath("alive.png") });
      await page.evaluate(() => { const w = window.__game.world; Object.assign(w.player, { x: -40, z: -70 }); }); await page.evaluate(() => { const g = window.__game; const own = g.ownDoor(); Object.assign(g.world.player, { x: own.x, z: own.z }); g.setInput({ hand: true }); });
      await on(page, "talk"); await page.evaluate(() => window.__game.setInput(null)); await press(page, "Skip the scene");
    }
    await page.waitForFunction(() => ["talk", "day"].includes(window.__game.menu.screen)); if ((await state(page)).screen === "talk") await press(page, "Skip the scene");
    await on(page, "day"); const carried = (await state(page)).carried; expect(carried).toBeGreaterThan(0);
    await page.waitForTimeout(450); for (let i = 0; i < Math.min(5, carried); i++) await click(page, page.locator(".district:not([disabled])").nth(i));
    await click(page, page.locator(".day-foot .first")); await page.waitForTimeout(500); if ((await state(page)).screen === "talk") await press(page, "Skip the scene"); await page.waitForTimeout(300); if ((await state(page)).screen === "talk") await press(page, "Skip the scene");
    await on(page, "play");
  }
  await page.waitForFunction(() => window.__game.state.night === "tower"); await playNight(page, { reads: 1, slip: 0.02 }); await on(page, "talk"); await press(page, "Skip the scene"); await on(page, "choice");
  await expect(page.locator("button:focus")).toHaveCount(0); expect(await page.locator(".screen-choice button").count()).toBe(3); await page.waitForTimeout(1200);
  await click(page, page.locator(".screen-choice button").nth(2)); await on(page, "talk"); await press(page, "Skip the scene"); await on(page, "end");
  await page.waitForFunction(() => window.__game.state.over); const end = await state(page); expect(end.ending).toBe("break"); expect(end.over).toBe(true); await page.screenshot({ path: info.outputPath("end.png") });
  const feel = await page.evaluate(() => ({ counts: { ...window.__game.feel.counts }, missing: window.__game.feel.missing() })); expect(feel.missing).toEqual([]);
  for (const event of ["take", "parry", "break", "kneel", "spare", "surfaces", "stroke", "captain", "nilKneels"]) expect(feel.counts[event], `${event} never happened`).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("the other two endings, and all five districts dark", async ({ page }) => {
  const errors = await open(page);
  for (const k of ["vesper", "below", "dark"]) { await page.evaluate((k) => window.__game.finale(k), k); await page.waitForFunction((k) => window.__game.state.ending === k && window.__game.state.screen === "end", k); }
  expect(errors).toEqual([]);
});

test("falling leaves one ember and the story goes on", async ({ page }) => {
  await open(page); await page.evaluate(() => { const g = window.__game; g.start(2, { bare: true }); g.world.embers = 3; g.world.time = g.tune.strokeSeconds * 12.95; }); await on(page, "fell");
  await press(page, "Let the night go"); await page.waitForFunction(() => ["talk", "day"].includes(window.__game.menu.screen)); expect((await state(page)).carried).toBe(1);
});

test("Escape pauses, nothing is chosen until the player moves, and a slide off a button chooses nothing", async ({ page }) => {
  await open(page); await page.evaluate(() => window.__game.start(1)); await on(page, "play"); await page.keyboard.press("Escape"); await on(page, "pause");
  await expect(page.locator("button:focus")).toHaveCount(0); const before = (await state(page)).elapsed; await page.waitForTimeout(500); expect((await state(page)).elapsed).toBe(before);
  const quit = await page.locator(".screen-pause button").last().boundingBox(); await page.mouse.move(quit.x + 20, quit.y + 20); await page.mouse.down(); await page.mouse.move(5, 5); await page.mouse.up(); expect((await state(page)).screen).toBe("pause");
  await page.keyboard.press("ArrowDown"); await expect(page.getByRole("button", { name: "Resume" })).toBeFocused(); await page.keyboard.press("Enter"); await page.waitForFunction((t) => window.__game.state.elapsed > t, before);
});

test("the story is saved at every descent and every dawn", async ({ page }) => {
  await open(page); await page.evaluate(() => window.__game.start(3)); await page.reload(); await page.waitForFunction(() => window.__game?.state.ready); await press(page, "Continue"); await on(page, "play"); await expect.poll(async () => (await state(page)).night).toBe(3);
});

test("a thumb walks and another looks, whatever number the phone gives the finger", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: browser.browserType().name() === "chromium" }), page = await context.newPage(); await open(page);
  await page.evaluate(() => { const g = window.__game; g.start(1); }); await on(page, "play");
  const finger = (type, x, y, id, isPrimary = true) => page.evaluate(([type, x, y, pointerId, isPrimary]) => { (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: "touch", pointerId, isPrimary, clientX: x, clientY: y })); }, [type, x, y, id, isPrimary]);
  await finger("pointerdown", 420, 100, 9); await finger("pointerup", 420, 100, 9); await expect(page.locator("#touch")).toBeVisible(); // the first touch says it is a phone
  for (const id of [1, 0, -1, -1258183405]) {
    await page.evaluate(() => Object.assign(window.__game.world.player, { x: 0, z: 0 })); const from = await page.evaluate(() => ({ ...window.__game.position(), yaw: window.__game.input.yaw }));
    await finger("pointerdown", 110, 280, id); await finger("pointermove", 110, 232, id); await page.waitForFunction((z) => window.__game.position().z < z - 0.5, from.z, { timeout: 15_000 });
    await finger("pointerdown", 520, 120, id + 7); await finger("pointermove", 560, 120, id + 7); await finger("pointerup", 560, 120, id + 7); await page.waitForFunction((yaw) => window.__game.input.yaw < yaw - 0.05, from.yaw);
    const was = await page.evaluate(() => window.__game.input.yaw); await finger("pointerdown", 260, 120, id + 9); await finger("pointermove", 320, 120, id + 9); await finger("pointerup", 320, 120, id + 9); await page.waitForFunction((yaw) => window.__game.input.yaw < yaw - 0.05, was); // on the left too, away from the stick
    await finger("pointerup", 110, 232, id); expect(await page.evaluate(() => [window.__game.input.mx, window.__game.input.mz].map(Math.abs)), `finger ${id} lets go`).toEqual([0, 0]); await page.evaluate(() => { window.__game.input.yaw = 0; });
  }
  // The pause answers a second finger too, with the thumb on the stick: browsers make no click for that one.
  const at = await page.locator("#touch .pause").boundingBox(), px = at.x + at.width / 2, py = at.y + at.height / 2;
  await finger("pointerdown", px, py, -7, false); await finger("pointerup", px - 200, py + 100, -7, false); expect(await page.evaluate(() => window.__game.menu.screen)).toBe("play"); // slid off: nothing
  await finger("pointerdown", px, py, -7, false); await finger("pointerup", px, py, -7, false); await on(page, "pause"); await page.evaluate(() => window.__game.menu.close());
  await page.locator("#touch .pause").tap(); await on(page, "pause"); await context.close();
});

test("every screen fits, in three languages, on a computer and on phones", async ({ page }) => {
  const wrong = [];
  for (const lang of ["ca", "es", "en"]) for (const [width, height] of [[1280, 720], [844, 390], [667, 375], [390, 844]]) {
    await page.setViewportSize({ width, height }); await open(page, `?lang=${lang}&seed=7&grey`);
    for (const screen of ["title", "settings", "controls", "credits", "sure", "day", "talk", "choice", "fell", "end", "pause", "film"]) {
      await page.evaluate((s) => { const g = window.__game; if (s === "day") { g.dawn(4, 3); g.menu.data.talk.then(); } else if (s === "talk") g.talk("day4"); else if (s === "choice") g.choice(); else if (s === "fell") g.fell(); else if (s === "end") g.finale("break", true); else if (s === "pause") { g.start(1, { bare: true }); g.menu.open("pause"); } else g.menu.only(s, null, { wait: 0 }); if (s === "film") g.menu.caption(g.longest()); }, screen);
      const bad = await page.evaluate(() => { const out = [], W = innerWidth, H = innerHeight; for (const n of document.querySelectorAll("#menu button, #menu h2, #menu p, #menu h1")) { if (n.closest(".sheet")?.scrollHeight > n.closest(".sheet")?.clientHeight + 1 && getComputedStyle(n.closest(".sheet")).overflowY === "auto") continue; const r = n.getBoundingClientRect(); if (r.width && (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1)) out.push(`outside: ${n.textContent.slice(0, 24)}`); if (n.tagName === "BUTTON" && n.scrollWidth > n.clientWidth + 1) out.push(`cut: ${n.textContent.slice(0, 24)}`); } return out; });
      if (bad.length) wrong.push(`${lang} ${width}x${height} ${screen}: ${bad.join(", ")}`);
    }
  }
  expect(wrong).toEqual([]);
});

test("the one of night 1 teaches: a guard and a dodge, each told by its own line, and nobody is hurt", async ({ page }) => {
  const errors = await open(page); await page.evaluate(() => { const g = window.__game; g.start(1); window.lines = {}; const hint = document.getElementById("hint"), look = () => { const f = g.world?.foes[0]; if (f?.state === "wind" && Number(hint.style.opacity) > 0) (window.lines[f.kind] ??= new Set()).add(hint.textContent); requestAnimationFrame(look); }; look(); g.hurry(4); g.ghost({ reads: 1, slip: 0.02, dither: 0.2, greed: 4 }); });
  await page.waitForFunction(() => window.__game.feel.counts.yields === 1, null, { timeout: 60_000 }); const r = await page.evaluate(() => ({ wounds: window.__game.world?.wounds ?? 0, light: [...(window.lines.light ?? [])], heavy: [...(window.lines.heavy ?? [])] }));
  expect(r.wounds).toBe(0); expect(r.light.join()).toMatch(/blade shines/); expect(r.heavy.join()).toMatch(/cannot be guarded/); expect(r.heavy.join()).not.toMatch(/blade shines/); expect(errors).toEqual([]);
});

test("two falls running do not end it: one ember is always left to share, and going back offers the evening before the fall", async ({ page }) => {
  await open(page); await page.evaluate(() => window.__game.start(1)); const night = (n) => page.waitForFunction((k) => window.__game.state.night === k && window.__game.world && window.__game.state.screen === "play", n);
  const share = async () => { await on(page, "talk"); await press(page, "Skip the scene"); await on(page, "day"); await page.waitForTimeout(450); await click(page, page.locator(".district:not([disabled])").first()); await press(page, "Let the night fall"); await page.waitForTimeout(300); if ((await state(page)).screen === "talk") await press(page, "Skip the scene"); };
  await night(1); await page.evaluate(() => { const w = window.__game.world; w.embers = w.taken = 2; w.player.z = 5; }); await share();
  for (const n of [2, 3]) { await night(n); await page.evaluate(() => { const w = window.__game.world; w.time = window.__game.tune.strokeSeconds * 12.97; }); await on(page, "fell"); await press(page, "Let the night go"); await page.waitForFunction(() => window.__game.state.carried === 1); await share(); }
  await night(4); expect((await state(page)).over).toBe(false);
  await page.evaluate(() => window.__game.title()); await press(page, "Go back to an evening"); const list = page.getByRole("button", { name: /evening before/ }); await expect(list).toHaveCount(1); await expect(list).toContainText("night 2"); await click(page, list); await share(); await night(2);
});

test("the map is not mirrored: what is on the left when you go down is on the left of the way down", async ({ page }) => {
  await open(page); await page.evaluate(() => { window.__game.start(1); window.__game.menu.only("map"); }); await on(page, "map");
  // The way down goes from right to left on the paper, so her left hand (west) is below.
  const ink = await page.evaluate(() => { const g = window.__game, c = document.querySelector(".screen canvas"), x = c.getContext("2d"), red = []; const d = x.getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] > 140 && d[i + 1] < 60 && d[i + 2] < 80) red.push(Math.floor(i / 4 / c.width)); const y0 = red.reduce((a, b) => a + b, 0) / red.length; g.world.player.x = -3; g.menu.show(); const c2 = document.querySelector(".screen canvas"), d2 = c2.getContext("2d").getImageData(0, 0, c2.width, c2.height).data, red2 = []; for (let i = 0; i < d2.length; i += 4) if (d2[i] > 140 && d2[i + 1] < 60 && d2[i + 2] < 80) red2.push(Math.floor(i / 4 / c2.width)); return { y0, y1: red2.reduce((a, b) => a + b, 0) / red2.length }; });
  expect(ink.y1).toBeGreaterThan(ink.y0);
});

test("after the teacher somebody new knows where to go: he stands by a lit door, the words say it, the hold shows how much is left", async ({ page }) => {
  await open(page); await page.evaluate(() => { const g = window.__game; g.start(1); const w = g.world; w.lesson.guard = 2; Object.assign(w.lamp, { on: true, lit: true }); w.lesson.dodge = 1; Object.assign(w.player, { x: 0, z: -30 }); Object.assign(w.foes[0], { x: 0, z: -33, state: "come" }); });
  await expect(page.locator("#hint")).toContainText("houses with a light"); await page.evaluate(() => window.__game.hurry(6));
  await page.waitForFunction(() => { const f = window.__game.world.foes[0]; return f.spared && f.leaves === false; }); const at = await page.evaluate(() => { const f = window.__game.world.foes[0]; return { x: f.x, z: f.z }; }); expect(Math.hypot(at.x + 7.7, at.z + 49.7)).toBeLessThan(6);
  // The hand lets go too soon, and finds what it had done.
  const hold = page.locator("#hold"); await page.evaluate(() => { const g = window.__game, w = g.world; g.hurry(1); Object.assign(w.player, { x: 0, z: -12 }); const h = window.__game.home?.("candle"); Object.assign(w.player, { x: h.x + 1.2, z: h.z }); });
  await expect(page.locator("#hint")).toContainText("Hold E"); await page.evaluate(() => window.__game.setInput({ hand: true })); await page.waitForFunction(() => window.__game.world.hand.t > 1.5); await expect(hold).toHaveCSS("opacity", "1");
  await page.evaluate(() => window.__game.setInput({ hand: false })); await page.waitForTimeout(150); await page.evaluate(() => window.__game.setInput({ hand: true })); await page.waitForFunction(() => window.__game.world.hand.t > 0); expect(await page.evaluate(() => window.__game.world.hand.t)).toBeGreaterThan(1); await page.waitForFunction(() => window.__game.world.embers === 1);
  await page.evaluate(() => window.__game.setInput(null)); await page.keyboard.press("Tab"); await on(page, "map"); await page.keyboard.press("Tab"); await on(page, "play");
});

test("a fall goes back to the last ember with what she had then, and Continue does too", async ({ page }) => {
  await open(page); await page.evaluate(() => { const g = window.__game; g.start(2); const w = g.world, h = g.home("candle"); w.foes = []; w.homes.candle = { state: "lit", left: 1 }; Object.assign(w.player, { x: h.x + 1.2, z: h.z }); g.setInput({ hand: true }); });
  await page.waitForFunction(() => window.__game.world.embers >= 1); await page.evaluate(() => { const g = window.__game; g.setInput(null); g.world.wounds = 2; }); await page.waitForTimeout(300);
  const before = await page.evaluate(() => ({ e: window.__game.world.embers, t: window.__game.world.time })); await page.evaluate(() => { const w = window.__game.world; w.embers = 0; w.time = window.__game.tune.strokeSeconds * 12.97; }); await on(page, "fell");
  await page.screenshot({ path: "shots/fell.png" }); await press(page, "Go back"); await on(page, "play"); const now = await page.evaluate(() => ({ e: window.__game.world.embers, t: window.__game.world.time, z: window.__game.world.player.z })); expect(now.e).toBe(before.e); expect(now.t).toBeLessThan(before.t + 1); expect(now.z).toBeLessThan(-8);
  await page.reload(); await page.waitForFunction(() => window.__game?.state.ready); await press(page, "Continue"); await on(page, "play"); expect(await page.evaluate(() => window.__game.world.embers)).toBe(before.e);
});

const lamp = (page) => page.evaluate(() => ({ ...window.__game.world.lamp }));
test("night 1 begins in the dark and the words say how to light the lantern until it is done; the key lights it and lowers it", async ({ page }) => {
  await open(page); await page.evaluate(() => { window.__game.start(1); window.__game.world.foes = []; }); await on(page, "play"); const hint = page.locator("#hint");
  expect((await lamp(page)).on).toBe(false); await expect(hint).toHaveText("Press Q to light the lantern"); await page.waitForTimeout(6000); await expect(hint).toHaveText("Press Q to light the lantern"); await expect(hint).toHaveCSS("opacity", "1");
  await page.keyboard.press("KeyQ"); await page.waitForFunction(() => window.__game.state.lamp > 0); expect((await lamp(page)).lit).toBe(false); // it answers at once, and the flame takes its time
  await page.waitForFunction(() => window.__game.state.lit); await expect(hint).toHaveText("WASD to walk");
  await page.keyboard.down("KeyW"); await expect(hint).toHaveText("the mouse to look around"); await page.keyboard.up("KeyW"); await page.evaluate(() => { window.__game.input.yaw += 0.7; }); await page.waitForTimeout(100); await page.evaluate(() => { window.__game.input.yaw += 0.7; }); await expect(hint).toHaveText("Esc: the map and all the controls");
  await page.keyboard.press("KeyQ"); await page.waitForFunction(() => !window.__game.state.lit && window.__game.state.lamp === 0); await page.waitForTimeout(250);
  await page.keyboard.press("KeyQ"); await page.waitForTimeout(100); await page.keyboard.press("Space"); await page.waitForFunction(() => window.__game.state.lit); // a dodge on the way only delays it
});
test("a thumb lights and lowers the lantern while the other thumb walks", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: browser.browserType().name() === "chromium" }), page = await context.newPage(); await open(page); await page.evaluate(() => { window.__game.start(1); window.__game.world.foes = []; }); await on(page, "play");
  const finger = (type, x, y, id, isPrimary = true) => page.evaluate(([type, x, y, pointerId, isPrimary]) => { (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: "touch", pointerId, isPrimary, clientX: x, clientY: y })); }, [type, x, y, id, isPrimary]);
  await finger("pointerdown", 200, 200, 9); await finger("pointerup", 200, 200, 9); await expect(page.locator("#hint")).toHaveText("Press Lantern to light the lantern"); const button = page.locator('#touch [data-name="lamp"]'); await expect(button).toHaveClass(/ready/);
  const box = await button.boundingBox(), at = [box.x + box.width / 2, box.y + box.height / 2]; await finger("pointerdown", 80, 760, -3); await finger("pointermove", 80, 720, -3); const z = await page.evaluate(() => window.__game.position().z);
  await finger("pointerdown", ...at, -8, false); await finger("pointerup", ...at, -8, false); await page.waitForFunction(() => window.__game.state.lit); await expect(button).toHaveClass(/burns/);
  await finger("pointerdown", ...at, -9, false); await finger("pointerup", ...at, -9, false); await page.waitForFunction(() => !window.__game.state.lit); await expect(button).not.toHaveClass(/burns/); expect(await page.evaluate(() => window.__game.position().z)).toBeLessThan(z - 1); await finger("pointerup", 80, 720, -3); await context.close();
});
test("a night saved before the lantern could be lowered is taken up again, with it lit", async ({ page }) => {
  await open(page); await page.evaluate(() => { const g = window.__game; g.start(2); const w = g.world, h = g.home("candle"); w.foes = []; w.homes.candle = { state: "lit", left: 1 }; Object.assign(w.player, { x: h.x + 1.2, z: h.z }); g.setInput({ hand: true }); }); await page.waitForFunction(() => JSON.parse(localStorage.getItem("thirteenth-bell.save") ?? "{}").points?.length);
  await page.evaluate(() => { const g = window.__game; g.setInput(null); g.menu.open("pause"); const key = "thirteenth-bell.save", s = JSON.parse(localStorage.getItem(key)); s.now.hints = ["cover:0", "walk:0"]; delete s.now.lesson?.lamp; for (const p of s.points ?? []) { delete p.lamp; delete p.was.lamp; p.covered = false; p.was.cover = false; } s.points = s.points?.length ? s.points : null; localStorage.setItem(key, JSON.stringify(s)); });
  const had = await page.evaluate(() => JSON.parse(localStorage.getItem("thirteenth-bell.save")).points?.length ?? 0); expect(had).toBeGreaterThan(0);
  const errors = await open(page); await press(page, "Continue"); await on(page, "play"); await page.waitForFunction(() => window.__game.state.lit); await page.waitForTimeout(300); expect((await state(page)).night).toBe(2); expect(errors).toEqual([]);
});
test("the controls are one press away in the title and in the pause, with the keys or with the thumbs", async ({ page, browser }) => {
  await open(page); await press(page, "Controls"); await on(page, "controls"); const list = page.locator(".keys"); for (const words of ["WASD", "Light or lower the lantern", "Shift", "Space", "Tab", "Esc", "left button", "Right button", "Take, give back, spare"]) await expect(list).toContainText(words); await press(page, "Back"); await on(page, "title");
  await page.evaluate(() => window.__game.start(1)); await on(page, "play"); await page.keyboard.press("Escape"); await press(page, "Controls"); await on(page, "controls"); await page.screenshot({ path: "shots/controls.png" }); await page.keyboard.press("Escape"); await on(page, "pause"); await press(page, "Resume"); await on(page, "play");
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: browser.browserType().name() === "chromium" }), phone = await context.newPage(); await open(phone); await phone.touchscreen.tap(600, 60); await phone.getByRole("button", { name: "Controls", exact: true }).tap(); await on(phone, "controls");
  for (const words of ["left thumb", "Lantern", "Hand", "Strike", "Guard", "Dodge", "Pause"]) await expect(phone.locator(".keys")).toContainText(words); await expect(phone.locator(".keys")).not.toContainText("WASD"); await phone.screenshot({ path: "shots/controls-phone.png" }); await context.close();
});

/** She is in the street: the report of the game is one picture later than its screen. */
const below = async (page) => { await on(page, "play"); await page.waitForFunction(() => window.__game.state.mode === "night" && window.__game.state.night); };
const film = (page, at = 0) => page.waitForFunction((t) => window.__game.state.mode === "film" && window.__game.state.film > t, at, { timeout: 60_000 });
test("the opening is not skipped by the press that began it, and a key skips it to night 1 with the lantern down", async ({ page }) => {
  const errors = await open(page); await page.keyboard.press("ArrowDown"); await page.getByRole("button", { name: "Go down", exact: true }).focus(); await page.waitForTimeout(500);
  await page.keyboard.down("Enter"); await film(page); await page.keyboard.down("Enter"); await page.keyboard.up("Enter"); await page.keyboard.press("Space"); await page.waitForTimeout(700); expect((await state(page)).mode).toBe("film"); // the held key, and a nervous second one
  await film(page, 1); await expect(page.locator(".screen-film .skip")).toBeVisible(); await page.keyboard.press("Space"); await below(page); const s = await state(page); expect([s.night, s.lit]).toEqual([1, false]); expect(errors).toEqual([]);
});
test("the opening plays to its end and leaves her where its last picture was, in the dark, with the lantern to light", async ({ page }) => {
  const errors = await open(page); await press(page, "Go down"); await film(page, 0.3); const said = [];
  for (const at of [1.5, 11.5, 19, 30.8, 35.5, 42.2, 49.5, 54.2, 60, 62.5]) { await page.evaluate((t) => window.__game.seek(t), at); await page.waitForTimeout(350); said.push(await page.locator(".caption").textContent()); }
  expect(new Set(said).size).toBe(10); expect(said.every((x) => x.length > 5)).toBe(true); expect(said.join(" ")).not.toMatch(/alive|home/i); // nothing of the secret
  await page.evaluate(() => window.__game.seek(70)); await page.evaluate(() => { const g = window.__game; g.was = null; const look = () => { const e = g.eye(); if (g.state.mode === "night") { g.landed = e; return; } g.was = e; requestAnimationFrame(look); }; look(); });
  await below(page); await page.waitForFunction(() => window.__game.landed); const [was, now] = await page.evaluate(() => [window.__game.was, window.__game.landed]); for (let i = 0; i < was.length; i++) expect(Math.abs(was[i] - now[i])).toBeLessThan(0.03);
  const s = await state(page); expect([s.night, s.lit]).toEqual([1, false]); await expect(page.locator("#hint")).toHaveText("Press Q to light the lantern"); await page.keyboard.press("KeyQ"); await page.waitForFunction(() => window.__game.state.lit); expect(errors).toEqual([]);
});
test("a finger skips the opening, a finger elsewhere does not, and from the title it can be seen again without touching the story", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: browser.browserType().name() === "chromium" }), page = await context.newPage(), errors = await open(page), tap = async (name) => { await page.waitForTimeout(450); await page.getByRole("button", { name, exact: true }).tap(); };
  await tap("Go down"); await film(page, 1.2); await page.touchscreen.tap(200, 500); await page.waitForTimeout(200); expect((await state(page)).mode).toBe("film"); await tap("Skip the scene"); await below(page); expect((await state(page)).night).toBe(1);
  await page.evaluate(() => window.__game.title()); await on(page, "title"); const save = () => page.evaluate(() => localStorage.getItem("thirteenth-bell.save")), before = await save(); expect(before).toBeTruthy();
  await tap("The opening"); await film(page, 1.2); await tap("Skip the scene"); await on(page, "title"); await tap("The opening"); await film(page, 0.2); await page.evaluate(() => window.__game.seek(70.5)); await on(page, "title"); expect(await save()).toBe(before); expect(errors).toEqual([]); await context.close();
});
test("with less motion the opening stands still inside each shot and still ends in the street", async ({ page }) => {
  const errors = await open(page); await page.evaluate(() => { window.__game.settings.calm = true; }); await press(page, "Go down"); await film(page, 1); const eye = () => page.evaluate(() => window.__game.eye());
  for (const at of [2, 12, 36, 55]) { await page.evaluate((t) => window.__game.seek(t), at); await page.waitForTimeout(200); const a = await eye(); await page.waitForTimeout(500); const b = await eye(); for (let i = 0; i < a.length; i++) expect(Math.abs(a[i] - b[i]), `moves at ${at}`).toBeLessThan(0.02); }
  await page.evaluate(() => window.__game.seek(70)); await below(page); expect(errors).toEqual([]);
});

test("on a phone the look does not lean to somebody behind a wall, and in front of the ember it says how to take it", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } }), page = await context.newPage(); await open(page); await page.evaluate(() => window.__game.start(1)); await page.touchscreen.tap(300, 250);
  const turned = await page.evaluate(async () => {
    const g = window.__game, w = g.world, p = w.player, f = w.foes[0]; w.lamp.on = w.lamp.lit = true; w.seen = true; w.foes.length = 1;
    const hold = () => { Object.assign(p, { x: -8.2, z: -31 }); Object.assign(f, { x: -8.4, z: -26.6, state: "circle", spared: false, notice: 1, t: 0 }); }; hold(); // he is on the other side of the wall
    g.input.yaw = Math.PI - 0.8; const from = g.input.yaw, end = performance.now() + 2500; while (performance.now() < end) { hold(); await new Promise(requestAnimationFrame); } return { by: Math.abs(g.input.yaw - from), can: w.can?.kind, hint: document.getElementById("hint")?.textContent, state: f.state };
  });
  expect(turned.by, `turned ${turned.by}`).toBeLessThan(0.05); expect(turned.can).toBe("take"); expect(turned.hint).toMatch(/ember/i); await context.close();
});

test("the warning that the sea comes back does not wait behind the lesson of walking", async ({ page }) => {
  await open(page); await page.evaluate(() => { const g = window.__game; g.start(1); const w = g.world; w.foes = []; Object.assign(w.lamp, { on: true, lit: true, t: 9 }); }); await expect(page.locator("#hint")).toContainText("to walk");
  await page.evaluate(() => { const w = window.__game.world; w.time = 8 * window.__game.tune.strokeSeconds + 0.5; }); await page.waitForFunction(() => window.__game.world.stroke === 9); await expect(page.locator("#hint")).toContainText(/ninth/i);
});
