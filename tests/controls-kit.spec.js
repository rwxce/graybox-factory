import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { thumb } from "./hands.js";

// The two control kits of the make-game skill on a bare page: no game and no server needed.
const skill = join(import.meta.dirname, "../skills/make-game");
const FILES = { "/touch.js": "template/src/touch.js", "/hands.js": "template/src/hands.js", "/mouse.js": "kit/mouse.js" };
async function open(page, body) {
  await page.route("http://kit.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (FILES[path]) return route.fulfill({ contentType: "text/javascript", body: readFileSync(join(skill, FILES[path]), "utf8") });
    return route.fulfill({ contentType: "text/html", body: `<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0}</style>${body}` });
  });
  await page.goto("http://kit.test/");
  await page.waitForFunction(() => window.ready);
}

test("eight buttons and the stick never touch, on small phones both ways up", async ({ browser }) => {
  for (const viewport of [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 640, height: 360 }]) {
    const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true });
    await open(page, `<script type="module">
      import { createTouch } from "/touch.js";
      window.log = [];
      const names = ["attack", "roll", "s1", "s2", "s3", "s4", "swap", "use"];
      createTouch({ buttons: names.map((name) => ({ name, label: name })), active: () => true, onMove: (x, y) => log.push(["move", x, y]), onPress: (n) => log.push(["press", n]), onRelease: (n) => log.push(["release", n]) })();
      window.ready = true;
    </script>`);
    const faults = await page.locator("#touch .stick, #touch button").evaluateAll((nodes) => {
      const all = nodes.map((n) => { const b = n.getBoundingClientRect(); return { n: n.dataset.name ?? "stick", x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 }; });
      return all.flatMap((a, i) => [
        ...(a.x < a.r || a.y < a.r || a.x + a.r > innerWidth || a.y + a.r > innerHeight ? [`${a.n} is off the screen`] : []),
        ...all.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r).map((b) => `${a.n} touches ${b.n}`),
      ]);
    });
    expect(faults, `${viewport.width}x${viewport.height}`).toEqual([]);

    // Walk with one thumb and press with the other; each lets go of its own.
    const log = await page.evaluate(() => {
      const send = (target, type, pointerId, x, y) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: "touch", pointerId, clientX: x, clientY: y }));
      const attack = document.querySelector("[data-name=attack]");
      send(document.body, "pointerdown", -7, 80, 300);
      send(document.body, "pointermove", -7, 124, 300);
      send(attack, "pointerdown", -1, 300, 300);
      send(document.body, "pointerup", -7, 124, 300);
      send(attack, "pointerup", -1, 300, 300);
      return window.log;
    });
    expect(log).toEqual([["move", 1, 0], ["press", "attack"], ["move", 0, 0], ["release", "attack"]]);
    await page.close();
  }
});

test("the mouse is asked for once per start, kept through a choice, and a choice needs a whole click", async ({ page }) => {
  // The small headless browser refuses the mouse. This stands in for Safari: only a request made inside a click is granted.
  await open(page, `<canvas id="game" style="position:fixed;inset:0;width:100%;height:100%"></canvas>
    <div id="choice" hidden style="position:fixed;left:540px;top:300px"><button style="width:200px;height:120px">Card</button></div>
    <script type="module">
      import { createMouse } from "/mouse.js";
      const canvas = document.getElementById("game"), choice = document.getElementById("choice");
      let lock = null, inClick = false;
      Object.assign(window, { asks: 0, refused: 0, freed: 0, picked: 0 });
      const change = (to) => { lock = to; document.dispatchEvent(new Event("pointerlockchange")); };
      Object.defineProperty(document, "pointerLockElement", { get: () => lock });
      document.exitPointerLock = () => change(null);
      canvas.requestPointerLock = async () => { asks++; if (inClick) change(canvas); else refused++; };
      const mouse = createMouse(canvas, { choosing: () => !choice.hidden, onFreed: () => freed++ });
      canvas.onclick = () => { if (lock) return; inClick = true; mouse.grab(); inClick = false; };
      choice.firstElementChild.onclick = () => { picked++; choice.hidden = true; };
      window.escape = () => change(null);
      window.choose = () => { choice.hidden = false; };
      const loop = () => { mouse.update(); requestAnimationFrame(loop); }; loop();
      window.ready = true;
    </script>`);
  const read = () => page.evaluate(() => ({ asks, refused, freed, picked, held: Boolean(document.pointerLockElement) }));
  await page.mouse.move(640, 100);
  await page.mouse.click(640, 100);
  expect(await read()).toEqual({ asks: 1, refused: 0, freed: 0, picked: 0, held: true });

  // Attacking when the choice opens: letting go over an option takes nothing.
  await page.mouse.down();
  await page.evaluate(() => choose());
  await expect(page.locator("#pointer")).toBeVisible();
  await page.mouse.move(640, 360, { steps: 20 }); // in small steps, as a hand does
  await page.mouse.up();
  expect((await read()).picked).toBe(0);

  // Pressed and let go on it: taken, and the mouse was never let go of.
  await page.mouse.click(640, 360);
  expect(await read()).toEqual({ asks: 1, refused: 0, freed: 0, picked: 1, held: true });

  // Escape gives it back, once, and the click that resumes takes it again.
  await page.waitForTimeout(450);
  await page.evaluate(() => escape());
  expect(await read()).toMatchObject({ freed: 1, held: false });
  await page.mouse.click(640, 100);
  expect(await read()).toMatchObject({ asks: 2, refused: 0, held: true });
});

test("the way the mouse went while it was free never reaches the game, and a small first movement does", async ({ page }) => {
  // The small headless browser refuses the mouse, so holding it is made up here. The movements are real ones.
  await open(page, `<canvas id="game" style="position:fixed;inset:0;width:100%;height:100%"></canvas><script type="module">
    import { createMouse } from "/mouse.js";
    const canvas = document.getElementById("game");
    let lock = null;
    window.asking = false;
    const change = (to) => { lock = to; document.dispatchEvent(new Event("pointerlockchange")); };
    Object.defineProperty(document, "pointerLockElement", { get: () => lock });
    canvas.requestPointerLock = async () => change(canvas);
    document.exitPointerLock = () => change(null);
    // A game may read either event, and may have begun to listen before the kit.
    window.turned = { mousemove: 0, pointermove: 0 };
    for (const type in turned) addEventListener(type, (e) => { if (lock) turned[type] += e.movementX; });
    const mouse = createMouse(canvas, { choosing: () => asking, onFreed: () => {} });
    Object.assign(window, { grab: mouse.grab, free: mouse.release });
    const loop = () => { mouse.update(); requestAnimationFrame(loop); }; loop();
    window.ready = true;
  </script>`);
  const turned = () => page.evaluate(() => { const was = { ...window.turned }; for (const type in was) window.turned[type] = 0; return was; });
  const both = (px) => ({ mousemove: px, pointermove: px });
  const hold = async () => {
    await page.waitForTimeout(120); // two requests closer than 100 ms count as one
    await page.evaluate(() => { free(); grab(); });
  };
  await page.mouse.move(100, 300);

  await hold();
  await page.waitForTimeout(600); // the hand rests after the click
  await page.mouse.move(1100, 300);
  expect(await turned(), "a big first movement").toEqual(both(0));
  await page.mouse.move(1120, 300);
  expect(await turned(), "the one after it").toEqual(both(20));

  await hold();
  await page.mouse.move(1108, 300);
  expect(await turned(), "a small first movement").toEqual(both(-12));
  await page.mouse.move(708, 300);
  expect(await turned(), "a fast turn later on").toEqual(both(-400));

  // An event that carries no movement is not the first movement.
  await hold();
  await page.evaluate(() => { for (const E of [PointerEvent, MouseEvent]) document.body.dispatchEvent(new E(E === MouseEvent ? "mousemove" : "pointermove", { bubbles: true, pointerType: "mouse" })); });
  await page.mouse.move(108, 300);
  expect(await turned(), "a big one after an empty one").toEqual(both(0));

  // Over a choice, the pointer the game draws stays where it starts, and then follows the hand.
  await page.evaluate(() => { asking = true; });
  await hold();
  await expect(page.locator("#pointer")).toBeVisible();
  const place = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => { const b = document.getElementById("pointer").getBoundingClientRect(); done([b.x, b.y]); }))));
  const [x, y] = await place();
  await page.mouse.move(608, 600);
  expect(await place()).toEqual([x, y]);
  await page.mouse.move(618, 605);
  expect(await place()).toEqual([x + 10, y + 5]);
});

test("with a thumb on the stick, every button answers another finger, and a short tap lasts as long as its verb needs", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  await open(page, `<button id="menu" style="position:fixed;left:380px;top:20px;width:80px;height:60px">Menu</button><script type="module">
    import { createTouch } from "/touch.js";
    window.log = [];
    const say = (what) => (n) => log.push([what, n, performance.now()]);
    document.getElementById("menu").onclick = () => log.push(["click", "menu"]);
    const update = createTouch({
      buttons: [{ name: "attack", label: "Hit" }, { name: "guard", label: "Guard", least: 300 }, { name: "roll", label: "Roll" }], active: () => !window.closed_,
      onMove: () => {}, onPress: say("press"), onRelease: say("release"), onPause: () => log.push(["click", "pause"]),
    });
    const loop = () => { update(); requestAnimationFrame(loop); }; loop();
    window.ready = true;
  </script>`);
  const took = () => page.evaluate(() => log.splice(0));
  const hand = await thumb(page, [80, 300]);
  await expect(page.locator("#touch")).toBeVisible();
  for (const name of ["pause", "menu"]) {
    await hand.tap(name === "menu" ? "#menu" : "#touch .pause");
    expect(await took(), `${name}, once`).toEqual([["click", name]]);
  }
  for (const [name, least] of [["attack", 0], ["guard", 300], ["roll", 0]]) {
    await hand.tap(`[data-name=${name}]`); // it lasts about 60 ms
    await expect.poll(() => page.evaluate(() => log.length)).toBe(2);
    const [press, release] = await took();
    expect([press.slice(0, 2), release.slice(0, 2)]).toEqual([["press", name], ["release", name]]);
    expect(release[2] - press[2], name).toBeGreaterThanOrEqual(least);
  }
  // Tapped twice inside that time: two whole presses. And when a menu opens, nothing stays held.
  await hand.tap("[data-name=guard]");
  await hand.tap("[data-name=guard]");
  await page.evaluate(() => { window.closed_ = true; });
  await expect.poll(() => page.evaluate(() => log.map(([x]) => x))).toEqual(["press", "release", "press", "release"]);
  await page.close();
});

test("a finger never makes the game hold the mouse, which would leave every finger without a place", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  await open(page, `<button style="display:block;width:200px;height:100px">Play</button><canvas></canvas><script type="module">
    import { createMouse } from "/mouse.js";
    const canvas = document.querySelector("canvas");
    window.asks = 0;
    canvas.requestPointerLock = async () => { asks++; };
    const mouse = createMouse(canvas, { onFreed: () => {} });
    document.querySelector("button").onclick = () => mouse.grab();
    window.ready = true;
  </script>`);
  await page.touchscreen.tap(100, 50);
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => asks)).toBe(0);
  await page.mouse.click(100, 50); // the same computer, now with its mouse
  expect(await page.evaluate(() => asks)).toBe(1);
  await page.close();
});
