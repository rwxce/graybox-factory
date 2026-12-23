import { expect, test } from "@playwright/test";

const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

test("the home page offers Loaded and its preview leads to the game", async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto("/ca/");
  await page.locator("[aria-controls=loaded-preview]").click();
  const preview = page.locator("#loaded-preview");
  await expect(preview.getByRole("heading")).toHaveText("Loaded · En aquesta taula tothom fa trampes");
  await expect.poll(() => preview.locator("img").evaluate((img) => img.naturalWidth)).toBe(1040);
  const play = preview.getByRole("link", { name: "Juga-hi →" });
  await expect(play).toHaveAttribute("href", "./loaded/");
  await expect(play).toHaveAttribute("target", "_blank");
  expect(errors).toEqual([]);
});

test("Loaded opens in the visitor's language, and a throw at the first table gives a sum", async ({ browser }, info) => {
  test.setTimeout(240_000); // GitHub's machine draws without a graphics card
  const context = await browser.newContext({ locale: "es-ES" });
  const page = await context.newPage();
  const errors = errorsOf(page);
  const state = () => page.evaluate(() => window.__game.state);
  await page.goto("/loaded/");
  await expect(page).toHaveURL(/\/es\/loaded\/$/);
  await expect(page.getByRole("button", { name: "Jugar", exact: true })).toBeVisible({ timeout: 60_000 });
  // Past the talk, straight to the player's first throw.
  await page.evaluate(() => window.__game.start(0, true));
  await expect.poll(async () => (await state()).phase, { timeout: 90_000 }).not.toBe("deal");
  await page.evaluate(() => { const g = window.__game; g.duel.phase = "mine"; g.duel.wait = 0; g.act({ do: "throw" }); });
  await expect.poll(async () => (await state()).score, { timeout: 120_000 }).toBeGreaterThan(4);
  await page.screenshot({ path: info.outputPath("loaded.png") });
  expect(errors).toEqual([]);
  await context.close();
});

test("Loaded follows the language of the page, not the browser's, and keeps the one in its settings", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-GB" });
  const page = await context.newPage();
  const play = (name) => page.getByRole("button", { name, exact: true });
  await page.goto("/ca/loaded/");
  await expect(play("Juga")).toBeVisible({ timeout: 60_000 });
  await page.goto("/es/loaded/");
  await expect(play("Jugar")).toBeVisible({ timeout: 60_000 });
  // What the settings do.
  await page.evaluate(() => localStorage.setItem("loaded.settings", JSON.stringify({ ...JSON.parse(localStorage.getItem("loaded.settings")), lang: "en" })));
  await page.reload();
  await expect(play("Play")).toBeVisible({ timeout: 60_000 });
  await context.close();
});
