// Plays the whole story many times without a browser and prints its numbers as one line of JSON, for dev/tune.mjs.
//   node dev/measure.mjs            the numbers of the goal        node dev/measure.mjs --table     everything, night by night
// The players (src/sim/bots.js) read blows as people do, with a slow hand and mistakes:
//   careful   goes home in time with what it safely can     greedy    always one more, and leaves late
//   greedyFalls counts from night 2, when somebody first hunts; greedyFallsAll counts night 1 too, where nobody can fall.
//   timid     two embers and home                            without   as good as careful, but never covers the lantern, never guards
import { spawn } from "node:child_process";
import { bot } from "../src/sim/bots.js";
import { DISTRICTS, NIGHTS, endNight, litDistricts, newRun, rngOf, shareOut } from "../src/sim/run.js";
import { createNight, hunting, step } from "../src/sim/world.js";
const DT = 1 / 60, LIVES = Number(process.env.LIVES ?? 40);
export const PLAYERS = {
  careful: { reads: 0.76, slip: 0.16, dither: 5, greed: 4, margin: 60, covers: true, spares: true },
  greedy: { reads: 0.66, slip: 0.19, dither: 6, greed: 5, margin: 4, covers: false, spares: false },
  clumsy: { reads: 0.3, slip: 0.25, dither: 8, greed: 4, margin: 6, covers: false, spares: true },
  timid: { reads: 0.7, slip: 0.17, dither: 5, greed: 2, margin: 90, covers: true, spares: true },
  without: { reads: 0, slip: 0.16, dither: 5, greed: 4, margin: 60, covers: false, spares: true },
};
export function night(run, player, seed) {
  const rnd = rngOf(seed), w = createNight(run, run.night, rnd), decide = bot(player, rnd); w.seed = seed; let quiet = 0, longest = 0, marks = 0, fights = 0, hadSeen = false;
  const DECISIONS = new Set(["take", "noticed", "parry", "wound", "slip", "finish", "spare", "cover", "uncover", "tale", "strokeLate", "give", "break", "stirs", "surfaces"]);
  for (let i = 0; i < 60 * 420 && !w.outcome; i++) { step(w, decide(w, DT), DT); quiet += DT; if (w.events.some((e) => DECISIONS.has(e.name))) { longest = Math.max(longest, quiet); quiet = 0; marks++; } if (w.seen && !hadSeen) fights++; hadSeen = w.seen; }
  return { how: w.outcome ?? "stuck", embers: w.embers, time: w.time, wounds: w.wounds, longest: Math.max(longest, quiet), every: w.time / Math.max(1, marks), fights, spared: w.spared, finished: w.finished, w };
}
export function life(player, seed) {
  const run = newRun(seed), nights = [];
  while (run.night <= NIGHTS && !run.over) {
    const r = night(run, player, seed * 101 + run.night * 7); if (r.how === "below") r.w.outcome = "home"; endNight(run, r.w); if (r.how === "below") run.last = "below";
    const before = run.carried; shareOut(run, DISTRICTS.filter((d) => !run.districts[d].gone).sort((a, b) => run.districts[b].dark - run.districts[a].dark)); nights.push({ ...r, w: undefined, lit: litDistricts(run), brought: before });
  }
  return { run, nights };
}
if (process.argv[1] === import.meta.filename) {
  // Each player in two processes of its own: the same games, in a quarter of the time.
  if (process.argv[2] === "--one") { const [, , , k, part] = process.argv; process.stdout.write(JSON.stringify(Array.from({ length: LIVES }, (_, i) => i + 1).filter((i) => i % 2 === Number(part)).map((i) => life(PLAYERS[k], i)))); } else await table(); }
async function table() {
  const one = (k, part) => new Promise((ok, no) => { let out = ""; const c = spawn(process.execPath, [import.meta.filename, "--one", k, part], { stdio: ["ignore", "pipe", "inherit"] }); c.stdout.on("data", (d) => (out += d)); c.on("close", (e) => (e ? no(new Error(`${k} failed`)) : ok(JSON.parse(out)))); });
  const all = Object.fromEntries(await Promise.all(Object.keys(PLAYERS).map(async (k) => [k, (await Promise.all([one(k, 0), one(k, 1)])).flat()]))), mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length), nights = (k) => all[k].flatMap((l) => l.nights), safe = (n) => ["home", "rope", "below"].includes(n.how), falls = (k) => 100 * mean(nights(k).map((n) => (safe(n) ? 0 : 1))), lit = (k) => mean(all[k].map((l) => (l.run.over ? 0 : litDistricts(l.run))));
  if (process.argv.includes("--table")) for (const k of Object.keys(PLAYERS)) {
    console.log(`\n${k}: ${lit(k).toFixed(2)} districts lit at the end, falls ${falls(k).toFixed(0)}% of nights, over early ${all[k].filter((l) => l.run.over).length}/${LIVES}`);
    for (let n = 0; n < NIGHTS; n++) { const q = all[k].map((l) => l.nights[n]).filter(Boolean); if (!q.length) continue; const how = {}; for (const x of q) how[x.how] = (how[x.how] ?? 0) + 1; console.log(`  night ${n + 1}: brought ${mean(q.map((x) => x.brought)).toFixed(1)}  lit ${mean(q.map((x) => x.lit)).toFixed(1)}  ${mean(q.map((x) => x.time)).toFixed(0)} s  wounds ${mean(q.map((x) => x.wounds)).toFixed(1)}  fights ${mean(q.map((x) => x.fights)).toFixed(1)}  spared ${mean(q.map((x) => x.spared)).toFixed(1)}  longest quiet ${Math.max(...q.map((x) => x.longest)).toFixed(0)} s, every ${mean(q.map((x) => x.every)).toFixed(1)} s  ${JSON.stringify(how)}`); }
  }
  console.log(JSON.stringify({ greedyFalls: +(100 * mean(all.greedy.flatMap((l) => l.nights.slice(1)).map((n) => (safe(n) ? 0 : 1)))).toFixed(1), greedyFallsAll: +falls("greedy").toFixed(1), carefulLit: +lit("careful").toFixed(2), carefulFalls: +falls("careful").toFixed(1), timidLit: +lit("timid").toFixed(2), quiet: +Math.max(...["careful", "greedy"].flatMap((k) => nights(k).map((n) => n.longest))).toFixed(1), every: +mean(nights("careful").map((n) => n.every)).toFixed(1), stuck: Object.keys(PLAYERS).reduce((s, k) => s + nights(k).filter((n) => n.how === "stuck").length, 0), clumsyFalls: +falls("clumsy").toFixed(1), clumsyLast: +(100 * mean(all.clumsy.map((l) => (l.run.over ? 0 : 1)))).toFixed(1), mainPays: +(20 * (lit("careful") - lit("without"))).toFixed(1), errors: 0 }));
}
void hunting;
