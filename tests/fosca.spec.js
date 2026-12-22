import { expect, test } from "@playwright/test";

const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

test("the home page offers Fosca and its preview leads to the game", async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto("/ca/");
  await page.locator("[aria-controls=fosca-preview]").click();
  const preview = page.locator("#fosca-preview");
  await expect(preview.getByRole("heading")).toHaveText("Fosca · La llum de sota");
  await expect(preview.getByRole("link", { name: "Juga-hi →" })).toHaveAttribute("href", "./fosca/");
  expect(errors).toEqual([]);
});

test("Fosca opens in the visitor's language, dives and answers the controls", async ({ browser }, info) => {
  test.slow(); // software rendering in CI: this took 2.5 of its 3 minutes before two more games were built beside it
  const context = await browser.newContext({ locale: "es-ES" });
  const page = await context.newPage();
  const errors = errorsOf(page);
  await page.goto("/fosca/");
  await expect(page).toHaveURL(/\/es\/fosca\/$/);
  // The world is painted at load; software rendering in CI takes a while.
  await expect(page.getByRole("button", { name: "Sumérgete" })).toBeVisible({ timeout: 90_000 });
  await page.getByRole("button", { name: "Sumérgete" }).click();
  await expect(page.locator("#goal b")).toHaveText("Enciende la baliza 1");
  // Without a graphics card a frame takes more than a second, and the game moves at most 0.05 s per frame: a minute of
  // holding W is barely two seconds of diving. The world has been painted by now, so stop painting while the controls are tried.
  // Frames come from a timer meanwhile: the browser holds its own back until the paint already queued is done.
  await page.evaluate(() => {
    const gl = WebGL2RenderingContext.prototype;
    window.paint = { frame: window.requestAnimationFrame, gl: {} };
    window.requestAnimationFrame = (next) => setTimeout(() => next(performance.now()), 16);
    for (const name of ["clear", "drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) { window.paint.gl[name] = gl[name]; gl[name] = () => {}; }
  });
  const z = () => page.evaluate(() => window.fosca.sub.pos.z);
  const from = await z();
  await page.keyboard.down("KeyW");
  await expect.poll(z, { timeout: 60_000 }).toBeGreaterThan(from + 2);
  await page.keyboard.up("KeyW");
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
  const low = (await sub()).y;
  await nudge(0, -20, 10);
  await expect.poll(async () => (await sub()).y, { timeout: 30_000 }).toBeGreaterThan(low + 0.5);
  // and the aim holds: it keeps rising with the mouse at rest, instead of easing back to level
  const pitch = await page.evaluate(() => window.fosca.sub.state.pitch);
  expect(pitch).toBeGreaterThan(0.4);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Pausa" })).toBeVisible();
  await page.evaluate(() => { Object.assign(WebGL2RenderingContext.prototype, window.paint.gl); window.requestAnimationFrame = window.paint.frame; });
  await page.screenshot({ path: info.outputPath("fosca.png") });
  expect(errors).toEqual([]);
  await context.close();
});
