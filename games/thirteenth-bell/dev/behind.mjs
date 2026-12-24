// Blows from out of the picture: how long before each one the screen says so.   node dev/behind.mjs [--lives 40]
// Players made of code who only know of whoever is in the picture, or of whom the words have been pointing at for a moment, play every night twice:
// with the picture of a computer and with that of an upright phone. For each blow that can reach her, of somebody who was out of it when he raised the sword or when it fell:
//   sign   seconds without a break, up to the blow, in which she saw him or the words pointed at him      short   blows with less than 1.5 of them
//   back   wounds a night from out of the picture                                                       hurt    wounds a night, all of them
import { spawn } from "node:child_process";
import * as world from "../src/sim/world.js";
import { bot } from "../src/sim/bots.js";
import { sees } from "../src/sim/map.js";
import { createRunAt } from "./runs.mjs";
const { createNight, exposed, hunting, step, yawTo } = world, DT = 1 / 60, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const PLAYERS = [{ reads: 0.85, slip: 0.12, dither: 4, greed: 4, margin: 30 }, { reads: 0.7, slip: 0.18, dither: 6, greed: 5, margin: 4, covers: false }, { reads: 0.8, slip: 0.12, dither: 5, greed: 4, margin: 40, covers: false }];
const SCREENS = { computer: 0.65, upright: 0.335 }, NOTICE = 0.45; // fixed: half of what each camera takes in, in radians; and what it takes to read a word and begin to turn
const args = process.argv.slice(2), LIVES = Number(args[args.indexOf("--lives") + 1] || 40) || 40;
/** Whom the words point at. The game says it itself; the build before it did not, and this is what its words did. */
const told = world.behind ? (w) => world.behind(w) : (w) => {
  const p = w.player, inOld = (f) => Math.abs(turn(yawTo(p, f) - p.yaw)) < 0.7; if (w.can?.kind === "full" || (w.can?.kind === "spare" && !w.foes.some((q) => hunting(q) && far(p, q) < 5))) return null;
  const f = w.foes.find((q) => hunting(q) && far(p, q) < 4.5 && w.turnOf === q.id && sees(q, p, w.night)) ?? w.foes.find((q) => exposed(q) && far(p, q) < 3.2 && sees(q, p, w.night));
  if (f?.state === "wind" && !inOld(f)) return f; if (["rope", "take"].includes(w.can?.kind) && !w.foes.some((q) => hunting(q) && q.state === "wind")) return null; if (f) return null;
  return [w.foes.find((q) => w.turnOf === q.id), ...w.foes].find((q) => q && hunting(q) && !inOld(q) && far(p, q) < 9 && (q.state === "wind" || sees(q, p, w.night))) ?? null;
};
function play(night, screen, seed, player) {
  const half = SCREENS[screen], { run, rnd } = createRunAt(night, seed), w = createNight(run, night, rnd); w.seed = seed; if (night > 1) w.lesson = { guard: 2, dodge: 1, tries: 5 }; w.player.eye = half;
  const inside = (f) => Math.abs(turn(yawTo(w.player, f) - w.player.yaw)) < half && sees(w.player, f, night), sign = new Map(), known = new Map(), blows = []; let hurt = 0, back = 0;
  const decide = bot({ ...player, sees: (_, f) => (known.get(f.id) ?? 0) > 0 }, rnd);
  for (let i = 0; i < 60 * 300 && !w.outcome; i++) {
    step(w, decide(w, DT), DT); const says = told(w)?.id;
    for (const f of w.foes) {
      const seen = inside(f), s = sign.get(f.id) ?? { from: 0, last: -9, word: 0 }; if (seen || says === f.id) { if (w.time - s.last > 0.3) s.from = w.time; s.last = w.time; } s.word = says === f.id ? s.word + DT : 0; sign.set(f.id, s);
      known.set(f.id, seen || s.word > NOTICE ? 1 : Math.max(0, (known.get(f.id) ?? 0) - DT)); // one just seen is remembered for a second
      if (f.state === "wind" && f.was !== "wind") f.out = !seen; if (f.state === "blow" && f.was === "wind" && (f.out || !seen) && sees(f, w.player, night) && far(w.player, f) < 3.2) blows.push({ sign: w.time - s.last > 0.3 ? 0 : w.time - s.from, at: +w.time.toFixed(1), id: f.id, combo: f.combo, others: w.foes.filter((q) => q !== f && hunting(q) && far(w.player, q) < 6).length, busy: w.can?.kind ?? "" }); f.was = f.state; }
    for (const e of w.events) if (e.name === "wound") { hurt++; if (Math.abs(w.hurtFrom) > half) back++; }
  }
  return { blows, hurt, back };
}
if (args[0] === "--one") { const [, screen, night] = args; process.stdout.write(JSON.stringify(Array.from({ length: LIVES }, (_, i) => PLAYERS.map((q) => play(Number(night), screen, i * 31 + 5, q))).flat())); } else {
  const one = (screen, n) => new Promise((ok, no) => { let out = ""; const c = spawn(process.execPath, [import.meta.filename, "--one", screen, n, "--lives", LIVES], { stdio: ["ignore", "pipe", "inherit"] }); c.stdout.on("data", (d) => (out += d)); c.on("close", (e) => (e ? no(new Error(`${screen} ${n}`)) : ok(JSON.parse(out)))); });
  for (const screen of Object.keys(SCREENS)) for (const [n, all] of (await Promise.all([2, 3, 4, 5].map(async (n) => [n, await one(screen, n)])))) {
    const b = all.flatMap((q) => q.blows), s = b.map((q) => q.sign).sort((x, y) => x - y), at = (k) => (s.length ? s[Math.floor((s.length - 1) * k)].toFixed(2) : "-"), per = (k) => (all.reduce((x, q) => x + q[k], 0) / all.length).toFixed(2);
    console.log(JSON.stringify({ screen, night: n, blows: b.length, short: s.filter((x) => x < 1.5).length, sign: { least: at(0), tenth: at(0.1), half: at(0.5) }, withAnother: b.filter((q) => q.others).length, atWork: b.filter((q) => q.busy).length, back: per("back"), hurt: per("hurt") }));
    if (args.includes("--list")) for (const q of b.filter((x) => x.sign < 1.5).slice(0, 12)) console.log("   ", JSON.stringify(q));
  }
}
