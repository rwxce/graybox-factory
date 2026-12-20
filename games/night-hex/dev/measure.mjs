// Plays nights with the scripted player in Node and prints one JSON line: how long, how often caught, the
// longest stretch with no decision.   node dev/measure.mjs [night] [seed]
import { createWorld, step, newInput, nextWorld, STEP } from '../src/sim.ts'
import { Bot } from '../src/autopilot.ts'

const night = Number(process.argv[2] ?? 0), seeds = process.argv[3] ? [Number(process.argv[3])] : [1, 2, 3]
const out = []
for (const seed of seeds) {
  let w = createWorld(night, seed), bot = new Bot(), inp = newInput(), played = 0, caught = 0, idle = 0
  const t0 = Date.now()
  while (played < 1800) {
    bot.drive(w, inp); step(w, inp); played += STEP
    if (w.phase === 'won') break
    if (w.phase === 'caught') { caught++; idle = Math.max(idle, w.stats.maxIdle); const n = nextWorld(w); if (!n) break; w = n; bot = new Bot(); inp = newInput() }
  }
  idle = Math.max(idle, w.stats.maxIdle)
  out.push({ seed, minutes: +(played / 60).toFixed(2), won: w.phase === 'won' ? 1 : 0, caught, maxIdle: +idle.toFixed(1), scares: w.stats.scares, hexes: w.stats.hexes, seen: w.stats.seen, errors: w.errors, real: Date.now() - t0, log: process.env.LOG ? bot.log.join(' | ') : undefined })
}
for (const o of out) console.error(JSON.stringify(o))
const mid = (k) => out.map((o) => o[k]).sort((a, b) => a - b)[Math.floor(out.length / 2)]
console.log(JSON.stringify({ minutes: mid('minutes'), won: Math.min(...out.map((o) => o.won)), caught: Math.max(...out.map((o) => o.caught)), maxIdle: Math.max(...out.map((o) => o.maxIdle)), errors: Math.max(...out.map((o) => o.errors)) }))
