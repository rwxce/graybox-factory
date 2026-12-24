import { expect, test } from "@playwright/test";
import { phone, thumb } from "./hands.js";

test("Brisa: with a thumb on the stick another finger opens the map, pauses and goes on", async ({ browser }) => {
  test.slow();
  const { page, errors, close } = await phone(browser, "/en/brisa/", { width: 390, height: 844 });
  const panel = page.locator("#panel[open]");
  await expect(panel).toBeVisible({ timeout: 90_000 });
  await page.evaluate(() => document.getElementById("panel").close()); // the briefing
  for (const button of ["#map", "#pause"]) {
    const hand = await thumb(page, "#stick", [-30, 0]);
    await hand.tap(button);
    await expect(panel, button).toBeVisible();
    await hand.tap("#resume");
    await expect(panel, button).toHaveCount(0);
    await hand.lift();
  }
  expect(errors).toEqual([]);
  await close();
});
