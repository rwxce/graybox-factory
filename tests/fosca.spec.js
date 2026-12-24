import { expect, test } from "@playwright/test";
import { farHand, phone, thumb } from "./hands.js";

const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

test("Fosca opens in the visitor's language, dives and answers the controls", async ({ browser }, info) => {
  test.slow(); // software rendering in CI: this took 2.5 of its 3 minutes before two more games were built beside it
  const context = await browser.newContext({ locale: "es-ES" });
  const page = await context.newPage();
  const errors = errorsOf(page);
  // Frames can be switched from the browser's own to a timer, the one already asked for included.
  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window), waiting = new Map();
    let last = 0, timed = false;
    const run = (id) => { const next = waiting.get(id); if (waiting.delete(id)) next(performance.now()); };
    window.requestAnimationFrame = (next) => { const id = ++last; waiting.set(id, next); if (timed) setTimeout(run, 16, id); else real(() => run(id)); return id; };
    window.cancelAnimationFrame = (id) => { waiting.delete(id); };
    window.timedFrames = (on) => { timed = on; if (on) for (const id of waiting.keys()) setTimeout(run, 16, id); };
  });
  await page.goto("/fosca/");
  await expect(page).toHaveURL(/\/es\/fosca\/$/);
  // The world is painted at load; software rendering in CI takes a while.
  await expect(page.getByRole("button", { name: "Sumérgete" })).toBeVisible({ timeout: 90_000 });
  // Without a graphics card a frame takes more than a second, and the game moves at most 0.05 s per frame: a minute of
  // holding W is barely two seconds of diving. The world has been painted by now, so stop painting while the controls are tried.
  // Frames come from a timer meanwhile: the browser holds its own back until the paint already queued is done.
  await page.evaluate(() => {
    const gl = WebGL2RenderingContext.prototype;
    window.paint = { gl: {} };
    for (const name of ["clear", "drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) { window.paint.gl[name] = gl[name]; gl[name] = () => {}; }
    window.timedFrames(true);
    // Reading one pixel waits for the paint already sent, which would otherwise hold up every frame that follows.
    const world = document.getElementById("world").getContext("webgl2");
    world.readPixels(0, 0, 1, 1, world.RGBA, world.UNSIGNED_BYTE, new Uint8Array(4));
  });
  await page.getByRole("button", { name: "Sumérgete" }).click();
  await expect(page.locator("#goal b")).toHaveText("Enciende la baliza 1");
  const z = () => page.evaluate(() => window.fosca.sub.pos.z);
  const from = await z();
  await page.keyboard.down("KeyW");
  await expect.poll(z, { timeout: 60_000 }).toBeGreaterThan(from + 2);
  // the mouse steers too, without clicking. Headless Chromium refuses pointer lock, so pretend the
  // pointer is captured and send the relative moves a captured mouse makes: right turns, and up aims the nose up, so the sub rises.
  await page.evaluate(() => Object.defineProperty(document, "pointerLockElement", { configurable: true, get: () => document.getElementById("world") }));
  const nudge = (movementX, movementY, times) => page.evaluate(([x, y, n]) => {
    for (let i = 0; i < n; i++) dispatchEvent(new MouseEvent("mousemove", { movementX: x, movementY: y }));
  }, [movementX, movementY, times]);
  const sub = () => page.evaluate(() => ({ y: window.fosca.sub.pos.y, yaw: window.fosca.sub.state.yaw }));
  const before = await sub();
  await nudge(20, 0, 10);
  await expect.poll(async () => (await sub()).yaw, { timeout: 30_000 }).toBeLessThan(before.yaw - 0.3);
  // Well under the surface first: on a slow machine the sub could be there already, with nowhere left to rise.
  const low = await page.evaluate(() => {
    const { sub, items } = window.fosca, b = items.beacons[0].pos;
    sub.reset(b.x, b.y + 12, b.z - 40, 0);
    return sub.pos.y;
  });
  expect(low, "room to rise").toBeLessThan(-8);
  await nudge(0, -20, 10);
  await expect.poll(async () => (await sub()).y, { timeout: 30_000 }).toBeGreaterThan(low + 0.5);
  await page.keyboard.up("KeyW"); // held until now: a sub that has stopped does not rise
  // and the aim holds: it keeps rising with the mouse at rest, instead of easing back to level
  const pitch = await page.evaluate(() => window.fosca.sub.state.pitch);
  expect(pitch).toBeGreaterThan(0.4);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Pausa" })).toBeVisible();
  await page.evaluate(() => { Object.assign(WebGL2RenderingContext.prototype, window.paint.gl); window.timedFrames(false); });
  await page.screenshot({ path: info.outputPath("fosca.png") });
  expect(errors).toEqual([]);
  await context.close();
});

test("on a phone a beacon lights by itself when you get there, and no message covers another or the thumbs", async ({ browser }, info) => {
  test.slow();
  const context = await browser.newContext({ locale: "es-ES", viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = errorsOf(page);
  // Nothing here needs the picture, and painting it without a graphics card takes seconds a frame.
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    for (const name of ["clear", "drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) gl[name] = () => {};
  });
  await page.goto("/es/fosca/");
  await page.getByRole("button", { name: "Sumérgete" }).click({ timeout: 90_000 });
  const near = (pearls) => page.evaluate((n) => {
    const { save, sub, items } = window.fosca, b = items.beacons[0].pos;
    save.pearls = n;
    sub.reset(b.x, b.y + 4, b.z - 9, 0);
  }, pearls);
  const lit = () => page.evaluate(() => window.fosca.save.beacons);
  await near(3);
  await expect(page.locator("#goal span")).toContainText("3 / 16");
  const at = await page.evaluate(() => window.fosca.run.time);
  await expect.poll(() => page.evaluate(() => window.fosca.run.time), { timeout: 60_000 }).toBeGreaterThan(at + 2);
  expect(await lit(), "too few pearls").toBe(0);
  await near(30);
  await expect.poll(lit, { message: "close, with enough pearls, and no finger on the screen", timeout: 60_000 }).toBe(1);
  // The ending belongs to the last beacon. It used to start with the first one.
  const then = await page.evaluate(() => window.fosca.run.time);
  await expect.poll(() => page.evaluate(() => window.fosca.run.time), { timeout: 60_000 }).toBeGreaterThan(then + 0.5);
  expect(await page.evaluate(() => window.fosca.run.finale)).toBe(0);

  // The worst moment, upright and sideways: the longest line of the radio, a card and an alarm at once.
  await page.keyboard.press("Escape");
  await page.evaluate(() => document.getElementById("panel").close());
  for (const size of [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(size);
    const bad = await page.evaluate(() => {
      const $ = (id) => document.getElementById(id);
      for (const id of ["radio", "card", "alert", "t-boost", "t-flare"]) $(id).hidden = false;
      $("radio").lastElementChild.textContent = "Dos. Te he cargado tres bengalas. Ahora viene la medianoche, y ahí abajo hay cosas que siguen la luz.";
      $("card").classList.remove("long");
      $("card").style.animation = $("radio").style.animation = "none";
      $("card").children[1].textContent = "Bengalas cargadas"; $("card").children[2].textContent = "+6 perlas · Casco +25";
      $("alert").textContent = "¡Presión! Sube";
      const parts = [...["goal", "bars", "radio", "card", "alert", "depth", "stick"].map($), document.querySelector("#hud nav"), ...document.querySelectorAll("#pad button")];
      const found = [], name = (e) => e.id || e.tagName, box = (e) => e.getBoundingClientRect();
      parts.forEach((a, i) => {
        const r = box(a);
        if (!r.width || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) found.push(name(a) + " is not on the screen");
        for (const b of parts.slice(i + 1)) { const s = box(b); if (r.left < s.right && s.left < r.right && r.top < s.bottom && s.top < r.bottom) found.push(name(a) + " covers " + name(b)); }
      });
      const said = ["radio", "card", "alert"].reduce((sum, id) => sum + box($(id)).width * box($(id)).height, 0) / innerWidth / innerHeight;
      if (said > 0.18) found.push("messages take " + Math.round(said * 100) + "% of the screen");
      return found;
    });
    expect(bad, `${size.width}x${size.height}`).toEqual([]);
  }
  await page.screenshot({ path: info.outputPath("fosca-phone.png") });
  expect(errors).toEqual([]);
  await context.close();
});

test("Fosca: with a thumb on the stick another finger works the buttons, and the menu too", async ({ browser }) => {
  test.slow();
  const { page, errors, close } = await phone(browser, "/en/fosca/");
  await page.locator("#panel button").first().click({ timeout: 90_000 });
  await expect.poll(() => page.evaluate(() => { const r = document.getElementById("t-lamp").getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.id; }), { timeout: 30_000 }).toBe("t-lamp"); // the loading cover fades first
  const hand = await thumb(page, "#stick"), lamp = () => page.evaluate(() => window.fosca.sub.state.lamp), mode = () => page.evaluate(() => window.fosca.run.mode), was = await lamp();
  await hand.tap("#t-lamp");
  await expect.poll(lamp).toBe(!was);
  await hand.tap("#pause");
  await expect.poll(mode).toBe("pause");
  await hand.tap("#panel button");
  await expect.poll(mode).toBe("play");
  await hand.lift();
  expect(errors).toEqual([]);
  await close();
});

test("Fosca: the first movement after the mouse is caught does not turn the sub", async ({ page }) => {
  test.slow();
  await page.goto("/en/fosca/");
  await page.locator("#panel button").first().click({ timeout: 90_000 });
  const yaw = () => page.evaluate(() => window.fosca.sub.state.yaw), time = () => page.evaluate(() => window.fosca.run.time), from = await yaw(), at = await time();
  await farHand(page, "#world");
  await expect.poll(time, { timeout: 90_000 }).toBeGreaterThan(at + 0.1);
  expect(Math.abs((await yaw()) - from)).toBeLessThan(0.02);
  await page.evaluate(() => window.nudge());
  await expect.poll(yaw, { timeout: 90_000 }).toBeLessThan(from - 0.02);
});
