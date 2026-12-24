// Plays the whole story many times without a browser and prints its numbers as one line of JSON, for dev/tune.mjs.
//   node dev/measure.mjs            the numbers of the goal        node dev/measure.mjs --table     everything, night by night
// The players (src/sim/bots.js) read blows as people do, with a slow hand and mistakes:
//   careful   goes home in time with what it safely can     greedy    always one more, and leaves late
//   greedyFalls counts from night 2, when somebody first hunts; greedyFallsAll counts night 1 too, where nobody can fall.
//   skilled   reads almost every blow and wants a full lantern: skilledChooses is in how many mornings from the second it has fewer embers than districts
//   mole      as good as careful, and never lights the lantern: it must not pay more than lighting it
//   timid     two embers and home                            without   as good as careful, but never lowers the lantern, never guards
import { spawn } from "node:child_process";
import { bot } from "../src/sim/bots.js";
import { DISTRICTS, NIGHTS, endNight, litDistricts, newRun, rngOf, shareOut } from "../src/sim/run.js";
import { back, keep } from "../src/sim/points.js";
import { createNight, hunting, step } from "../src/sim/world.js";
const DT = 1 / 60, LIVES = Number(process.env.LIVES ?? 40);
export const PLAYERS = {
  skilled: { reads: 0.96, slip: 0.07, dither: 3, greed: 5, margin: 40, covers: true, spares: true },
  careful: { reads: 0.76, slip: 0.16, dither: 5, greed: 4, margin: 60, covers: true, spares: true },
  greedy: { reads: 0.66, slip: 0.19, dither: 6, greed: 5, margin: 4, covers: false, spares: false },
  clumsy: { reads: 0.3, slip: 0.25, dither: 8, greed: 4, margin: 6, covers: false, spares: true },
  timid: { reads: 0.7, slip: 0.17, dither: 5, greed: 2, margin: 90, covers: true, spares: true },
  mole: { reads: 0.76, slip: 0.16, dither: 5, greed: 4, margin: 60, dark: true, spares: true },
  without: { reads: 0, slip: 0.16, dither: 5, greed: 4, margin: 60, covers: false, spares: true },
};
const GOES = 4; // a person who falls four times in one night lets it go
/** One night as it is played: after a fall she goes back to the last point, or to the steps the second time from the same one. */
export function night(run, player, seed) {
  const rnd = rngOf(seed); let w = createNight(run, run.night, rnd), decide = bot(player, rnd), quiet = 0, longest = 0, marks = 0, fights = 0, hadSeen = false, falls = 0, lost = 0, stuckAt = 0, played = 0; w.seed = seed;
  const points = [], held = Array.from({ length: 6 }, () => ({ seconds: 0, falls: 0 }));
  const DECISIONS = new Set(["take", "noticed", "parry", "wound", "slip", "finish", "spare", "lampUp", "lampDown", "tale", "strokeLate", "give", "break", "stirs", "surfaces"]);
  for (;;) {
    for (let i = 0; i < 60 * 420 && !w.outcome; i++) { const n = w.embers; step(w, decide(w, DT), DT); played += DT; held[n].seconds += DT; if (["sea", "fallen"].includes(w.outcome)) held[n].falls++; if (keep(points, w)) stuckAt = 0; quiet += DT; if (w.events.some((e) => DECISIONS.has(e.name))) { longest = Math.max(longest, quiet); quiet = 0; marks++; } if (w.seen && !hadSeen) fights++; hadSeen = w.seen; }
    if (!["sea", "fallen"].includes(w.outcome) || ++falls >= GOES) break;
    if (stuckAt++ > 0) points.length = 1; const from = points.at(-1); lost += w.time - from.time; w = back(from, w); w.seed = seed; decide = bot(player, rngOf(seed * 13 + falls)); quiet = 0; hadSeen = false;
  }
  return { how: w.outcome ?? "stuck", embers: w.embers, time: played, falls, lost, held, wounds: w.wounds, longest: Math.max(longest, quiet), every: w.time / Math.max(1, marks), fights, spared: w.spared, finished: w.finished, w };
}
export function life(player, seed) {
  const run = newRun(seed), nights = [];
  while (run.night <= NIGHTS && !run.over) {
    const r = night(run, player, seed * 101 + run.night * 7); if (r.how === "below") r.w.outcome = "home"; endNight(run, r.w); if (r.how === "below") run.last = "below";
    const before = run.carried, short = before < DISTRICTS.filter((d) => !run.districts[d].gone).length; shareOut(run, DISTRICTS.filter((d) => !run.districts[d].gone).sort((a, b) => run.districts[b].dark - run.districts[a].dark)); nights.push({ ...r, w: undefined, lit: litDistricts(run), brought: before, short });
  }
  return { run, nights };
}
if (process.argv[1] === import.meta.filename) {
  // Each player in two processes of its own: the same games, in a quarter of the time.
  if (process.argv[2] === "--one") { const [, , , k, part] = process.argv; process.stdout.write(JSON.stringify(Array.from({ length: LIVES }, (_, i) => i + 1).filter((i) => i % 2 === Number(part)).map((i) => life(PLAYERS[k], i)))); } else await table(); }
/** Falls for each minute spent below with so many embers: does a full lantern still frighten? */
function fear(nights) { const per = (from, to) => { let s = 0, f = 0; for (const n of nights) for (let k = from; k <= to; k++) { s += n.held[k].seconds; f += n.held[k].falls; } return +(f / (s / 60)).toFixed(2); }; return { fallsAMinute: { "0-1": per(0, 1), "2-3": per(2, 3), 4: per(4, 4), 5: per(5, 5) } }; }
async function table() {
  const one = (k, part) => new Promise((ok, no) => { let out = ""; const c = spawn(process.execPath, [import.meta.filename, "--one", k, part], { stdio: ["ignore", "pipe", "inherit"] }); c.stdout.on("data", (d) => (out += d)); c.on("close", (e) => (e ? no(new Error(`${k} failed`)) : ok(JSON.parse(out)))); });
  const all = Object.fromEntries(await Promise.all(Object.keys(PLAYERS).map(async (k) => [k, (await Promise.all([one(k, 0), one(k, 1)])).flat()]))), mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length), nights = (k) => all[k].flatMap((l) => l.nights), safe = (n) => ["home", "rope", "below"].includes(n.how), falls = (k) => 100 * mean(nights(k).map((n) => (n.falls ? 1 : 0))), lit = (k) => mean(all[k].map((l) => (l.run.over ? 0 : litDistricts(l.run))));
  if (process.argv.includes("--table")) for (const k of Object.keys(PLAYERS)) {
    console.log(`\n${k}: ${lit(k).toFixed(2)} districts lit at the end, falls ${falls(k).toFixed(0)}% of nights, over early ${all[k].filter((l) => l.run.over).length}/${LIVES}`);
    for (let n = 0; n < NIGHTS; n++) { const q = all[k].map((l) => l.nights[n]).filter(Boolean); if (!q.length) continue; const how = {}; for (const x of q) how[x.how] = (how[x.how] ?? 0) + 1; console.log(`  night ${n + 1}: brought ${mean(q.map((x) => x.brought)).toFixed(1)}  lit ${mean(q.map((x) => x.lit)).toFixed(1)}  ${mean(q.map((x) => x.time)).toFixed(0)} s  wounds ${mean(q.map((x) => x.wounds)).toFixed(1)}  fights ${mean(q.map((x) => x.fights)).toFixed(1)}  spared ${mean(q.map((x) => x.spared)).toFixed(1)}  longest quiet ${Math.max(...q.map((x) => x.longest)).toFixed(0)} s, every ${mean(q.map((x) => x.every)).toFixed(1)} s  ${JSON.stringify(how)}`); }
  }
  console.log(JSON.stringify({ greedyFalls: +(100 * mean(all.greedy.flatMap((l) => l.nights.slice(1)).map((n) => (n.falls ? 1 : 0)))).toFixed(1), greedyFallsAll: +falls("greedy").toFixed(1), carefulLit: +lit("careful").toFixed(2), moleLit: +lit("mole").toFixed(2), moleFalls: +falls("mole").toFixed(1), carefulFalls: +falls("careful").toFixed(1), timidLit: +lit("timid").toFixed(2), quiet: +Math.max(...["careful", "greedy"].flatMap((k) => nights(k).map((n) => n.longest))).toFixed(1), every: +mean(nights("careful").map((n) => n.every)).toFixed(1), stuck: Object.keys(PLAYERS).reduce((s, k) => s + nights(k).filter((n) => n.how === "stuck").length, 0), ...fear(Object.values(all).flat().flatMap((l) => l.nights)), greedyLit: +lit("greedy").toFixed(2), lostNights: +(100 * mean(nights("clumsy").map((n) => (safe(n) ? 0 : 1)))).toFixed(1), secondsLost: +mean(["greedy", "clumsy"].flatMap((k) => nights(k).filter((n) => n.falls).map((n) => n.lost / n.falls))).toFixed(0), clumsyFalls: +falls("clumsy").toFixed(1), clumsyLast: +(100 * mean(all.clumsy.map((l) => (l.run.over ? 0 : 1)))).toFixed(1), mainPays: +(20 * (lit("careful") - lit("without"))).toFixed(1), skilledBrings: +mean(all.skilled.flatMap((l) => l.nights.slice(1)).map((n) => n.brought + 0)).toFixed(2), skilledChooses: +(100 * mean(all.skilled.flatMap((l) => l.nights.slice(1)).map((n) => (n.short ? 1 : 0)))).toFixed(1), skilledLit: +lit("skilled").toFixed(2), skilledFalls: +falls("skilled").toFixed(1), errors: 0 }));
}
void hunting;
