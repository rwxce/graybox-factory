import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { stickToSteer } from "../demo/src/touch.js";

// The site's own copy, so rewording a string does not break a test that only checks it is shown.
const strings = (lang) => JSON.parse(readFileSync(new URL(`../site/i18n/${lang}.json`, import.meta.url), "utf8")).game;

const state = (page) => page.evaluate(() => ({ ...window.__game.state }));

async function ready(page, path = "/play.html") {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(path);
  // The home page loads the race when you scroll near it.
  if (!path.includes("play.html")) await page.locator("#play").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60_000 });
  return errors;
}

// Tests about race logic (countdown, checkpoints, controls) drive in grey boxes: CI renders with software GL,
// where the art pass (PBR ground, shadows, bloom) draws about one frame a second and would slow game time
// to a crawl. The art pass keeps its own checks: the Blender car, screenshots, textures and Effekseer.
const LOGIC = "/play.html?mode=greybox";

async function untilGameTime(page, seconds, timeout = 120_000) {
  const from = (await state(page)).elapsed;
  await page.waitForFunction((t) => window.__game.state.elapsed >= t, from + seconds, { timeout, polling: 100 });
}

test("the autopilot clears checkpoints on the real build", async ({ page }, info) => {
  test.slow(); // 2.2 of its 3 minutes in CI before; it timed out once more games ran beside it
  const errors = await ready(page);
  await expect.poll(async () => (await state(page)).artCar, { message: "the Blender car should replace the grey-box car in art mode" }).toBe(true);

  const start = await state(page);
  expect(start).toMatchObject({ lap: 1, gate: 1, checkpoint: 0, finished: false, autopilot: false, racers: 4, position: 4 });
  expect(start.bricksDown, "one loose brick settles during the countdown").toBeLessThanOrEqual(1);
  expect(start.countdown, "the race opens with a 5-4-3-2-1").toBeGreaterThan(0);
  await page.screenshot({ path: info.outputPath("art-start.png") });

  await page.getByRole("button", { name: "Grey boxes" }).click();
  await expect.poll(async () => (await state(page)).mode).toBe("greybox");
  await expect(page.getByRole("button", { name: "Grey boxes" })).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => window.__game.setAutopilot(true));
  await page.waitForFunction(() => window.__game.state.checkpoint >= 6 || window.__game.state.lap > 1, null, { timeout: 150_000, polling: 200 });
  const run = await state(page);
  await page.screenshot({ path: info.outputPath("greybox.png") });
  expect(run.elapsed, "six checkpoints should take well under a minute of game time").toBeLessThan(45);
  expect(run.bricksDown, "the wall sits between checkpoints 5 and 6").toBeGreaterThan(3);

  await page.getByRole("button", { name: "With art" }).click();
  await expect.poll(async () => (await state(page)).mode).toBe("art");
  await page.screenshot({ path: info.outputPath("art.png") });
  expect(errors).toEqual([]);
});

// One lap in CI; PLAYTEST_LAPS=3 pnpm playtest runs the whole race (about 2.5 min of game time).
const LAPS_TO_RUN = Number(process.env.PLAYTEST_LAPS ?? 1);
const gatesDone = (r) => (r.lap - 1) * 10 + (r.gate === 0 ? 9 : r.gate - 1) + (r.finished ? 10 : 0);

test(`the autopilot drives ${LAPS_TO_RUN === 3 ? "the whole race" : "a full lap"}: rivals keep going, Recast marks fallen bricks, Effekseer plays`, async ({ page }, info) => {
  test.setTimeout(LAPS_TO_RUN === 3 ? 480_000 : 240_000);
  const errors = await ready(page, "/play.html?attract=1&mode=greybox");
  await page.waitForFunction(() => window.__game.state.nav.ready, null, { timeout: 30_000 });
  if (LAPS_TO_RUN === 3) await page.waitForFunction(() => window.__game.state.finishes >= 1, null, { timeout: 420_000, polling: 250 });
  else await page.waitForFunction(() => window.__game.state.lap >= 2, null, { timeout: 200_000, polling: 250 });
  const s = await state(page);
  await page.screenshot({ path: info.outputPath("lap-greybox.png") });
  const report = LAPS_TO_RUN === 3 ? s.lastRace : { lastLap: s.lastLap, rivals: s.rivals.map(({ name, lap, gate, respawns, detours }) => ({ name, lap, gate, respawns, detours })) };
  info.annotations.push({ type: "race", description: JSON.stringify({ ...report, nav: s.nav }) });
  console.log("race report", JSON.stringify({ ...report, nav: s.nav }));
  expect(s.nav.buildMs, "road-only navmesh").toBeLessThan(1000);
  if (LAPS_TO_RUN === 3) {
    expect(s.lastRace.time).toBeLessThan(200);
    for (const r of s.lastRace.rivals) expect(r.respawns, `${r.name} should not get stuck`).toBeLessThanOrEqual(2);
  } else {
    expect(s.lastLap, "one lap of the 1.16 km track").toBeGreaterThan(35);
    expect(s.lastLap).toBeLessThan(70);
    for (const r of s.rivals) {
      expect(r.respawns, `${r.name} should not get stuck`).toBeLessThanOrEqual(1);
      expect(gatesDone(r), `${r.name} should be most of a lap in`).toBeGreaterThanOrEqual(7);
    }
  }
  await page.getByRole("button", { name: "With art" }).click();
  await page.waitForFunction(() => window.__game.state.fx.ready, null, { timeout: 30_000 });
  await page.waitForFunction(() => window.__game.state.fx.played > 0, null, { timeout: 60_000, polling: 200 });
  expect(errors).toEqual([]);
});

test("Recast turns bricks lying on the road into obstacles", async ({ page }) => {
  await ready(page, "/play.html?attract=1&mode=greybox");
  await page.waitForFunction(() => window.__game.state.nav.ready, null, { timeout: 30_000 });
  await page.waitForFunction(() => window.__game.state.bricksDown > 3, null, { timeout: 150_000, polling: 250 });
  await expect.poll(async () => (await state(page)).nav.obstacles, { timeout: 15_000 }).toBeGreaterThan(0);
});

test("the 5-4-3-2-1 holds the cars, then the race starts", async ({ page }) => {
  const errors = await ready(page, LOGIC);
  await expect(page.locator(".countdown")).toBeVisible();
  await page.keyboard.down("ArrowUp");
  expect((await state(page)).elapsed, "the clock waits for GO").toBe(0);
  expect((await state(page)).kmh, "throttle does nothing before GO").toBeLessThan(5);
  await page.waitForFunction(() => window.__game.state.countdown === 0, null, { timeout: 30_000 });
  await untilGameTime(page, 2);
  expect((await state(page)).kmh).toBeGreaterThan(15);
  await page.keyboard.up("ArrowUp");
  await expect(page.getByRole("img", { name: "Track map" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("the keyboard drives, and R puts the car back on the road", async ({ page }) => {
  const errors = await ready(page, LOGIC);
  await page.keyboard.down("ArrowUp");
  await untilGameTime(page, 2.5);
  await page.keyboard.up("ArrowUp");
  expect((await state(page)).kmh, "full throttle for 2.5 s").toBeGreaterThan(25);
  await page.keyboard.press("KeyR");
  await expect.poll(async () => (await state(page)).respawns).toBe(1);
  expect(errors).toEqual([]);
});

test("the ? button explains the keys, and Escape closes it", async ({ page }) => {
  await ready(page);
  const help = page.getByRole("button", { name: "How to play" });
  await help.click();
  await expect(help).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText(strings("en").keyDrift)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(help).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByText(strings("en").keyDrift)).toBeHidden();
});

test("the race ends on a podium and offers a rematch", async ({ page }) => {
  await ready(page);
  await page.evaluate(() => window.__game.endRace());
  await expect(page.getByRole("button", { name: "Race again" })).toBeVisible({ timeout: 10_000 });
  await expect(page.locator(".podium li")).toHaveCount(4);
  await expect(page.locator(".podium li.is-you")).toContainText("You");
  await page.getByRole("button", { name: "Race again" }).click();
  await expect(page.getByRole("button", { name: "Race again" })).toBeHidden();
  await expect.poll(async () => (await state(page)).finished).toBe(false);
  expect((await state(page)).lap).toBe(1);
});

// Records every game.setInput() call, so a test can see what the touch controls send.
const recordInput = (page) => page.evaluate(() => {
  window.__inputs = [];
  const set = window.__game.setInput;
  window.__game.setInput = (next) => {
    window.__inputs.push(next);
    set(next);
  };
});
const lastInput = (page) => page.evaluate(() => Object.assign({}, ...window.__inputs));
const centre = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

test("the stick has a dead zone and a soft centre, and steers left for a push to the left", () => {
  expect(stickToSteer(0.05)).toBe(0);
  expect(stickToSteer(-1)).toBe(1);
  expect(stickToSteer(1)).toBe(-1);
  expect(stickToSteer(2)).toBe(-1);
  expect(Math.abs(stickToSteer(0.5)), "half way is a gentle turn, so small corrections don't spin the car").toBeLessThan(0.25);
  expect(Math.abs(stickToSteer(0.5))).toBeGreaterThan(0.1);
  expect(Math.abs(stickToSteer(0.9)), "near the edge it is almost full lock, for hairpins and drifts").toBeGreaterThan(0.6);
});

test.describe("on a tablet", () => {
  test.use({ viewport: { width: 1080, height: 810 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

  test("steer, throttle and drift at once with three thumbs, and the stick re-centres", async ({ page, context }, info) => {
    const errors = await ready(page, LOGIC);
    const gas = page.getByRole("button", { name: "Accelerate" });
    const drift = page.getByRole("button", { name: "Drift" });
    const zone = page.getByRole("application", { name: "Steer, accelerate and brake" });
    await expect(gas).toBeVisible();
    await expect(zone).toBeVisible();
    const g = await gas.boundingBox();
    const z = await zone.boundingBox();
    const area = await page.locator(".game").boundingBox();
    expect(z.x - area.x, "steering on the left").toBeLessThan(2);
    expect(z.width / area.width, "the stick zone is the left ~45%").toBeCloseTo(0.45, 2);
    expect(g.x, "pedals on the right").toBeGreaterThan(1080 - 200);
    for (const b of [g, await drift.boundingBox(), await page.getByRole("button", { name: "Brake and reverse" }).boundingBox()]) {
      expect(Math.min(b.width, b.height), "touch targets of at least 56 px").toBeGreaterThanOrEqual(56);
    }
    const gameHeight = await page.locator(".game").evaluate((el) => el.getBoundingClientRect().height);
    expect(gameHeight, "the play page fills the screen even with Lenis loaded").toBeGreaterThan(810 - 120);
    expect((await state(page)).racers, "two rivals on touch devices").toBe(3);
    await page.waitForFunction(() => window.__game.state.countdown === 0, null, { timeout: 30_000 });
    await recordInput(page);

    const cdp = await context.newCDPSession(page);
    const touch = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    const stick = { x: 200, y: 600, id: 1 };
    const pedal = { ...centre(g), id: 2 };
    await touch("touchStart", [stick]);
    await touch("touchStart", [stick, pedal]);
    await untilGameTime(page, 1.5);
    const straight = await state(page);
    expect(straight.kmh, "holding the gas pedal").toBeGreaterThan(15);
    await touch("touchMove", [{ ...stick, x: 300 }, pedal]);
    await expect.poll(async () => (await lastInput(page)).steer, { message: "a push right reaches the game as right steer" }).toBeLessThan(-0.9);
    await expect(gas).toHaveAttribute("data-on", "");
    expect((await lastInput(page)).forward).toBe(1);
    await expect(page.locator(".game")).toHaveClass(/is-steering/);
    const d = { ...centre(await drift.boundingBox()), id: 3 };
    await touch("touchStart", [{ ...stick, x: 300 }, pedal, d]);
    await expect(drift).toHaveAttribute("data-on", "");
    expect(await lastInput(page)).toMatchObject({ steer: expect.any(Number), forward: 1, drift: true });
    // To the right, and more than the car wanders by itself (0.03 in two seconds). Up to two seconds of play for a slow machine.
    const turn = await page.waitForFunction(({ heading, until }) => {
      const { player, elapsed } = window.__game.state;
      const by = Math.atan2(Math.sin(player.heading - heading), Math.cos(player.heading - heading));
      return (by < -0.15 || elapsed >= until) && { by };
    }, { heading: straight.player.heading, until: (await state(page)).elapsed + 2 }, { timeout: 120_000 });
    await page.screenshot({ path: info.outputPath("tablet-three-thumbs.png") });
    expect((await turn.jsonValue()).by, "the car turns right").toBeLessThan(-0.15);

    await touch("touchMove", [{ ...stick, x: 205 }, pedal, d]);
    await expect.poll(async () => (await lastInput(page)).steer, { message: "inside the dead zone" }).toBe(0);
    await touch("touchEnd", [pedal, d]);
    await touch("touchEnd", [d]);
    await touch("touchEnd", []);
    expect(await lastInput(page)).toMatchObject({ steer: 0, forward: 0, drift: false });
    await expect(gas).not.toHaveAttribute("data-on", "");
    await expect(page.locator(".game")).not.toHaveClass(/is-steering/);
    expect(errors).toEqual([]);
  });

  test("a thumb slides from gas to brake without lifting, and left-handed mode swaps the sides", async ({ page, context }) => {
    await ready(page, LOGIC);
    await recordInput(page);
    const g = centre(await page.getByRole("button", { name: "Accelerate" }).boundingBox());
    const b = centre(await page.getByRole("button", { name: "Brake and reverse" }).boundingBox());
    const cdp = await context.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...g, id: 1 }] });
    await expect.poll(async () => (await lastInput(page)).forward).toBe(1);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...b, id: 1 }] });
    await expect.poll(async () => (await lastInput(page)).forward).toBe(-1);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(async () => (await lastInput(page)).forward).toBe(0);

    await page.getByRole("button", { name: "How to play" }).click();
    await expect(page.getByText(strings("en").touchHelp)).toBeVisible();
    const swap = page.getByRole("button", { name: "Left-handed: swap the sides" });
    await swap.click();
    await expect(swap).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    expect((await page.getByRole("button", { name: "Accelerate" }).boundingBox()).x, "pedals on the left").toBeLessThan(200);
    expect((await page.locator("[data-stick]").boundingBox()).x, "stick on the right").toBeGreaterThan(500);
    await page.reload();
    await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60_000 });
    await expect(page.locator(".game"), "the choice is remembered").toHaveClass(/is-lefty/);
  });
});

test.describe("on a phone held upright", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });

  test("the home page: the words sit on the game, a swipe scrolls past it, Take the wheel opens the game", async ({ page, context }, info) => {
    const errors = await ready(page, "/ca/?mode=greybox");
    // The stage opens on FOSCA and rotates; picking a game by hand keeps it there.
    await page.locator(".showcase").getByRole("button", { name: "Brick Rally" }).click();
    const game = await page.locator(".game").boundingBox();
    const title = await page.locator(".stage h2").boundingBox();
    expect(title.y, "the title is on the game, not under it").toBeGreaterThan(game.y);
    expect(title.y + title.height).toBeLessThan(game.y + game.height);
    const drive = page.getByRole("link", { name: "Agafa el volant" });
    await expect(drive).toBeInViewport();
    await page.screenshot({ path: info.outputPath("ca-home-phone-hero.png") });

    // A swipe on the game above the hero scrolls the page and leaves the demo lap running.
    const cdp = await context.newCDPSession(page);
    const touch = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    // Few, long moves: once the page is scrolling, headless Chromium can take seconds to confirm each one.
    const before = await page.evaluate(() => window.scrollY);
    await touch("touchStart", [{ x: 200, y: 220, id: 1 }]);
    for (let i = 1; i <= 3; i++) await touch("touchMove", [{ x: 200, y: 220 - i * 60, id: 1 }]);
    await touch("touchEnd", []);
    await expect.poll(() => page.evaluate(() => window.scrollY), { message: "the swipe scrolls" }).toBeGreaterThan(before + 30);
    expect((await state(page)).autopilot, "scrolling does not start the race").toBe(true);

    // Like every other game: its own page, in a new tab.
    await expect(drive).toHaveAttribute("href", "./play.html");
    await expect(drive).toHaveAttribute("target", "_blank");
    expect(errors).toEqual([]);
  });

  test("the game is the whole page and starts by itself: nothing to press before driving", async ({ page, context }, info) => {
    const errors = await ready(page, LOGIC);
    expect(await page.locator(".game").boundingBox()).toMatchObject({ x: 0, y: 0, width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollHeight), "nothing below the game").toBe(844);
    expect((await state(page)).autopilot).toBe(false);
    await page.screenshot({ path: info.outputPath("phone-portrait.png") });
    // The first thing a thumb does is steer, and it moves the car, not the page.
    await recordInput(page);
    const base = centre(await page.locator(".stick-base").boundingBox());
    const cdp = await context.newCDPSession(page);
    const touch = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    await touch("touchStart", [{ ...base, id: 1 }]);
    await touch("touchMove", [{ x: base.x + 50, y: base.y - 40, id: 1 }]);
    await expect.poll(async () => (await lastInput(page)).steer, { message: "a push right steers right" }).toBeLessThan(-0.3);
    await touch("touchEnd", []);
    await page.waitForFunction(() => window.__game.state.countdown === 0, null, { timeout: 30_000 });
    expect(errors).toEqual([]);
  });

  test("the full screen button uses the Fullscreen API and asks to turn the phone", async ({ page }) => {
    const errors = await ready(page, LOGIC);
    await page.evaluate(() => {
      window.__locks = [];
      screen.orientation.lock = (o) => (window.__locks.push(o), Promise.reject(new Error("not supported here")));
    });
    await page.locator("[data-fs]").click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.classList.contains("game") ?? false)).toBe(true);
    expect(await page.evaluate(() => window.__locks), "asks for landscape").toEqual(["landscape"]);
    await expect(page.getByText("Turn your phone sideways"), "the lock failed, so the hint stays").toBeVisible();
    await expect(page.locator("[data-fs-rotate]").getByText("Add to Home Screen"), "the iPhone hint is only for the fallback").toBeHidden();
    await page.getByRole("button", { name: "Got it" }).click();
    await page.getByRole("button", { name: "Exit full screen" }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
    await expect(page.locator(".game")).not.toHaveClass(/is-fs/);
    expect(errors).toEqual([]);
  });

  test("without a Fullscreen API (iPhone Safari) the full screen button says how to get it", async ({ page }) => {
    await page.addInitScript(() => {
      delete Element.prototype.requestFullscreen;
      delete Element.prototype.webkitRequestFullscreen;
    });
    const errors = await ready(page, "/ca/play.html?mode=greybox");
    await page.locator("[data-fs]").click();
    const game = page.locator(".game");
    await expect(game).toHaveClass(/is-pseudo-fs/);
    expect(await game.boundingBox()).toMatchObject({ x: 0, y: 0, width: 390, height: 844 });
    await expect(page.getByText("Gira el telèfon de costat")).toBeVisible();
    await expect(page.locator("[data-fs-rotate]").getByText("Afegeix a la pantalla d'inici")).toBeVisible();
    await expect(page.getByRole("note"), "upright, the hint lives in the turn-your-phone card").toBeHidden();
    await page.getByRole("button", { name: "Surt de la pantalla completa" }).click();
    await expect(game).not.toHaveClass(/is-pseudo-fs/);
    expect(errors).toEqual([]);
  });
});

test.describe("on a phone held sideways", () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });

  test("swipes and pinches on the game neither scroll nor zoom the page", async ({ page, context }) => {
    await ready(page, LOGIC);
    const view = () => page.evaluate(() => ({ scale: visualViewport.scale, x: scrollX, y: scrollY, top: visualViewport.offsetTop }));
    expect((await page.locator(".game").boundingBox()).height, "the game is the whole screen").toBe(390);
    const cdp = await context.newCDPSession(page);
    const touch = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    // Pinch out in the middle of the screen, then swipe up on the stick.
    await touch("touchStart", [{ x: 400, y: 200, id: 1 }, { x: 440, y: 200, id: 2 }]);
    for (let i = 1; i <= 10; i++) await touch("touchMove", [{ x: 400 - i * 25, y: 200, id: 1 }, { x: 440 + i * 25, y: 200, id: 2 }]);
    await touch("touchEnd", []);
    await page.mouse.wheel(0, 0);
    await page.touchscreen.tap(422, 200);
    await page.touchscreen.tap(422, 200);
    await touch("touchStart", [{ x: 150, y: 330, id: 3 }]);
    for (let i = 1; i <= 10; i++) await touch("touchMove", [{ x: 150, y: 330 - i * 25, id: 3 }]);
    await touch("touchEnd", []);
    await page.waitForTimeout(300);
    expect(await view()).toEqual({ scale: 1, x: 0, y: 0, top: 0 });
  });
});

const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// Real iPhone Safari sideways, with its bars showing, leaves about 844x340.
for (const viewport of [{ width: 844, height: 340 }, { width: 844, height: 390 }, { width: 932, height: 380 }]) {
  test.describe(`on a phone held sideways at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

    test("the minimap clears the pedals and the speedo, in and out of full screen", async ({ page }, info) => {
      await page.addInitScript(() => {
        delete Element.prototype.requestFullscreen;
        delete Element.prototype.webkitRequestFullscreen;
      });
      await ready(page, LOGIC);
      const check = async (label) => {
        const map = await page.locator(".minimap").boundingBox();
        expect(map, `${label}: the minimap is shown`).not.toBeNull();
        for (const sel of [".pedals", ".speedo", "[data-drift]"]) {
          const box = await page.locator(sel).boundingBox();
          expect(overlaps(map, box), `${label}: minimap vs ${sel}`).toBe(false);
        }
      };
      await check("on the page");
      await page.locator("[data-fs]").click();
      await expect(page.locator(".game")).toHaveClass(/is-pseudo-fs/);
      await check("full screen");
      await page.screenshot({ path: info.outputPath(`sideways-${viewport.width}x${viewport.height}.png`) });
    });
  });
}

test.describe("on an iPhone held sideways (no Fullscreen API)", () => {
  test.use({ viewport: { width: 844, height: 340 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

  test("full screen fills the visible area and says once how to get real full screen", async ({ page }, info) => {
    await page.addInitScript(() => {
      delete Element.prototype.requestFullscreen;
      delete Element.prototype.webkitRequestFullscreen;
    });
    const errors = await ready(page, "/ca/play.html?mode=greybox");
    const tip = page.getByRole("note").filter({ hasText: "Afegeix a la pantalla d'inici" });
    await expect(tip).toBeHidden();
    await page.getByRole("button", { name: "Pantalla completa", exact: true }).click();
    const game = page.locator(".game");
    await expect(game).toHaveClass(/is-pseudo-fs/);
    expect(await game.boundingBox()).toMatchObject({ x: 0, y: 0, width: 844, height: 340 });
    await expect(tip).toBeVisible();
    await expect(page.getByText("Gira el telèfon de costat"), "already sideways").toBeHidden();
    await page.screenshot({ path: info.outputPath("ca-iphone-sideways-tip.png") });
    // It does not block the game: the pedals still work with the tip up.
    await expect(page.getByRole("button", { name: "Accelerar" })).toBeVisible();
    await tip.getByRole("button", { name: "Entesos" }).click();
    await expect(tip).toBeHidden();
    await page.getByRole("button", { name: "Surt de la pantalla completa" }).click();
    await page.getByRole("button", { name: "Pantalla completa", exact: true }).click();
    await expect(game).toHaveClass(/is-pseudo-fs/);
    await expect(tip, "dismissed once, gone for good").toBeHidden();
    await page.reload();
    await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60_000 });
    await page.getByRole("button", { name: "Pantalla completa", exact: true }).click();
    await expect(game).toHaveClass(/is-pseudo-fs/);
    await expect(tip, "remembered after a reload").toBeHidden();
    expect(errors).toEqual([]);
  });
});

test("the landing page plays itself, and Take the wheel opens the game like the others", async ({ page, context }) => {
  const errors = await ready(page, "/?mode=greybox");
  await expect(page.locator("html")).toHaveClass(/lenis/);
  expect((await state(page)).autopilot).toBe(true);
  await page.locator('[data-preview="race"]').click();
  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: "Take the wheel" }).click();
  const game = await opened;
  expect((await state(page)).autopilot, "the home page stays as it was").toBe(true);
  expect(errors).toEqual([]);
  await page.close(); // two races painted at once are too much for a machine without a graphics card
  await game.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60_000 });
  expect(new URL(game.url()).pathname).toBe("/en/play.html");
  expect((await state(game)).autopilot, "you are driving, with nothing else to press").toBe(false);
});

test("the Catalan play page translates the HUD and still loads the car", async ({ page }, info) => {
  const errors = await ready(page, "/ca/play.html");
  await expect(page.locator("html")).toHaveAttribute("lang", "ca");
  await expect(page.locator(".hud-label").nth(1)).toHaveText("Volta");
  await expect.poll(async () => (await state(page)).artCar, { message: "the model path is relocated for /ca/" }).toBe(true);
  await expect.poll(async () => { const s = await state(page); return s.textures && s.fx.ready; }, { message: "textures and Effekseer load from ../ on /ca/", timeout: 30_000 }).toBe(true);
  await expect(page.getByRole("img", { name: "Mapa del circuit" })).toBeVisible();
  const help = page.getByRole("button", { name: "Com es juga" });
  await help.click();
  await expect(page.getByText(strings("ca").keyDrift)).toBeVisible();
  await page.screenshot({ path: info.outputPath("ca-help.png") });
  await expect(page.locator("[data-lang]")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test.describe("language redirect on the root page", () => {
  const landOn = async (page, languages) => {
    await page.addInitScript((l) => Object.defineProperty(navigator, "languages", { get: () => l }), languages);
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    return new URL(page.url()).pathname;
  };
  test("a Catalan browser goes to /ca/", async ({ page }) => {
    expect(await landOn(page, ["ca-ES", "es", "en"])).toBe("/ca/");
  });
  test("a Spanish browser goes to /es/: the first supported language wins", async ({ page }) => {
    expect(await landOn(page, ["fr-FR", "es-419", "ca"])).toBe("/es/");
  });
  test("an English or unsupported browser goes to /en/", async ({ page }) => {
    expect(await landOn(page, ["de-DE", "en-GB", "es"])).toBe("/en/");
  });

  test("the picker keeps the section and its choice beats the browser", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "languages", { get: () => ["ca-ES"] }));
    await page.goto("/");
    await page.waitForURL("**/ca/");
    await page.goto("/ca/#skills");
    await page.getByRole("link", { name: "EN", exact: true }).click();
    await page.waitForURL((url) => url.pathname === "/en/" && url.hash === "#skills");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.goto("/");
    expect(new URL(page.url()).pathname, "English was picked, so a Catalan browser stays").toBe("/en/");
    await page.getByRole("link", { name: "ES", exact: true }).click();
    await page.waitForURL("**/es/");
    await page.goto("/");
    await page.waitForURL("**/es/");
  });
});

test("the cars already stand on the grid when the countdown starts, also after a restart", async ({ page }) => {
  const errors = await ready(page, LOGIC);
  // Height of the player's car on every frame until GO: a car still dropping onto the road or bouncing
  // on its springs moves by tens of centimetres here.
  const sway = () =>
    page.evaluate(
      () =>
        new Promise((done) => {
          const ys = [];
          const tick = () => {
            const s = window.__game.state;
            if (s.countdown > 0) ys.push(s.player.y);
            if (s.countdown > 0 || ys.length < 2) return requestAnimationFrame(tick);
            done(Math.max(...ys) - Math.min(...ys));
          };
          tick();
        }),
    );
  expect(await sway(), "first race: the car moved up or down during the countdown").toBeLessThan(0.03);
  await page.evaluate(() => window.__game.restart());
  expect(await sway(), "after restart: the car moved up or down during the countdown").toBeLessThan(0.03);
  expect(errors).toEqual([]);
});

test.describe("mobile game showcase", () => {
  test.use({ viewport: { width: 393, height: 692 }, hasTouch: true, isMobile: true });
  test("the home page shows the newest game, then the others, and the race opens like them", async ({ page }) => {
    const errors = await ready(page, "/ca/?mode=greybox");
    await expect(page.locator(".stage.show-dice")).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole("link", { name: "Seu a la taula" })).toHaveAttribute("href", "./loaded/");
    await page.tap("[data-preview=eyes]");
    await expect(page.locator(".stage.show-eyes")).toBeVisible();
    await expect(page.getByRole("link", { name: "Seu a la taula" })).toBeHidden();
    await expect(page.getByRole("link", { name: "Mira per la xemeneia" })).toHaveAttribute("href", "./seven-eyes/");
    await page.tap("[data-preview=pact]");
    await expect(page.locator(".stage.show-pact")).toBeVisible();
    await expect(page.getByRole("link", { name: "Mira per la xemeneia" })).toBeHidden();
    await expect(page.getByRole("link", { name: "Accepta el pacte" })).toHaveAttribute("href", "./seven-days-owed/");
    await page.tap("[data-preview=radio]");
    await expect(page.locator(".stage.show-radio")).toBeVisible();
    await expect(page.getByRole("link", { name: "Accepta el pacte" })).toBeHidden();
    await expect(page.getByRole("link", { name: "Fes el torn de nit" })).toHaveAttribute("href", "./open-channel/");
    await page.tap("[data-preview=heist]");
    await expect(page.locator(".stage.show-heist")).toBeVisible();
    await expect(page.getByRole("link", { name: "Fes el torn de nit" })).toBeHidden();
    await expect(page.getByRole("link", { name: "Roba el museu" })).toHaveAttribute("href", "./night-hex/");
    await page.tap("[data-preview=dive]");
    await expect(page.locator(".stage.show-dive")).toBeVisible();
    await expect(page.getByRole("link", { name: "Roba el museu" })).toBeHidden();
    await expect(page.getByRole("link", { name: "Baixa a FOSCA" })).toHaveAttribute("href", "./fosca/");
    await expect(page.getByRole("link", { name: "Entra a BRISA" })).toBeHidden();
    await page.tap("[data-preview=ship]");
    await expect(page.locator(".stage.show-ship")).toBeVisible();
    await expect(page.getByRole("link", { name: "Entra a BRISA" })).toHaveAttribute("href", "./brisa/");
    await expect(page.getByRole("link", { name: "Baixa a FOSCA" })).toBeHidden();
    await page.tap("[data-preview=race]");
    await expect(page.getByRole("link", { name: "Agafa el volant" })).toHaveAttribute("href", "./play.html");
    await expect(page.getByRole("link", { name: "Entra a BRISA" })).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("pushing up accelerates without moving the base and a drift earns a turbo", async ({ page, context }) => {
    const errors = await ready(page, LOGIC);
    await page.evaluate(() => window.__game.skipCountdown());
    const base = page.locator(".stick-base");
    const box = await base.boundingBox();
    const cdp = await context.newCDPSession(page);
    const touch = (type, ...touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    // Freeze the race while the thumbs move. The car leaves the road 0.3 s after the bar fills, and on a slow CI
    // machine a touch sent from here would land after the crash, when the charge is already lost.
    const freezeWhen = async (ready) => {
      await page.evaluate((source) => {
        const ready = new Function(`return (${source})()`);
        window.__frozen = false;
        const off = window.__game.onUpdate(() => {
          if (!ready()) return;
          off();
          window.__game.setPreviewPaused(true);
          window.__frozen = true;
        });
      }, String(ready));
      await page.waitForFunction(() => window.__frozen);
    };
    const resume = () => page.evaluate(() => window.__game.setPreviewPaused(false));
    const origin = { ...centre(box), id: 1 };
    await touch("touchStart", origin);
    await touch("touchMove", { ...origin, y: origin.y - 145 });
    await freezeWhen(() => window.__game.state.kmh > 32);
    expect(await base.boundingBox()).toEqual(box);
    const turn = { ...origin, x: origin.x + box.width * 0.32, y: origin.y - 55 };
    const drift = { ...centre(await page.locator("[data-drift]").boundingBox()), id: 2 };
    await touch("touchMove", turn);
    await touch("touchStart", turn, drift);
    await resume();
    await freezeWhen(() => window.__game.state.driftCharge === 1);
    await touch("touchEnd", drift);
    await resume();
    await page.waitForFunction(() => window.__game.state.boostedAt >= 0);
    await touch("touchEnd");
    await page.waitForFunction(() => window.__game.state.throttle === 0);
    expect(errors).toEqual([]);
  });
});
