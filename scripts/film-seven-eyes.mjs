// The home page film of Seven Eyes: a girl is caught, a crib goes flying and coffee gets salt, 12 seconds. Never the last case.
// Usage: node scripts/film-seven-eyes.mjs                  (needs ffmpeg) writes site/public/games/eyes.mp4 and eyes.jpg, silent
//        node scripts/record-preview-sound.mjs eyes        then gives it the game's own sound, playing the same scene
//        node scripts/film-seven-eyes.mjs --still          redraws only the picture of the preview, seven-eyes.jpg
import { film } from "./film.mjs";

// for: seconds on screen; at: where the scene is; hand: what the pointer does, and at which second of the cut.
const SHOTS = [
  { for: 6.4, at: ["canelons", { room: "kitchen", t: 7.4, rung: 1, play: true }], hand: [[0.2, "over", "martina"], [0.9, "point", "martina"], [1.5, "show"]] },
  { for: 2.8, at: ["gat", { room: "living", t: 11.2, rung: 0, play: true }], hand: [] },
  { for: 2.6, at: ["junts", { room: "dining", t: 10.4, rung: 0, play: true }], hand: [] },
];
export const QUERY = "?lang=en&panel=0&auto";
const LENGTH = SHOTS.reduce((sum, shot) => sum + shot.for, 0);
const cut = (page, shot) => page.evaluate((at) => window.__game.at(...at), shot.at);

export async function ready(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60_000 });
  // The words of the home page cover the left of the film: here the child, who has the joke, sits on the right.
  await page.addStyleTag({ content: "#kidbox { translate: 850px } #eyebox, #bar { translate: -330px } #views, #act { visibility: hidden }" });
  // Every picture is loaded once before the film, so no cut waits.
  for (const shot of SHOTS) { await cut(page, shot); await page.waitForTimeout(600); }
}

export async function roll(page) {
  await cut(page, SHOTS[0]);
  await page.waitForTimeout(150);
  const began = Date.now();
  (async () => {
    let at = 0;
    for (const [i, shot] of SHOTS.entries()) {
      const until = (second) => page.waitForTimeout(Math.max(0, began + (at + second) * 1000 - Date.now()));
      if (i) { await until(0); await page.mouse.move(640, 700); await cut(page, shot); }
      for (const [second, what, id] of shot.hand) {
        await until(second);
        if (what === "show") { await page.evaluate(() => document.querySelector("#show").click()); continue; }
        const spot = await page.evaluate((who) => {
          const q = window.__game.table.stage.boxes().find((x) => x.id === who), r = document.querySelector("#stage").getBoundingClientRect();
          return [r.x + (q.x + q.w / 2) * r.width, r.y + (q.y + q.h * 0.45) * r.height];
        }, id);
        await page.mouse.move(...spot, { steps: 5 });
        if (what === "point") await page.mouse.click(...spot);
      }
      at += shot.for;
    }
  })();
  return began;
}

if (import.meta.main) await film({
  game: "seven-eyes", movie: "eyes", query: QUERY, ready, roll, length: LENGTH, poster: 4,
  async still(page, url) {
    await page.goto(url);
    await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60_000 });
    await page.waitForTimeout(2500);
  },
});
