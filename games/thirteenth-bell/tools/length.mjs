// How long the whole story is, for a careful player who knows the way, and the most it can be.   node tools/length.mjs
import { PLAYERS, night } from "../dev/measure.mjs";
import { bot } from "../src/sim/bots.js";
import { DISTRICTS, endNight, newRun, rngOf, shareOut } from "../src/sim/run.js";
import { STROKES, createNight, step } from "../src/sim/world.js";
import { distance, HOMES } from "../src/sim/map.js";
import { EVENINGS, linesOf } from "../src/script.js";
import { tune } from "../src/tuning.js";
import { LENGTH } from "../src/film.js";
const READ = 1 / 14, PAUSE = 0.7, SHARE = 25, FADE = 3; // seconds a letter for a calm reader, between lines, to share out the embers, between scenes
const say = (lines) => lines.reduce((s, l) => s + l.en.length * READ + PAUSE, 0) + FADE, rows = [];
for (let seed = 1; seed <= 24; seed++) {
  const run = newRun(seed), t = { nights: 0, scenes: LENGTH, alive: 0, duel: 0 }; let n = 0;
  while (run.night <= 5 && !run.over) { const r = night(run, PLAYERS.careful, seed * 101 + run.night * 7); t.nights += r.time + FADE; n++; if (r.how === "below") r.w.outcome = "home"; endNight(run, r.w); if (r.how === "below") { t.alive = distance({ x: 0, z: -92 }, HOMES.find((h) => h.id === "own").door, 4) / (tune.walk * 0.7) + 15; t.scenes += say(linesOf("alive", run)); } t.scenes += say(linesOf(`day${run.night}`, run)) + SHARE; const gone = shareOut(run, DISTRICTS.filter((d) => !run.districts[d].gone)), line = EVENINGS.find((l) => l.when(run, gone)); if (line) t.scenes += say([line]); }
  if (run.over || n < 5) continue;
  const w = createNight(run, "tower", rngOf(seed)), b = bot(PLAYERS.careful, rngOf(seed + 1)); w.seed = seed; let tries = 1; for (let i = 0; i < 60 * 240 && !w.outcome; i++) step(w, b(w, 1 / 60), 1 / 60); t.duel = w.time * (w.outcome === "won" ? tries : 2);
  t.scenes += say(linesOf("tower", run)) + say(linesOf("knees", run)) + say(linesOf("endBreak", run)) + 15; rows.push(t);
}
const mean = (k) => rows.reduce((s, r) => s + r[k], 0) / rows.length / 60, all = ["nights", "scenes", "alive", "duel"].map((k) => [k, mean(k)]), most = (STROKES * tune.strokeSeconds * 5) / 60;
console.log(Object.fromEntries(all.map(([k, v]) => [k, `${v.toFixed(1)} min`])), `whole: ${all.reduce((s, [, v]) => s + v, 0).toFixed(1)} min`, `| using every second of every night: ${(all.reduce((s, [k, v]) => s + (k === "nights" ? 0 : v), 0) + most).toFixed(1)} min`, `(${rows.length} careful games)`);
