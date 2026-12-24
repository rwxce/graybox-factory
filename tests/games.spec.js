// What every game of the site has to do, read from the cards in site/cards. What only one game does is in its own test.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { cards, published } from "../scripts/games.mjs";
import { readme } from "../scripts/games-page.mjs";

const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};
const all = cards();
const href = (card) => card.page ?? `./${card.slug}/`;

for (const card of all) {
  test(`the home page offers ${card.name} and its preview leads to the game`, async ({ page }) => {
    const errors = errorsOf(page), text = card.texts.ca;
    await page.goto("/ca/");
    await page.locator(`[aria-controls=${card.slug}-preview]`).click();
    const preview = page.locator(`#${card.slug}-preview`);
    await expect(preview.getByRole("heading")).toHaveText(text.tagline ? `${card.name} · ${text.tagline}` : card.name);
    await expect(preview.locator("p")).toHaveText(text.about);
    await expect.poll(() => preview.locator("img").evaluate((img) => img.naturalWidth)).toBe(1040);
    await expect(preview.getByRole("link", { name: "Juga-hi →" })).toHaveAttribute("href", href(card));
    expect(errors).toEqual([]);
  });
}

for (const lang of ["en", "ca", "es"]) {
  test(`in ${lang}, the play button of every preview is wholly on a 1280x720 screen`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`/${lang}/`);
    for (const card of all) {
      await page.locator(`[aria-controls=${card.slug}-preview]`).click();
      const preview = page.locator(`#${card.slug}-preview`);
      await expect.poll(() => preview.locator("img").evaluate((img) => img.naturalWidth), card.name).toBe(1040); // with its picture in, it is as tall as it gets
      const play = preview.locator("a.btn-primary");
      await expect(play, `${card.name}: its button is cut or needs a scroll`).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Escape");
      await expect(preview).toBeHidden();
    }
  });
}

test("every way into a game opens it in a new tab, so the site stays open behind it", async ({ page }) => {
  await page.goto("/ca/");
  // Each game has two: over its film and in its preview.
  const plays = page.locator("#play a.btn-primary, .arcade dialog a.btn-primary");
  await expect(plays).toHaveCount(all.length * 2);
  for (const link of await plays.all()) await expect(link).toHaveAttribute("target", "_blank");
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 393, height: 692 }, hasTouch: true, isMobile: true });
  test("the home page shows the newest game first, and each preview its own button", async ({ page }) => {
    const errors = errorsOf(page), on = page.locator("#play a.btn-primary:visible");
    await page.goto("/ca/?mode=greybox");
    await page.locator("#play").scrollIntoViewIfNeeded();
    await expect(page.locator(".stage")).toHaveAttribute("data-show", all[0].slug, { timeout: 60_000 });
    for (const card of all) {
      await page.tap(`[data-preview="${card.slug}"]`);
      await expect(on).toHaveText([card.texts.ca.button]);
      await expect(on).toHaveAttribute("href", href(card));
      if (!card.film) continue;
      await expect(page.locator(`.orbit[data-game="${card.slug}"]`)).toHaveCSS("opacity", "1");
      // The name of the game must not push the row over the speaker.
      const row = await page.locator(".showcase").boundingBox(), speaker = await page.locator(".stage .sound").boundingBox();
      expect(speaker.x - row.x - row.width, `${card.name}: from its name to the speaker`).toBeGreaterThan(0);
    }
    expect(errors).toEqual([]);
  });
});

for (const slug of published()) {
  test(`${slug} opens without errors, and its short address leads to the visitor's language`, async ({ browser }) => {
    test.slow(); // drawn without a graphics card
    const context = await browser.newContext({ locale: "es-ES" });
    const page = await context.newPage(), errors = errorsOf(page);
    await page.goto(`/${slug}/`);
    await expect(page).toHaveURL(new RegExp(`/es/${slug}/$`));
    await expect(page.locator("html")).toHaveAttribute("lang", "es", { timeout: 90_000 });
    await expect(page.locator("canvas").first()).toBeAttached({ timeout: 90_000 });
    await page.waitForTimeout(2000);
    expect(errors).toEqual([]);
    await context.close();
  });

  // Each game is one file with its icon inside, as a data address. Chrome drops an address over 2 MB without a word, and the tab
  // is left with no icon (LOADED, December 2026). No headless browser asks for tab icons, so the size is looked at here.
  test(`${slug} has a tab icon that Chrome accepts`, async ({ page, request }) => {
    const html = await (await request.get(`/ca/${slug}/`)).text();
    const link = html.match(/<link\b[^>]*\brel="(?:shortcut )?icon"[^>]*>/)?.[0] ?? "";
    const icon = link.match(/\bhref="([^"]+)"/)?.[1] ?? "";
    expect(icon.slice(0, 11)).toBe("data:image/");
    expect(icon.length).toBeLessThan(1_000_000);
    const width = await page.evaluate((src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth); i.onerror = () => ok(0); i.src = src; }), icon);
    expect(width).toBeGreaterThanOrEqual(32);
  });
}

test("the README's table is the one the cards give", () => {
  expect(readFileSync(new URL("../README.md", import.meta.url), "utf8"), "run pnpm add-game").toBe(readme());
});
