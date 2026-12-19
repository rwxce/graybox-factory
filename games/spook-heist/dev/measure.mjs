// Plays every room with the scripted player (tools/bot.mjs) in Node, with the game's own rules, and prints one
// line of JSON for dev/tune.mjs. Game time, so a slow machine does not matter.   node dev/measure.mjs [--verbose]
import { readFileSync } from 'node:fs'
import { create, tick, view, step, noInput } from '../src/sim.ts'
import { LEVELS } from '../src/levels.ts'
import '../tools/bot.mjs'

const list = JSON.parse(readFileSync(new URL('../src/tuning.json', import.meta.url), 'utf8'))
export const tune = Object.fromEntries(Object.entries(list).map(([k, e]) => [k, e.value]))
const verbose = process.argv.includes('--verbose')
const only = process.argv.find((a) => a.startsWith('--room='))?.slice(7)
const trace = process.argv.find((a) => a.startsWith('--trace='))?.slice(8).split('-').map(Number)
const LIMIT = 20 * 60 // seconds of game time before a run counts as lost

export function forecaster(sim) {
  // forecast(input, seconds, settle, then): seconds until seen (Infinity if never). With settle, it stops once the
  // monster has stood still that long; with then, that input is given once the first errand is over.
  // With cut, then is also given once the monster has worked that many seconds (stopping a prep halfway).
  return (input, seconds, settle = 0, then = null, cut = Infinity) => {
    const s = structuredClone(sim)
    let first = { ...noInput(), ...input }, still = 0, next = then, worked = 0
    for (let t = 0; t < seconds; t += 1 / 60) {
      step(s, first, tune)
      first = { ...noInput(), moveX: input.moveX ?? 0, climb: input.climb ?? 0 }
      if (s.caught) return t
      if (s.won) return Infinity
      const m = s.monster
      if (m.busy) worked += 1 / 60
      still = m.route.length || m.transit || m.busy || m.goal ? 0 : still + 1 / 60
      if (next && (still > 0.1 || worked >= cut)) { first = { ...noInput(), ...next }; next = null; still = 0; worked = -Infinity; continue }
      if (settle && still >= settle) return Infinity
    }
    return Infinity
  }
}

export function simulator(sim) {
  return (policy, seconds, until) => {
    const s = structuredClone(sim)
    let v = view(s)
    for (let t = 0; t < seconds; t += 1 / 60) {
      if (until && until(v)) return v
      step(s, { ...noInput(), ...(policy(v) ?? {}) }, tune)
      v = view(s)
      if (s.caught) return v
    }
    return v
  }
}

export function play(room, plan) {
  let sim = create(room)
  const bot = globalThis.SpookBot.makeBot(LEVELS[room], plan)
  let input = noInput(), last = null, steps = 0
  while (!sim.won && sim.roomTime < LIMIT) {
    const v = view(sim)
    const want = bot.decide(v, forecaster(sim), simulator(sim))
    if (want) input = { ...noInput(), ...want }
    if (trace && sim.roomTime >= trace[0] && sim.roomTime <= trace[1] && want) console.error(`    ${sim.roomTime.toFixed(2)} ${plan} want ${JSON.stringify(want)} m ${v.monster.floor}:${v.monster.x} ${v.guards.map((g) => g.id + '@' + g.floor + ':' + g.x + '/' + g.dir).join(' ')}`)
    const before = sim
    sim = tick(sim, input, tune)
    input = { ...input, interact: false, trigger: false, act: null, target: null }
    if (sim !== before && verbose) console.error(`  ${LEVELS[room].id}/${plan}: seen at ${before.roomTime.toFixed(1)} s, step ${bot.step}, by ${before.caught.by} monster ${JSON.stringify(view(before).monster)} guards ${before.guards.map((g) => g.id + "@" + g.floor + ":" + g.x.toFixed(1) + "/" + g.dir + g.state).join(" ")}`)
    if (verbose && bot.step !== last) { last = bot.step; console.error(`  ${LEVELS[room].id}/${plan} ${sim.roomTime.toFixed(1)}s step ${bot.step} chain ${sim.chain.length}/${sim.chain.count} guards ${sim.guards.map((g) => g.id + ':' + g.state + ':' + g.fear + '@' + g.x.toFixed(1)).join(' ')}`) }
    steps++
  }
  return { room: LEVELS[room].id, plan, won: sim.won, minutes: Number((sim.roomTime / 60).toFixed(2)), stars: sim.stars.filter(Boolean).length, seen: sim.seen, errors: sim.errors, waitShare: Number((bot.waited / Math.max(1, sim.roomTime)).toFixed(2)), step: bot.step, log: bot.log.join('; ') }
}

if (import.meta.main) {
  const runs = []
  for (let r = 0; r < LEVELS.length; r++) {
    if (only && LEVELS[r].id !== only) continue
    for (const plan of Object.keys(globalThis.SpookBot.PLANS[LEVELS[r].id] ?? {})) {
      const res = play(r, plan)
      runs.push(res)
      if (verbose || !process.argv.includes('--quiet')) console.error(JSON.stringify(res))
    }
  }
  const main = runs.filter((r) => r.plan === 'allStars')
  const minutes = main.map((r) => (r.won ? r.minutes : 99))
  const rooms = new Set(runs.map((r) => r.room))
  const twoWays = [...rooms].filter((id) => runs.filter((r) => r.room === id && r.won).length >= 2).length
  console.log(JSON.stringify({
    slowest: Math.max(...minutes), fastest: Math.min(...minutes),
    roomsTwoWays: twoWays, threeStars: main.filter((r) => r.stars === 3).length,
    wins: runs.filter((r) => r.won).length, runs: runs.length,
    waitShare: Math.max(...runs.map((r) => r.waitShare)), errors: runs.reduce((a, r) => a + r.errors, 0),
  }))
}
