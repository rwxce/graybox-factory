import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { cards } from "../scripts/games.mjs";
import { RANGE, lap, search } from "../site/course.js";

const catalog = () => JSON.parse(readFileSync(new URL("../site/catalog.json", import.meta.url), "utf8"));
const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

test("the factory starts, and the race is not downloaded until you scroll to it", async ({ page }, info) => {
  const errors = errorsOf(page);
  const models = [];
  page.on("request", (r) => /textures|rapier/.test(r.url()) && models.push(r.url()));
  await page.goto("/en/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Games come out.");
  await expect(page.locator("#factory.is-ready canvas")).toBeVisible({ timeout: 60_000 });
  expect(models, "the race's files").toEqual([]);
  await page.screenshot({ path: info.outputPath("home.png") });
  expect(errors).toEqual([]);
});

test("asking for something shows which guides open, and they exist", async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto("/ca/");
  const paths = new Set(catalog().map((s) => s.path));
  const asks = page.locator("#say [data-skills]");
  for (let i = 0; i < (await asks.count()); i++) {
    await asks.nth(i).click();
    await expect(page.locator(".talk.is-open .talk-you")).toHaveText(await asks.nth(i).innerText());
    const links = await page.locator(".talk-files a").evaluateAll((all) => all.map((a) => a.href.split("/blob/main/")[1]));
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(paths.has(link), link).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("the AI always finds numbers that clear the course", () => {
  const poor = { speed: 6, jump: 8, gravity: 24 };
  expect(lap(poor), "the page starts with numbers that fail").toBeLessThan(1);
  for (let seed = 1; seed <= 40; seed++) {
    let s = seed * 7919;
    const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const last = [...search(poor, random)].at(-1);
    expect(last.score, `seed ${seed}`).toBe(1);
    expect(lap(last.tuning)).toBe(1);
    for (const [key, [lo, hi]] of Object.entries(RANGE)) {
      expect(last.tuning[key]).toBeGreaterThanOrEqual(lo);
      expect(last.tuning[key]).toBeLessThanOrEqual(hi);
    }
  }
});

test("the control panel: sliders by hand, then the AI finds a clean lap", async ({ page }, info) => {
  const errors = errorsOf(page);
  await page.goto("/en/");
  await page.locator(".tuner").scrollIntoViewIfNeeded();
  const jump = page.getByRole("slider", { name: "Jump" });
  await expect(page.locator("output[for=tune-jump]")).toHaveText("8.0");
  await jump.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("output[for=tune-jump]")).toHaveText("8.1");
  await page.getByRole("button", { name: "Let the AI find it" }).click();
  await expect(page.locator(".tuner-status")).toContainText("The AI found it", { timeout: 60_000 });
  const tuning = await page.locator(".tuner input").evaluateAll((all) => Object.fromEntries(all.map((i) => [i.name, Number(i.value)])));
  expect(lap(tuning), JSON.stringify(tuning)).toBe(1);
  await page.locator(".tuner").getByRole("button", { name: "Grey boxes" }).click();
  await page.screenshot({ path: info.outputPath("panel.png") });
  expect(errors).toEqual([]);
});

test("every guide is listed, and everyday words find it in each language", async ({ page }) => {
  const errors = errorsOf(page);
  const total = catalog().length;
  for (const [lang, word, guide] of [["en", "enemies", "game-ai"], ["ca", "enemics", "game-ai"], ["es", "cartas", "card-game"]]) {
    await page.goto(`/${lang}/`);
    await expect(page.locator("#skills h2"), "the headline tells the real number").toContainText(String(total));
    const rows = page.locator(".catalog li");
    await expect(rows).toHaveCount(12);
    await page.locator("[data-more]").click();
    await expect(rows).toHaveCount(total);
    await page.getByRole("searchbox").fill(word);
    await expect(page.locator(".catalog strong", { hasText: new RegExp(`^${guide}$`) })).toBeVisible();
    await page.getByRole("searchbox").fill("zzzz");
    await expect(page.locator(".none")).toBeVisible();
    await page.getByRole("searchbox").fill("");
    await page.locator('[data-group="godot"]').click();
    await expect(rows).toHaveCount(catalog().filter((s) => s.group === "godot").length);
  }
  expect(errors).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  for (const lang of ["en", "ca", "es"]) {
    test(`nothing is wider than the screen (${lang})`, async ({ page }) => {
      await page.goto(`/${lang}/`);
      await page.waitForSelector(".catalog li");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    });
  }
});

test("the game icons are big and drift slowly to the right, and still open their previews", async ({ page }) => {
  await page.goto("/ca/");
  const row = page.locator(".arcade");
  await row.scrollIntoViewIfNeeded();
  const x = () => row.evaluate((el) => el.scrollLeft);
  const from = await x();
  // Content moving right is the scroll position going down (or wrapping round, far above).
  await expect.poll(async () => { const now = await x(); return now < from - 8 || now > from + 100; }, { timeout: 15_000 }).toBe(true);
  expect(await page.locator("[aria-controls=brisa-preview] img").evaluate((img) => img.getBoundingClientRect().width)).toBeGreaterThanOrEqual(132);
  await page.locator("[aria-controls=brisa-preview]").click();
  await expect(page.locator("#brisa-preview")).toBeVisible();
});

test("the game icons keep drifting when the phone asks for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/ca/");
  const row = page.locator(".arcade");
  await row.scrollIntoViewIfNeeded();
  const x = () => row.evaluate((el) => el.scrollLeft);
  const from = await x();
  await expect.poll(async () => { const now = await x(); return now < from - 8 || now > from + 100; }, { timeout: 15_000 }).toBe(true);
});

test("each film plays its own game's sound, and the race is silent behind it", async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto("/en/");
  await page.locator("#play").scrollIntoViewIfNeeded();
  await page.waitForFunction(() => window.__game?.audio, null, { timeout: 60_000 });
  const heard = () => page.evaluate(() => ({
    films: [...document.querySelectorAll("video.orbit")].filter((v) => !v.muted).map((v) => v.dataset.game),
    race: window.__game.audio.state.context,
  }));
  // Nothing before a tap: browsers don't allow it, and nobody asked.
  expect((await heard()).films).toEqual([]);
  await page.locator('[data-preview="rally"]').click();
  await expect.poll(async () => (await heard()).race).toBe("running");
  for (const movie of cards().filter((c) => c.film).map((c) => c.slug)) {
    await page.locator(`[data-preview="${movie}"]`).click();
    await expect.poll(heard, { message: movie }).toEqual({ films: [movie], race: "suspended" });
  }
  // The speaker stays over the films and turns them off too.
  await page.locator("[data-sound]").click();
  await expect.poll(async () => (await heard()).films).toEqual([]);
  await page.locator('[data-preview="rally"]').click();
  await expect.poll(async () => (await heard()).films).toEqual([]);
  expect(errors).toEqual([]);
});
