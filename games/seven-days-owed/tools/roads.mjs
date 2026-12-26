// The rules of the other week (src/sim/roads.ts), checked on the simulation.   node tools/roads.mjs
import { STEP, blocked, dist, newInput, rng } from '../src/sim/core.ts'
import { createWorld, recalc, step } from '../src/sim/sim.ts'
import { makeLevel, reachable } from '../src/sim/levels.ts'
import { ROADS, dawn } from '../src/sim/days.ts'
import { depth, depths, ruleOf } from '../src/sim/roads.ts'
import { Bot } from '../src/sim/autopilot.ts'
import { LANGS, has, missing } from '../src/strings.ts'

let failed = 0, passed = 0
const check = (name, ok, extra = '') => { if (ok) passed++; else failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + extra}`) }
const drain = (w, until = 'place') => { for (let i = 0; i < 20 && w.choice && w.choice.kind !== until; i++) { const inp = newInput(); inp.choose = w.choice.options.findIndex((o) => !o.off); step(w, inp) } }
function on(day, n = 0, seed = 5, cls = 'warrior') { // standing at the start of that place
  const w = createWorld(cls, seed, true); w.day = day; w.choice = null; w.queue = []; dawn(w); drain(w); w.step = n; const inp = newInput(); inp.choose = 0; step(w, inp); w.hero.safe = 0; return w
}
const run = (w, seconds, each) => { const inp = newInput(); for (let t = 0; t < seconds; t += STEP) { if (w.choice) { w.choice = null; w.queue = [] } each?.(w, inp, t); step(w, inp) } }
const still = (w) => { w.hero.hp = w.hero.maxHp; for (const f of w.foes) if (f.team === 'foe') f.stun = 9 } // nobody interferes with the rule being tried
const kill = (w) => { for (const f of w.foes) if (f.team === 'foe') f.hp = 0 }
const gate = (w) => w.level.things.find((t) => t.kind === 'exit')

{ // which rule where
  const rules = (seed) => [1, 2, 3, 4, 5, 6, 7].map((d) => { const w = createWorld('mage', seed, true); w.day = d; w.choice = null; w.queue = []; dawn(w); return ROADS[d - 1].map((_, i) => ruleOf(w, i)) }), a = rules(5)
  check('the first road has no rule, and the next five have one each', a[0].every((r) => !r) && new Set(a.slice(1, 6).map((r) => r[0])).size === 5, JSON.stringify(a))
  check('the last road asks for three of them, no two the same, and not the same three every week', new Set(a[6]).size === 3 && new Set(Array.from({ length: 12 }, (_, i) => rules(i + 1)[6].join())).size > 5)
  const w = createWorld('mage', 5); check('without the switch no place has a rule', !w.flags.varied && ROADS.every((r, d) => { w.day = d + 1; return r.every((_, i) => !ruleOf(w, i)) }) && !w.level.aim)
}
{ // the ground
  const bad = []; let n = 0
  for (const aim of ['graves', 'lantern', 'chase', 'pair', 'hold', 'calm']) for (const place of ['wilds', 'cave', 'smith', 'rescue', 'shrine']) for (const day of [2, 4, 5, 7]) for (let s = 1; s <= 8; s++) {
    n++; const l = makeLevel(place, day, rng(s * 97 + day), aim), to = reachable(l), a = l.aim, thing = { cave: 'chest', smith: 'smith', rescue: 'captive', shrine: 'shrine' }[place], at = (p, r = 26) => to(p, r) < Infinity
    if (blocked(l, l.start.x, l.start.y, 8)) bad.push(`${aim} ${place} ${day} ${s}: starts in a wall`)
    if (!l.things.every((t) => at(t)) || !l.waves.every((v) => at(v.at)) || !a.spots.every((q) => at(q)) || (aim !== 'lantern' && !a.way.every((q) => at(q)))) bad.push(`${aim} ${place} ${day} ${s}: cannot get there`)
    if (thing && !l.things.some((t) => t.kind === thing)) bad.push(`${aim} ${place}: no ${thing}`)
    if (aim === 'lantern' && dist(a.way.at(-1), l.things.find((t) => t.kind === 'exit')) > 90) bad.push(`lantern ${place} ${s}: does not lead to the gate`)
  }
  check(`every shape can be crossed to everything in it (${n} tried)`, !bad.length, bad.slice(0, 4).join(' | '))
}
{ // graves
  const w = on(2), a = w.level.aim; kill(w); run(w, 0.2); check('killing everybody does not open the graveyard', !w.cleared && !gate(w).open)
  const came = w.foes.length; w.hero.x = a.spots[0].x + 60; w.hero.y = a.spots[0].y; run(w, 5, () => still(w)); check('they climb out of an open grave', w.foes.length > came)
  for (const s of a.spots) { w.hero.x = s.x; w.hero.y = s.y + 14; run(w, a.need + 0.5, () => still(w)) } check('standing on each one closes them, and that opens the gate', w.cleared && gate(w).open, a.spots.map((s) => s.done).join())
  run(w, 0.5); check('and nobody is left standing', !w.foes.some((f) => f.team === 'foe' && f.hp > 0))
}
{ // lantern
  const w = on(3), a = w.level.aim, s = a.spots[0], x = s.x; kill(w); run(w, 4, () => still(w)); check('the lantern goes ahead while you are in its light', Math.abs(s.x - x) > 20)
  w.hero.x = w.level.start.x; w.hero.y = w.level.start.y; s.x = w.hero.x + 200; const at = a.n; let low = w.hero.hp; run(w, 4, () => { for (const f of w.foes) f.stun = 9; low = Math.min(low, w.hero.hp) }); check('outside it the lantern waits and the water bites', a.n === at && low < w.hero.maxHp * 0.9, `${low}/${w.hero.maxHp}`)
  run(w, 150, () => { still(w); w.hero.x = s.x; w.hero.y = s.y }); check('at the end of the causeway the gate opens', w.cleared && gate(w).open)
}
{ // chase
  const w = on(4), a = w.level.aim, sleepers = w.foes.filter((f) => !f.data.guard).map((f) => [f, depth(w.level, depths(w.level), f)]); run(w, 32, () => { w.hero.hp = Math.max(w.hero.hp, 30); for (const f of w.foes) f.stun = 9 }); check('whoever stays behind is bitten by the dark', w.stats.taken > 0 && a.n > depth(w.level, depths(w.level), w.hero))
  const slept = sleepers.filter(([f, d]) => d < a.n - 40 && f.hp <= 0).length; check('and it swallows the others too', slept > 0 && !w.foes.some((f) => f.team === 'foe' && f.hp > 0 && !f.data.guard && depth(w.level, depths(w.level), f) < a.n - 40), `${slept} slept in its way`); for (const f of w.foes) if (f.data.guard) f.hp = 0; w.hero.hp = w.hero.maxHp; run(w, 0.3); check('only the guard of the gate has to fall', w.cleared && gate(w).open)
  const c = on(4, 2); check('the smith of the wood is a rest: open, and nobody there', c.cleared && gate(c).open && c.level.things.every((t) => t.open) && !c.foes.some((f) => f.team === 'foe'))
}
{ // pair
  const w = on(5, 2), two = () => w.foes.filter((f) => f.data.bond && f.hp > 0); check('two captains are bound', two().length === 2)
  two()[0].hp = 0; run(w, 9, () => still(w)); check('one alone stands up again', two().length === 2 && !w.cleared, String(two().length)); two()[0].hp = 0; run(w, 2, () => still(w)); two()[0].hp = 0; run(w, 0.3, () => still(w)); check('both within a moment do not', w.cleared && gate(w).open)
}
{ // hold
  const w = on(6), a = w.level.aim, s = a.spots[0]; kill(w); run(w, 5); check('outside the circle nothing runs', s.n === 0 && !w.cleared)
  w.hero.x = s.x + 30; w.hero.y = s.y + 20; run(w, 20, () => still(w)); const n = s.n; check('inside it they come, and the fire burns down', n > 15 && w.foes.length > 3); w.hero.x = w.level.start.x; w.hero.y = w.level.start.y; run(w, 4, () => still(w)); check('leaving gives time back', s.n < n - 1); w.hero.x = s.x + 30; w.hero.y = s.y + 20; run(w, a.need, () => still(w)); check('and at the end the gate opens', w.cleared && gate(w).open)
}
{ // falls, and what was given
  const bad = []; for (let day = 2; day <= 7; day++) for (let n = 0; n < 3; n++) { const w = on(day, n), rule = w.level.aim.kind; w.places.forEach((p, i) => { p.done = i < n }); w.hero.hp = 0; step(w, newInput()); drain(w); if (w.step !== n) { bad.push(`${day}.${n + 1} woke at ${w.step + 1}`); continue } const inp = newInput(); inp.choose = 0; step(w, inp); if (w.level.aim?.kind !== rule || (rule !== 'calm' && w.level.aim.done)) bad.push(`${day}.${n + 1} rule lost`) }
  check('a fall wakes you in the same place, with its rule from the start', !bad.length, bad.join(' | '))
}
{ // saving in the middle of a rule
  const box = new Map(); globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) }; const { load, save } = await import('../src/save.ts'), bad = []
  for (const day of [2, 3, 4, 5, 6]) { const w = on(day), bot = new Bot('decent', 5), inp = newInput(); for (let i = 0; i < 900; i++) { bot.drive(w, inp); step(w, inp) } save(w); const b = load(createWorld('warrior', 1)); recalc(b); if (JSON.stringify(b.level.aim) !== JSON.stringify(w.level.aim) || !b.flags.varied) bad.push(day); const bot2 = new Bot('decent', 6); for (let i = 0; i < 6e4 && b.level.aim && !b.level.aim.done && b.stats.deaths === w.stats.deaths; i++) { bot2.drive(b, inp); step(b, inp); b.events.length = 0 } if (b.level.aim && !b.level.aim.done && b.stats.deaths === w.stats.deaths) bad.push(day + ' stuck') }
  check('a save in the middle of a rule goes on where it was', !bad.length, bad.join())
}
for (const k of ['graves', 'lantern', 'chase', 'pair', 'hold', 'calm']) if (!has('aim.' + k) || !has('rule.' + k)) check('words for ' + k, false)
check(`no string is missing in ${LANGS.join(', ')}`, !missing().length, missing().join())
console.log(failed ? `\n${failed} of ${failed + passed} checks failed` : `\nall ${passed} rules hold`)
process.exit(failed ? 1 : 0)
