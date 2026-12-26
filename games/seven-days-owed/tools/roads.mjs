// The rules of the roads (src/sim/roads.ts), checked on the simulation.   node tools/roads.mjs
import { STEP, blocked, dist, hurtFoe, newInput, rng } from '../src/sim/core.ts'
import { createWorld, recalc, step } from '../src/sim/sim.ts'
import { makeLevel, reachable } from '../src/sim/levels.ts'
import { ROADS, dawn } from '../src/sim/days.ts'
import { Clock, tierOf, warned } from '../src/weight.ts'
import { RISES, depth, depths, dry, ruleOf, visitDay, visitor } from '../src/sim/roads.ts'
import { Bot } from '../src/sim/autopilot.ts'
import { tune } from '../src/tuning.ts'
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

const all = (kind) => { for (let d = 2; d <= 6; d++) for (let n = 0; n < 3; n++) { const w = on(d, n); if (w.level.aim?.kind === kind) return w } return on(1, 1) } // the place of the week with that rule
const KINDS = ['key', 'graves', 'restless', 'feed', 'lantern', 'lamps', 'tide', 'chase', 'closing', 'calm', 'pair', 'turns', 'cords', 'hold', 'ward', 'twin']
const go = (w, s, dx = 0, dy = 0) => { w.hero.x = s.x + dx; w.hero.y = s.y + dy }
const open = (w) => w.cleared && gate(w).open, foes = (w) => w.foes.filter((f) => f.team === 'foe' && f.hp > 0)

{ // which rule where
  const rules = (seed) => [1, 2, 3, 4, 5, 6, 7].map((d) => { const w = createWorld('mage', seed, true); w.day = d; w.choice = null; w.queue = []; dawn(w); return ROADS[d - 1].map((_, i) => ruleOf(w, i)) }), a = rules(5), six = a.slice(0, 6).flat().filter(Boolean)
  check('no rule is asked for twice on the first six roads', new Set(six).size === six.length && six.length === KINDS.length, JSON.stringify(a))
  check('the last road asks for three of them, no two the same, and not the same three every week', new Set(a[6]).size === 3 && new Set(Array.from({ length: 12 }, (_, i) => rules(i + 1)[6].join())).size > 5)
  const w = createWorld('mage', 5); check('the week as it was has no rule, and nobody comes to look at you', !w.flags.varied && visitDay(w) < 0 && ROADS.every((r, d) => { w.day = d + 1; return r.every((_, i) => !ruleOf(w, i)) }) && !w.level.aim)
}
{ // the ground
  const bad = []; let n = 0
  for (const aim of KINDS) for (const place of ['wilds', 'cave', 'smith', 'rescue', 'shrine']) for (const day of [2, 4, 7]) for (let s = 1; s <= 6; s++) {
    n++; const l = makeLevel(place, day, rng(s * 97 + day), aim), to = reachable(l), a = l.aim, thing = { cave: 'chest', smith: 'smith', rescue: 'captive', shrine: 'shrine' }[place], at = (p, r = 26) => to(p, r) < Infinity
    if (blocked(l, l.start.x, l.start.y, 8)) bad.push(`${aim} ${place} ${day} ${s}: starts in a wall`)
    if (!l.things.every((t) => at(t)) || !l.waves.every((v) => at(v.at)) || !a.spots.every((q) => at(q)) || (aim !== 'lantern' && !a.way.every((q) => at(q)))) bad.push(`${aim} ${place} ${day} ${s}: cannot get there`)
    if (thing && !l.things.some((t) => t.kind === thing)) bad.push(`${aim} ${place}: no ${thing}`)
    if (aim === 'lantern' && dist(a.way.at(-1), l.things.find((t) => t.kind === 'exit')) > 90) bad.push(`lantern ${place} ${s}: does not lead to the gate`)
  }
  check(`every shape can be crossed to everything in it (${n} tried)`, !bad.length, bad.slice(0, 4).join(' | '))
}
{ // key
  const w = all('key'), a = w.level.aim, thief = () => foes(w).find((f) => f.data.thief), f = thief(); go(w, f, 60); const x = f.x, y = f.y; run(w, 3, () => { w.hero.hp = w.hero.maxHp }); check('the thief runs from you', dist(f, { x, y }) > 60, String(dist(f, { x, y })))
  let n = 0; while (thief() && n < 9) { const was = thief(); was.hp = 0; run(w, 0.1, () => still(w)); n++; if (thief() === was) break } check('the key passes from hand to hand, and the last one opens the gate', n === a.need && open(w), `${n} of ${a.need}`)
}
{ // graves, and the ones that open again
  const w = on(2), a = w.level.aim; kill(w); run(w, 0.2); check('killing everybody does not open the graveyard', !w.cleared && !gate(w).open)
  const came = w.foes.length; go(w, a.spots[0], 60); run(w, 5, () => still(w)); check('they climb out of an open grave', w.foes.length > came)
  for (const s of a.spots) { go(w, s, 0, 14); run(w, a.need + 0.5, () => still(w)) } check('standing on each one closes them, and that opens the gate', open(w), a.spots.map((s) => s.done).join())
  run(w, 0.5); check('and nobody is left standing', !foes(w).length)
  const r = all('restless'), b = r.level.aim; go(r, b.spots[0], 0, 14); run(r, b.need + 0.3, () => still(r)); const shut = b.spots[0].done; go(r, r.level.start); run(r, 26, () => still(r)); check('in the next place a closed grave opens again', shut && !b.spots[0].done && !open(r))
  for (const s of b.spots) { go(r, s, 0, 14); run(r, b.need + 0.3, () => still(r)) } check('and all of them shut at once open the gate', open(r))
}
{ // feed
  const w = all('feed'), a = w.level.aim, s = a.spots[0]; for (const f of foes(w)) { f.x = s.x + 200; f.y = s.y; f.hp = 0 } run(w, 0.2, () => still(w)); check('those who fall away from the pit do not count', s.n === 0)
  go(w, s, 0, 20); run(w, 90, () => { still(w); for (const f of foes(w)) { f.x = s.x; f.y = s.y; f.hp = 0 } }); check('those who fall on it do, and they keep coming until it is full', open(w) && s.n >= a.need, `${s.n}/${a.need}`)
}
{ // lantern
  const w = on(3), a = w.level.aim, s = a.spots[0], x = s.x; kill(w); run(w, 4, () => still(w)); check('the lantern goes ahead while you are in its light', Math.abs(s.x - x) > 20)
  go(w, w.level.start); s.x = w.hero.x + 200; const at = a.n; let low = w.hero.hp; run(w, 4, () => { for (const f of w.foes) f.stun = 9; low = Math.min(low, w.hero.hp) }); check('outside it the lantern waits and the water bites', a.n === at && low < w.hero.maxHp * 0.9, `${low}/${w.hero.maxHp}`)
  run(w, 150, () => { still(w); go(w, s) }); check('at the end of the causeway the gate opens', open(w))
}
{ // lamps, tide
  const w = all('lamps'), a = w.level.aim; w.hero.safe = 0; go(w, w.level.start); run(w, 4, () => still(w)); const left = a.n; check('the flame you carry burns down', left < 0.9 && left > 0, String(left)); a.n = 0; w.hero.hp = w.hero.maxHp; run(w, 2, () => { for (const f of w.foes) f.stun = 9 }); check('without it the dark bites', w.hero.hp < w.hero.maxHp)
  go(w, a.spots[0]); run(w, 0.1, () => still(w)); check('a lamp gives it back', a.n > 0.9 && a.spots[0].done); for (const s of a.spots) { go(w, s); run(w, 0.2, () => still(w)) } check('and the last one opens the gate', open(w))
  const v = all('tide'), b = v.level.aim, f = foes(v)[0], wet = v.level.waves.map((q) => q.at).find((q) => !dry(b, q)) ?? { x: (b.spots[0].x + b.spots[1].x) / 2, y: (b.spots[0].y + b.spots[1].y) / 2 }; f.x = wet.x; f.y = wet.y; f.awake = true; b.tick2 = tune.ebbTime + 0.1; go(v, wet); v.hero.hp = v.hero.maxHp; run(v, 1.5, () => { f.stun = 9 }); check('the tide drowns whoever is off the islands, them and you', f.hp <= 0 && v.hero.hp < v.hero.maxHp)
  b.tick2 = tune.ebbTime + 0.1; go(v, b.spots[0]); v.hero.hp = v.hero.maxHp; v.hero.safe = 0; run(v, 2, () => { for (const o of v.foes) o.stun = 9 }); check('and leaves you alone on one', v.hero.hp === v.hero.maxHp); go(v, b.spots.at(-1)); run(v, 0.2, () => still(v)); check('the last island opens the gate', open(v))
}
{ // chase, closing, calm
  const w = on(4), a = w.level.aim, sleepers = w.foes.filter((f) => !f.data.guard).map((f) => [f, depth(w.level, depths(w.level), f)]); run(w, 32, () => { w.hero.hp = Math.max(w.hero.hp, 30); for (const f of w.foes) f.stun = 9 }); check('whoever stays behind is bitten by the dark', w.stats.taken > 0 && a.n > depth(w.level, depths(w.level), w.hero))
  const slept = sleepers.filter(([f, d]) => d < a.n - 40 && f.hp <= 0).length; check('and it swallows the others too', slept > 0 && !foes(w).some((f) => !f.data.guard && depth(w.level, depths(w.level), f) < a.n - 40), `${slept} slept in its way`); for (const f of w.foes) if (f.data.guard) f.hp = 0; w.hero.hp = w.hero.maxHp; run(w, 0.3); check('only the guard of the gate has to fall', open(w))
  const v = all('closing'), b = v.level.aim, s = b.spots[0], full = s.r; go(v, s, 0, 20); run(v, 6, () => still(v)); const less = s.r; check('in the clearing the dark closes in', less < full - 20, `${full} ${less}`); const one = foes(v).find((f) => !f.data.guard); one.hp = 0; run(v, STEP * 2, () => still(v)); check('each one that falls gives light back', s.r > less); for (const f of v.foes) if (f.data.guard) f.hp = 0; run(v, 0.2, () => still(v)); check('and its guard opens the gate', open(v))
  const c = on(4, 2); check('the smith of the wood is a rest: open, and nobody there', open(c) && c.level.things.every((t) => t.open) && !foes(c).length)
}
{ // pair, turns, cords
  const w = on(5), two = () => foes(w).filter((f) => f.data.bond), a = w.level.aim; check('two captains are bound', two().length === 2)
  two()[0].hp = 0; run(w, 9, () => still(w)); check('one alone stands up again', two().length === 2 && !w.cleared, String(two().length)); for (let i = 0; i < a.need && !w.cleared; i++) { two()[0].hp = 0; run(w, 2, () => still(w)); two()[0].hp = 0; run(w, 0.3, () => still(w)) } check('both within a moment do not', open(w), `${a.n}/${a.need}`)
  const v = all('turns'), b = foes(v).filter((f) => f.data.bond); for (const f of b) f.awake = true; run(v, 0.5, () => still(v)); const rock = b.find((f) => f.data.stoned), flesh = b.find((f) => !f.data.stoned), had = rock.hp; rock.hp -= 40; flesh.hp -= 40; const left = flesh.hp; run(v, 0.1, () => still(v)); check('of the two, the stone one cannot be hurt and the other can', rock.hp === had && flesh.hp <= left)
  run(v, tune.turnTime + 0.5, () => still(v)); check('and they take turns', !rock.data.stoned && !!flesh.data.stoned); flesh.hp = 0; run(v, 0.1, () => still(v)); rock.hp = 0; run(v, 0.2, () => still(v)); check('both down open the gate', open(v))
  const c = all('cords'), he = c.foes.find((f) => f.data.held); run(c, 0.1, () => still(c)); const whole = he.hp; he.hp -= 50; run(c, 0.1, () => still(c)); check('nothing hurts the one held by the cords', he.hp === whole); for (const f of c.foes) if (f.data.cord) f.hp = 0; run(c, 0.1, () => still(c)); he.hp -= 50; run(c, 0.1, () => still(c)); check('until they are cut', he.hp <= whole - 50); he.hp = 0; run(c, 0.2, () => still(c)); check('and then his fall opens the gate', open(c))
}
{ // the weight of the blows (weight.ts) and the rules, together
  const hands = (w, f, dmg = 9999) => { hurtFoe(w, f, dmg, w.hero, { crit: 1, by: 'stab' }, 0); f.data.struck = w.time + STEP } // a blow straight from the hands lands before the monsters move
  const v = all('turns'), b = foes(v).filter((f) => f.data.bond); for (const f of b) f.awake = true; run(v, 0.5, () => still(v)); const rock = b.find((f) => f.data.stoned), flesh = b.find((f) => !f.data.stoned)
  const was = rock.hp; hands(v, rock); step(v, newInput()); const kept = rock.hp === was && tierOf(v, { type: 'crit', kind: rock.kind, x: rock.x, y: rock.y }) !== 'kill'; run(v, 0.1, () => still(v)); check('the hardest blow from the hands does not kill the stone one, nor look as if it did', kept && v.foes.includes(rock))
  hands(v, flesh); step(v, newInput()); const shown = v.foes.includes(flesh) && tierOf(v, { type: 'crit', kind: flesh.kind, x: flesh.x, y: flesh.y }) === 'kill'; run(v, 0.1, () => still(v)); check('the one of flesh does die of it, and is there to be seen', shown && !v.foes.includes(flesh))
  const k = all('key'), f = foes(k).find((o) => o.data.thief); f.awake = true; hands(k, f); run(k, 0.1, () => still(k)); check('a thief killed by a blow passes the key on: the gate does not open', !k.cleared && k.level.aim.out === 1 && foes(k).filter((o) => o.data.thief).length === 1, String(k.level.aim.out))
  const c = all('cords'), he = c.foes.find((o) => o.data.held); run(c, 0.1, () => still(c)); const whole = he.hp; hands(c, he); run(c, 0.1, () => still(c)); check('nor does it kill the one the cords hold', he.hp === whole && !c.cleared)
  const t = all('tide'), a = t.level.aim, clock = new Clock(); a.tick2 = tune.ebbTime - RISES + STEP; t.zones = []; t.shots = []; clock.owed = 1; check('nobody is hurried while the water is seen rising', warned(t) && clock.pass(0.1, !warned(t)) <= 0.1); a.tick2 = 0; check('and the time is given back when it is dry', !warned(t) && clock.pass(0.1, !warned(t)) > 0.1)
  const twice = ['hold', 'lamps', 'tide'].map((kind) => { const w = all(kind), m = w.level.aim, c = new Clock(); let acc = 0, wall = 0; go(w, m.spots[0]); const inp = newInput(), from = w.time, was = m.t; for (let i = 0; i < 240; i++) { wall += 1 / 60; if (i % 30 === 0) c.stop(117, true, true); acc += c.pass(1 / 60, true); while (acc >= STEP && !(c.left > 0)) { still(w); step(w, inp); acc -= STEP; c.ran(STEP) } } return Math.abs(m.t - was - (w.time - from)) < 0.03 && wall - (w.time - from) < 0.35 })
  check('the stops hold the time of a rule with the world, and give it back', twice.every(Boolean), twice.join())
}
{ // hold, ward, twin
  const w = on(6), a = w.level.aim, s = a.spots[0]; kill(w); run(w, 5); check('outside the circle nothing runs', s.n === 0 && !w.cleared)
  go(w, s, 30, 20); run(w, 20, () => still(w)); const n = s.n; check('inside it they come, and the fire burns down', n > 15 && w.foes.length > 3); go(w, w.level.start); run(w, 4, () => still(w)); check('leaving gives time back', s.n < n - 1); go(w, s, 30, 20); run(w, a.need, () => still(w)); check('and at the end the gate opens', open(w))
  const v = all('ward'), b = v.level.aim, q = b.spots[0]; kill(v); go(v, q, 100); run(v, 12, () => { v.hero.hp = v.hero.maxHp; v.hero.safe = 1 }); const hands = foes(v).filter((f) => dist(f, q) < q.r + 10).length; check('they go for the captive, not for you', hands > 0, String(hands)); const m = q.n; run(v, 2, () => { for (const f of foes(v)) { f.x = q.x + 10; f.y = q.y; f.stun = 9 } }); check('and their hands undo the time', q.n < m || q.n === 0); run(v, b.need + 8, () => { still(v); kill(v) }); check('kept from him long enough, the gate opens', open(v), `${q.n}/${b.need}`)
  const t = all('twin'), c = t.level.aim, first = c.tick; go(t, c.spots[first]); run(t, tune.jumpTime + 0.5, () => still(t)); check('the fire jumps to the other circle', c.tick !== first); const held = c.n; go(t, c.spots[first]); run(t, 2, () => still(t)); check('and the one that is out counts for nothing', c.n === held); run(t, c.need + 5, () => { still(t); go(t, c.spots[c.tick]) }); check('following it to the end opens the gate', open(t))
}
{ // falls, and what was given
  const bad = []; for (let day = 1; day <= 7; day++) for (let n = 0; n < 3; n++) { const w = on(day, n), rule = w.level.aim?.kind; w.places.forEach((p, i) => { p.done = i < n }); if (w.level.aim) run(w, 6, () => { w.hero.hp = w.hero.maxHp }); w.hero.hp = 0; step(w, newInput()); drain(w); if (w.step !== n) { bad.push(`${day}.${n + 1} woke at ${w.step + 1}`); continue } const inp = newInput(); inp.choose = 0; step(w, inp); const a = w.level.aim; if (a?.kind !== rule || (rule && rule !== 'calm' && (a.done || a.t > 1))) bad.push(`${day}.${n + 1} rule lost`) }
  check('a fall wakes you in the same place, with its rule from the start, under every rule', !bad.length, bad.join(' | '))
}
{ // the great monster comes to look at you
  const bad = [], come = (day, seed) => { const w0 = on(day, 0, seed), w = on(day, visitDay(w0), seed); return w }
  const finish = (w) => { w.places.forEach((p, i) => { p.done = i < w.step }); if (w.level.aim) { const bot = new Bot('decent', 5), inp = newInput(); for (let i = 0; i < 4e4 && !w.level.aim.done; i++) { w.hero.hp = w.hero.maxHp; for (const f of foes(w)) f.hp = Math.min(f.hp, 40); bot.drive(w, inp); step(w, inp) } } for (let i = 0; i < 400 && !visitor(w); i++) { w.hero.hp = w.hero.maxHp; if (w.choice) { w.choice = null; w.queue = [] } step(w, newInput()) } return visitor(w) }
  for (let day = 1; day <= 7; day++) { const w = come(day, 5), he = finish(w), boss = w.places.at(-1).boss; if (!he || he.kind !== boss || !open(w)) { bad.push(`${day}: ${he?.kind ?? 'nobody'} for ${boss}, gate ${open(w)}`); continue } if (dist(he, w.hero) > 220) bad.push(`${day}: too far to be seen`); if (blocked(w.level, he.x, he.y, 12)) bad.push(`${day}: in a wall`) }
  check('on each road the great monster of that road comes, with the gate open', !bad.length, bad.join(' | '))
  const w = come(3, 5), he = finish(w), n = w.step; he.hp = he.maxHp * 0.7; run(w, 0.2, () => { w.hero.hp = w.hero.maxHp }); check('it goes when it has had enough', !visitor(w) && w.flags.wound === 0.15, String(w.flags.wound))
  w.choice = null; w.queue = []; go(w, gate(w), 0, 8); w.step = w.places.length - 2; w.pickups = []; { const inp = newInput(); inp.use = true; step(w, inp); drain(w); inp.use = false; inp.choose = 0; step(w, inp) } const boss = w.foes.find((f) => f.boss); check('and in its lair it still has that wound, and no deeper one', Math.abs(boss.hp / boss.maxHp - 0.85) < 0.01, String(boss.hp / boss.maxHp)); w.day++; w.choice = null; w.queue = []; dawn(w); check('the next great monster starts whole', !w.flags.wound && !w.flags.deed)
  const v = come(3, 5); finish(v); run(v, 21, () => { v.hero.hp = v.hero.maxHp; v.hero.safe = 1 }); check('it goes by itself after a while', !visitor(v) && open(v))
  const f = come(3, 5), m = f.step; finish(f); f.hero.safe = 0; f.hero.hp = 0; step(f, newInput()); drain(f); const inp = newInput(); inp.choose = 0; const at = f.step; step(f, inp); check('falling to it wakes you in the same place, and what you did there is still done', at === m && f.level.aim.done && open(f), `${m} ${at}`); run(f, 8, () => { f.hero.hp = f.hero.maxHp }); check('and it does not come twice', !visitor(f))
}
{ // saving in the middle of a rule
  const box = new Map(); globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) }; const { load, save } = await import('../src/save.ts'), bad = []
  for (let day = 1; day <= 6; day++) for (let n = 0; n < 3; n++) { const w = on(day, n), kind = w.level.aim?.kind; if (!kind || kind === 'calm') continue; const bot = new Bot('decent', 5), inp = newInput(); for (let i = 0; i < 900; i++) { bot.drive(w, inp); step(w, inp) } save(w); const b = load(createWorld('warrior', 1)); recalc(b); if (JSON.stringify(b.level.aim) !== JSON.stringify(w.level.aim) || !b.flags.varied) bad.push(kind); const bot2 = new Bot('decent', 6), over = () => b.level.aim?.kind !== kind || b.level.aim.done || b.stats.deaths > w.stats.deaths; for (let i = 0; i < 4e4 && !over(); i++) { bot2.drive(b, inp); step(b, inp); b.events.length = 0 } if (!over()) bad.push(kind + ' stuck') }
  check('a save in the middle of any rule goes on where it was', !bad.length, bad.join())
}
for (const k of KINDS) if (!has('aim.' + k) || !has('rule.' + k)) check('words for ' + k, false)
check(`no string is missing in ${LANGS.join(', ')}`, !missing().length, missing().join())
console.log(failed ? `\n${failed} of ${failed + passed} checks failed` : `\nall ${passed} rules hold`)
process.exit(failed ? 1 : 0)
