import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// The two control kits of the make-game skill on a bare page: no game and no server needed.
const skill = join(import.meta.dirname, "../skills/make-game");
const FILES = { "/touch.js": "template/src/touch.js", "/mouse.js": "kit/mouse.js" };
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
  // No headless browser grants the mouse. This stands in for Safari: only a request made inside a click is granted.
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
  await page.mouse.move(640, 360, { steps: 4 });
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
