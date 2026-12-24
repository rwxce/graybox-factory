// The home page film of The Thirteenth Bell: down the sunken street, a blow guarded on the white star, an ember taken, the water rising; 11 seconds.
// Usage: node scripts/film-thirteenth-bell.mjs                          (needs ffmpeg) writes site/public/games/thirteenth-bell-film.mp4 and .jpg, silent
//        node scripts/record-preview-sound.mjs thirteenth-bell-film     then gives it the game's own sound, playing the same scene
//        node scripts/film-thirteenth-bell.mjs --still                  redraws only the picture of the preview, thirteenth-bell.jpg
// No spoilers: only night 2, never the Captain, the living city or an ending.
import { film } from "./film.mjs";

export const QUERY = "?panel=0&quality=2";
const LENGTH = 11;
const until = (page, what) => page.waitForFunction(what, null, { timeout: 60_000 });

async function open(page, url) {
  await page.addInitScript(() => localStorage.setItem("thirteenth-bell.settings", JSON.stringify({ lang: "en" })));
  await page.goto(url);
  await until(page, () => window.__game?.state.ready);
}

// Four moments of one night. Each sets the night as it would be by then; from there the game plays, with the hands scripted.
function scenes() {
  const g = window.__game, SOUTH = Math.PI, STILL = { mx: 0, mz: 0, pitch: 0, run: false, strike: false, guard: false, dodge: false, hand: false, lamp: false };
  const cut = (stroke, into, embers, at, foe) => {
    const w = g.world, p = w.player;
    Object.assign(w, { time: g.tune.strokeSeconds * (stroke - 1) + into, stroke, embers, wounds: 0, breath: 100, calm: 0, turnOf: null, wait: 0, seen: false, can: null });
    Object.assign(w.lamp, { on: true, lit: true, struck: true, full: false, t: 9 }); // every night begins with it down
    w.hand.kind = null; w.hand.t = 0; w.swing.t = 9; w.guard.since = w.guard.down = 9;
    Object.assign(p, { vx: 0, vz: 0, pitch: 0 }, at);
    w.foes.splice(0, 9, ...(foe ? [{ ...structuredClone(guard), yaw: Math.atan2(foe.x - at.x, foe.z - at.z), notice: 1, goal: { x: at.x, z: at.z }, ...foe }] : []));
    g.setInput({ ...STILL, yaw: at.yaw });
    g.viewer.enter(w);
    // The lessons, "Night 2" and "Saved" would jump from one moment to the next: only what is hers stays, the sash and the held hand.
    for (const id of ["line", "hint", "kept"]) document.getElementById(id).style.visibility = "hidden";
  };
  const guard = structuredClone(g.world.foes[0]);
  const strokeSeconds = g.tune.strokeSeconds;
  const list = [
    // The street: the third stroke rings as it starts.
    { until: 2.5, start: () => cut(2, strokeSeconds - 0.15, 1, { x: 0.5, z: -52, yaw: SOUTH }), play: (t) => g.setInput({ mz: 1, yaw: SOUTH + 0.16 * Math.sin(t * 1.3) }) },
    // A guard: the white star, the guard on time, the cut in the opening.
    { until: 5.7, start: () => cut(6, 4, 3, { x: 0.3, z: -30, yaw: SOUTH }, { x: 0.2, z: -27.6, need: 1, state: "wind", kind: "light", t: 0.3, length: 1.25 }),
      play() {
        const f = g.world.foes[0], left = f.length - f.t;
        g.setInput({ guard: (f.state === "wind" && left < 0.25) || f.state === "blow", strike: f.state === "open" && f.t > 0.4 });
      } },
    // An ember: her hand has been at the fire for a while.
    { until: 8, start: () => { const w = g.world; if (!w.tales.includes("cradle")) w.tales.push("cradle"); w.homes.cradle = { ...w.homes.cradle, state: "lit", left: 1 }; cut(8, 4, 3, { x: -6.6, z: -31, yaw: Math.PI / 2, pitch: -0.05 }); w.hand.kept = { kind: "take", id: "cradle", t: 1.6 }; },
      play: () => g.setInput({ hand: g.world.homes.cradle.left > 0, pitch: -0.05 }) },
    // The water at the waist: the thirteenth stroke rings, the lantern is full, and somebody is in the way.
    { until: 99, start: () => cut(12, strokeSeconds - 0.7, 5, { x: 0.6, z: -36, yaw: SOUTH }, { x: 0.3, z: -25, state: "come", t: 0 }), play: (t) => g.setInput({ mz: 1, yaw: SOUTH + 0.05 * Math.sin(t * 2), pitch: -0.06 }) },
  ];
  let at = -1, began = 0, from = 0, running = false;
  const go = (i) => { at = i; from = performance.now(); list[i].start(); };
  const tick = () => {
    if (!running) return;
    const now = performance.now();
    if ((now - began) / 1000 >= list[at].until) go(at + 1);
    list[at].play((now - from) / 1000);
    requestAnimationFrame(tick);
  };
  window.__film = {
    many: list.length,
    /** Holds one on screen, so that all it draws is ready before the film. */
    show(i) { g.world.frozen = false; go(i); },
    hold(i) { go(i); g.world.frozen = true; },
    roll() { g.world.frozen = false; running = true; began = performance.now(); go(0); tick(); return Date.now(); },
  };
}

export async function ready(page, url) {
  await open(page, url);
  await page.evaluate(() => window.__game.start(2, { bare: true, seed: 7 }));
  await until(page, () => window.__game.state.screen === "play" && window.__game.world);
  await page.evaluate(scenes);
  for (let i = 0; i < 4; i++) { await page.evaluate((n) => window.__film.show(n), i); await page.waitForTimeout(700); }
  await page.evaluate(() => window.__film.hold(0));
  await page.waitForTimeout(1500);
}

export const roll = (page) => page.evaluate(() => window.__film.roll());

if (import.meta.main) await film({
  game: "thirteenth-bell", movie: "thirteenth-bell-film", query: QUERY, ready, roll, length: LENGTH, poster: 3.1,
  async still(page, url) {
    await open(page, url);
    await page.evaluate(() => window.__game.view("street"));
    await page.waitForTimeout(600);
  },
});
