import { expect, test } from "@playwright/test";
import { farHand, phone, thumb } from "./hands.js";

const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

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

test("Night Hex: with a thumb on the stick another finger pauses and goes on", async ({ browser }) => {
  const { page, errors, close } = await phone(browser, "/en/night-hex/");
  await page.waitForFunction(() => window.__game?.state.ready);
  await page.evaluate(() => window.__game.start(0));
  const hand = await thumb(page, [150, 250]), screen = () => page.evaluate(() => window.__game.state.screen);
  await hand.tap("#b-pause");
  await expect.poll(screen).toBe("pause");
  await hand.tap("#unpause");
  await expect.poll(screen).toBe("play");
  await hand.lift();
  expect(errors).toEqual([]);
  await close();
});

test("Night Hex: the first movement after the mouse is caught does not turn the view", async ({ page }) => {
  await page.goto("/en/night-hex/");
  await page.waitForFunction(() => window.__game?.state.ready);
  await page.evaluate(() => window.__game.start(0));
  await page.waitForTimeout(3500); // the camera flies down first
  const yaw = () => page.evaluate(() => window.__game.world.player.yaw), from = await yaw();
  await farHand(page, "canvas");
  await page.waitForTimeout(600);
  expect(Math.abs((await yaw()) - from)).toBeLessThan(0.01);
  await page.evaluate(() => window.nudge());
  await expect.poll(yaw, { timeout: 30_000 }).toBeLessThan(from - 0.01);
});
