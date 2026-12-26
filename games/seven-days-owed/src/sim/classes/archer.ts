// The archer: shoots on the move, keeps away, and leaves traps where the monsters will be.
// Focus (h.fuel) comes from distance, in sim.ts. The bows recover in h.buffs.rest instead of h.attack, so the feet stay free.
import {
  STEP, TAU, addShot, addZone, angle, dist, emit, enemiesOf, hurtFoe, meets, nearest, sight, solidAt, turn, walk,
  type Foe, type Hero, type HitOpts, type Shot, type Vec, type World,
} from '../core.ts'
import { away, beside, bodyCentre } from '../body.ts'
import { defCard, defSkill, defWeapon, shotEnds } from '../content.ts'

// ---------- shared by the two classes that aim from afar ----------
export const rate = (h: Hero) => h.mods.haste * (h.buffs.haste ? 1.35 : 1)
export function act(h: Hero, move: string, dur: number, rest = 0) {
  h.attack = { move, t: 0, dur, aim: h.aim, fired: 0 }; h.combo++; h.comboT = dur + 0.5
  if (rest) h.buffs.rest = (dur + rest) / rate(h)
}
// The foe the player means: close to the line of aim, and near.
export function aimedFoe(w: World, h: Hero, max: number, spread = 0.6): Foe | null {
  let best: Foe | null = null, score = Infinity
  for (const f of enemiesOf(w, 'hero')) {
    const d = away(h, f), off = beside(h, h.aim, f)
    if (d > max + f.r || off > spread || !sight(w.level, h, f)) continue
    const s = d * (1 + off * 3); if (s < score) { score = s; best = f }
  }
  return best
}
// Where a thrown thing should land: on that foe, or along the aim up to a wall.
export function aimedSpot(w: World, h: Hero, max: number, empty = max * 0.6): Vec {
  const f = aimedFoe(w, h, max); if (f) return { x: f.x, y: f.y }
  let d = 0; while (d < empty && !solidAt(w.level, h.x + Math.cos(h.aim) * (d + 10), h.y + Math.sin(h.aim) * (d + 10))) d += 8
  return { x: h.x + Math.cos(h.aim) * d, y: h.y + Math.sin(h.aim) * d }
}
export function kick(h: Hero, aim: number, v: number) { h.vx += Math.cos(aim) * v; h.vy += Math.sin(aim) * v }
// A step into the blow, but never through the foe: that would hand out free backstabs.
export function lunge(w: World, h: Hero, aim: number, v: number) { if (!nearest(w, h, 'hero', 24)) kick(h, aim, v) }
// The last free point of a shot that may have ended inside a wall.
export function landing(w: World, s: Shot): Vec {
  for (let k = 0; k < 0.1; k += 0.02) { const p = { x: s.x - s.vx * k, y: s.y - s.vy * k }; if (!solidAt(w.level, p.x, p.y)) return p }
  return { x: w.hero.x, y: w.hero.y }
}
export const everyone = (w: World) => w.foes.map((f) => f.id) // as a shot's hit list: it flies over all of them

// ---------- arrows ----------
const times = (h: Hero, card: string) => h.cards[card] ?? 0
function loose(w: World, h: Hero, kind: string, aim: number, speed: number, dmg: number, more: Partial<Shot> = {}) {
  const far = !nearest(w, h, 'hero', 70), barbs = times(h, 'barbed') * 0.6
  return addShot(w, {
    kind, team: 'hero', x: h.x + Math.cos(aim) * 8, y: h.y + Math.sin(aim) * 8, aim, speed, life: 0.8, r: 4,
    dmg: dmg * (far ? 1 + 0.1 * times(h, 'steady') : 1), home: h.buffs.mark ? w.flags.mark : 0, ...more,
    pierce: (more.pierce ?? 0) + h.mods.pierce, opts: { frost: barbs, ...more.opts },
  })
}
// The doubleshot card: weaker arrows beside the first.
function extra(w: World, h: Hero, kind: string, speed: number, dmg: number, more: Partial<Shot> = {}) {
  for (let i = 0; i < times(h, 'doubleshot'); i++) loose(w, h, kind, h.aim + (i % 2 ? -1 : 1) * 0.09 * (1 + (i >> 1)), speed, dmg * 0.3, more)
}

// Longbow: quick arrows on the move, or a drawn one that goes through. Loosing just as it fills hits harder.
const DRAW = { full: 0.8, sweet: 0.22 } // fixed: the rhythm of the bow, learned by hand
defWeapon({
  id: 'longbow', cls: 'archer', reach: 120,
  attack(w, h) {
    if (h.attack || h.buffs.rest) return
    act(h, 'longbow' + (h.combo % 2), 0.12, 0.2)
    loose(w, h, 'arrow', h.aim, 430, 13); extra(w, h, 'arrow', 410, 13)
    emit(w, 'shoot', h, { kind: 'longbow' })
  },
  tick() {},
  guard(w, h, wp, released) {
    const held = h.guarding * rate(h), full = held >= DRAW.full
    if (!released) {
      if (h.guarding <= STEP) { w.flags.drawn = 0; emit(w, 'swing', h, { kind: 'longbow', n: 0 }) }
      if (full && !w.flags.drawn) { w.flags.drawn = 1; emit(w, 'swing', h, { kind: 'longbow', n: 1 }) } // the click that says now
      return
    }
    const k = Math.min(1, held / DRAW.full), perfect = full && held < DRAW.full + DRAW.sweet
    act(h, 'longbow2', 0.18, 0.1); kick(h, h.aim, -110 * k)
    loose(w, h, full ? 'longarrow' : 'arrow', h.aim, 380 + 260 * k, (perfect ? 52 : 6 + 34 * k * k), { pierce: Math.floor(k * 5), r: full ? 6 : 4, knock: 40 + 130 * k, opts: { heavy: full } })
    if (full) extra(w, h, 'arrow', 430, 24, { pierce: 1 })
    if (full && wp.great) addZone(w, { kind: 'echoline', team: 'hero', shape: 'line', x: h.x, y: h.y, aim: h.aim, r: 280, width: 16, warn: 0.35, live: 0.1, dmg: 24, knock: 30 }) // its ghost follows the same path
    emit(w, 'shoot', h, { kind: 'longbow', n: perfect ? 2 : full ? 1 : 0 })
  },
})

// Crossbow: three heavy bolts, then a reload bolt by bolt. A dodge cuts the reload short and keeps what is loaded.
const MAGAZINE = 3 // fixed: three bolts are drawn on the weapon
const reload = (w: World, h: Hero) => { act(h, 'crossbow2', 0.9); emit(w, 'swing', h, { kind: 'crossbow', n: 0 }) }
function bolt(w: World, h: Hero, great: boolean, aim: number, dmg: number, knock: number) {
  loose(w, h, 'bolt', aim, 540, dmg, { r: 5, knock, pierce: great ? 0 : 1, opts: { heavy: true }, onEnd: great ? 'boltburst' : undefined })
}
const idleReload = (w: World) => { if (w.time - (w.flags.boltAt ?? -9) > 1.6) w.flags.spent = 0 }
defWeapon({
  id: 'crossbow', cls: 'archer', reach: 105,
  attack(w, h, wp) {
    if (h.attack || h.buffs.rest) return
    idleReload(w)
    if ((w.flags.spent ?? 0) >= MAGAZINE) return reload(w, h)
    w.flags.spent = (w.flags.spent ?? 0) + 1; w.flags.boltAt = w.time
    act(h, 'crossbow0', 0.16, 0.24); kick(h, h.aim, -80)
    bolt(w, h, wp.great && w.flags.spent === MAGAZINE, h.aim, 30, 170); extra(w, h, 'bolt', 520, 30)
    emit(w, 'shoot', h, { kind: 'crossbow', n: MAGAZINE - w.flags.spent })
  },
  tick(w, h) {
    const a = h.attack!; if (a.move !== 'crossbow2') return
    if (a.t >= 0.29 * (a.fired + 1) && a.fired < MAGAZINE) { a.fired++; w.flags.spent = Math.max(0, w.flags.spent - 1); emit(w, 'swing', h, { kind: 'crossbow', n: a.fired }) }
  },
  guard(w, h, wp, released) { // everything loaded at once, and the recoil throws you clear
    if (released || h.attack || h.buffs.rest) return
    idleReload(w)
    const n = MAGAZINE - (w.flags.spent ?? 0); if (n <= 0) return reload(w, h)
    w.flags.spent = MAGAZINE; w.flags.boltAt = w.time
    act(h, 'crossbow1', 0.3, 0.2); kick(h, h.aim, -130 * n)
    for (let i = 0; i < n; i++) bolt(w, h, wp.great, h.aim + (i - (n - 1) / 2) * 0.14, 23, 220)
    emit(w, 'shoot', h, { kind: 'crossbow', n: 3 })
  },
})
shotEnds.boltburst = (w, s) => { const at = landing(w, s); addZone(w, { kind: 'boltburst', team: 'hero', x: at.x, y: at.y, r: 34 * w.hero.mods.area, dmg: 14, knock: 140 }); emit(w, 'explode', at, { kind: 'crossbow', n: 34 }) }

// Daggers: stay on the shoulder. Anything asleep, stunned or looking elsewhere is stabbed twice as deep.
const helpless = (h: Hero, f: Foe) => !f.awake || f.stun > 0 || Math.abs(turn(f.aim, angle(h, f))) < 0.9
defWeapon({
  id: 'daggers', cls: 'archer', reach: 20,
  attack(w, h) {
    if (h.attack) return
    const step = h.combo % 3, last = step === 2
    act(h, 'daggers' + step, last ? 0.24 : 0.15); lunge(w, h, h.aim, last ? 130 : 60)
    const opts: HitOpts = { fuel: 1.4, heavy: last }, dmg = last ? 11 : 5
    const z = addZone(w, { kind: 'stab', team: 'hero', shape: 'cone', x: h.x, y: h.y, r: (last ? 32 : 27) * h.mods.area, aim: h.aim, arc: 1.5, live: 0.05, dmg, knock: last ? 70 : 15, opts })
    for (const f of enemiesOf(w, 'hero')) if (meets(z, f) && helpless(h, f)) { z.hit.push(f.id); hurtFoe(w, f, dmg, h, { ...opts, crit: 1, by: 'stab' }, z.knock) }
    if (last) extra(w, h, 'knife', 380, 12, { life: 0.4 })
    emit(w, 'swing', h, { kind: 'daggers', n: step })
  },
  tick() {},
  guard(w, h, wp, released) { // a fan and a hop back; between fans, single knives
    if (released || h.attack) return
    const fan = !h.buffs.fan, n = fan ? 5 : 1
    if (fan) { h.buffs.fan = 1.1; kick(h, h.aim, -240) }
    act(h, fan ? 'daggers3' : 'daggers4', fan ? 0.24 : 0.26)
    for (let i = 0; i < n; i++) loose(w, h, 'knife', h.aim + (i - (n - 1) / 2) * 0.17, 400, fan ? 6 : 8, { life: 0.36, knock: 30, pierce: wp.great ? 9 : 0, onEnd: wp.great ? 'knifeback' : undefined })
    emit(w, 'shoot', h, { kind: 'daggers', n })
  },
})
// Great form: knives come back to the hand and cut again on the way.
shotEnds.knifeback = (w, s) => { const at = landing(w, s); addShot(w, { kind: 'knife', team: 'hero', x: at.x, y: at.y, aim: angle(at, w.hero), speed: 440, dmg: s.dmg, life: Math.max(0.05, dist(at, w.hero) / 440), pierce: 9, knock: 30, opts: s.opts }) }

// Trap launcher: the ground does the killing. A trap is a shot that lies still until something steps on it.
function lob(w: World, h: Hero, to: Vec, onEnd: string) {
  const d = Math.max(6, dist(h, to)), time = Math.max(0.12, d / 420)
  addShot(w, { kind: 'lobtrap', team: 'hero', x: h.x, y: h.y, aim: angle(h, to), speed: d / time, life: time, dmg: 1, hit: everyone(w), onEnd })
}
const jaws = (w: World) => ({ dmg: 1 + 0.25 * times(w.hero, 'trapper'), root: 0.6 + 0.2 * times(w.hero, 'trapper') })
function setTrap(w: World, at: Vec, kind: 'trap' | 'smalltrap', dmg: number, onEnd: string) {
  const j = jaws(w), laid = w.shots.filter((s) => s.kind === kind && s.life > 0), most = 6 + 2 * times(w.hero, 'trapper')
  if (laid.length >= most) { const old = laid[0]; old.onEnd = undefined; old.life = 0 }
  addShot(w, { kind, team: 'hero', x: at.x, y: at.y, aim: 0, speed: 0, r: kind === 'trap' ? 9 : 6, life: 14, dmg: dmg * j.dmg, knock: 0, opts: { root: j.root, heavy: true }, onEnd })
  emit(w, 'trap', at, { kind: 'traplauncher' })
}
function snap(w: World, at: Vec, r: number, dmg: number, hit: number[]) {
  const j = jaws(w)
  addZone(w, { kind: 'snap', team: 'hero', x: at.x, y: at.y, r: r * w.hero.mods.area, dmg: dmg * j.dmg, knock: 20, hit: [...hit], opts: { root: j.root } })
  emit(w, 'explode', at, { kind: 'traplauncher', n: r })
}
shotEnds.trapland = (w, s) => setTrap(w, landing(w, s), 'trap', 19, 'snap')
shotEnds.trapgreat = (w, s) => setTrap(w, landing(w, s), 'trap', 19, 'snapgreat')
shotEnds.snap = (w, s) => { if (s.hit.length) snap(w, s, 28, 13, s.hit) }
shotEnds.snapsmall = (w, s) => { if (s.hit.length) snap(w, s, 18, 6, s.hit) }
shotEnds.snapgreat = (w, s) => { // great form: a sprung trap scatters three more
  if (!s.hit.length) return
  snap(w, s, 28, 13, s.hit)
  for (let i = 0; i < 3; i++) { const a = w.rnd() + (i * TAU) / 3, at = { x: s.x + Math.cos(a) * 30, y: s.y + Math.sin(a) * 30 }; if (!solidAt(w.level, at.x, at.y)) setTrap(w, at, 'smalltrap', 4, 'snapsmall') }
}
defWeapon({
  id: 'traplauncher', cls: 'archer', reach: 85,
  attack(w, h, wp) {
    if (h.attack || h.buffs.rest) return
    act(h, 'traplauncher0', 0.16, 0.38); kick(h, h.aim, -40)
    const to = aimedSpot(w, h, 140, 80), end = wp.great ? 'trapgreat' : 'trapland'
    lob(w, h, to, end)
    for (let i = 0; i < times(h, 'doubleshot'); i++) { const a = h.aim + (i % 2 ? -1.4 : 1.4); lob(w, h, { x: to.x + Math.cos(a) * 24, y: to.y + Math.sin(a) * 24 }, 'trapsmall') }
    emit(w, 'shoot', h, { kind: 'traplauncher' })
  },
  tick() {},
  guard(w, h, _wp, released) { // pull the cord: every waiting trap goes off. None waiting: caltrops and a hop back
    if (released || h.attack) return
    const laid = w.shots.filter((s) => s.kind === 'trap' || s.kind === 'smalltrap')
    if (laid.length) {
      act(h, 'traplauncher1', 0.25)
      for (const s of laid) snap(w, s, s.kind === 'trap' ? 38 : 24, s.kind === 'trap' ? 24 : 9, [])
      w.shots = w.shots.filter((s) => !laid.includes(s))
    } else if (!h.buffs.caltrops) {
      h.buffs.caltrops = 2.4; act(h, 'traplauncher2', 0.25)
      addZone(w, { kind: 'caltrops', team: 'hero', x: h.x, y: h.y, r: 34 * h.mods.area, live: 2.4, every: 0.3, dmg: 5, knock: 0, opts: { frost: 0.5 } }); kick(h, h.aim, -260)
    } else return
    emit(w, 'swing', h, { kind: 'traplauncher', n: laid.length })
  },
})
shotEnds.trapsmall = (w, s) => setTrap(w, landing(w, s), 'smalltrap', 8, 'snapsmall')

// ---------- skills ----------
defSkill({ id: 'volley', cls: 'archer', cost: 35, cd: 5, cast(w, h) {
  const at = aimedSpot(w, h, 190, 110)
  addZone(w, { kind: 'volley', team: 'hero', x: at.x, y: at.y, r: 44 * h.mods.area, warn: 0.2, live: 1.3, every: 0.2, dmg: 11, knock: 10, opts: { skill: true, frost: 0.4 } })
  emit(w, 'shoot', h, { kind: 'volley' }); return true
} })
defSkill({ id: 'trapfield', cls: 'archer', cost: 40, cd: 8, cast(w, h) { // a ring of jaws around you, one of them in the way of the aim
  const n = 5 + times(h, 'trapper')
  for (let i = 0; i < n; i++) { const a = h.aim + (i * TAU) / n; lob(w, h, { x: h.x + Math.cos(a) * 40, y: h.y + Math.sin(a) * 40 }, 'fieldland') }
  emit(w, 'trap', h, { kind: 'trapfield' }); return true
} })
shotEnds.fieldland = (w, s) => setTrap(w, landing(w, s), 'trap', 28, 'snap')
defSkill({ id: 'shadowstep', cls: 'archer', cost: 30, cd: 5, cast(w, h) { // through the foe and out behind it
  const f = aimedFoe(w, h, 170), a = f ? angle(h, f) : h.aim, from = { x: h.x, y: h.y }, d = f ? dist(h, f) + f.r + 16 : 90
  walk(w.level, h, Math.cos(a) * d, Math.sin(a) * d); h.vx = h.vy = 0; h.safe = Math.max(h.safe, 0.4); h.buffs.haste = Math.max(h.buffs.haste ?? 0, 1.5)
  addZone(w, { kind: 'shadowstep', team: 'hero', shape: 'line', ...from, aim: a, r: Math.max(10, dist(from, h)), width: 18, dmg: 0, live: 0.05, hit: everyone(w) }) // only the trail
  if (f) hurtFoe(w, f, 34, h, { crit: 1, stun: 0.8, skill: true, by: 'shadowstep' }, 0)
  emit(w, 'swing', h, { kind: 'shadowstep' }); return true
} })
defSkill({ id: 'mark', cls: 'archer', cost: 20, cd: 9, cast(w, h) { // the marked foe takes more from everything, and arrows bend towards it
  const f = aimedFoe(w, h, 240, 0.8); if (!f) return false
  w.flags.mark = f.id; h.buffs.mark = 8
  hurtFoe(w, f, 14, h, { curse: 8, skill: true, by: 'mark' }, 0)
  addZone(w, { kind: 'mark', team: 'hero', x: f.x, y: f.y, r: f.r + 8, live: 8, dmg: 0, follow: f.id, hit: everyone(w) })
  emit(w, 'shoot', h, { kind: 'mark' }); return true
} })
defSkill({ id: 'piercer', cls: 'archer', cost: 45, cd: 6, cast(w, h) {
  const f = aimedFoe(w, h, 260, 0.25), aim = f ? angle(h, bodyCentre(f)) : h.aim
  loose(w, h, 'piercer', aim, 660, 72, { r: 9, pierce: 99, knock: 260, life: 0.7, home: 0, opts: { heavy: true, stun: 0.4, skill: true } })
  kick(h, aim, -260); emit(w, 'shoot', h, { kind: 'piercer' }); return true
} })
// The hawk is one shot at a time: it dives, climbs away, and dives again while the buff lasts.
defSkill({ id: 'hawk', cls: 'archer', cost: 40, cd: 14, cast(w, h) { h.buffs.hawk = 6; hawkClimb(w, h, h.aim); emit(w, 'shoot', h, { kind: 'hawk' }); return true } })
function hawkClimb(w: World, at: Vec, aim: number) { addShot(w, { kind: 'hawk', team: 'hero', x: at.x, y: at.y, aim, speed: 210, life: 0.22, r: 6, dmg: 1, hit: everyone(w), onEnd: 'hawkdive' }) }
shotEnds.hawkclimb = (w, s) => { if (w.hero.buffs.hawk) hawkClimb(w, landing(w, s), Math.atan2(s.vy, s.vx) + (w.rnd() - 0.5) * 2) }
shotEnds.hawkdive = (w, s) => {
  const h = w.hero, at = landing(w, s); if (!h.buffs.hawk) return
  const near = enemiesOf(w, 'hero').filter((f) => f.awake && away(h, f) < 200 && sight(w.level, at, f))
  const f = near.find((o) => h.buffs.mark && o.id === w.flags.mark) ?? near.sort((a, b) => away(at, a) - away(at, b))[0]
  if (!f) return hawkClimb(w, at, angle(at, h) + 0.9) // nothing to hunt: wheel around its master
  addShot(w, { kind: 'hawk', team: 'hero', x: at.x, y: at.y, aim: angle(at, bodyCentre(f)), speed: 300, life: 1, r: 7, dmg: 6, knock: 30, home: f.id, opts: { skill: true, stun: 0.15 }, onEnd: 'hawkclimb' })
}

// ---------- cards (their second half is read above, from h.cards) ----------
defCard({ id: 'steady', cls: 'archer', max: 3, apply: (m, n) => { m.crit += 0.04 * n } }) // and +10% arrow damage with nobody within 70 px
defCard({ id: 'barbed', cls: 'archer', max: 3, apply: (m, n) => { m.pierce += n } }) // and arrows slow
defCard({ id: 'fleet', cls: 'archer', max: 3, apply: (m, n) => { m.rollCd *= 0.85 ** n; m.speed *= 1 + 0.04 * n; m.rollHaste += 0.7 * n } })
defCard({ id: 'doubleshot', cls: 'archer', max: 2, apply: () => {} }) // one more, weaker arrow, knife or trap each time
defCard({ id: 'trapper', cls: 'archer', max: 3, apply: (m, n) => { m.fuelGain *= 1 + 0.08 * n } }) // and traps bite 25% harder, hold longer, two more may wait
