// The first question, without a screen: is a blow read or guessed?   node tools/fight.mjs [fights each]
import { bot } from "../src/sim/bots.js";
import { newRun, rngOf } from "../src/sim/run.js";
import { createNight, step } from "../src/sim/world.js";
const N = Number(process.argv[2] ?? 300), DT = 1 / 60;
export function duel(player, seed, { need = 2, embers = 5, water = 0.5, hard = 0.35, count = 1, forge = false } = {}) {
  const rnd = rngOf(seed), run = { ...newRun(seed), lesson: null }, w = createNight(run, 2, rnd); w.seed = seed; w.foes = w.foes.slice(0, count); w.give.forge = forge; w.maxWounds = 3; w.embers = embers; w.hard = hard;
  Object.assign(w.player, { x: 0, z: -30, yaw: 0 });
  w.foes.forEach((f, i) => Object.assign(f, { x: i - 0.5, z: -25 + i, need, state: "come", spared: false, lost: -99 })); // from behind
  const decide = bot(player, rnd); let t = 0;
  while (t < 120 && !w.outcome && w.foes.some((f) => !["ending", "spared", "gone"].includes(f.state))) { step(w, decide(w, DT), DT); w.time = Math.min(w.time, 100); w.water = water; t += DT; }
  return { won: !w.outcome && t < 120, wounds: w.wounds, t };
}
if (process.argv[1] === import.meta.filename) {
  const row = (name, player, o) => { let won = 0, wounds = 0, t = 0; for (let i = 0; i < N; i++) { const r = duel(player, i + 1, o); won += r.won; wounds += r.wounds; t += r.t; } console.log(name.padEnd(34), `wins ${(100 * won / N).toFixed(0)}%`.padEnd(12), `wounds ${(wounds / N).toFixed(2)}`.padEnd(14), `${(t / N).toFixed(1)} s`); };
  for (const [what, o] of [["one, need 2", {}], ["one, need 3, late nights", { need: 3, hard: 0.8 }], ["two, need 2", { count: 2 }], ["two, need 3, late nights", { count: 2, need: 3, hard: 0.8 }]]) {
    console.log(what);
    row("  reads blows", { reads: 0.95, slip: 0.08 }, o); row("  reads most, a slow hand", { reads: 0.8, slip: 0.16 }, o); row("  guesses", { reads: 0 }, o);
  }
}
