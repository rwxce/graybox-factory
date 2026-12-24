// Does a full lantern still frighten, now that a fall goes back to the last ember? The same hands ask for 1 to 5 embers, night by night,
// from the same city.   node tools/fear.mjs [lives]
import { night } from "../dev/measure.mjs";
import { newRun } from "../src/sim/run.js";
const LIVES = Number(process.argv[2] ?? 40), mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
console.log("embers wanted | falls in 100 nights | wounds | fights | seconds given back by a fall | embers brought home");
for (const greed of [1, 2, 3, 4, 5]) {
  const all = [2, 3, 5].flatMap((n) => Array.from({ length: LIVES }, (_, i) => { const run = newRun(i + 1); run.night = n; run.lesson = { guard: 2, dodge: 1, tries: 0 }; return night(run, { reads: 0.6, slip: 0.2, dither: 5, greed, margin: 30, covers: false, spares: true }, i * 31 + n); }));
  console.log(`${greed} | ${(100 * mean(all.map((n) => n.falls))).toFixed(0)} | ${mean(all.map((n) => n.wounds)).toFixed(1)} | ${mean(all.map((n) => n.fights)).toFixed(1)} | ${mean(all.filter((n) => n.falls).map((n) => n.lost / n.falls)).toFixed(0)} | ${mean(all.map((n) => (["home", "rope"].includes(n.how) ? n.embers : 1))).toFixed(1)}`);
}
