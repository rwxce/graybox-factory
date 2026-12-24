import { expect, test } from "@playwright/test";
import { phone, thumb } from "./hands.js";

const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

test("Seven Days Owed opens in the visitor's language, starts a week and pauses", async ({ browser }, info) => {
  test.setTimeout(240_000); // GitHub's machine draws without a graphics card, next to the heavier games
  const context = await browser.newContext({ locale: "es-ES" });
  const page = await context.newPage();
  const errors = errorsOf(page);
  await page.goto("/seven-days-owed/");
  await expect(page).toHaveURL(/\/es\/seven-days-owed\/$/);
  await page.getByRole("button", { name: "Jugar" }).click({ timeout: 60_000 });
  await page.getByRole("button", { name: /^Guerrero/ }).click();
  await expect.poll(() => page.evaluate(() => window.__game.state.screen), { timeout: 60_000 }).toBe("play");
  expect(await page.evaluate(() => window.__game.state.class)).toBe("warrior");
  // Past Death's talk and the map, straight to a place where you can walk.
  await page.evaluate(() => window.__game.go("wilds", 1));
  const x = () => page.evaluate(() => window.__game.world.hero.x);
  const from = await x();
  await page.keyboard.down("KeyD");
  await expect.poll(x, { timeout: 90_000 }).toBeGreaterThan(from + 8);
  await page.keyboard.up("KeyD");
  await page.keyboard.press("KeyP");
  await expect.poll(() => page.evaluate(() => window.__game.state.screen), { timeout: 60_000 }).toBe("pause");
  await page.screenshot({ path: info.outputPath("seven-days-owed.png") });
  expect(errors).toEqual([]);
  await context.close();
});

test("Seven Days Owed follows the language of the page, not the browser's, and keeps the one chosen in its menu", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-GB" });
  const page = await context.newPage();
  const play = (name) => page.getByRole("button", { name, exact: true });
  await page.goto("/ca/seven-days-owed/");
  await expect(play("Juga")).toBeVisible({ timeout: 60_000 });
  await page.goto("/es/seven-days-owed/");
  await expect(play("Jugar")).toBeVisible({ timeout: 60_000 });
  await page.evaluate(() => localStorage.setItem("lang", "en")); // what the menu does
  await page.reload();
  await expect(play("Play")).toBeVisible({ timeout: 60_000 });
  await context.close();
});

test("Seven Days Owed: with a thumb on the glass another finger hurries a talk, answers it, and leaves the pause", async ({ browser }) => {
  const { page, errors, close } = await phone(browser, "/en/seven-days-owed/");
  await page.waitForFunction(() => window.__game?.state.ready);
  const walk = () => page.evaluate(() => { window.__game.world.choice = null; window.__game.go("grave", 1); });
  await page.evaluate(() => window.__game.start("warrior", 7));
  await walk();
  await page.waitForTimeout(400);
  const hand = await thumb(page, [150, 220]), title = () => page.evaluate(() => window.__game.world.choice?.title), screen = () => page.evaluate(() => window.__game.state.screen);
  await page.evaluate(() => window.__game.start("warrior", 7)); // the talk opens with the thumb still down
  await expect(page.locator(".choice.talk")).toBeVisible();
  await page.waitForTimeout(600); // a panel takes no answer in its first moments
  await expect(async () => { if (!(await page.locator(".choice.talk.asked").count())) await hand.tap(".choice.talk .line"); await expect(page.locator(".choice.talk.asked")).toBeVisible({ timeout: 200 }); }).toPass({ timeout: 20_000 });
  const asked = await title();
  await page.waitForTimeout(600);
  await hand.tap(".answers .btn");
  await expect.poll(title).not.toBe(asked);
  await walk();
  await page.waitForTimeout(400);
  await hand.tap("[data-in=pause]");
  await expect.poll(screen).toBe("pause");
  await page.waitForTimeout(400);
  await hand.tap(".screen.pause .btn");
  await expect.poll(screen).toBe("play");
  await hand.lift();
  expect(errors).toEqual([]);
  await close();
});
