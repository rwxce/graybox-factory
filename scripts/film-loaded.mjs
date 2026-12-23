// The home page film of Loaded: a die is tipped while she looks away, she notices, and the evidence is swallowed, 11 seconds.
// Usage: node scripts/film-loaded.mjs                      (needs ffmpeg) writes site/public/games/dice.mp4 and dice.jpg, silent
//        node scripts/record-preview-sound.mjs dice        then gives it the game's own sound, playing the same scene
//        node scripts/film-loaded.mjs --still              redraws only the picture of the preview, loaded.jpg
import { film } from "./film.mjs";

export const QUERY = "?panel=0";
const LENGTH = 11;
const until = (page, what) => page.waitForFunction(what, null, { timeout: 30_000 });

async function open(page, url) {
  await page.addInitScript(() => localStorage.setItem("loaded.settings", JSON.stringify({ lang: "en" })));
  await page.goto(url);
  await until(page, () => window.__game?.state.ready);
}

export async function ready(page, url) {
  await open(page, url);
  await page.evaluate(() => window.__game.start(1, true));
  await until(page, () => window.__game.duel?.phase !== "deal");
  await page.evaluate(() => { const g = window.__game; g.duel.phase = "mine"; g.duel.wait = 0; g.act({ do: "throw" }); });
  await until(page, () => window.__game.duel.phase === "mine" && window.__game.duel.me.thrown);
  // Four sixes and a four, she is looking away, and she has already noticed a few things tonight.
  await page.evaluate(() => {
    const d = window.__game.duel, lie = (top, front) => ({ top, front });
    d.me.dice[1] = { ...d.me.dice[1], pips: [0, 6, 2, 3, 4, 6, 6], paint: [1, 5] };
    d.me.lies = [lie(6, 3), lie(6, 3), lie(6, 3), lie(6, 3), lie(4, 6)];
    d.me.left = 1;
    d.suspicion = 62;
    d.him.thrown = d.him.done = true;
    d.him.lies = [6, 6, 6, 5, 5].map((x) => lie(x, x === 5 ? 1 : 2));
    d.told = 84;
    Object.assign(d.eyes, { on: false, warned: false, left: 9 });
  });
  await page.waitForTimeout(2200);
}

export async function roll(page) {
  const began = Date.now();
  (async () => {
    await page.waitForTimeout(400);
    // The trick, by hand: press, slide up, hold until it falls.
    const at = await page.evaluate(() => window.__game.where(4));
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x, at.y - 46, { steps: 5 });
    await until(page, () => !window.__game.duel.push);
    await page.mouse.up();
    await page.waitForTimeout(1500);
    await page.evaluate(() => { window.__game.duel.suspicion = 100; });
    await until(page, () => window.__game.duel.phase === "hands");
    await page.waitForTimeout(2100);
    const eat = await page.locator(".panel .trick").boundingBox();
    await page.mouse.move(eat.x + eat.width / 2, eat.y + eat.height / 2, { steps: 5 });
    await page.mouse.down();
    await page.waitForTimeout(90);
    await page.mouse.up();
  })();
  return began;
}

if (import.meta.main) await film({
  game: "loaded", movie: "dice", query: QUERY, ready, roll, length: LENGTH, poster: 1.4,
  async still(page, url) {
    await open(page, url);
    await page.evaluate(() => window.__game.view("trick"));
    await page.waitForTimeout(600);
  },
});
