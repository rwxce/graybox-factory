// The home page film of Seven Days Owed: a fight, a weapon's great form and a great monster, 11 seconds.
// Usage: node scripts/film-seven-days-owed.mjs                  (needs ffmpeg) writes site/public/games/pact.mp4 and pact.jpg, silent
//        node scripts/record-preview-sound.mjs pact             then gives it the game's own sound, playing the same scene
//        node scripts/film-seven-days-owed.mjs --still          redraws only the picture of the preview, seven-days-owed.jpg
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { quiet } from "../skills/make-game/template/dev/quiet.mjs";
import { createServer } from "vite";
import { scratch } from "../skills/make-game/template/dev/scratch.mjs";

// The cuts, in seconds. To change the film, change these and nothing else: the sound script plays the same list.
const SHOTS = [
  { for: 3.6, cls: "mage", weapon: "stormorb", forge: 2, place: "wilds", day: 2, near: 100 },
  { for: 3.4, cls: "warrior", weapon: "hammer", forge: 3, great: true, place: "wilds", day: 3, near: 80 },
  { for: 4, cls: "archer", weapon: "longbow", forge: 3, great: true, place: "lair:stag", day: 7, near: 130 },
];
export const LENGTH = SHOTS.reduce((sum, shot) => sum + shot.for, 0);

export async function ready(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
}

// Plays the film in the page. Resolves to when (Date.now) it began; the page goes on by itself.
export const roll = async (page) => {
  await page.addStyleTag({ content: ".banner, .screen { display: none !important }" }); // no "Map 4" over the cuts, and no menu
  return page.evaluate(async (shots) => {
  const g = window.__game;
  function cut(shot) {
    g.start(shot.cls, 7);
    g.go(shot.place, shot.day);
    const w = g.world, h = w.hero;
    h.weapons = [{ id: shot.weapon, forge: shot.forge, traits: [], great: !!shot.great }];
    h.slot = 0;
    h.maxHp = h.hp = 400;
    h.fuel = h.maxFuel;
    // Step in right beside the first monsters, on open ground, so the cut opens on the fight.
    const foes = w.foes.filter((f) => f.team === "foe");
    const first = foes.reduce((a, b) => (Math.hypot(a.x - h.x, a.y - h.y) < Math.hypot(b.x - h.x, b.y - h.y) ? a : b));
    const wall = (x, y) => w.level.solid[Math.floor(y / 16) * w.level.w + Math.floor(x / 16)] > 0
      || w.level.props.some((p) => p.solid && Math.hypot(p.x - x, p.y - y) < p.solid + 10);
    for (let i = 0; i < 16; i++) {
      const a = Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
      const x = first.x + Math.cos(a) * shot.near, y = first.y + Math.sin(a) * shot.near;
      if ([[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].some(([dx, dy]) => wall(x + dx, y + dy))) continue;
      h.x = x; h.y = y;
      break;
    }
    for (const f of foes) if (Math.hypot(f.x - h.x, f.y - h.y) < 200) f.awake = true;
    w.events.length = 0; // no dawn flash over the cut
    g.autopilot(true);
  }
  // The film starts on the fight: the menu is gone from the picture before the clock starts.
  cut(shots[0]);
  await new Promise((done) => setTimeout(done, 600));
  const began = performance.now();
  let next = 1, at = shots[0].for;
  const tick = () => {
    if (next < shots.length && performance.now() - began >= at * 1000) { cut(shots[next]); at += shots[next].for; next++; }
    if (next < shots.length) requestAnimationFrame(tick);
  };
  tick();
  return Date.now();
}, SHOTS);
};

if (import.meta.main) {
  const root = join(import.meta.dirname, ".."), out = join(root, "site/public/games");
  const ffmpeg = (...args) => execFileSync("ffmpeg", ["-y", "-v", "error", ...args]);
  const server = await createServer({ root: join(root, "games/seven-days-owed"), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, watch: null } });
  await server.listen();
  const browser = await quiet(chromium).launch({ args: process.platform === "darwin" ? ["--use-angle=metal"] : ["--enable-unsafe-swiftshader"] });
  const work = scratch("film-seven-days-owed");
  try {
    const page = await browser.newPage({ locale: "en-GB", viewport: { width: 1440, height: 810 } });
    page.on("pageerror", (e) => { throw e; });
    await ready(page, server.resolvedUrls.local[0] + "?panel=0");
    if (process.argv.includes("--still")) {
      await page.evaluate(() => window.__game.view("boss"));
      await page.waitForTimeout(800);
      await page.addStyleTag({ content: "#ui { display: none }" });
      const png = join(work, "still.png");
      await page.screenshot({ path: png });
      ffmpeg("-i", png, "-vf", "crop=1296:810,scale=1040:650:flags=lanczos", "-q:v", "3", join(out, "seven-days-owed.jpg"));
    } else {
      // Chrome's own frames with their times, not Playwright's video: its low bit rate smears pixel art.
      const frames = [];
      const cdp = await page.context().newCDPSession(page);
      cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
        cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
        const file = join(work, `${String(frames.length).padStart(5, "0")}.jpg`);
        writeFileSync(file, Buffer.from(data, "base64"));
        frames.push({ file, at: metadata.timestamp });
      });
      await cdp.send("Page.startScreencast", { format: "jpeg", quality: 95, everyNthFrame: 1 });
      await page.waitForTimeout(300);
      const from = (await roll(page)) / 1000;
      await page.waitForTimeout(LENGTH * 1000 + 300);
      await cdp.send("Page.stopScreencast");
      const first = Math.max(0, frames.findLastIndex((f) => f.at <= from));
      const used = frames.slice(first).filter((f) => f.at < from + LENGTH);
      const list = used.map((f, i) => `file '${f.file}'\nduration ${((used[i + 1]?.at ?? from + LENGTH) - Math.max(f.at, from)).toFixed(4)}`).join("\n");
      writeFileSync(join(work, "list.txt"), `${list}\nfile '${used.at(-1).file}'\n`);
      const film = join(out, "pact.mp4");
      ffmpeg("-f", "concat", "-safe", "0", "-i", join(work, "list.txt"), "-t", String(LENGTH), "-an", "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709", "-r", "24", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "34", "-preset", "slow", "-movflags", "+faststart", film);
      // The poster is a moment of the fight: the first frame says little.
      ffmpeg("-ss", String(SHOTS[0].for + 1.5), "-i", film, "-frames:v", "1", "-q:v", "4", join(out, "pact.jpg"));
      console.log(`pact.mp4: ${LENGTH.toFixed(1)} s from ${used.length} frames`);
    }
  } finally {
    await browser.close();
    await server.close();
  }
}
