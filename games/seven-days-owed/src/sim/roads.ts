// The rules of the roads: what opens the gate of each place. A road has one idea and turns it in each of its three places, so no two ask for
// the same thing. Each idea rehearses what the road's great monster will ask for. (?roads=today plays the week as it was: everybody must fall.)
//   1 village    nothing · key: a thief runs off with the key of the gate · nothing
//   2 graveyard  graves: stand on each until it closes · restless: closed ones open again, have all shut at once · feed: they must fall on top of it
//   3 marsh      lantern: stay in a light that walks · lamps: the light is yours and burns down, from lamp to lamp · tide: cross from island to island
//   4 wood       chase: the dark comes behind you · closing: it comes from every side, each one that falls gives light back · calm: a rest by the fire
//   5 crypt      pair: two captains fall together or not at all · turns: only one of the two is flesh at a time · cords: cut what holds him up first
//   6 moor       hold: stay in the circle · ward: they come for the one who is tied up, not for you · twin: the fire jumps between two circles
//   7 court      three of those ideas, each in one of its turns, others every week
// And once on each road, when a gate has just opened, its great monster comes to look at you (visit, below).
import { STEP, TAU, angle, blocked, clamp, decided, dist, drop, emit, heal, pick, rng, sight, walk, type Aim, type AimKind, type Foe, type Level, type PlaceOffer, type Vec, type World } from './core.ts'
import { FOES } from './content.ts'
import { flood, pack, wayTo } from './levels.ts'
import { gainXp, spawn } from './sim.ts'
import { tune } from '../tuning.ts'

const WEEK: (AimKind | '')[][] = [['', 'key', ''], ['graves', 'restless', 'feed'], ['lantern', 'lamps', 'tide'], ['chase', 'closing', 'calm'], ['pair', 'turns', 'cords'], ['hold', 'ward', 'twin']]
const LAST: AimKind[][] = [['graves', 'restless', 'feed'], ['lantern', 'lamps', 'tide'], ['chase', 'closing'], ['pair', 'turns', 'cords'], ['hold', 'twin']] // nobody is tied up in the court
export function ruleOf(w: World, step: number, day = w.day): AimKind | '' {
  if (!w.flags.varied || !w.places[step] || w.places[step].kind === 'lair') return ''
  if (day < 7) return WEEK[day - 1][step]
  const r = rng(w.seed * 7 + 3), left = [...LAST], three: AimKind[] = []
  while (three.length < 3) { const turns = left.splice(Math.floor(r() * left.length), 1)[0]; three.push(turns[Math.floor(r() * turns.length)]) }
  return three[step]
}

// ---------- when it begins, and when it is done ----------
const at = (f: Vec, p: Vec, r: number) => dist(f, p) < r
const living = (w: World) => w.foes.filter((f) => f.team === 'foe' && f.hp > 0)
export function begin(w: World) {
  const l = w.level, a = l.aim; w.flags.visitT = 0; if (!a) return
  const taken = a.kind === 'chase' || a.kind === 'calm' // in the wood you take it while the dark comes, or you leave it
  for (const t of l.things) if (t.kind !== 'exit') t.open = taken && (a.kind === 'calm' || t.kind !== 'smith')
  if (w.flags.deed === w.step + 1) { w.foes = w.foes.filter((f) => f.team === 'hero'); a.done = true; opened(w); return } // it was done before the great monster felled you
  if (a.kind === 'calm') return done(w, a)
  if (a.kind === 'pair' || a.kind === 'turns') { const two = w.foes.filter((f) => f.elite).slice(0, 2); bind(two); if (a.kind === 'turns') for (const f of two) tough(f, 5) }
  if (a.kind === 'chase') { const last = l.waves[l.waves.length - 1].at; for (const f of w.foes) if (f.team === 'foe' && at(f, last, 90)) f.data.guard = 1 }
  if (a.kind === 'closing') { const f = w.foes.find((o) => o.elite); if (f) { f.data.guard = 1; tough(f, 11) } }
  if (a.kind === 'key') thief(w)
  if (a.kind === 'cords') { const s = a.spots[0], boss = w.foes.find((f) => f.elite); if (boss) { boss.x = s.x; boss.y = s.y; boss.data.held = 1; tough(boss, 4) } for (const p of a.way) { const f = w.foes.filter((o) => o.team === 'foe' && !o.elite && !o.data.cord).sort((q, r) => dist(q, p) - dist(r, p))[0]; if (f) f.data.cord = 1 } }
}
// The key goes to whoever is nearest: he takes it and runs.
function thief(w: World) { const f = living(w).sort((p, q) => dist(p, w.hero) - dist(q, w.hero))[0]; if (f) { f.data.thief = 1; tough(f, 7) } }
const tough = (f: Foe, k: number) => { f.hp = f.maxHp = Math.round(f.maxHp * k) }
function bind([a, b]: Foe[]) { if (a && b) { a.data.bond = b.id; b.data.bond = a.id } }
function opened(w: World) { w.cleared = true; for (const t of w.level.things) t.open = true }
// The deed is done: whoever is left falls, and pays as if you had fought them.
function done(w: World, a: Aim) {
  a.done = true; let xp = 0
  for (const f of living(w)) {
    if (at(f, w.hero, 260)) { f.hp = 0; continue } // sim.ts counts these one by one
    if (!f.summoned) { const d = FOES[f.kind], k = f.elite ? 3 : 1; xp += d.xp * k; w.hero.gold += Math.round(d.gold * tune.goldGain * k) }
    f.data.dead = 1; f.hp = 0
  }
  w.zones = w.zones.filter((z) => z.team !== 'foe'); w.shots = w.shots.filter((s) => s.team !== 'foe')
  opened(w)
  if (a.kind === 'calm') { heal(w, w.hero.maxHp); return decided(w) } // his fire makes you whole before her lair
  emit(w, 'clear', w.hero); heal(w, w.hero.maxHp * tune.roadRest); xp += tune.roadPay * (1 + (w.day - 1) * 0.5)
  for (let i = 0; i < 5; i++) drop(w, i > 1 ? 'gold' : 'ore', w.hero, i > 1 ? 3 + w.day * 2 : 1)
  if (w.step >= visitDay(w) && w.flags.visited !== w.day) w.flags.visitT = 1.5 // if you are gone before it comes, it tries the next place
  decided(w); gainXp(w, Math.round(xp))
}
/** How much of it is done, for the line at the top of the screen. */
export function progress(a: Aim): string {
  const s = a.spots[0]
  switch (a.kind) {
    case 'graves': case 'restless': case 'lamps': return `${a.spots.filter((q) => q.done).length}/${a.spots.length}`
    case 'feed': return `${s.n}/${a.need}`
    case 'key': return `${a.out}/${a.need}`
    case 'pair': return `${a.n}/${a.need}`
    case 'lantern': return `${Math.floor((a.n / Math.max(1, a.way.length - 1)) * 100)} %`
    case 'tide': return `${a.n}/${a.spots.length - 1}`
    case 'hold': case 'ward': return `${Math.ceil(a.need - s.n)} s`
    case 'twin': return `${Math.ceil(a.need - a.n)} s`
  }
  return ''
}

// ---------- what the rules share ----------
const CROWD = 8 // fixed: more than this round you at once and the marks on the ground cannot be read
const near = (w: World, p: Vec, r: number) => living(w).filter((f) => f.awake && at(f, p, r)).length
function come(w: World, kind: string, p: Vec, summoned = true) { // out of the ground, or out of the dark
  const a = w.rnd() * TAU, q = { x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 14 }
  const f = spawn(w, kind, blocked(w.level, q.x, q.y, 8) ? p : q, { awake: true, summoned }); emit(w, summoned ? 'raise' : 'notice', f, { kind: f.kind }); return f
}
// Water and dark take a share of your life, not a blow: neither a shield nor a dodge helps, only going back.
function bite(w: World, a: Aim, share: number) {
  if ((a.tick -= STEP) > 0) return
  a.tick = 0.5; const h = w.hero, n = Math.ceil(h.maxHp * share); h.hp -= n; h.hurtT = 0.2; w.stats.taken += n; emit(w, 'hurt', h, { n })
}
function escort(w: World, f: Foe, n: number) { for (let i = 0; i < n && near(w, f, 200) < CROWD + 2; i++) come(w, i % 3 ? 'crawler' : pick(w, ['ghoul', 'hound']), f) }
// They come in by two of the ways, `n` of them that pay as much as any other.
function wave(w: World, a: Aim, about: Vec, size: number) {
  decided(w); if (near(w, about, 400) >= CROWD) return
  for (const [i, p] of [...a.way].sort(() => w.rnd() - 0.5).slice(0, 2).entries()) for (const k of pack(w.day, i ? size - 1 : size, false, w.rnd)) come(w, k, p, a.out++ > 30)
}
const ringed = (w: World, p: Vec, r: number, kinds: string[], most: number) => { // up out of the water, all round
  for (let i = 0, n = 0; i < 12 && n < most && near(w, p, 220) < CROWD; i++) { const q = w.rnd() * TAU, o = { x: p.x + Math.cos(q) * r, y: p.y + Math.sin(q) * r * 0.8 }; if (blocked(w.level, o.x, o.y, 8)) continue; n++; come(w, pick(w, kinds), o) }
}

// ---------- the rules, one step of each ----------
const RULES: Record<AimKind, (w: World, a: Aim) => void> = {
  graves: (w, a) => graves(w, a),
  restless: (w, a) => { // a closed one holds for a while
    for (const s of a.spots) if (s.done && (s.next -= STEP) <= 0) { s.done = false; s.n = 0; s.next = 1; emit(w, 'raise', s, { kind: 'ghoul' }); decided(w) }
    graves(w, a)
  },
  feed(w, a) { // fell() counts the ones who drop inside
    const s = a.spots[0]
    if ((s.next -= STEP) <= 0 && at(w.hero, s, 260)) { s.next = tune.holdEvery; wave(w, a, s, 3) }
    if (s.n >= a.need) done(w, a)
  },
  lantern(w, a) {
    const h = w.hero, s = a.spots[0], way = a.way, fight = near(w, s, s.r) > 0
    if (at(s, h, s.r)) {
      a.out = 0; let go = tune.lanternSpeed * (fight ? 0.4 : 1) * STEP
      while (go > 0 && a.n < way.length - 1) { const to = way[a.n + 1], far = dist(s, to); if (far <= go) { s.x = to.x; s.y = to.y; a.n++; go -= far } else { s.x += ((to.x - s.x) / far) * go; s.y += ((to.y - s.y) / far) * go; go = 0 } }
      if ((s.next -= STEP) <= 0) { s.next = tune.tideEvery; ringed(w, s, 125, ['crawler', 'crawler', 'ghoul', 'ghoul', w.day > 4 ? 'stalker' : 'hound'], 3) }
    } else if ((a.out += STEP) > 1) bite(w, a, 0.04)
    if (a.n >= way.length - 1) done(w, a)
  },
  lamps(w, a) { // a.n: what is left of the flame you carry, 1 to 0
    a.n = Math.max(0, a.n - STEP / tune.lampTime)
    for (const s of a.spots) if (at(s, w.hero, s.r + 6)) { a.n = 1; if (!s.done) { s.done = true; emit(w, 'use', s, { kind: 'lamp' }); decided(w); ringed(w, s, 110, ['crawler', 'crawler', 'ghoul', w.day > 4 ? 'stalker' : 'hound'], 3) } }
    if (a.n <= 0) bite(w, a, 0.04)
    if (a.spots.every((s) => s.done)) done(w, a)
  },
  tide(w, a) { // a.tick2 goes round: dry ground first, then the water. It drowns everybody it finds outside the islands.
    a.tick2 += STEP; if (a.tick2 > tune.ebbTime + tune.floodTime) { a.tick2 = 0; decided(w) }
    for (const [i, s] of a.spots.entries()) if (!s.done && at(s, w.hero, s.r)) { s.done = true; if (i) { a.n = Math.max(a.n, i); emit(w, 'use', s, { kind: 'island' }); decided(w) } }
    if (a.n >= a.spots.length - 1) return done(w, a)
    if (a.tick2 < tune.ebbTime) return
    if (dry(a, w.hero)) a.out = 0; else if ((a.out += STEP) > 0.4) bite(w, a, 0.05)
    for (const f of living(w)) if (f.awake && !dry(a, f)) { f.summoned = true; f.hp = 0 }
  },
  chase(w, a) {
    const h = w.hero, far = depths(w.level), here = depth(w.level, far, h), end = a.need, gap = here - a.n
    if (a.t < 2.5) return
    a.n += STEP * (gap > 190 ? tune.darkSpeed * 2.4 : end - here < 330 ? tune.darkSpeed * 0.45 : tune.darkSpeed)
    if (gap < 0) bite(w, a, 0.05)
    if ((a.tick2 -= STEP) <= 0 && gap > 60) { // what lives in it runs ahead of it
      a.tick2 = tune.darkEvery; const edge = behind(w.level, far, h, a.n + 30) ?? w.level.waves[0].at
      for (let i = 0; i < 3 && near(w, h, 260) < CROWD; i++) come(w, pick(w, ['crawler', 'crawler', 'hound', w.day > 4 ? 'stalker' : 'hound']), edge)
    }
    for (const f of living(w)) if (!f.data.guard && depth(w.level, far, f) < a.n - 24) { f.summoned = true; f.hp = 0 } // it is not on your side either, but it does not mind whom it eats
    if (!living(w).some((f) => f.data.guard)) done(w, a)
  },
  closing(w, a) { // s.r: how far the light reaches; fell() gives some back
    const s = a.spots[0], guard = living(w).find((f) => f.data.guard); if (!guard) return done(w, a)
    if (!a.out) { if (!at(w.hero, s, 150)) return; a.out = 1; guard.awake = true; decided(w) } // it waits until you are in
    s.r = Math.max(46, s.r - tune.closeSpeed * STEP)
    if (at(w.hero, s, s.r)) s.n = 0; else if ((s.n += STEP) > 0.8) bite(w, a, 0.04)
    if ((s.next -= STEP) <= 0) { s.next = tune.tideEvery; decided(w); ringed(w, s, Math.min(150, s.r + 20), ['crawler', 'crawler', 'crawler', w.day > 4 ? 'stalker' : 'hound'], 3) }
  },
  calm: () => {},
  pair(w, a) {
    const s = a.spots[0]; if (!s || (s.next -= STEP) > 0) return
    const other = living(w).find((f) => f.id === s.n); a.spots = []; if (!other) return
    const f = spawn(w, a.fallen + '*', s, { awake: true, summoned: true }); f.hp = Math.round(f.maxHp * 0.5); bind([f, other]); emit(w, 'raise', f, { kind: f.kind })
  },
  turns(w, a) { // the life goes from one to the other: whoever is without it is stone
    const two = w.foes.filter((f) => f.data.bond && (f.hp > 0 || (f.data.stoned && f.data.dead === undefined))); if (!two.length) return done(w, a)
    const awake = two.some((f) => f.awake); if (awake) for (const f of two) f.awake = true
    if (awake && (a.tick2 -= STEP) <= 0) { a.tick2 = tune.turnTime; a.n = 1 - a.n; decided(w); const f = two[a.n % two.length]; emit(w, 'raise', f, { kind: f.kind }); escort(w, f, 2) }
    two.forEach((f, i) => stone(w, f, two.length > 1 && i !== a.n % 2))
  },
  cords(w) {
    const he = w.foes.find((f) => f.data.held && (f.hp > 0 || (f.data.tied && f.data.dead === undefined))); if (!he) return done(w, w.level.aim!)
    const tied = living(w).filter((f) => f.data.cord).length
    if (tied && he.data.hp0 && he.hp < he.data.hp0) { he.hp = he.data.hp0; if (he.hurtT > 0.1) emit(w, 'block', he, { kind: he.kind }) }
    he.data.hp0 = he.hp; he.data.tied = tied
  },
  hold(w, a) {
    const s = a.spots[0]
    if (!at(s, w.hero, s.r)) { s.n = Math.max(0, s.n - STEP * 0.5); return }
    if (s.n === 0) decided(w)
    s.n += STEP; if ((s.next -= STEP) <= 0 && s.n < a.need - 3) { s.next = tune.holdEvery; wave(w, a, s, 3) }
    if (s.n >= a.need) done(w, a)
  },
  ward(w, a) { // sim.ts sends them to the stake. Each one that reaches it undoes the knot a little
    const s = a.spots[0]; if (!a.out && !at(s, w.hero, 170)) return
    const hands = living(w).filter((f) => f.awake && at(f, s, s.r)).length
    s.n = clamp(s.n + STEP * (hands ? -0.35 * Math.min(hands, 4) : 1), a.n, a.need); a.tick2 = hands; a.n = Math.max(a.n, Math.floor(s.n / 10) * 10) // ten seconds won stay won: nobody guards him for ever
    if ((s.next -= STEP) <= 0 && s.n < a.need - 3) { s.next = tune.holdEvery; wave(w, a, s, 3) }
    if (s.n >= a.need) done(w, a)
  },
  twin(w, a) { // spots[a.tick] burns; the other waits
    const s = a.spots[a.tick]; if (!a.out && !at(s, w.hero, 170)) return
    if ((a.tick2 -= STEP) <= 0) { a.tick2 = tune.jumpTime; a.tick = 1 - a.tick; emit(w, 'use', a.spots[a.tick], { kind: 'fire' }); decided(w) }
    if (at(s, w.hero, s.r)) a.n += STEP
    if ((s.next -= STEP) <= 0 && a.n < a.need - 3) { for (const q of a.spots) q.next = tune.holdEvery; wave(w, a, s, 3) }
    if (a.n >= a.need) done(w, a)
  },
  key(w, a) { // away from you, to his friends; every few seconds he has to catch his breath
    const f = w.foes.find((o) => o.data.thief && o.data.dead === undefined); if (!f) return done(w, a)
    if (f.hp <= 0) return // struck down, not buried yet: fell() passes the key on
    if (!f.awake && at(f, w.hero, 150)) { f.awake = true; emit(w, 'notice', f, { kind: f.kind }); decided(w) }
    if (!f.awake) return
    const l = w.level, run = tune.walk * 0.92; f.data.led = 1; a.tick2 -= STEP
    if (a.tick2 < -1.8) { a.tick2 = 4.5; decided(w) }
    if (a.tick2 < 0) { f.state = 'pant'; f.vx = f.vy = 0; return }
    f.state = 'walk'; const to = l.waves[a.n].at
    if (at(f, to, 24)) a.n = l.waves.map((v, i) => ({ i, d: dist(v.at, f) - dist(v.at, w.hero) + w.rnd() * 60 + (i === a.n ? 999 : 0) })).sort((p, q) => p.d - q.d)[0].i
    const step = route(l, a.n)(f) ?? to; f.aim = angle(f, step); f.vx = f.vy = 0; walk(l, f, Math.cos(f.aim) * run * STEP, Math.sin(f.aim) * run * STEP)
  },
}
function graves(w: World, a: Aim) {
  const h = w.hero
  for (const s of a.spots) if (!s.done) {
    if (at(s, h, 380) && (s.next -= STEP) <= 0) { s.next = tune.graveEvery; for (let i = 0; i < 3 && near(w, s, 220) < CROWD; i++) come(w, pick(w, ['ghoul', 'ghoul', 'crawler', w.day > 4 ? 'shieldbones' : 'bowbones']), s) }
    if (!at(s, h, s.r)) continue
    if (s.n === 0) decided(w)
    if ((s.n += STEP) >= a.need) { s.done = true; s.next = tune.graveHold; emit(w, 'use', s, { kind: 'grave' }); decided(w); for (const f of living(w)) if (f.summoned && at(f, s, 200)) f.hp = 0 } // its own go back down
  }
  if (a.spots.every((s) => s.done)) done(w, a)
}
export const RISES = 2.4 // fixed: seconds the water is seen rising before it bites
/** The rule is announcing something: like a monster's warning, it must last what it was designed to last (weight.ts). */
export const announced = (w: World) => { const a = w.level.aim; return !!a && !a.done && a.kind === 'tide' && a.tick2 > tune.ebbTime - RISES && a.tick2 < tune.ebbTime }
/** Dry while the water is up? */
export const dry = (a: Aim, p: Vec) => a.spots.some((s) => at(p, s, s.r))
function stone(w: World, f: Foe, on: boolean) {
  if (on) { if (!f.data.stoned) { f.data.hp0 = f.hp; w.zones = w.zones.filter((z) => z.by !== f.id); f.state = 'walk' } if (f.hp < f.data.hp0) { f.hp = f.data.hp0; if (f.hurtT > 0.1) emit(w, 'block', f, { kind: f.kind }) } f.vx = f.vy = 0; f.burn = 0 }
  f.data.stoned = f.data.led = on ? 1 : 0
}
export function stepAim(w: World) {
  const a = w.level.aim; if (!a) return
  if (a.done) return visit(w)
  a.t += STEP; RULES[a.kind](w, a)
}
/** A monster fell on a road with a rule. */
export function fell(w: World, f: Foe) {
  const a = w.level.aim; if (!a || a.done) return
  if (a.kind === 'feed' && at(f, a.spots[0], a.spots[0].r + 6)) { a.spots[0].n++; emit(w, 'use', f, { kind: 'grave' }); if (a.spots[0].n % 3 === 0) decided(w) }
  if (a.kind === 'closing') { const s = a.spots[0]; s.r = Math.min(a.need, s.r + tune.closeBack) }
  if (a.kind === 'key' && f.data.thief) { a.out++; decided(w); a.tick2 = 4.5; if (a.out < a.need) thief(w) } // another picks it up
  if (a.kind === 'cords' && f.data.cord) { decided(w); const he = living(w).find((o) => o.data.held); if (he) { he.awake = true; emit(w, 'notice', he, { kind: he.kind }) } }
  if (a.kind === 'turns' && f.data.bond) for (const o of living(w)) if (o.data.stoned) stone(w, o, false)
  if (a.kind !== 'pair' || !f.data.bond) return
  const other = living(w).find((o) => o.id === f.data.bond)
  if (other) { a.fallen = f.kind; escort(w, other, 3); a.spots = [{ x: f.x, y: f.y, r: 22, n: other.id, next: tune.bondTime, done: false }]; other.data.guard = 1; return }
  a.spots = []; a.n++; decided(w)
  if (a.n >= a.need) return done(w, a)
  const two = a.way.map((p) => come(w, pick(w, ['shieldbones', 'stalker', 'hound']) + '*', p, false)); for (const o of two) escort(w, o, 4); bind(two) // the next two come for you
}
/** Whom a monster goes for, when the rule says it is not you. */
export function prey(w: World, f: Foe): (Vec & { r: number }) | null {
  const a = w.level.aim; if (!a || a.done || a.kind !== 'ward' || f.elite || dist(f, w.hero) < 58 || f.hurtT > 0) return null
  const s = a.spots[0]; return { x: s.x, y: s.y, r: 6 }
}

// ---------- the great monster comes to look at you ----------
// Once on each road, when a gate has just opened. Nothing is asked of you: the gate stays open and you can go. But what it loses here it has
// lost for good (days.ts opens its lair with that wound), so staying is worth something, and falling costs the place's walk, not its deed.
const STAY = 20, TOLL = 0.15 // fixed: seconds before it goes, and the share of its life after which it has had enough
/** Which place of this road it comes to: the first or the second, by the week. The first road is for learning: only the second. */
export function visitDay(w: World) { return !w.flags.varied ? -1 : w.day === 1 ? 1 : Math.floor(rng(w.seed * 23 + w.day * 5)() * 2) }
export const visitor = (w: World) => w.foes.find((f) => f.data.visitor && f.hp > 0)
function visit(w: World) {
  const he = visitor(w), boss = (w.places as PlaceOffer[]).find((p) => p.kind === 'lair')?.boss
  if (!he) {
    if (!(w.flags.visitT > 0) || !boss || (w.flags.visitT -= STEP) > 0) return
    const p = stage(w); if (!p) { w.flags.visitT = 0.5; return } // no room here: it waits until there is
    w.flags.visitT = 0; w.flags.visited = w.day; w.flags.deed = w.step + 1
    const f = spawn(w, boss, p, { awake: true }); f.data.visitor = 1; f.hp = Math.round(f.maxHp * (1 - (w.flags.wound ?? 0))); w.hero.safe = Math.max(w.hero.safe, 1.2); decided(w); return
  }
  he.data.stay = (he.data.stay ?? 0) + STEP; w.flags.wound = clamp(1 - he.hp / he.maxHp, 0, TOLL)
  if (he.data.stay < STAY && he.hp > he.maxHp * (1 - TOLL)) return
  emit(w, 'dusk', he); emit(w, 'raise', he, { kind: he.kind }); decided(w)
  w.zones = w.zones.filter((z) => z.team !== 'foe'); w.shots = w.shots.filter((s) => s.team !== 'foe'); for (const f of living(w)) if (f !== he) f.hp = 0
  w.foes = w.foes.filter((f) => f !== he)
}
function stage(w: World): Vec | null { // open ground in sight of you, on the side of the gate if it can be
  const l = w.level, h = w.hero, gate = l.things.find((t) => t.kind === 'exit') ?? h; let best: Vec | null = null, low = Infinity
  for (let i = 0; i < 48; i++) { const a = (i / 16) * TAU, d = 95 + Math.floor(i / 16) * 30, p = { x: h.x + Math.cos(a) * d, y: h.y + Math.sin(a) * d }; if (blocked(l, p.x, p.y, 26) || l.props.some((q) => q.solid && dist(q, p) < q.solid + 20) || !sight(l, h, p) || dist(p, gate) < 60) continue; const s = dist(p, gate); if (s < low) { low = s; best = p } }
  return best
}

// ---------- how deep in the wood ----------
/** A free spot near the hero, on the way he came, at that depth. */
function behind(l: Level, far: Int32Array, h: Vec, deep: number): Vec | null {
  let best: Vec | null = null, low = 420; const w = l.w * 2
  for (let i = 0; i < far.length; i++) if (far[i] >= 0 && Math.abs(far[i] * 8 - deep) < 9) { const p = { x: (i % w) * 8, y: Math.floor(i / w) * 8 }, d = dist(p, h); if (d < low && !blocked(l, p.x, p.y, 9)) { low = d; best = p } }
  return best
}
const known = new WeakMap<Level, Int32Array>(), routes = new WeakMap<Level, ((p: Vec) => Vec | null)[]>()
function route(l: Level, i: number) { let all = routes.get(l); if (!all) routes.set(l, all = []); return all[i] ??= wayTo(l, l.waves[i].at, 8) }
/** Steps from where the dark comes in: behind the start, so it can be seen from the first moment. */
export function depths(l: Level) { let d = known.get(l); if (!d) known.set(l, d = flood(l.aim?.way[0] ? { ...l, start: l.aim.way[0] } : l, 4)); return d }
export function depth(l: Level, far: Int32Array, p: Vec) { // steps from there, in pixels, of the nearest cell somebody can stand on
  const cx = Math.round(p.x / 8), cy = Math.round(p.y / 8), w = l.w * 2; let best = Infinity
  for (let r = 0; r < 4 && best === Infinity; r++) for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) { const n = far[y * w + x]; if (n >= 0) best = Math.min(best, n * 8) }
  return best
}
