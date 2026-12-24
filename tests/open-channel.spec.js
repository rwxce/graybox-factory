import { expect, test } from "@playwright/test";
import { farHand, phone, thumb } from "./hands.js";

const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

test("Open Channel opens in the visitor's language, starts the tape and pauses", async ({ browser }, info) => {
  test.slow(); // a 3D world on software rendering in CI
  const context = await browser.newContext({ locale: "es-ES" });
  const page = await context.newPage();
  const errors = errorsOf(page);
  await page.goto("/open-channel/");
  await expect(page).toHaveURL(/\/es\/open-channel\/$/);
  // The world is painted at load; software rendering in CI takes a while.
  await expect(page.getByRole("button", { name: "Empieza la cinta" })).toBeVisible({ timeout: 90_000 });
  await page.getByRole("button", { name: "Empieza la cinta" }).click();
  await expect.poll(() => page.evaluate(() => window.__game.G.running), { timeout: 60_000 }).toBe(true);
  // The tape runs: the game clock moves on. Software rendering on a busy runner can manage
  // only a few frames a second, so any forward step counts.
  const t = () => page.evaluate(() => window.__game.G.t);
  const from = await t();
  await expect.poll(t, { timeout: 90_000 }).toBeGreaterThan(from + 0.2);
  await page.keyboard.press("KeyP");
  await expect(page.locator("#pause-menu")).toBeVisible();
  await page.screenshot({ path: info.outputPath("open-channel.png") });
  expect(await page.evaluate(() => window.__game.state.errors)).toBe(0);
  expect(errors).toEqual([]);
  await context.close();
});

test("Open Channel: with a thumb on the stick another finger works the buttons, and the menu too", async ({ browser }) => {
  test.slow();
  const { page, errors, close } = await phone(browser, "/en/open-channel/");
  await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 90_000 });
  await page.evaluate(() => window.__game.start(1));
  await expect.poll(() => page.evaluate(() => window.__game.G.t), { timeout: 60_000 }).toBeGreaterThan(0.3);
  await page.evaluate(() => window.__game.mode("walk"));
  const hand = await thumb(page, [150, 250]), torch = () => page.evaluate(() => window.__game.G.torchOn), paused = () => page.evaluate(() => window.__game.G.paused), was = await torch();
  await hand.tap("#b-torch");
  await expect.poll(torch, { timeout: 30_000 }).toBe(!was);
  await hand.tap("#b-pause");
  await expect.poll(paused).toBe(true);
  await hand.tap("#unpause");
  await expect.poll(paused).toBe(false);
  await hand.lift();
  expect(errors).toEqual([]);
  await close();
});

test("Open Channel: the first movement after the mouse is caught does not turn the view", async ({ page }) => {
  test.slow();
  await page.goto("/en/open-channel/");
  await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 90_000 });
  await page.evaluate(() => window.__game.start(1));
  await expect.poll(() => page.evaluate(() => window.__game.G.t), { timeout: 60_000 }).toBeGreaterThan(0.3);
  await page.evaluate(() => window.__game.mode("walk"));
  await page.waitForTimeout(1000);
  const look = () => page.evaluate(() => { const e = window.__game.camera.matrixWorld.elements; return Math.atan2(e[8], e[10]); }), time = () => page.evaluate(() => window.__game.G.t);
  const from = await look(), at = await time();
  await farHand(page, "#view");
  await expect.poll(time, { timeout: 60_000 }).toBeGreaterThan(at + 0.1);
  expect(Math.abs((await look()) - from)).toBeLessThan(0.02);
  await page.evaluate(() => window.nudge());
  await expect.poll(async () => Math.abs((await look()) - from), { timeout: 60_000 }).toBeGreaterThan(0.02);
});
