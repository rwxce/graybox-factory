// What the hit-stop costs: whole fights with the scripted player, in Node, frame by frame at 60 Hz.
// The simulation is the same in all three, so only the seconds on the wall differ.   node dev/hit/measure.mjs [seeds] [novice|decent] [all]   all: every weapon of every class
import { execFile } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { STEP, newInput } from '../../src/sim/core.ts'
import { CLASSES, createWorld, enter, newWeapon, recalc, step } from '../../src/sim/sim.ts'
import { makeLevel } from '../../src/sim/levels.ts'
import { Bot } from '../../src/sim/autopilot.ts'
import { BLOWS, Clock, TIERS, tierOf, victim, warned } from '../../src/weight.ts'

const seeds = Number(process.argv[2] ?? 6), skill = process.argv[3] ?? 'decent', DT = 1 / 60
const OTHER = { dodge: 40, block: 45, parry: 120, hurt: 75, die: 150, explode: 50, bossphase: 150 } // what fx.ts asks for
const FELL = { kill: 50, bossdie: 150 } // the same, for one who dies of no blow
function rule(how) {
  if (how === 'none') return { still: 0, frame: () => DT, event() {}, ran() {} }
  const c = new Clock(), felled = new Set(); c.pays = how === 'time given back'
  return { clock: c, get still() { return c.total }, frame: (w) => c.pass(DT, !warned(w)), ran: () => c.ran(STEP), event(w, e) {
    if (BLOWS.has(e.type)) { const t = tierOf(w, e), f = victim(w, e); if (f?.hp <= 0) felled.add(`${f.kind}${f.x},${f.y}`); c.stop(TIERS[t].stop, t === 'crit' || t === 'kill', true) }
    else if (e.type === 'kill' || e.type === 'bossdie') { if (!felled.delete(`${e.kind}${e.x},${e.y}`)) c.stop(FELL[e.type]) } else if (OTHER[e.type]) c.stop(OTHER[e.type])
  } }
}
function fight(how, place, day, weapon, seed) {
  const w = createWorld(Object.keys(CLASSES).find((c) => CLASSES[c].weapons.includes(weapon)), seed), h = w.hero, bot = new Bot(skill, seed, weapon), inp = newInput(), r = rule(how)
  w.day = day; w.choice = null; w.queue = []; h.level = day * 2; h.cards = { might: 1, vigour: Math.min(3, day), swift: 1, keen: 1 }; h.weapons = [{ ...newWeapon(weapon), forge: 1 }]; recalc(w); h.hp = h.maxHp
  w.level = makeLevel(place, day, w.rnd); w.mode = place.startsWith('lair') ? 'lair' : 'place'; enter(w); if (w.mode === 'place') w.level.waves.forEach((v) => { v.r = 9999 })
  let wall = 0, acc = 0, warn = 0, short = 0; const seen = new Map()
  while (wall < 300 && !w.cleared) {
    wall += DT; acc += r.frame(w)
    for (;;) { if (acc < STEP - 1e-9 || r.clock?.left > 0) break
      if (w.choice) { w.choice = null; w.queue = [] }
      bot.drive(w, inp); step(w, inp); acc -= STEP; r.ran()
      for (const e of w.events) r.event(w, e); w.events.length = 0; h.hp = Math.max(h.hp, h.maxHp / 2)
    }
    for (const z of w.zones) if (z.team === 'foe' && z.warn > 0.2) { const o = seen.get(z.id); if (!o) seen.set(z.id, { from: wall, done: z.t >= z.warn }); else if (!o.done && z.t >= z.warn) { o.done = true; warn++; if (wall - o.from < z.warn - 0.04) short++ } }
  }
  return { wall, still: r.still, world: w.time, warn, short }
}
const SETS = [['crypt, day 2, sword', 'crypt', 2, 'sword'], ['marsh, day 5, sword', 'marsh', 5, 'sword'], ['open field, day 1, sword', 'wilds', 1, 'sword'], ['cave, day 4, sword', 'cave', 4, 'sword'], ['cave, day 4, axes', 'cave', 4, 'axes'], ['cave, day 4, greatsword', 'cave', 4, 'greatsword'], ['great monster, miller, sword', 'lair:miller', 1, 'sword'], ['great monster, moth, sword', 'lair:moth', 4, 'sword']]
if (process.argv[4] === 'all') SETS.splice(0, 99, ...Object.values(CLASSES).flatMap((c) => c.weapons.flatMap((id) => [[`${id}, open field, day 1`, 'wilds', 1, id], [`${id}, cave, day 4`, 'cave', 4, id]]).concat([[`${c.start}, great monster, miller`, 'lair:miller', 1, c.start]])))
const HOW = process.env.HOW?.split('|') ?? (process.argv[4] ? ['none', 'time given back'] : ['none', 'stops', 'time given back']), sum = (l, k) => l.reduce((a, b) => a + b[k], 0)
if (process.env.SET) { const [, place, day, weapon] = SETS[process.env.SET]; console.log(JSON.stringify(Object.fromEntries(HOW.map((how) => [how, Array.from({ length: seeds }, (_, i) => fight(how, place, day, weapon, i + 1))])))); process.exit(0) }
console.log(`${seeds} fights each, ${skill} player. Seconds to win (share of them standing still)`)
console.log(''.padEnd(32) + HOW.map((h) => h.padStart(26)).join(''))
const total = {}, all = [], queue = SETS.map((_, i) => i)
const one = (i) => new Promise((ok, no) => execFile(process.execPath, [import.meta.filename, seeds, skill, ...(process.argv[4] ? ['all'] : [])], { env: { ...process.env, SET: i }, maxBuffer: 1e8 }, (e, out) => (e ? no(e) : ok(JSON.parse(out)))))
await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 3) }, async () => { while (queue.length) { const i = queue.shift(); all[i] = await one(i) } }))
for (const [i, [name]] of SETS.entries()) {
  const cells = HOW.map((how) => { const l = all[i][how]; (total[how] ??= []).push(...l); return `${(sum(l, 'wall') / seeds).toFixed(1)} s (${((100 * sum(l, 'still')) / sum(l, 'wall')).toFixed(1)} %)` })
  console.log(name.padEnd(32) + cells.map((c) => c.padStart(26)).join(''))
}
console.log('all'.padEnd(32) + HOW.map((h) => `${(sum(total[h], 'wall') / total[h].length).toFixed(1)} s (${((100 * sum(total[h], 'still')) / sum(total[h], 'wall')).toFixed(1)} %)`.padStart(26)).join(''))
console.log('against none'.padEnd(32) + HOW.map((h) => `${(100 * (sum(total[h], 'wall') / sum(total.none, 'wall') - 1)).toFixed(1)} %`.padStart(26)).join(''))
console.log('warnings cut short'.padEnd(32) + HOW.map((h) => `${sum(total[h], 'short')} of ${sum(total[h], 'warn')}`.padStart(26)).join(''))
