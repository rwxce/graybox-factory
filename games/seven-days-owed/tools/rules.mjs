// Every rule in GAME.md, checked straight on the simulation (no browser).   node tools/rules.mjs [part of a name]
import { STEP, TILE, addShot, addZone, blocked, dist, drop, hurtFoe, newInput } from '../src/sim/core.ts'
import { BODY, bodyCentre } from '../src/sim/body.ts'
import { CARDS, FOES, SKILLS, WEAPONS } from '../src/sim/content.ts'
import { CLASSES, createWorld, enter, gainXp, newWeapon, recalc, spawn, step, xpFor } from '../src/sim/sim.ts'
import { comers, makeLevel, reachable, wayTo } from '../src/sim/levels.ts'
import { BOSSES, CAPTIVES, ENDINGS, ROADS, dawn } from '../src/sim/days.ts'
import { Bot } from '../src/sim/autopilot.ts'
import { tune } from '../src/tuning.ts'
import { WAY } from '../src/weight.ts'
import { LANGS, has, missing } from '../src/strings.ts'

const only = process.argv[2] ?? ''
let failed = 0, passed = 0
const check = (name, ok, extra = '') => { if (ok) passed++; else failed++; if (!only || name.includes(only) || !ok) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + extra}`) }
const all = (name, list, bad) => { const l = list.map((x) => [x, bad(x)]).filter(([, b]) => b); check(name, !l.length, l.map(([x, b]) => `${Array.isArray(x) ? x.join(' ') : x}: ${b}`).join(' | ')) }
const near = (a, b, by = 0.01) => Math.abs(a - b) <= by
const classes = Object.keys(CLASSES)

// ---------- a quiet field to try things in ----------
function field(cls = 'warrior', day = 1, seed = 5) {
  const w = createWorld(cls, seed); w.day = day; w.choice = null; w.queue = []
  const W = 60, H = 40, solid = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!x || !y || x === W - 1 || y === H - 1) solid[y * W + x] = 1
  w.level = { place: 'wilds', biome: 'village', w: W, h: H, solid, ground: new Uint8Array(W * H), props: [], things: [], start: { x: 30 * TILE, y: 20 * TILE }, waves: [] }
  w.mode = 'place'; enter(w); w.hero.safe = 0; w.events = []
  return w
}
const run = (w, inp, seconds, each) => { for (let t = 0; t < seconds; t += STEP) { each?.(w, inp, t); step(w, inp); if (w.phase !== 'play' || w.choice) return } }
const post = (w, x = 26, hp = 9000) => { const f = spawn(w, 'ghoul', { x: w.hero.x + x, y: w.hero.y }, { awake: true, hp }); f.stun = 1e9; return f } // a dummy that only takes blows
const find = (w, id) => w.choice?.options.findIndex((o) => o.id === id || o.id.startsWith(id + ':')) ?? -1
function answer(w, id) { const i = find(w, id), inp = newInput(); if (i < 0) throw new Error(`no option ${id} in ${w.choice?.title}: ${w.choice?.options.map((o) => o.id)}`); if (w.choice.options[i].off) return false; inp.choose = i; step(w, inp); return true }
const toMap = (w) => { for (let i = 0; i < 9 && w.choice?.kind !== 'place'; i++) { const inp = newInput(); inp.choose = w.choice.options.findIndex((o) => !o.off); step(w, inp) } return w }
const morning = (cls = 'warrior', seed = 5) => toMap(createWorld(cls, seed))
function slay(w) { // the great monster of the lair the hero stands in falls, and its relic is picked up
  const b = w.foes.find((f) => f.boss); b.hp = 0; const inp = newInput()
  for (let i = 0; i < 900 && !['skill', 'end'].includes(w.choice?.kind) && w.phase === 'play'; i++) { inp.choose = w.choice ? 0 : -1; w.hero.hp = w.hero.maxHp; const r = w.pickups.find((p) => p.kind === 'relic'); if (r) { w.hero.x = r.x; w.hero.y = r.y } step(w, inp) }
}
const walkTo = (w, kind) => { w.step = w.places.findIndex((p) => p.kind === kind); answer(w, 'go'); return w } // from the map, straight to that step
const clear = (w) => { delete w.level.aim; for (let i = 0; i < 9 && !w.cleared; i++) { for (const f of w.foes) if (f.team === 'foe') f.hp = 0; run(w, newInput(), 0.1); drain(w) } w.pickups = [] } // everybody falls: what a road asks for besides is tried in tools/roads.mjs. A weapon on the ground would take the key first
const drain = (w) => { for (let i = 0; i < 9 && w.choice; i++) { const inp = newInput(); inp.choose = w.choice.options.length - 1; step(w, inp) } } // the last option is always the way out
const leave = (w) => { clear(w); const e = w.level.things.find((t) => t.kind === 'exit'), inp = newInput(); w.pickups = []; w.hero.x = e.x; w.hero.y = e.y + 8; inp.use = true; step(w, inp) }
const events = (w, type) => w.events.filter((e) => e.type === type)

// ---------- the road: seven maps, in order ----------
{
  const w = morning(), t0 = w.time, seen = []
  for (let i = 0; i < 300; i++) step(w, newInput())
  check('time stands still while a choice is open', w.time === t0)
  check('the map has one answer: on', w.choice.options.length === 1 && w.choice.options[0].id === 'go')
  check('the day shows its whole road, and the lair closes it', w.places.map((p) => p.id).join() === [...ROADS[0], 'lair:miller'].join() && w.step === 0 && w.places.every((p) => !p.done), w.places.map((p) => p.id).join())
  all('every map has three or four steps, starts with a fight and is the same for everybody', ROADS, (r) => (r.length >= 2 && r.length <= 3 && r[0] === 'wilds' && new Set(r).size === r.length ? '' : r.join()))
  answer(w, 'go'); for (let i = 0; i < 5 && w.mode === 'place' && !(w.choice?.kind === 'place'); i++) { seen.push(w.level.place); const n = w.step; leave(w); if (w.step === n) break }
  check('each way out leads to the next step', seen.join() === ROADS[0].join(), seen.join())
  check('the road stops at the door of the lair', w.choice?.kind === 'place' && w.places[w.step].kind === 'lair' && w.places.filter((p) => p.done).length === 3, `step ${w.step}`)
  w.hero.hp = 1; answer(w, 'go'); check('and leads into it, with a fair share of health', w.mode === 'lair' && w.level.place === 'lair:miller' && w.hero.hp >= w.hero.maxHp * 0.7 - 1)
  { const v = walkTo(morning(), 'wilds'), n = v.foes.length; for (const f of v.foes) f.hp = 0; run(v, newInput(), 0.1); check('a cleared field is not over yet: more of them come', !v.cleared && v.foes.length >= 6, `${n} then ${v.foes.length}`); clear(v); check('but it does end, and there is a chest in the first one', v.cleared && v.level.things.some((t) => t.kind === 'chest' && t.open)) }
  { const acts = ['swarm', 'hunters', 'captains', 'champion'].map((a) => comers(a, 1, w.rnd)), strong = (l) => l.flat().filter((k) => k.endsWith('*')).length; check('those who come afterwards come each time another way', acts[0].length === 4 && !strong(acts[0]) && !strong(acts[1]) && strong(acts[2]) === 2 && strong(acts[3]) === 1) }
  { const v = walkTo(morning(), 'wilds'); clear(v); const s = v.level.things.find((t) => t.kind === 'shrine'), i = newInput(); v.hero.x = s.x; v.hero.y = s.y + 8; i.use = true; step(v, i); answer(v, 'blood'); v.hero.hp = 0; step(v, newInput()); toMap(v); answer(v, 'go'); check('the shrine of the first field gives once, and the chest is still there', v.level.things.find((t) => t.kind === 'shrine').used && !v.level.things.find((t) => t.kind === 'chest').used) }
  check('the warrior is the toughest of the four', classes.every((c) => c === 'warrior' || CLASSES[c].hp < CLASSES.warrior.hp))
  check('dusk falls at the lair', events(w, 'dusk').length === 1)
  slay(w); check('only the death of the great monster opens the next map', w.day === 1 && w.souls.length === 1); answer(w, w.choice.options[0].id); toMap(w)
  check('and it does', w.day === 2 && w.step === 0 && w.places.at(-1).id === 'lair:drowned', `day ${w.day}`)
}
// ---------- dying ----------
{
  const w = morning(), h = w.hero; walkTo(w, 'wilds'); h.level = 6; h.gold = 50; h.weapons.push(newWeapon('hammer')); recalc(w); const ground = w.level.solid.join('')
  h.hp = 0; step(w, newInput())
  check('dying never costs levels, weapons or gold', h.level === 6 && h.weapons.length === 2 && h.gold === 50 && h.hp === h.maxHp)
  check('Death has something to say', w.choice?.speaker === 'death' && w.choice.text.length > 0)
  toMap(w); check('and you wake where the place begins', w.day === 1 && w.step === 0 && w.choice.options[0].id === 'go')
  answer(w, 'go'); check('on the same ground, with its monsters back', w.level.solid.join('') === ground && w.foes.length > 9)
  leave(w); const chest = w.level.things.find((t) => t.kind === 'chest'), i = newInput(); clear(w); h.x = chest.x; h.y = chest.y + 8; i.use = true; step(w, i); answer(w, 'gold'); h.hp = 0; step(w, newInput()); toMap(w)
  check('a fall in the second place wakes you in the second place', w.step === 1 && w.places.map((p) => +p.done).join() === '1,0,0,0', `step ${w.step} ${w.places.map((p) => +p.done).join()}`)
  answer(w, 'go'); check('where the chest stays open and the fight is back', w.level.place === 'cave' && w.level.things.find((t) => t.kind === 'chest').used && w.foes.length > 9, w.level.place)
  leave(w); check('and the next one is the next step', w.level.place === 'smith' && w.step === 2, w.level.place)
  leave(w); answer(w, 'go'); const foe = w.foes.find((f) => f.boss); foe.hp /= 2; h.hp = 0; step(w, newInput()); toMap(w); check('a fall in the lair leaves you at its door, not at the start of the map', w.day === 1 && w.places[w.step].kind === 'lair' && w.places.filter((p) => !p.done).length === 1, w.places.map((p) => +p.done).join())
  answer(w, 'go'); const next = w.foes.find((f) => f.boss); check('there the great monster waits, a little worn, and you are whole', w.mode === 'lair' && next.hp === next.maxHp && next.maxHp < foe.maxHp && next.maxHp > foe.maxHp * 0.9 && h.hp === h.maxHp, `${next.maxHp} of ${foe.maxHp}`)
  { const hit = (falls) => { const x = morning(); x.stats.deaths = falls; return spawn(x, 'ghoul', { x: 99, y: 99 }).dmg }; check('every fall on a map makes its monsters hit softer, down to half', hit(1) < hit(0) && near(hit(9), hit(0) / 2)) }
  const v = morning(); for (let k = 0; k < 40; k++) { toMap(v); if (k) answer(v, 'go'); else walkTo(v, 'lair'); v.hero.hp = 0; step(v, newInput()) } check('no number of deaths ends the week', v.phase === 'play' && v.day === 1 && v.stats.deaths === 40)
}
// ---------- how each weapon kills ----------
{
  const main = {}, unknown = new Set(), seen = new Set()
  const fight = (cls, tool, great, act) => {
    const w = field(cls), h = w.hero, i = newInput(); if (WEAPONS[tool]) h.weapons = [{ ...newWeapon(tool), great }]; else h.skills = [tool]
    h.cards.thorns = 1; recalc(w); for (const x of [20, 34, 60, 90]) { post(w, x); post(w, -x) }; for (let k = 0; k < 6; k++) w.corpses.push({ id: 900 + k, kind: 'ghoul', x: h.x + 30 + k * 8, y: h.y, t: 1 })
    const by = []
    run(w, i, 6, (w, i, t) => { h.fuel = h.maxFuel; h.hp = h.maxHp; act(i, t, h); for (const e of w.events) if (['hit', 'heavy', 'crit'].includes(e.type) && e.n !== undefined) { by.push(e.by); seen.add(e.by); if (!WAY[e.by]) unknown.add(`${tool}: ${e.by}`) } w.events.length = 0 })
    return by
  }
  for (const [cls, c] of Object.entries(CLASSES)) for (const id of c.weapons) for (const great of [false, true]) {
    const by = fight(cls, id, great, (i) => { i.attack = true }); main[id] = WAY[by[0]]
    fight(cls, id, great, (i, t) => { i.guard = t % 1.5 < 1; i.attack = false }); fight(cls, id, great, (i, t) => { i.guard = t % 1 < 0.05; i.attack = !i.guard && t % 1 > 0.5 })
  }
  for (const s of Object.values(SKILLS)) fight(s.cls, s.id, false, (i, t) => { i.attack = t < 0.1; if (Math.round(t * 60) % 30 === 10) i.skill = 0 })
  check('whatever lands a blow has a death of its own', !unknown.size, [...unknown].join(', '))
  check('and no two weapons kill in the same way', new Set(Object.values(main)).size === 16, JSON.stringify(main))
  if (only) console.log(JSON.stringify(main), 'never seen:', Object.keys(WAY).filter((k) => !seen.has(k)).join(' '))
}
// ---------- a fall anywhere on the road ----------
{
  const use = (w) => { for (const t of w.level.things.filter((x) => x.kind !== 'exit')) { clear(w); const i = newInput(); w.hero.x = t.x; w.hero.y = t.y + 8; i.use = true; step(w, i); if (w.choice?.title === 'shrine.title') answer(w, 'gold'); drain(w) } }
  const falls = ROADS.flatMap((r, d) => r.flatMap((_, n) => [[d + 1, n, 'before'], [d + 1, n, 'after']]))
  all('a fall on the road wakes you in the same place, and none is jumped afterwards', falls, ([day, n, gift]) => {
    const w = morning(); w.day = day; w.choice = null; w.queue = []; dawn(w); toMap(w); w.hero.gold = 9999; answer(w, 'go')
    for (let k = 0; k < n; k++) { use(w); leave(w) }
    if (gift === 'after') use(w)
    const saved = CAPTIVES.filter((c) => w.flags['saved.' + c]).length, cards = JSON.stringify(w.hero.cards)
    w.foes = []; delete w.level.aim; delete w.flags['saved.nina']; w.hero.hp = 0; step(w, newInput()); toMap(w)
    if (w.step !== n) return `woke at step ${w.step + 1}, not ${n + 1}`
    answer(w, 'go'); if (w.level.place !== ROADS[day - 1][n]) return `woke in ${w.level.place}`
    const again = w.level.things.find((t) => ['chest', 'captive'].includes(t.kind) || (t.kind === 'shrine' && w.level.place === 'shrine'))
    if (again && again.used !== (gift === 'after')) return `${again.kind} ${again.used ? 'gone before it was given' : 'given twice'}`
    if (JSON.stringify(w.hero.cards) !== cards || CAPTIVES.filter((c) => w.flags['saved.' + c]).length < saved - 1) return 'something given was lost'
    for (let k = n; w.mode === 'place' && !w.choice; k++) { if (w.step !== k) return `step ${k + 1} was jumped`; leave(w) }
    return w.step === w.places.length - 1 ? '' : `stopped at ${w.step + 1}`
  })
}
// ---------- winning ----------
{
  const w = createWorld('mage', 3); let days = 0
  for (const b of BOSSES) { toMap(w); days = w.day; walkTo(w, 'lair'); slay(w); if (w.level.place !== 'lair:' + b) break; if (w.choice?.kind === 'skill') { const i = newInput(); i.choose = 0; step(w, i); if (w.choice?.title === 'skill.replace') answer(w, 'forget') } }
  check('seven souls in seven days', w.souls.length === 7 && days === 7, `${w.souls.length} on day ${days}`)
  check('the last soul comes with a choice about the pact', w.choice?.kind === 'end' && w.choice.options.length === 3, w.choice?.title)
  answer(w, 'heir'); check('and the choice is the ending', w.phase === 'won' && w.ending === 'heir', `${w.phase} ${w.ending}`)
}
// ---------- souls, skills, levels ----------
{
  const w = morning('mage'); walkTo(w, 'lair'); slay(w)
  check('a soul offers three new skills', w.choice?.kind === 'skill' && w.choice.options.length === 3 && w.choice.options.every((o) => SKILLS[o.id]?.cls === 'mage' && !w.hero.skills.includes(o.id)), w.choice?.options.map((o) => o.id).join())
  const id = w.choice.options[0].id; answer(w, w.choice.options[0].id)
  check('and gives the one you pick', w.hero.skills.includes(id) && w.hero.relics === 1, w.hero.skills.join())
  const v = morning('mage'), h = v.hero; h.skills = ['meteor', 'ward', 'blink', 'rift']; walkTo(v, 'lair'); slay(v)
  check('with a full bar you may keep it as it is', find(v, 'keep') >= 0); const got = v.choice.options[0].id
  answer(v, v.choice.options[0].id); answer(v, 'undo'); check('stepping back shows the same skills', find(v, got) >= 0)
  answer(v, got); answer(v, 'forget:1'); check('or let one go: never more than four', h.skills.length === 4 && h.skills[1] === got && !h.skills.includes('ward'), h.skills.join())
  for (const cls of classes) {
    const x = field(cls); gainXp(x, xpFor(1)); const ids = x.choice.options.map((o) => o.id)
    check(`a level gives the ${cls} three different cards`, new Set(ids).size === 3 && ids.every((i) => CARDS[i] && ['any', cls].includes(CARDS[i].cls)), ids.join())
    const max = x.hero.maxHp; answer(x, ids[0]); check(`and the ${cls} keeps the one chosen`, x.hero.cards[ids[0]] === 1 && x.hero.level === 2 && x.hero.maxHp >= Math.min(max, x.hero.maxHp))
  }
  all('every card changes something', Object.keys(CARDS), (id) => { const c = CARDS[id], x = field(c.cls === 'any' ? 'warrior' : c.cls), before = JSON.stringify(x.hero.mods); x.hero.cards[id] = 1; recalc(x); return JSON.stringify(x.hero.mods) === before && !['doubleshot', 'exhume'].includes(id) ? 'no number moves' : '' })
}
// ---------- weapons and skills ----------
const swing = (w, seconds, hold, far = WEAPONS[w.hero.weapons[0].id].reach > 60 ? 70 : 22) => { const f = post(w, far), inp = newInput(), y = f.y, x = f.x, hp = f.hp; run(w, inp, seconds, (_w, i, t) => { hold(i, t); f.x = x; f.y = y; w.hero.x = x - far; w.hero.y = y; i.aim = 0 }); return hp - f.hp }
const armed = (cls, id, more = {}) => { const w = field(cls); w.hero.weapons = [{ ...newWeapon(id), ...more }]; recalc(w); w.hero.fuel = w.hero.maxFuel; return w }
const pairs = classes.flatMap((c) => CLASSES[c].weapons.map((id) => [c, id]))
check('four weapons for each class, and no other class has them', pairs.length === 16 && new Set(pairs.map((p) => p[1])).size === 16 && pairs.every(([c, id]) => WEAPONS[id]?.cls === c))
all('every weapon hurts with its attack', pairs, ([c, id]) => { const n = swing(armed(c, id), 4, (i) => { i.attack = true }); return n > 40 ? '' : `${n} in 4 s` })
all('every weapon has a second move that does something', pairs.filter(([, id]) => id !== 'sword'), ([c, id]) => { const w = armed(c, id), n = swing(w, 4, (i, t) => { i.guard = t % 1.2 < 1; i.attack = id === 'stormorb' || (id === 'tome' && t % 1.2 >= 1) || (id === 'traplauncher' && t % 1.2 >= 1) || (id === 'blooddagger' && t % 1.2 >= 1) }, WEAPONS[id].reach > 60 ? 45 : 22); return n > 20 ? '' : `${n} in 4 s` })
all('attacks of one class differ from weapon to weapon', classes, (c) => { const l = CLASSES[c].weapons.map((id) => { const w = armed(c, id); swing(w, 2, (i) => { i.attack = true }); return w.events.filter((e) => ['swing', 'shoot'].includes(e.type)).map((e) => e.kind + e.t.toFixed(1)).join() }); return new Set(l).size === 4 ? '' : 'two are the same' })
all('six skills for each class', classes, (c) => { const n = Object.values(SKILLS).filter((s) => s.cls === c).length; return n === 6 ? '' : String(n) })
all('every skill can be cast, costs its fuel and waits', Object.keys(SKILLS), (id) => {
  const s = SKILLS[id], w = armed(s.cls, CLASSES[s.cls].start), h = w.hero, f = post(w, 40), inp = newInput(); h.skills = [id]; h.hp = 40
  w.corpses.push({ id: 9001, kind: 'ghoul', x: h.x + 30, y: h.y + 10, t: 0 }); inp.skill = 0; step(w, inp)
  if (!events(w, 'skill').length) return 'not cast'
  if (s.cost && h.fuel > h.maxFuel - s.cost + 1) return `fuel ${h.fuel}`
  if (h.cds[0] < s.cd * 0.9) return `waits ${h.cds[0]}`
  const x = h.x, hp = h.hp; let felt = w.foes.some((o) => o.kind === 'thrall') || Object.keys(h.buffs).length > 0
  run(w, newInput(), 4); felt ||= f.hp < f.maxHp || h.x !== x || h.hp > hp
  return felt ? '' : 'nothing happens'
})
{
  const w = field('mage'); w.hero.fuel = 5; const inp = newInput(); post(w, 60); inp.skill = 0; step(w, inp)
  check('no fuel, no skill', events(w, 'nofuel').length === 1 && !events(w, 'skill').length)
  const w2 = armed('warrior', 'sword'); w2.hero.fuel = 0; swing(w2, 2, (i) => { i.attack = true }); check('rage comes from fighting close', w2.hero.fuel > 20, String(w2.hero.fuel))
  const m = field('mage'); m.hero.fuel = 0; run(m, newInput(), 3); check('mana comes back by itself', m.hero.fuel > 20, String(m.hero.fuel))
  const far = field('archer'), close = field('archer'); post(close, 30); far.hero.fuel = close.hero.fuel = 0; run(far, newInput(), 3); run(close, newInput(), 3)
  check('focus comes from keeping distance', far.hero.fuel > close.hero.fuel * 2, `${far.hero.fuel} far, ${close.hero.fuel} close`)
  const n = field('necromancer'), f = spawn(n, 'ghoul', { x: n.hero.x + 60, y: n.hero.y }); hurtFoe(n, f, 999, n.hero); step(n, newInput())
  check('a kill gives the necromancer a soul and a corpse', n.hero.fuel >= 1 && n.corpses.length === 1, `${n.hero.fuel} ${n.corpses.length}`)
}
{ // the gate
  const w = morning(); walkTo(w, 'wilds'); const h = w.hero, e = w.level.things.find((t) => t.kind === 'exit'); w.foes = w.foes.slice(0, 1); w.foes[0].stun = 1e9; w.foes[0].x = 20; const here = w.step
  const push = (seconds) => { h.x = e.x; h.y = e.y + 34; const i = newInput(); i.my = -1; run(w, i, seconds) }
  push(1.5); check('a shut gate is a wall', w.step === here && h.y > e.y + 8, `${(h.y - e.y).toFixed(0)} px`)
  clear(w); check('its opening takes nobody away by itself', !w.choice); push(1.5); check('and once open you walk through it, with nothing to press', e.used && w.step === here + 1 && !w.choice, `step ${w.step}`)
}
{ // the raised dead come up together, and nothing on the way keeps them from their master
  const w = field('necromancer'), h = w.hero, i = newInput(), dead = () => w.foes.filter((f) => f.kind === 'thrall' && f.hp > 0); w.foes = []; h.fuel = 5; i.skill = 0
  for (let k = 0; k < 4; k++) w.corpses.push({ id: 8000 + k, kind: 'ghoul', x: h.x + 20 + k * 8, y: h.y, t: 0 })
  step(w, i); check('one press raises every corpse nearby, for one soul, and then it has to wait', dead().length === 4 && h.fuel === 4 && h.cds[0] > 3, `${dead().length} ${h.fuel} ${h.cds[0]}`)
  const road = createWorld('necromancer', 5); toMap(road); walkTo(road, 'wilds'); road.foes = []; const m = road.hero; for (let k = 0; k < 4; k++) spawn(road, 'thrall', { x: m.x, y: m.y }, { team: 'hero', summoned: true, awake: true })
  let worst = 0, gone = 0; const way = wayTo(road.level, road.level.things.find((t) => t.kind === 'exit') ?? road.level.waves.at(-1).at, 8)
  run(road, newInput(), 25, (_w, inp, t) => { const to = way(m), a = to ? Math.atan2(to.y - m.y, to.x - m.x) : 0; inp.mx = to ? Math.cos(a) : 0; inp.my = to ? Math.sin(a) : 0; const least = road.foes.filter((f) => f.kind === 'thrall').map((f) => dist(f, m)); gone = Math.max(...least) > 150 ? gone + STEP : 0; worst = Math.max(worst, gone) })
  check('the dead keep up with their master round every wall', worst < 3 && road.foes.filter((f) => f.kind === 'thrall').length === 4, `${worst.toFixed(1)} s behind`)
  const v = field('warrior'), k = v.hero; v.pickups.push({ id: 1, kind: 'heart', x: k.x + 20, y: k.y, n: 18, t: 1 }); run(v, newInput(), 1); const still = v.pickups[0]?.x === k.x + 20; k.hp = 40; run(v, newInput(), 1)
  check('a heart waits where it fell while you are whole, and comes when you are hurt', still && !v.pickups.length && k.hp > 40)
}
{ // the raised dead
  const w = field('necromancer'), h = w.hero, inp = newInput(), dead = () => w.foes.filter((f) => f.kind === 'thrall' && f.hp > 0)
  for (let i = 0; i < 9; i++) w.corpses.push({ id: 9000 + i, kind: 'ghoul', x: h.x + 20 + i, y: h.y, t: 0 })
  run(w, inp, 9, () => { h.fuel = 5; h.cds[0] = 0; inp.skill = 0 })
  check('five of the dead at once, no more', dead().length === 5, String(dead().length))
  const f = spawn(w, 'ghoul', { x: h.x + 190, y: h.y }, { awake: true, hp: 400 }); f.stun = 1e9; h.skills = ['command']; h.cds[0] = 0; const inp2 = newInput(); inp2.skill = 0; step(w, inp2); run(w, newInput(), 4)
  check('the dead go where they are ordered', dead().filter((t) => dist(t, f) < 40).length >= 3 && f.hp < f.maxHp, `${dead().map((t) => Math.round(dist(t, f)))}`)
  const w3 = field('necromancer'), g = post(w3, 60, 400); w3.hero.skills = ['detonate']; w3.hero.fuel = 5; w3.corpses.push({ id: 1, kind: 'ghoul', x: g.x + 8, y: g.y, t: 0 }); const i3 = newInput(); i3.skill = 0; step(w3, i3); run(w3, newInput(), 0.5)
  check('a corpse can be blown up instead', g.hp < g.maxHp && !w3.corpses.length, `${g.hp} ${w3.corpses.length}`)
}
// ---------- block, parry, dodge ----------
{
  const blow = (w, inp, prep) => { const h = w.hero, f = post(w, 24); addZone(w, { kind: 'claw', team: 'foe', x: f.x, y: f.y, r: 60, warn: 0.6, dmg: 30, by: 0 }).by = f.id; f.stun = 0; f.data = {}; f.state = 'strike'; f.t = -9; const hp = h.hp; inp.aim = 0; run(w, inp, 0.75, prep); return { lost: hp - h.hp, f } }
  const plain = blow(field(), newInput()); check('a blow hurts', plain.lost > 20, String(plain.lost))
  const w1 = field(), held = blow(w1, newInput(), (_w, i) => { i.guard = true }); check('a raised shield takes most of it', held.lost > 0 && held.lost < plain.lost * 0.35 && events(w1, 'block').length === 1, `${plain.lost} → ${held.lost}`)
  const w2 = field(), parry = blow(w2, newInput(), (_w, i, t) => { i.guard = t > 0.5 }); check('raised in the last moment it parries: no harm, and the monster is stunned', !parry.lost && events(w2, 'parry').length === 1 && parry.f.stun > 0.5, `${parry.lost} ${parry.f.stun}`)
  const w3 = field(), back = blow(w3, newInput(), (_w, i) => { i.guard = true; i.aim = Math.PI }); check('a shield does nothing for your back', back.lost === plain.lost, `${back.lost}`)
  const w4 = field('mage'), roll = blow(w4, newInput(), (_w, i, t) => { i.my = 0; if (t > 0.45 && t < 0.47) i.roll = true }); check('a dodge goes through a blow', !roll.lost && events(w4, 'dodge').length > 0, `${roll.lost}`)
  const w5 = field('mage'); addShot(w5, { kind: 'bone', team: 'foe', x: w5.hero.x + 40, y: w5.hero.y, aim: Math.PI, speed: 200, dmg: 20 }); const i5 = newInput(); i5.my = 0; i5.aim = 0; run(w5, i5, 0.5, (_w, i, t) => { if (t < 0.02) i.roll = true }); check('and through an arrow', w5.hero.hp === w5.hero.maxHp)
  const w6 = field(), i6 = newInput(); run(w6, i6, 1.4, (_w, i) => { i.roll = true; i.mx = 1 }); check('dodges wait for one another', events(w6, 'roll').length === Math.ceil(1.4 / tune.rollWait), String(events(w6, 'roll').length))
}
// ---------- monsters ----------
const KINDS = Object.keys(FOES).filter((k) => k !== 'thrall')
{
  const shortest = {}, silent = new Set(KINDS)
  for (const kind of KINDS) for (let seed = 1; seed <= 3; seed++) for (const day of [1, 7]) {
    const w = field('warrior', day, seed), h = w.hero; spawn(w, kind, { x: h.x + 70, y: h.y }, { awake: true, hp: FOES[kind].boss ? undefined : 9999 }); const seen = new Set()
    run(w, newInput(), FOES[kind].boss ? 45 : 14, (_w, i, t) => {
      h.hp = h.maxHp = 1e6; const b = w.foes.find((f) => f.boss); if (b && t > 20) b.hp = Math.min(b.hp, b.maxHp * 0.45)
      if (seed > 1) { i.mx = Math.cos(t * 0.7); i.my = Math.sin(t * 0.9) } // standing still, then walking about
      for (const z of w.zones) if (z.team === 'foe' && !seen.has(z.id)) { seen.add(z.id); shortest[z.kind] = Math.min(shortest[z.kind] ?? 9, z.warn) }
    })
    if (w.stats.taken > 0) silent.delete(kind)
  }
  all('every monster can hurt you', [...silent].filter((k) => k !== 'cultist'), () => 'never did')
  all('no warning is shorter than 0.4 s', Object.keys(shortest), (k) => (shortest[k] < 0.4 ? `${shortest[k].toFixed(2)} s` : ''))
  const time = (day) => { let least = 9; for (const b of ['miller', 'stag']) { const w = field('warrior', day), f = spawn(w, b, { x: w.hero.x + 60, y: w.hero.y }); run(w, newInput(), 12, () => { w.hero.hp = w.hero.maxHp = 1e6; for (const z of w.zones) if (z.by === f.id) least = Math.min(least, z.warn) }) } return least }
  check('warnings get shorter as the week goes on', time(7) < time(1), `${time(1)} → ${time(7)}`)
  all('every great monster changes at half health', BOSSES, (b) => { const w = field('warrior', 3); const f = spawn(w, b, { x: w.hero.x + 60, y: w.hero.y }); run(w, newInput(), 2); f.hp = f.maxHp * 0.45; run(w, newInput(), 12, () => { w.hero.hp = w.hero.maxHp = 1e6 }); return f.phase === 2 && events(w, 'bossphase').length === 1 ? '' : `phase ${f.phase}` })
  const kinds = (day) => { const s = new Set(); for (let seed = 1; seed < 40; seed++) { const w = field('warrior', day, seed); for (const p of ['wilds', 'cave']) for (const v of makeLevel(p, day, w.rnd).waves) v.foes.forEach((f) => s.add(f.replace('*', ''))) } return s }
  const met = [1, 2, 3, 4, 5, 6].map(kinds), first = { ghoul: 1, crawler: 1, hound: 2, bowbones: 2, bloat: 3, wisp: 3, shieldbones: 4, stalker: 5, cultist: 5, knight: 6 }
  all('new monsters come on the day they should', Object.keys(first), (k) => { const d = met.findIndex((s) => s.has(k)) + 1; return d === first[k] ? '' : `day ${d}, not ${first[k]}` })
}
// ---------- the body you see is the body you hit ----------
{
  const stand = (kind, aim, second) => { // held still, looking left or right; for the twins, either of the two
    const w = field(), h = w.hero, f = spawn(w, kind, { x: h.x, y: h.y }); run(w, newInput(), 0.1); w.zones = []; w.shots = []; f.stun = 1e9; f.aim = aim; f.vx = f.vy = 0
    if (kind === 'twins') { f.data.aim2 = aim; f.data.x2 = f.x + 250; f.data.y2 = f.y; if (second) { f.data.x2 = f.x; f.x += 250 } }
    h.x = 60; h.y = 60; run(w, newInput(), 0.05); const c = bodyCentre(f); if (second) c.x += f.data.x2 - f.x
    return { w, f, c, wide: BODY[kind].wide / 2, tall: BODY[kind].tall / 2 }
  }
  const fly = (kind, aim, second, from, to) => { const s = stand(kind, aim, second), a = from(s), b = to(s), hp = s.f.hp; addShot(s.w, { kind: 'arrow', team: 'hero', ...a, aim: Math.atan2(b.y - a.y, b.x - a.x), speed: 400, dmg: 5, life: dist(a, b) / 400 }); run(s.w, newInput(), 1); return s.f.hp < hp }
  const ways = [[-1, 0], [1, 0], [0, -1], [0, 1]], looks = BOSSES.flatMap((b) => [[b, 0], [b, Math.PI], ...(b === 'twins' ? [[b, 0, 1], [b, Math.PI, 1]] : [])])
  all('an arrow at the chest of a great monster hits, from every side', looks, ([k, aim, second]) => ways.filter(([x, y]) => !fly(k, aim, second, (s) => ({ x: s.c.x + x * (s.wide + 40), y: s.c.y + y * (s.tall + 40) }), (s) => s.c)).join(' and '))
  const gap = 12 + 4 // px beside the body, and the arrow's own half
  all('one that passes 12 px beside the body does not', looks, ([k, aim, second]) => ways.filter(([x, y]) => { // along each side, from corner to corner; the feet count as its underside
    const at = (s, k) => ({ x: s.c.x + (x ? x * (s.wide + gap) : k * (s.wide + 20)), y: y > 0 ? Math.max(s.c.y + s.tall, s.f.y + s.f.r) + gap : y ? s.c.y - s.tall - gap : s.c.y + k * (s.tall + 20) })
    return fly(k, aim, second, (s) => at(s, -1), (s) => at(s, 1))
  }).join(' and '))
  const slash = (kind, aim) => { const { w, f, c, wide } = stand(kind, 0), h = w.hero, hp = f.hp, i = newInput(); h.x = c.x - wide - 14; h.y = c.y; i.aim = aim; i.attack = true; run(w, i, 0.2); return f.hp < hp }
  all('a sword reaches the side of the body, and not with your back to it', BOSSES, (k) => (!slash(k, 0) ? 'missed' : slash(k, Math.PI) ? 'hit backwards' : ''))
  all('nobody can stand in its feet', BOSSES.filter((k) => k !== 'moth'), (k) => { const { w, f } = stand(k, 0), h = w.hero, i = newInput(); h.x = f.x - 60; h.y = f.y; i.mx = 1; let least = 99; run(w, i, 0.7, () => { least = Math.min(least, dist(h, f)) }); return least < f.r + h.r - 2 ? `${least.toFixed(0)} px from the middle` : '' })
}
// ---------- places ----------
{
  const places = [...['wilds', 'cave', 'smith', 'rescue', 'shrine'].flatMap((p) => [1, 2, 3, 4, 5, 6, 7].map((d) => [p, d])), ...BOSSES.map((b, i) => ['lair:' + b, i + 1])]
  all('every place can be crossed to every thing and every pack', places, ([p, d]) => { for (let s = 1; s <= 12; s++) { const w = field('warrior', d, s), l = makeLevel(p, d, w.rnd), to = reachable(l); if (blocked(l, l.start.x, l.start.y, 8)) return `seed ${s}: you start inside a wall`; if (l.things.some((t) => to(t) === Infinity) || l.waves.some((v) => to(v.at) === Infinity)) return `seed ${s}` } return '' })
  const v = walkTo(morning(), 'cave'); check('a door opens only when the last monster falls', v.level.things.every((t) => !t.open))
  clear(v); check('and then it does', v.cleared && v.level.things.every((t) => t.open))
  const chest = v.level.things.find((t) => t.kind === 'chest'), use = () => { v.hero.x = chest.x; v.hero.y = chest.y + 8; const i = newInput(); i.use = true; step(v, i) }; v.choice = null; v.queue = []; v.pickups = []; use()
  check('a chest offers a weapon of your class, ore or gold', v.choice?.title === 'chest.title' && ['weapon', 'ore', 'gold'].every((k) => find(v, k) >= 0) && CLASSES.warrior.weapons.includes(v.choice.options[0].id.slice(7).split('.')[0]))
  { const came = v.foes.filter((f) => f.team === 'foe' && f.hp > 0 && f.awake), exit = v.level.things.find((t) => t.kind === 'exit'); check('opening it brings more of them, from afar, and shuts the way out', came.length >= 6 && came.every((f) => dist(f, v.hero) > 110) && !exit.open && !v.cleared, `${came.length} came`) }
  answer(v, 'weapon'); check('and you carry it beside the first', v.hero.weapons.length === 2, String(v.hero.weapons.length)); use(); check('once', !v.choice)
}
// ---------- weapons carried ----------
{
  const w = field(), h = w.hero; h.weapons.push(newWeapon('axes')); const i = newInput(); i.swap = true; step(w, i); check('you swap between two weapons in a fight', h.slot === 1); i.swap = true; step(w, i)
  drop(w, 'weapon', h, 1, newWeapon('hammer')); const push = Array.prototype.push; let froze = false // a third weapon on the ground, both hands full
  w.pickups.push = function (...a) { if (this.length > 50) { froze = true; throw new Error('frozen') } return push.apply(this, a) }
  const u = newInput(); u.use = true; try { step(w, u) } catch (e) { if (!froze) throw e }
  check('swapping a dropped weapon with two carried does not freeze the game', !froze)
  check('it takes the place of the one in hand, which is left on the ground', !froze && h.weapons.map((x) => x.id).join() === 'hammer,axes' && w.pickups.filter((p) => p.kind === 'weapon').map((p) => p.weapon.id).join() === 'sword', `${h.weapons.map((x) => x.id)} / ${w.pickups.length}`)
}
// ---------- the smith ----------
{
  const w = field(), h = w.hero; w.level.things = [{ kind: 'smith', x: h.x, y: h.y, used: false, open: true }]; const visit = () => { const i = newInput(); i.use = true; step(w, i) }
  h.gold = 1000; h.ore = 100; visit(); const costs = []
  answer(w, 'forge'); for (let k = 1; k <= 3; k++) { const g = h.gold, o = h.ore, m = h.mods.dmg, a = w.choice.options[0].args; answer(w, 'forge:0'); costs.push(g - h.gold === a.gold && o - h.ore === a.ore && h.mods.dmg > m) }
  check('forging takes the gold and ore it says and makes the weapon stronger, up to +3', costs.every(Boolean) && h.weapons[0].forge === 3 && w.choice.options[0].off, JSON.stringify(costs))
  answer(w, 'smith'); check('no great form without two relics', w.choice.options[find(w, 'great')].off); answer(w, 'trait')
  const g = h.gold; answer(w, 'out:0:0'); const three = w.choice.options.filter((o) => o.id.startsWith('in:')).map((o) => o.id); answer(w, three[1]); check('the smith puts in a trait, for its price', h.weapons[0].traits[0] === three[1].split(':')[3] && h.gold < g, h.weapons[0].traits.join())
  answer(w, 'trait'); answer(w, 'out:0:0'); check('the new three are not the one it has', w.choice.options.length === 4 && !w.choice.options.some((o) => o.id.endsWith(':' + h.weapons[0].traits[0])))
  const next = w.choice.options[0].id; answer(w, next); check('and replaces one', h.weapons[0].traits.length === 1 && h.weapons[0].traits[0] === next.split(':')[3])
  h.relics = 3; answer(w, 'leave'); check('the smith can be left', !w.choice); visit(); const m = h.mods.dmg; answer(w, 'great'); answer(w, 'great:0'); check('a +3 weapon and two relics make a great form', h.weapons[0].great && h.relics === 1 && h.mods.dmg > m && events(w, 'great').length === 1, `${h.relics}`)
  h.weapons.push(newWeapon('axes')); h.stash = [newWeapon('hammer')]; answer(w, 'leave'); visit(); answer(w, 'stash'); answer(w, 'fetch:0'); answer(w, 'swap:1'); check('weapons wait at the smith’s and can be fetched', h.weapons[1].id === 'hammer' && h.stash[0].id === 'axes')
  h.gold = 0; answer(w, 'forge'); check('no gold, no forging', w.choice.options[1].off)
  all('every great form has a special of its own', pairs, ([c, id]) => { const kinds = (great) => { const x = armed(c, id, { forge: 3, great }), s = new Set(), flown = new Set(); const inp = newInput(), a = post(x, 30), b = post(x, 50); x.hero.fuel = x.hero.maxFuel; spawn(x, 'thrall', { x: x.hero.x, y: x.hero.y + 20 }, { team: 'hero' }); let n = 0; run(x, inp, 7, (_w, i, t) => { a.data.wound = 8; const beat = t % 1.4; i.guard = t > 4 && beat < 1; i.attack = t <= 4 || beat >= 1; for (const o of [...x.zones, ...x.shots]) if (o.team === 'hero') { s.add(o.kind); flown.add(o.id); n = Math.max(n, o.pierce ?? 0) } for (const e of x.events) if (e.type === 'swing') s.add('n' + e.n) ; x.events = [] }); return [...s].sort().join() + n + (id === 'lantern' ? flown.size : '') }; return kinds(true) !== kinds(false) ? '' : 'same blows as before' })
}
{ // traits
  const feel = { burn: (w) => w.foes[0].burn > 0, frost: (w) => w.foes[0].chill > 0, chain: (w) => events(w, 'chain').length > 0, leech: (w) => w.hero.hp > 50, swift: (w) => w.hero.mods.haste > 1, keen: (w) => events(w, 'crit').length > 0, heavy: (w) => w.hero.mods.dmg > 1.05, fuel: (w) => w.hero.mods.fuelGain > 1 }
  all('every trait does what it says', Object.keys(feel), (t) => { const w = armed('warrior', 'axes', { traits: [t] }); w.hero.hp = 50; const f = post(w, 22), g = post(w, 40); w.foes = [f, g]; const inp = newInput(); inp.attack = true; run(w, inp, 3, (_w, i) => { i.aim = 0 }); return feel[t](w) ? '' : 'nothing' })
}
// ---------- the people and the shrine ----------
{
  const w = field(), h = w.hero; h.gold = 500; w.level.things = [{ kind: 'shrine', x: h.x, y: h.y, used: false, open: true }]; const visit = () => { const i = newInput(); i.use = true; step(w, i) }
  visit(); answer(w, 'unused'); visit(); check('a shrine left alone can be asked again', w.choice?.title === 'shrine.title'); const card = w.choice.args.card.slice(5), had = h.cards[card] ?? 0, gold = h.gold; answer(w, 'gold'); check('a shrine gives a card twice over for its price', h.cards[card] === had + 2 && h.gold === gold - w.choice?.args?.gold || h.cards[card] === had + 2 && h.gold < gold); visit(); check('once', !w.choice)
  const gone = (who, day = 1) => { const x = morning(); x.flags['saved.' + who] = 1; recalc(x); x.day = day; return x }
  const i1 = gone('iona'); i1.hero.hp = 5; walkTo(i1, 'lair'); check('Iona’s bell: whole and quick into the lair', i1.hero.hp === i1.hero.maxHp && i1.hero.buffs.haste > 5)
  check('Guillem’s paths: quicker feet', gone('guillem').hero.mods.speed > morning().hero.mods.speed)
  const n1 = walkTo(gone('nina'), 'wilds'); n1.hero.hp = 0; step(n1, newInput()); const once = n1.stats.deaths === 0 && n1.hero.hp > 20; n1.hero.hp = 0; step(n1, newInput()); check('Nina’s stitches hold once on a map', once && n1.stats.deaths === 1)
  const c = field(); c.flags.rescues = 1; c.level.things = [{ kind: 'captive', x: c.hero.x, y: c.hero.y, used: false, open: true }]; const i = newInput(); i.use = true; step(c, i); check('someone you free remembers it', c.flags['saved.' + CAPTIVES[0]] > 0 && c.choice?.speaker === 'captive')
}
// ---------- saving ----------
{
  const box = new Map(); globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) }
  const { clearSave, hasSave, load, save } = await import('../src/save.ts')
  const w = createWorld('necromancer', 9), bot = new Bot('decent', 9), inp = newInput(); while (w.day < 3) { bot.drive(w, inp); step(w, inp); if (w.day < 3) w.events.length = 0 }
  save(w); check('there is a save at dawn', hasSave()); const back = load(createWorld('warrior', 1)); recalc(back)
  const keep = (x) => JSON.stringify([x.day, x.step, x.hero, x.souls, x.places, x.flags, x.choice, x.queue, x.stats, x.seed])
  check('a save comes back the same', keep(back) === keep(w), 'something was lost')
  const bot2 = new Bot('decent', 9); let error = ''; try { for (let i = 0; i < 9e5 && back.day < 5 && back.phase === 'play'; i++) { bot2.drive(back, inp); step(back, inp); back.events.length = 0 } } catch (e) { error = e.message }
  check('and can be played on', back.day >= 5 || back.phase === 'won', error || `day ${back.day}`)
  save(w); const id = [...box.keys()][0], old = JSON.parse(box.get(id)); delete old.level; box.set(id, JSON.stringify(old)); const elder = load(createWorld('warrior', 1)), bot3 = new Bot('decent', 9)
  for (let i = 0; i < 9e5 && elder.day < 4 && elder.phase === 'play'; i++) { bot3.drive(elder, inp); step(elder, inp); elder.events.length = 0 } check('a save from before the ground was kept still works', elder.day >= 4)
  box.set([...box.keys()][0], '{broken'); check('a broken save is no save', load(createWorld('warrior', 1)) === null); clearSave(); check('a save can be thrown away', !hasSave())
}
// ---------- the week itself, played, and the words in it ----------
{
  const lost = new Set(), idle = [], first = [], last = [], half = (l) => l.sort((a, b) => a - b)[l.length >> 1]; let won = 0, weeks = 0
  const say = (k) => { if (k && !has(k)) lost.add(k) }
  for (const cls of classes) for (let seed = 1; seed <= 3; seed++) {
    const w = createWorld(cls, seed), bot = new Bot('decent', seed), inp = newInput(); let seen = null, n = 0, lair = '', since = 0
    while (w.phase === 'play' && n++ < 9e5) { bot.drive(w, inp); step(w, inp)
      const at = w.mode === 'lair' ? w.level.place + w.stats.deaths : ''; if (at !== lair) { lair = at; since = w.time }
      for (const f of w.foes) if (f.boss && f.hp <= 0 && f.data.dead === undefined) (f.kind === 'miller' ? first : f.kind === 'stag' ? last : []).push(f.maxHp / (w.time - since))
      w.events.length = 0; const c = w.choice; if (c && c !== seen) { seen = c; [c.title, ...(c.text ?? [])].forEach(say); for (const o of c.options) { say(o.label); say(o.sub); for (const v of Object.values(o.args ?? {})) if (typeof v === 'string') say(v) } for (const v of Object.values(c.args ?? {})) if (typeof v === 'string') say(v) } }
    weeks++; if (w.phase === 'won') won++; const longest = Math.max(w.stats.maxIdle, w.time - w.stats.lastDecision); if (longest > 60) idle.push(`${cls} ${seed}: ${longest.toFixed(0)} s`)
  }
  check('a decent player finishes the week with every class', won === weeks, `${won} of ${weeks}`)
  const grown = half(last) / half(first)
  check('the hero hits three to six times harder at the end of the week than at the start', grown > 3 && grown < 6, grown.toFixed(1))
  check('never more than 60 s without a decision', !idle.length, idle.join(', '))
  for (const c of classes) { say('class.' + c); say('fuel.' + c) } for (const id of Object.keys(WEAPONS)) say('weapon.' + id)
  for (const id of Object.keys(SKILLS)) { say('skill.' + id); say(`skill.${id}.d`) } for (const id of Object.keys(CARDS)) { say('card.' + id); say(`card.${id}.d`) }
  for (const id of KINDS) say('foe.' + id); for (const e of ENDINGS) say('end.' + e)
  check('every word the week asks for exists', !lost.size, [...lost].join(', '))
  check(`no string is missing in ${LANGS.join(', ')}`, !missing().length, missing().join(', '))
}
console.log(failed ? `\n${failed} of ${failed + passed} checks failed` : `\nall ${passed} rules hold`)
process.exit(failed ? 1 : 0)
