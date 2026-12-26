// The other week (the switch: createWorld's third argument, kept in w.flags.varied): each road has a rule of its own, and the rule, not the
// last monster, opens the gate. Each rule rehearses what its great monster will ask for. Same monsters, same pictures, same places.
//   1 village    no rule: everybody falls, as always. The road where the hands learn.
//   2 graveyard  graves:  they climb out until you stand on each grave and close it. In any order.
//   3 marsh      lantern: a light goes ahead along the causeway. Outside it the water bites.
//   4 wood       chase:   the dark comes behind you and swallows everybody. Only the guard of the gate has to fall. The smith is a rest.
//   5 crypt      pair:    two captains with one life: both must fall within a few seconds, or the first stands up again.
//   6 moor       hold:    stay inside the circle while they come from every side.
//   7 court      three of those five, one in each place, others every week.
import { STEP, TAU, blocked, decided, dist, drop, emit, pick, rng, type Aim, type AimKind, type Foe, type Level, type Vec, type World } from './core.ts'
import { FOES } from './content.ts'
import { flood, pack } from './levels.ts'
import { gainXp, spawn } from './sim.ts'
import { tune } from '../tuning.ts'

const RULE: (AimKind | '')[] = ['', 'graves', 'lantern', 'chase', 'pair', 'hold']
export function ruleOf(w: World, step: number, day = w.day): AimKind | '' {
  if (!w.flags.varied || !w.places[step] || w.places[step].kind === 'lair') return ''
  if (day === 4 && w.places[step].kind === 'smith') return 'calm' // his fire keeps the wood back: a breath in the middle of the week
  if (day < 7) return RULE[day - 1]
  const r = rng(w.seed * 7 + 3), five = RULE.slice(1) as AimKind[], three: AimKind[] = []
  while (three.length < 3) three.push(five.splice(Math.floor(r() * five.length), 1)[0])
  return three[step]
}

// ---------- when it begins, and when it is done ----------
export function begin(w: World) {
  const l = w.level, a = l.aim; if (!a) return
  for (const t of l.things) if (t.kind !== 'exit') t.open = (a.kind === 'chase' && t.kind !== 'smith') || a.kind === 'calm' // in the wood you take it while the dark comes, or you leave it
  if (a.kind === 'calm') return done(w, a)
  if (a.kind === 'pair') bind(w.foes.filter((f) => f.elite).slice(0, 2))
  if (a.kind === 'chase') { const last = l.waves[l.waves.length - 1].at; for (const f of w.foes) if (f.team === 'foe' && dist(f, last) < 90) f.data.guard = 1 }
}
function bind([a, b]: Foe[]) { if (a && b) { a.data.bond = b.id; b.data.bond = a.id } }
// The deed is done: whoever is left falls, and pays as if you had fought them.
function done(w: World, a: Aim) {
  a.done = true; let xp = 0
  for (const f of w.foes) if (f.team === 'foe' && f.hp > 0) {
    if (dist(f, w.hero) < 260) { f.hp = 0; continue } // sim.ts counts these one by one
    if (!f.summoned) { const d = FOES[f.kind], k = f.elite ? 3 : 1; xp += d.xp * k; w.hero.gold += Math.round(d.gold * tune.goldGain * k) }
    f.data.dead = 1; f.hp = 0
  }
  w.zones = w.zones.filter((z) => z.team !== 'foe'); w.shots = w.shots.filter((s) => s.team !== 'foe')
  w.cleared = true; for (const t of w.level.things) t.open = true
  if (a.kind !== 'calm') { emit(w, 'clear', w.hero); xp += tune.roadPay * (1 + (w.day - 1) * 0.5); for (let i = 0; i < 3; i++) drop(w, i ? 'gold' : 'ore', w.hero, i ? 2 + w.day : 1) }
  decided(w); gainXp(w, Math.round(xp))
}

// ---------- every step ----------
const near = (w: World, at: Vec, r: number) => w.foes.filter((f) => f.team === 'foe' && f.hp > 0 && f.awake && dist(f, at) < r).length
function come(w: World, kind: string, at: Vec, summoned = true) { // out of the ground, or out of the dark
  const a = w.rnd() * TAU, p = { x: at.x + Math.cos(a) * 18, y: at.y + Math.sin(a) * 14 }
  const f = spawn(w, kind, blocked(w.level, p.x, p.y, 8) ? at : p, { awake: true, summoned }); emit(w, summoned ? 'raise' : 'notice', f, { kind: f.kind })
}
// Water and dark take a share of your life, not a blow: neither a shield nor a dodge helps, only going back.
function bite(w: World, a: Aim, share: number) {
  if ((a.tick -= STEP) > 0) return
  a.tick = 0.5; const h = w.hero, n = Math.ceil(h.maxHp * share); h.hp -= n; h.hurtT = 0.2; w.stats.taken += n; emit(w, 'hurt', h, { n })
}
export function stepAim(w: World) {
  const a = w.level.aim; if (!a || a.done) return
  const h = w.hero; a.t += STEP
  if (a.kind === 'graves') {
    for (const s of a.spots) if (!s.done) {
      const d = dist(s, h)
      if (d < 380 && (s.next -= STEP) <= 0) { s.next = tune.graveEvery; for (let i = 0; i < 3 && near(w, s, 220) < CROWD; i++) come(w, pick(w, ['ghoul', 'ghoul', 'crawler', w.day > 4 ? 'shieldbones' : 'bowbones']), s) }
      if (d > s.r) continue
      if (s.n === 0) decided(w)
      if ((s.n += STEP) >= a.need) { s.done = true; emit(w, 'use', s, { kind: 'grave' }); decided(w); for (const f of w.foes) if (f.summoned && f.team === 'foe' && dist(f, s) < 200) f.hp = 0 } // its own go back down
    }
    if (a.spots.every((s) => s.done)) done(w, a)
  } else if (a.kind === 'lantern') {
    const s = a.spots[0], way = a.way, d = dist(s, h), fight = near(w, s, s.r) > 0
    if (d < s.r) {
      a.out = 0; let go = tune.lanternSpeed * (fight ? 0.4 : 1) * STEP
      while (go > 0 && a.n < way.length - 1) { const to = way[a.n + 1], far = dist(s, to); if (far <= go) { s.x = to.x; s.y = to.y; a.n++; go -= far } else { s.x += ((to.x - s.x) / far) * go; s.y += ((to.y - s.y) / far) * go; go = 0 } }
      if ((s.next -= STEP) <= 0) { s.next = tune.tideEvery; for (let i = 0, t = 0; i < 12 && t < 3 && near(w, s, 220) < CROWD; i++) { const q = w.rnd() * TAU, p = { x: s.x + Math.cos(q) * 125, y: s.y + Math.sin(q) * 100 }; if (blocked(w.level, p.x, p.y, 8)) continue; t++; come(w, pick(w, ['crawler', 'crawler', 'ghoul', 'ghoul', w.day > 4 ? 'stalker' : 'hound']), p) } }
    } else if ((a.out += STEP) > 1) bite(w, a, 0.04)
    if (a.n >= way.length - 1) done(w, a)
  } else if (a.kind === 'chase') {
    const far = depths(w.level), here = depth(w.level, far, h), end = a.need, gap = here - a.n
    if (!a.out && a.t < 3) return
    a.n += STEP * (gap > 170 ? tune.darkSpeed * 2.4 : end - here < 330 ? tune.darkSpeed * 0.45 : tune.darkSpeed)
    if (gap < 0) bite(w, a, 0.06)
    if ((a.tick2 -= STEP) <= 0 && gap > 60) { // what lives in it runs ahead of it
      a.tick2 = tune.darkEvery; const from = w.level.waves[0].at, edge = behind(w.level, far, h, a.n + 30) ?? from
      for (let i = 0; i < 3 && near(w, h, 260) < CROWD; i++) come(w, pick(w, ['crawler', 'crawler', 'hound', w.day > 4 ? 'stalker' : 'hound']), edge)
    }
    for (const f of w.foes) if (f.team === 'foe' && f.hp > 0 && !f.data.guard && depth(w.level, far, f) < a.n - 24) { f.summoned = true; f.hp = 0 } // it is not on your side either, but it does not mind whom it eats
    if (!w.foes.some((f) => f.data.guard && f.hp > 0)) done(w, a)
  } else if (a.kind === 'pair') {
    const s = a.spots[0]; if (!s) return
    if ((s.next -= STEP) > 0) return
    const other = w.foes.find((f) => f.id === s.n && f.hp > 0); a.spots = []; if (!other) return
    const f = spawn(w, a.fallen + '*', s, { awake: true, summoned: true }); f.hp = Math.round(f.maxHp * 0.5); bind([f, other]); emit(w, 'raise', f, { kind: f.kind })
  } else if (a.kind === 'hold') {
    const s = a.spots[0], inside = dist(s, h) < s.r
    if (!inside) { s.n = Math.max(0, s.n - STEP * 0.5); return }
    if (s.n === 0) decided(w)
    s.n += STEP
    if ((s.next -= STEP) <= 0 && s.n < a.need - 3) {
      s.next = tune.holdEvery; decided(w)
      if (near(w, s, 400) < 8) { const from = [...a.way].sort(() => w.rnd() - 0.5).slice(0, 2); for (const [i, at] of from.entries()) for (const k of pack(w.day, i ? 2 : 3, false, w.rnd)) come(w, k, at, a.out++ > 34) }
    }
    if (s.n >= a.need) done(w, a)
  }
}
/** A monster fell on a road with a rule: only the bound ones matter. */
export function fell(w: World, f: Foe) {
  const a = w.level.aim; if (!a || a.done || a.kind !== 'pair' || !f.data.bond) return
  const other = w.foes.find((o) => o.id === f.data.bond && o.hp > 0)
  if (other) { a.fallen = f.kind; escort(w, other, 3); a.spots = [{ x: f.x, y: f.y, r: 22, n: other.id, next: tune.bondTime, done: false }]; other.data.guard = 1; return }
  a.spots = []; a.n++; decided(w)
  if (a.n >= a.need) return done(w, a)
  const two = a.way.map((at) => { come(w, pick(w, ['shieldbones', 'stalker', 'hound']) + '*', at, false); return w.foes[w.foes.length - 1] }); for (const f of two) escort(w, f, 4); bind(two) // the next two come for you
}

const CROWD = 8 // fixed: more than this round you at once and the marks on the ground cannot be read
function escort(w: World, f: Foe, n: number) { for (let i = 0; i < n && near(w, f, 200) < CROWD + 2; i++) come(w, i % 3 ? 'crawler' : pick(w, ['ghoul', 'hound']), f) }

// ---------- how deep in the wood ----------
/** A free spot near the hero, on the way he came, at that depth. */
function behind(l: Level, far: Int32Array, h: Vec, deep: number): Vec | null {
  let best: Vec | null = null, low = 420; const w = l.w * 2
  for (let i = 0; i < far.length; i++) if (far[i] >= 0 && Math.abs(far[i] * 8 - deep) < 9) { const p = { x: (i % w) * 8, y: Math.floor(i / w) * 8 }, d = dist(p, h); if (d < low && !blocked(l, p.x, p.y, 9)) { low = d; best = p } }
  return best
}
const known = new WeakMap<Level, Int32Array>()
export function depths(l: Level) { let d = known.get(l); if (!d) known.set(l, d = flood(l, 4)); return d }
export function depth(l: Level, far: Int32Array, p: Vec) { // steps from the start, in pixels, of the nearest cell somebody can stand on
  const cx = Math.round(p.x / 8), cy = Math.round(p.y / 8), w = l.w * 2; let best = Infinity
  for (let r = 0; r < 4 && best === Infinity; r++) for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) { const n = far[y * w + x]; if (n >= 0) best = Math.min(best, n * 8) }
  return best
}
