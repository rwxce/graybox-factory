import { expect, test } from "@playwright/test";

const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

test("the home page offers Night Hex and its preview leads to the game", async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto("/ca/");
  await page.locator("[aria-controls=night-hex-preview]").click();
  const preview = page.locator("#night-hex-preview");
  await expect(preview.getByRole("heading")).toHaveText("Night Hex · Una bruixa roba el museu");
  await expect(preview.getByRole("link", { name: "Juga-hi →" })).toHaveAttribute("href", "./night-hex/");
  expect(errors).toEqual([]);
});

test("the old Spook Heist address lands on Night Hex", async ({ page }) => {
  await page.goto("/spook-heist/");
  await expect(page).toHaveURL(/\/night-hex\/$/);
});

test("Night Hex opens in the visitor's language, starts a night and answers the controls", async ({ browser }, info) => {
  const context = await browser.newContext({ locale: "es-ES" });
  const page = await context.newPage();
  const errors = errorsOf(page);
  await page.goto("/night-hex/");
  await expect(page).toHaveURL(/\/es\/night-hex\/$/);
  await page.waitForFunction(() => window.__game?.state.ready);
  await page.getByRole("button", { name: "Entra en el museo" }).click();
  // the camera flies down into the museum first
  await expect.poll(() => page.evaluate(() => window.__game.state.screen)).toBe("play");
  await page.waitForTimeout(3500);
  const z = () => page.evaluate(() => window.__game.state.player.z);
  const x = () => page.evaluate(() => window.__game.state.player.x);
  const from = [await x(), await z()];
  await page.keyboard.down("KeyW");
  await expect.poll(async () => Math.hypot((await x()) - from[0], (await z()) - from[1]), { timeout: 30_000 }).toBeGreaterThan(0.5);
  await page.keyboard.up("KeyW");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Pausa" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("night-hex.png") });
  expect(errors).toEqual([]);
  await context.close();
});
