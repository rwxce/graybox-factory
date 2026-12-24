import { expect, test } from "@playwright/test";
import { phone, thumb } from "./hands.js";

const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

test("Seven Eyes opens in the visitor's language, and a proof breaks the first lie", async ({ browser }, info) => {
  test.setTimeout(240_000); // GitHub's machine draws without a graphics card
  const context = await browser.newContext({ locale: "es-ES" });
  const page = await context.newPage();
  const errors = errorsOf(page);
  const mode = () => page.evaluate(() => window.__game.state.mode);
  await page.goto("/seven-eyes/");
  await expect(page).toHaveURL(/\/es\/seven-eyes\/$/);
  await expect(page.locator(".choices .main").last()).toHaveText("Empezar", { timeout: 60_000 });
  // Straight to the girl with the cannelloni, who swears she never went into the kitchen.
  await page.evaluate(() => window.__game.at("canelons", { room: "kitchen", t: 7.4, rung: 1, play: false }));
  await expect.poll(mode, { timeout: 60_000 }).toBe("look");
  const spot = await page.evaluate(() => {
    const q = window.__game.table.stage.boxes().find((b) => b.id === "martina"), r = document.querySelector("#stage").getBoundingClientRect();
    return [r.x + (q.x + q.w / 2) * r.width, r.y + (q.y + q.h * 0.45) * r.height];
  });
  const rung = () => page.evaluate(() => window.__game.state.rung);
  const before = await rung();
  await page.mouse.click(...spot);
  await page.locator("#show").click();
  await expect.poll(rung, { timeout: 90_000 }).toBeGreaterThan(before);
  await page.screenshot({ path: info.outputPath("seven-eyes.png") });
  expect(errors).toEqual([]);
  await context.close();
});

test("Seven Eyes follows the language of the page, not the browser's, and keeps the one chosen in its menu", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-GB" });
  const page = await context.newPage();
  const start = page.locator(".choices .main").last();
  await page.goto("/ca/seven-eyes/");
  await expect(start).toHaveText("Comença", { timeout: 60_000 });
  await page.goto("/es/seven-eyes/");
  await expect(start).toHaveText("Empezar", { timeout: 60_000 });
  // A button that has just appeared ignores presses for 0.22 s, on purpose; nobody clicks that fast.
  await expect(async () => {
    await page.locator(".title .lang", { hasText: "EN" }).last().click();
    await expect(start).toHaveText("Play", { timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  await page.reload();
  await expect(start).toHaveText("Play", { timeout: 60_000 });
  await context.close();
});

test("Seven Eyes: with a finger holding the time another one shows what is chosen, and opens the menu", async ({ browser }) => {
  const { page, errors, close } = await phone(browser, "/en/seven-eyes/?case=gat&fast");
  await page.waitForFunction(() => window.__game?.state.mode === "look", null, { timeout: 60_000 });
  const hand = await thumb(page, "#rail", [40, 0]);
  await page.evaluate(() => window.__game.table.choose("cat")); // after the time has moved
  await hand.tap("#show");
  await expect.poll(() => page.evaluate(() => window.__game.state.mode)).not.toBe("look");
  await hand.tap("#menu");
  await expect.poll(() => page.evaluate(() => window.__game.state.screen)).toBeTruthy();
  await hand.lift();
  expect(errors).toEqual([]);
  await close();
});
