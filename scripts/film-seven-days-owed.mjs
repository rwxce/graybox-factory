// The home page film of Seven Days Owed: a killing blow, a road with a rule of its own and a great monster, 11 seconds.
// Usage: node scripts/film-seven-days-owed.mjs                  (needs ffmpeg) writes site/public/games/pact.mp4, with its sound, and pact.jpg
//        node scripts/film-seven-days-owed.mjs --still          redraws only the picture of the preview, seven-days-owed.jpg
// The game runs on a clock of our own, frame by frame, so nothing depends on how busy this computer is. Its sound is
// drawn offline by the game's own desk from what happened in those frames: it reaches the file and never the speakers.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { quiet } from "../skills/make-game/template/dev/quiet.mjs";
import { createServer } from "vite";
import { scratch } from "../skills/make-game/template/dev/scratch.mjs";

// The cuts. To change the film, change these and nothing else. for: seconds in the film. skip: seconds played before the cut opens.
// fight: a scene of src/stage.ts, scene@weapon. road: [road, place], walked to by the scripted player. place: a lair, on that day.
export const SHOTS = [
  { for: 3.2, fight: "row@hammer", skip: 0.5 },
  { for: 4.2, road: [3, 3], cls: "mage", seed: 7, skip: 5.2 }, // the tide: it goes red, and drowns whoever is off the islands
  { for: 3.6, place: "lair:stag", day: 7, cls: "archer", weapon: "longbow", near: 130, skip: 0.6 },
];
const POSTER = 5; // seconds
const FPS = 24, TICKS = 3; // the game moves this many times for each picture, 72 a second

/** Before the game loads: time only passes when __tick says so, for the game and for the animations of its menus. */
function ownClock() {
  let now = 0, todo = [], seed = 12345;
  performance.now = () => now;
  window.requestAnimationFrame = (f) => todo.push(f);
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // looks only: every recording is the same
  window.__tick = (ms) => {
    now += ms;
    const due = todo; todo = [];
    for (const f of due) f(now);
    for (const a of document.getAnimations()) {
      if (a.playState === "running") a.pause();
      const at = (a.currentTime ?? 0) + ms;
      if (at >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = at;
    }
  };
}

export async function open(browser, url) {
  const page = await browser.newPage({ locale: "en-GB", viewport: { width: 1440, height: 810 } });
  page.on("pageerror", (e) => { throw e; });
  await page.addInitScript(ownClock);
  await page.goto(url);
  await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle"); // its pictures are in
  await page.addStyleTag({ content: ".banner, .screen, .note, .prompt { display: none !important }" }); // no "Map 4" over the cuts, no menu, no list of keys and no "Monsters remain"
  await page.evaluate(() => { window.__tick(16); window.__game.hit.scene("one"); }); // from here on the game writes down what happens
  return page;
}

/** Puts the page at the start of a cut. */
export const cut = (page, shot) => page.evaluate(({ shot, ms }) => {
  const g = window.__game;
  if (shot.fight) g.hit.scene(shot.fight);
  else if (shot.road) {
    history.replaceState(null, "", `?panel=0&road=${shot.road[0]}&place=${shot.road[1]}`);
    g.jump(shot.cls, shot.seed);
  } else {
    g.start(shot.cls, shot.seed ?? 7);
    g.go(shot.place, shot.day);
    const w = g.world, h = w.hero;
    h.weapons = [{ id: shot.weapon, forge: 3, traits: [], great: true }];
    h.slot = 0;
    h.maxHp = h.hp = 400;
    h.fuel = h.maxFuel;
    // Step in right beside the great monster, on open ground, so the cut opens on the fight.
    const boss = w.foes.find((f) => f.boss);
    const wall = (x, y) => w.level.solid[Math.floor(y / 16) * w.level.w + Math.floor(x / 16)] > 0
      || w.level.props.some((p) => p.solid && Math.hypot(p.x - x, p.y - y) < p.solid + 10);
    for (let i = 0; i < 16; i++) {
      const a = Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
      const x = boss.x + Math.cos(a) * shot.near, y = boss.y + Math.sin(a) * shot.near;
      if ([[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].some(([dx, dy]) => wall(x + dx, y + dy))) continue;
      h.x = x; h.y = y;
      break;
    }
    boss.awake = true;
    w.events.length = 0; // no dawn flash over the cut
  }
  g.autopilot(true);
  // The map and whoever speaks at dawn are answered at once.
  for (let i = 0; i < 400 && g.world.choice; i++) { g.setInput({ choose: g.world.choice.options.findIndex((o) => !o.off) }); window.__tick(ms); }
  for (let t = 0; t < shot.skip * 1000; t += ms) window.__tick(ms);
  g.hit.events.length = 0;
}, { shot, ms: 1000 / FPS / TICKS });

/** One picture further. Gives back what happened, for the sound. */
export const next = (page) => page.evaluate(({ ms, ticks }) => {
  const g = window.__game, out = [];
  for (let i = 0; i < ticks; i++) { window.__tick(ms); for (const e of g.hit.events.splice(0)) out.push({ ...e, tick: i }); }
  return out;
}, { ms: 1000 / FPS / TICKS, ticks: TICKS });

/** The sound of one cut, as a WAV: the game's own desk, drawn without speakers. */
const sound = (page, cues, seconds) => page.evaluate(async ({ cues, seconds }) => {
  const { render } = await import("/src/audio/offline.ts"), w = window.__game.world, h = w.hero, boss = w.mode === "lair";
  const scene = { weapon: h.weapons[h.slot].id, cls: h.cls, biome: w.level.biome };
  const [l, r] = await render({
    seconds, biome: w.level.biome, mood: { mode: boss ? "boss" : "battle", day: w.day, rage: false, dusk: boss },
    cues: cues.map(({ at, dx, foe, ...e }) => ({ at, type: e.type, dx, scene: { ...scene, foe }, e: { kind: e.kind, n: e.n, tier: e.tier, way: e.way } })),
  });
  const out = new DataView(new ArrayBuffer(44 + l.length * 4)), text = (at, t) => [...t].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); out.setUint32(4, out.byteLength - 8, true); text(8, "WAVEfmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
  out.setUint32(24, 48000, true); out.setUint32(28, 192000, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); text(36, "data"); out.setUint32(40, l.length * 4, true);
  for (let i = 0; i < l.length; i++) for (const [k, c] of [l, r].entries()) out.setInt16(44 + i * 4 + k * 2, Math.max(-1, Math.min(1, c[i])) * 32767, true);
  const bytes = new Uint8Array(out.buffer); let all = "";
  for (let i = 0; i < bytes.length; i += 0x8000) all += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(all);
}, { cues, seconds });

if (import.meta.main) {
  const root = join(import.meta.dirname, ".."), out = join(root, "site/public/games");
  const ffmpeg = (...args) => execFileSync("ffmpeg", ["-y", "-v", "error", ...args]);
  const server = await createServer({ root: join(root, "games/seven-days-owed"), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, watch: null } });
  await server.listen();
  const browser = await quiet(chromium).launch({ args: process.platform === "darwin" ? ["--use-angle=metal"] : ["--enable-unsafe-swiftshader"] });
  const work = scratch("film-seven-days-owed");
  try {
    const page = await open(browser, server.resolvedUrls.local[0] + "?panel=0");
    if (process.argv.includes("--still")) {
      await page.evaluate(() => { window.__game.view("boss"); for (let i = 0; i < 48; i++) window.__tick(1000 / 60); });
      await page.addStyleTag({ content: "#ui { display: none }" });
      const png = join(work, "still.png");
      await page.screenshot({ path: png });
      ffmpeg("-i", png, "-vf", "crop=1296:810,scale=1040:650:flags=lanczos", "-q:v", "3", join(out, "seven-days-owed.jpg"));
    } else {
      const TAIL = 0.3; // seconds the sound of a cut goes on under the next one
      let n = 0;
      const tracks = [];
      for (const [i, shot] of SHOTS.entries()) {
        await cut(page, shot);
        const cues = [], from = n / FPS;
        for (let k = 0; k < Math.round(shot.for * FPS); k++, n++) {
          for (const { tick, ...e } of await next(page)) cues.push({ ...e, at: 0.004 + (k + tick / TICKS) / FPS });
          await page.screenshot({ path: join(work, `${String(n).padStart(5, "0")}.png`) });
          if (await page.evaluate(() => !!window.__game.world.choice)) throw new Error(`cut ${i + 1}: a menu opens at ${(k / FPS).toFixed(1)} s`);
        }
        const file = join(work, `${i}.wav`);
        writeFileSync(file, Buffer.from(await sound(page, cues, Math.ceil(shot.for + TAIL)), "base64"));
        tracks.push({ file, from, for: shot.for });
      }
      const length = n / FPS, film = join(out, "pact.mp4");
      const lined = tracks.map((t, i) => `[${i + 1}:a]atrim=duration=${t.for + TAIL},afade=t=in:d=0.02,afade=t=out:st=${t.for}:d=${TAIL},adelay=${Math.round(t.from * 1000)}:all=1[s${i}]`);
      ffmpeg("-framerate", String(FPS), "-i", join(work, "%05d.png"), ...tracks.flatMap((t) => ["-i", t.file]),
        "-filter_complex", `[0:v]scale=out_range=tv:out_color_matrix=bt709[v];${lined.join(";")};${tracks.map((_, i) => `[s${i}]`).join("")}amix=inputs=${tracks.length}:normalize=0,atrim=duration=${length},afade=t=in:d=0.1,afade=t=out:st=${length - 0.4}:d=0.4[a]`,
        "-map", "[v]", "-map", "[a]", "-t", String(length), "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "36", "-preset", "slow", "-c:a", "aac", "-b:a", "96k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", film);
      // The poster is a moment of the fight: the first frame says little.
      ffmpeg("-ss", String(POSTER), "-i", film, "-frames:v", "1", "-q:v", "4", join(out, "pact.jpg"));
      console.log(`pact.mp4: ${length.toFixed(1)} s, ${n} frames`);
    }
  } finally {
    await browser.close();
    await server.close();
  }
}
