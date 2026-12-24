// Shared by the games' tests: two real fingers, and a mouse that comes back from far away.
import { expect } from "@playwright/test";

/** A phone, lying down unless told otherwise. Nothing here needs the picture, and painting it without a graphics card takes seconds a frame. */
export async function phone(browser, url, size = { width: 844, height: 390 }) {
  const context = await browser.newContext({ locale: "en-GB", viewport: size, hasTouch: true, isMobile: true }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    for (const { prototype: gl } of [WebGL2RenderingContext, WebGLRenderingContext]) for (const name of ["clear", "drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) if (gl[name]) gl[name] = () => {};
  });
  await page.goto(url);
  return { page, errors, close: () => context.close() };
}

/** A thumb goes down and stays: `at` is a selector or a point. Then tap(selector) is another finger. Browsers make no click for that one. */
export async function thumb(page, at, [dx, dy] = [0, -30]) {
  const cdp = await page.context().newCDPSession(page), send = (type, ...touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const middle = async (what) => { if (Array.isArray(what)) return what; const r = await page.locator(what).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const [x, y] = await middle(at), held = { x: x + dx, y: y + dy, id: 1 };
  await send("touchStart", { x, y, id: 1 });
  await send("touchMove", held);
  return {
    async tap(what) {
      await expect(page.locator(what).first()).toBeVisible();
      const [bx, by] = await middle(what), other = { x: bx, y: by, id: 2 };
      await send("touchStart", held, other);
      await page.waitForTimeout(60);
      await send("touchEnd", other); // the one that lifts; the thumb stays
    },
    lift: () => send("touchEnd"),
  };
}

/** The page takes the mouse again and the first movement carries 3000 px. The lock is made up, because headless Chromium can refuse it. */
export const farHand = (page, canvas) => page.evaluate((sel) => {
  const world = document.querySelector(sel), move = (movementX) => world.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, movementX, movementY: 0 }));
  Object.defineProperty(document, "pointerLockElement", { configurable: true, get: () => world });
  document.dispatchEvent(new Event("pointerlockchange"));
  move(3000);
  window.nudge = () => move(20);
}, canvas);
