import { expect, test } from "@playwright/test";

const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

test("the home page offers Open Channel and its preview leads to the game", async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto("/ca/");
  await page.locator("[aria-controls=open-channel-preview]").click();
  const preview = page.locator("#open-channel-preview");
  await expect(preview.getByRole("heading")).toHaveText("Open Channel · Un torn de nit gravat en cinta");
  await expect(preview.getByRole("link", { name: "Juga-hi →" })).toHaveAttribute("href", "./open-channel/");
  // Every way into a game opens it in a new tab, so the site stays open behind it.
  const plays = page.locator("a.btn-primary[href='./play.html'], a.btn-primary[href$='/']:not([href='./'])");
  // Each game has two: over its film and in its preview.
  const games = await page.locator(".arcade dialog").count();
  expect(games).toBeGreaterThan(5);
  expect(await plays.count()).toBe(games * 2);
  for (const link of await plays.all()) await expect(link).toHaveAttribute("target", "_blank");
  expect(errors).toEqual([]);
});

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
