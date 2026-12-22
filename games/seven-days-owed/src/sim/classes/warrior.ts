// The warrior: close, heavy, fed by rage. Four weapons, six skills, five cards.
import { STEP, addShot, addZone, angle, clamp, dist, emit, enemiesOf, heal, sight, solidAt, walk, type Attack, type Foe, type Hero, type HitOpts, type Shot, type Vec, type World, type Zone } from '../core.ts'
import { away, beside } from '../body.ts'
import { defCard, defSkill, defWeapon, shotEnds, type SkillDef, type WeaponDef } from '../content.ts'

// ---------- shared with the mage ----------
export const hasteOf = (h: Hero) => h.mods.haste * (h.buffs.haste ? 1.35 : 1) // same sum as stepHero
export const cardsOf = (h: Hero, id: string) => h.cards[id] ?? 0
export const inFront = (h: Hero, d: number, aim = h.aim): Vec => ({ x: h.x + Math.cos(aim) * d, y: h.y + Math.sin(aim) * d })
// The foe the player means: near, and close to where they aim.
export function aimedFoe(w: World, h: Hero, range: number, arc: number) {
  let best: Foe | null = null, low = Infinity
  for (const f of enemiesOf(w, 'hero')) {
    const d = away(h, f), off = beside(h, h.aim, f), score = d + off * 60
    if (d < range && off < arc / 2 && score < low && sight(w.level, h, f)) { low = score; best = f }
  }
  return best
}
// Starts a move. comboT outlasts it, or slow blows would lose their place in the combo halfway through.
export function begin(h: Hero, move: string, dur: number) { h.attack = { move, t: 0, dur, aim: h.aim, fired: 0 }; h.comboT = dur + 0.5 }
// True once, when the move reaches that moment.
export const release = (a: Attack, at: number) => { if (a.fired || a.t < at) return false; a.fired = 1; return true }
// A zone that stays with the hero: call it every step. It fades by itself soon after the calls stop.
export function hold(w: World, make: Partial<Zone> & Pick<Zone, 'kind' | 'x' | 'y' | 'r' | 'dmg'>) {
  const z = w.zones.find((o) => o.kind === make.kind && o.team === 'hero') ?? addZone(w, { team: 'hero', ...make })
  z.x = make.x; z.y = make.y; z.aim = make.aim ?? 0; z.live = z.t + 0.05
}
// A bubble round the hero that lives as a shot: it ends every step, and onEnd makes it again. It never hits anyone.
export function bubble(w: World, kind: string, r: number, left: number, old?: Shot) {
  const h = w.hero
  addShot(w, { ...(old ? { id: old.id, t: old.t } : {}), kind, team: 'hero', x: h.x, y: h.y, dmg: 0, aim: 0, speed: 0, r, life: 0.001, pierce: 999, knock: left, hit: w.foes.map((f) => f.id), onEnd: kind })
}

// ---------- blows ----------
const MOVES: Record<string, (w: World, h: Hero, a: Attack) => void> = {} // skills that take the whole body, run by whichever weapon is held
const weapon = (d: WeaponDef) => defWeapon({ ...d, tick(w, h, wp) { const a = h.attack!; if (MOVES[a.move]) MOVES[a.move](w, h, a); else d.tick(w, h, wp) } })
const stepTime = (w: World, h: Hero) => (w.slow > 0 ? STEP * 0.35 : STEP) * hasteOf(h) // what h.attack.t grew by
const fury = (h: Hero) => 1 + (h.fuel >= 80 ? 0.1 * cardsOf(h, 'rage') : 0)

function lunge(w: World, h: Hero, push: number) {
  if (enemiesOf(w, 'hero').some((f) => away(h, f) < f.r + 12 && beside(h, h.attack!.aim, f) < 1)) return // already in his face
  h.vx += Math.cos(h.attack!.aim) * push; h.vy += Math.sin(h.attack!.aim) * push
}
function cut(w: World, h: Hero, kind: string, r: number, arc: number, dmg: number, knock: number, opts: HitOpts, more: Partial<Zone> = {}) {
  const wide = cardsOf(h, 'cleave')
  return addZone(w, { kind, team: 'hero', shape: 'cone', x: h.x, y: h.y, r: r * h.mods.area, aim: h.attack!.aim, arc: Math.min(arc + 0.3 * wide, 6.2), dmg: dmg * fury(h), knock, live: 0.06, opts, ...more })
}
function thud(w: World, h: Hero, kind: string, at: Vec, r: number, dmg: number, knock: number, opts: HitOpts, more: Partial<Zone> = {}) {
  emit(w, 'explode', at, { kind, n: r })
  return addZone(w, { kind, team: 'hero', x: at.x, y: at.y, r: r * h.mods.area, dmg: dmg * fury(h), knock, live: 0.1, opts, ...more })
}

// Sword and shield: even, safe. The third blow drives in; a parry opens the riposte. Great: the third blow sends a wave.
weapon({
  id: 'sword', cls: 'warrior', reach: 26,
  attack(w, h) {
    if (h.attack) return
    if (h.buffs.riposte) { delete h.buffs.riposte; begin(h, 'sword3', 0.34); emit(w, 'swing', h, { kind: 'sword', n: 3 }); return }
    const step = h.combo++ % 3
    begin(h, 'sword' + step, step === 2 ? 0.42 : 0.28)
    emit(w, 'swing', h, { kind: 'sword', n: step })
  },
  tick(w, h, wp) {
    const a = h.attack!
    if (a.move === 'sword3') {
      if (release(a, 0.06)) { lunge(w, h, 260); cut(w, h, 'riposte', 58, 0, 56, 220, { fuel: 12, heavy: true, stun: 0.5 }, { shape: 'line', width: 18 }) }
      return
    }
    const last = a.move === 'sword2'
    if (!release(a, last ? 0.15 : 0.07)) return
    lunge(w, h, last ? 150 : 70)
    cut(w, h, 'slash', last ? 38 : 32, last ? 2.4 : 1.9, last ? 26 : 16, last ? 190 : 70, { fuel: last ? 9 : 6, heavy: last })
    if (last && wp.great) { addShot(w, { kind: 'swordwave', team: 'hero', ...inFront(h, 14, a.aim), aim: a.aim, speed: 300, r: 13, life: 0.6, pierce: 99, dmg: 26, knock: 90, opts: { heavy: true } }); emit(w, 'shoot', h, { kind: 'swordwave' }) }
  },
  guard(w, h) { // block and parry are in hurtHero, which leaves exactly this mark after a parry
    if (w.slow > 0 && h.safe > 0.2 && h.safe <= 0.3 && h.hurtT <= 0) h.buffs.riposte = 1.2
  },
})

// Greatsword: two slow wide sweeps. Hold guard to wind up the great cleave; a tap is a pommel to the face. Great: a ghost blade repeats every blow.
const FULL_CHARGE = 0.8 // fixed: seconds of guard for the full cleave; the view shows it filling
weapon({
  id: 'greatsword', cls: 'warrior', reach: 34,
  attack(w, h) {
    if (h.attack) return
    const step = h.combo++ % 2
    begin(h, 'greatsword' + step, 0.66); emit(w, 'swing', h, { kind: 'greatsword', n: step })
  },
  tick(w, h, wp) {
    const a = h.attack!, step = +a.move.slice(-1)
    if (!release(a, [0.27, 0.24, 0.07, 0.1, 0.1][step])) return
    if (step === 2) { lunge(w, h, 90); cut(w, h, 'pommel', 26, 1.2, 10, 120, { fuel: 6, stun: 0.7 }); return }
    const full = step === 4, big = step >= 3
    lunge(w, h, full ? 260 : 120)
    const z = big ? cut(w, h, 'greatcleave', full ? 62 : 50, full ? 3.6 : 2.8, full ? 88 : 50, full ? 320 : 220, { fuel: full ? 16 : 11, heavy: true, stun: full ? 0.5 : 0 }, { live: 0.1 })
      : cut(w, h, 'cleave', 46, 2.7, 37, 170, { fuel: 11, heavy: true })
    if (wp.great) addZone(w, { ...z, id: w.nextId++, kind: 'ghostcleave', warn: 0.28, dmg: z.dmg * 0.6, knock: 40, hit: [], opts: {} })
  },
  guard(w, h, _wp, released) {
    if (!released) return
    const held = h.guarding, step = held >= FULL_CHARGE ? 4 : held >= FULL_CHARGE * 0.45 ? 3 : 2
    begin(h, 'greatsword' + step, step === 2 ? 0.3 : 0.45); emit(w, 'swing', h, { kind: 'greatsword', n: step })
  },
})

// Twin axes: very fast, very short. Guard throws one that comes back; catching it speeds the hands. Great: every sixth blow is a full spin, and two axes fly.
weapon({
  id: 'axes', cls: 'warrior', reach: 20,
  attack(w, h, wp) {
    if (h.attack) return
    const n = h.combo++ % 6, step = wp.great && n === 5 ? 3 : n % 3
    begin(h, 'axes' + step, step === 3 ? 0.3 : step === 2 ? 0.26 : 0.17); emit(w, 'swing', h, { kind: 'axes', n: step })
  },
  tick(w, h, wp) {
    const a = h.attack!, step = +a.move.slice(-1)
    if (!release(a, step === 4 ? 0.08 : 0.05)) return
    if (step === 4) {
      for (const off of wp.great ? [-0.22, 0.22] : [0]) addShot(w, { kind: 'axe', team: 'hero', ...inFront(h, 8, a.aim), aim: a.aim + off, speed: 330, r: 8, life: 0.36, pierce: 99, dmg: 10 * fury(h), knock: 40, opts: { fuel: 4 }, onEnd: 'axeback' })
      emit(w, 'shoot', h, { kind: 'axe' }); return
    }
    lunge(w, h, step === 2 ? 90 : 55)
    if (step === 3) cut(w, h, 'axespin', 40, 6.2, 46, 130, { fuel: 8, heavy: true })
    else cut(w, h, 'chop', 28, step === 2 ? 1.8 : 1.3, step === 2 ? 17 : 10, step === 2 ? 110 : 25, { fuel: step === 2 ? 5 : 3 })
  },
  guard(w, h, _wp, released) {
    if (released || h.buffs.axeout) return
    h.buffs.axeout = 3 // cleared by the catch
    begin(h, 'axes4', 0.2); emit(w, 'swing', h, { kind: 'axes', n: 4 })
  },
})
// The way back is made of short hops, each aimed again at the hero. s.t ends a chase that takes too long.
shotEnds.axeback = (w, s) => {
  const h = w.hero, back = s.kind === 'axeback', d = dist(s, h)
  const x = s.x - s.vx * STEP, y = s.y - s.vy * STEP // out of the wall it may have hit
  if (back && (d < 18 || s.t > 2.5 || solidAt(w.level, s.x, s.y))) {
    if (h.buffs.axeout) { delete h.buffs.axeout; h.buffs.haste = Math.max(h.buffs.haste ?? 0, 0.6); emit(w, 'swap', h, { kind: 'axe' }) }
    return
  }
  addShot(w, { id: s.id, kind: 'axeback', team: 'hero', x: back ? s.x : x, y: back ? s.y : y, aim: angle(s, h), speed: 360, r: 8, life: 0.05, t: s.t, pierce: 99, dmg: s.dmg, knock: 30, hit: back ? s.hit : [], opts: s.opts, onEnd: 'axeback' })
}

// War hammer: the slowest, and what it hits stays hit. Guard slams the ground all round. Great: every blow runs on through the earth.
weapon({
  id: 'hammer', cls: 'warrior', reach: 30,
  attack(w, h) {
    if (h.attack) return
    const step = h.combo++ % 2
    begin(h, 'hammer' + step, 0.8); emit(w, 'swing', h, { kind: 'hammer', n: step })
  },
  tick(w, h, wp) {
    const a = h.attack!
    if (a.move === 'hammer2') { if (release(a, 0.28)) thud(w, h, 'hammerslam', h, 60, 37, 200, { fuel: 6, heavy: true, stun: 1.1 }, { live: 0.14 }); return }
    if (!release(a, 0.33)) return
    lunge(w, h, 110)
    emit(w, 'explode', inFront(h, 26, a.aim), { kind: 'hammer', n: 25 })
    cut(w, h, 'hammer', 46, 1.3, 54, 130, { fuel: 14, heavy: true, stun: 0.35 }, { live: 0.1 }) // a cone from the hero: a circle at the impact would knock near foes back into him
    if (wp.great) { const hit: number[] = []; for (let i = 1; i <= 4; i++) addZone(w, { kind: 'quake', team: 'hero', shape: 'line', ...inFront(h, i * 28 - 14, a.aim), aim: a.aim, r: 28, width: 34 * h.mods.area, warn: 0.08 * i, dmg: 32 * fury(h), knock: 60, live: 0.1, hit, opts: { heavy: true, stun: 0.2 } }) }
  },
  guard(w, h, _wp, released) {
    if (released || h.buffs.slamwait) return
    h.buffs.slamwait = 2.6 // or one could hold a crowd stunned for ever
    begin(h, 'hammer2', 0.62); emit(w, 'swing', h, { kind: 'hammer', n: 2 })
  },
})

// ---------- skills ----------
// Second wind: every skill gives breath back, twice as much when nearly dead.
const skill = (id: string, cost: number, cd: number, cast: SkillDef['cast']) => defSkill({
  id, cls: 'warrior', cost, cd,
  cast(w, h) { if (!cast(w, h)) return false; const n = cardsOf(h, 'secondwind'); if (n) heal(w, 5 * n * (h.hp < h.maxHp * 0.4 ? 2 : 1)); return true },
})

skill('whirl', 30, 4, (w, h) => { begin(h, 'whirl', 0.85); h.buffs.speed = Math.max(h.buffs.speed ?? 0, 0.85); emit(w, 'swing', h, { kind: 'whirl' }); return true })
MOVES.whirl = (w, h) => hold(w, { kind: 'whirl', x: h.x, y: h.y, r: 46 * h.mods.area, dmg: 19, every: 0.16, knock: 20, opts: { skill: true } })

const LEAP = 270 // fixed: px/s in the air
skill('leap', 25, 6, (w, h) => {
  const f = aimedFoe(w, h, 150, 1.2)
  if (f) h.aim = angle(h, f)
  begin(h, 'leap', clamp(f ? dist(h, f) - (f.boss ? f.r + h.r : 8) : 105, 30, 140) / LEAP + 0.12); h.safe = Math.max(h.safe, h.attack!.dur + 0.1); emit(w, 'swing', h, { kind: 'leap' }); return true
})
MOVES.leap = (w, h, a) => {
  if (a.t < a.dur - 0.12) { const d = LEAP * stepTime(w, h); walk(w.level, h, Math.cos(a.aim) * d, Math.sin(a.aim) * d) }
  else if (release(a, 0)) thud(w, h, 'leap', h, 48, 95, 200, { skill: true, heavy: true, stun: 0.6 })
}

skill('warcry', 20, 12, (w, h) => {
  h.buffs.haste = Math.max(h.buffs.haste ?? 0, 5); h.buffs.speed = Math.max(h.buffs.speed ?? 0, 5)
  thud(w, h, 'warcry', h, 80, 14, 160, { skill: true, stun: 0.6, curse: 5 }, { live: 0.2 }); return true
})

skill('charge', 20, 5, (w, h) => { begin(h, 'charge', 0.38); h.safe = Math.max(h.safe, 0.42); emit(w, 'swing', h, { kind: 'charge' }); return true })
MOVES.charge = (w, h, a) => {
  if (a.t > 0.32) return
  const d = 440 * stepTime(w, h)
  walk(w.level, h, Math.cos(a.aim) * d, Math.sin(a.aim) * d)
  hold(w, { kind: 'charge', ...inFront(h, 10, a.aim), aim: a.aim, r: 18 * h.mods.area, dmg: 85, knock: 260, opts: { skill: true, heavy: true, stun: 0.7 } })
}

skill('groundsplit', 35, 7, (w, h) => { begin(h, 'groundsplit', 0.42); emit(w, 'swing', h, { kind: 'groundsplit' }); return true })
MOVES.groundsplit = (w, h, a) => {
  if (!release(a, 0.16)) return
  const hit: number[] = [], long = 34 * h.mods.area // one shared list: the crack hurts each foe once
  emit(w, 'explode', h, { kind: 'groundsplit' })
  for (let i = 0; i < 5; i++) addZone(w, { kind: 'groundsplit', team: 'hero', shape: 'line', ...inFront(h, 6 + i * long, a.aim), aim: a.aim, r: long, width: 34 * h.mods.area, warn: 0.05 * i, live: 0.3, dmg: 135, knock: 80, hit, opts: { skill: true, heavy: true, stun: 0.5 } })
}

// Bulwark: nothing gets through, arrows go home, and it ends with a shove.
skill('bulwark', 30, 13, (w, h) => { bubble(w, 'bulwark', 26, 0); h.buffs.bulwark = 2.5; emit(w, 'explode', h, { kind: 'bulwark' }); return true })
shotEnds.bulwark = (w, s) => {
  const h = w.hero
  if (!h.buffs.bulwark) { thud(w, h, 'bulwark', h, 52, 76, 260, { skill: true, heavy: true, stun: 0.4 }); return }
  h.safe = Math.max(h.safe, 0.05)
  for (const o of w.shots) if (o.team === 'foe' && o.life > 0 && dist(o, h) < s.r + o.r) {
    o.team = 'hero'; o.vx *= -1.4; o.vy *= -1.4; o.hit = []; o.home = 0; o.life = 1; o.dmg = Math.max(o.dmg, 14); emit(w, 'block', o)
  }
  bubble(w, 'bulwark', 26, 0, s)
}

// ---------- cards ----------
defCard({ id: 'rage', cls: 'warrior', max: 3, apply: (m, n) => { m.fuelGain *= 1 + 0.25 * n } }) // and fury(): harder blows from 80 rage
defCard({ id: 'ironhide', cls: 'warrior', max: 3, apply: (m, n) => { m.armour *= 1 + 0.15 * n; m.knock += 0.1 * n } })
defCard({ id: 'cleave', cls: 'warrior', max: 3, apply: (m, n) => { m.area *= 1 + 0.1 * n } }) // and cut(): wider arcs
defCard({ id: 'momentum', cls: 'warrior', max: 3, apply: (m, n) => { m.rollHaste += 0.4 + 0.5 * n; m.rollCd *= 1 - 0.1 * n } })
defCard({ id: 'secondwind', cls: 'warrior', max: 3, apply: (m, n) => { m.cdr *= 1 - 0.06 * n } }) // and skill(): each one heals
