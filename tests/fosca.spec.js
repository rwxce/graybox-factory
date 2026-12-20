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
  const z = () => page.evaluate(() => window.fosca.sub.pos.z);
  const from = await z();
  await page.keyboard.down("KeyW");
  await expect.poll(z, { timeout: 60_000 }).toBeGreaterThan(from + 2);
  await page.keyboard.up("KeyW");
  // the mouse steers too: hold the left button with the pointer down and to the right (inverted: it rises)
  const sub = () => page.evaluate(() => ({ y: window.fosca.sub.pos.y, z: window.fosca.sub.pos.z }));
  const before = await sub();
  await page.mouse.move(760, 600);
  await page.mouse.down();
  await expect.poll(async () => (await sub()).z, { timeout: 60_000 }).toBeGreaterThan(before.z + 2);
  await expect.poll(async () => (await sub()).y, { timeout: 60_000 }).toBeGreaterThan(before.y + 0.5);
  await page.mouse.up();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Pausa" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("fosca.png") });
  expect(errors).toEqual([]);
  await context.close();
});
