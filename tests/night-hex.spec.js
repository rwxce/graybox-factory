import { expect, test } from "@playwright/test";

const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

test("the home page offers Spook Heist and its preview leads to the game", async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto("/ca/");
  await page.locator("[aria-controls=spook-heist-preview]").click();
  const preview = page.locator("#spook-heist-preview");
  await expect(preview.getByRole("heading")).toHaveText("Spook Heist · Un robatori fet a cops d’ensurt");
  await expect(preview.getByRole("link", { name: "Juga-hi →" })).toHaveAttribute("href", "./spook-heist/");
  expect(errors).toEqual([]);
});

test("Spook Heist opens in the visitor's language, starts a room and answers the controls", async ({ browser }, info) => {
  const context = await browser.newContext({ locale: "es-ES" });
  const page = await context.newPage();
  const errors = errorsOf(page);
  await page.goto("/spook-heist/");
  await expect(page).toHaveURL(/\/es\/spook-heist\/$/);
  await page.getByRole("button", { name: "Empezar" }).click();
  // The manual opens before the first night: six cards with a film each. Read two, then skip.
  const manual = page.getByRole("dialog", { name: "Manual" });
  await expect(manual.getByRole("heading")).toHaveText("Solo por la sombra");
  await expect(manual.getByText("01 / 06")).toBeVisible();
  await page.getByRole("button", { name: /Siguiente/ }).click();
  await expect(manual.getByText("02 / 06")).toBeVisible();
  await page.getByRole("button", { name: "Saltar" }).click();
  // The pencil floor plan and the duct crawl play first; tests skip them.
  await page.evaluate(() => window.__game.skip());
  await expect(page.locator("#roomName")).toHaveText("La sala egipcia");
  const x = () => page.evaluate(() => window.__game.state.monster.x);
  const from = await x();
  await page.keyboard.down("KeyD");
  await expect.poll(async () => Math.abs((await x()) - from), { timeout: 30_000 }).toBeGreaterThan(0.5);
  await page.keyboard.up("KeyD");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Pausa" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("spook-heist.png") });
  expect(errors).toEqual([]);
  await context.close();
});
