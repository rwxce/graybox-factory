// The mage: far, fragile, and ruinous when left alone. Four weapons, six skills, five cards.
import { STEP, addShot, addZone, angle, dist, emit, enemiesOf, gainFuel, hurtFoe, inZone, nearest, sight, walk, type Foe, type Hero, type HitOpts, type Shot, type Vec, type World } from '../core.ts'
import { away, bodyCentre } from '../body.ts'
import { defCard, defSkill, defWeapon, shotEnds, type SkillDef } from '../content.ts'
import { aimedFoe, begin, bubble, cardsOf, hasteOf, hold, inFront, release } from './warrior.ts'

const pressed = (h: Hero) => h.guarding <= STEP + 0.001
function pay(w: World, h: Hero, n: number) { if (h.fuel >= n) { gainFuel(w, -n); return true } if (pressed(h)) emit(w, 'nofuel', h); return false }
function burst(w: World, kind: string, at: Vec, r: number, dmg: number, knock: number, opts: HitOpts = {}) {
  emit(w, 'explode', at, { kind, n: r })
  return addZone(w, { kind, team: 'hero', x: at.x, y: at.y, r: r * w.hero.mods.area, dmg, knock, live: 0.08, opts })
}

// ---------- weapons ----------
// Fire staff: bolts that burst and burn. Guard breathes flame while the mana lasts. Great: every third bolt is a fireball that leaves the ground alight.
defWeapon({
  id: 'firestaff', cls: 'mage', reach: 120,
  attack(w, h, wp) {
    if (h.attack) return
    begin(h, 'firestaff' + (wp.great && h.combo % 3 === 2 ? 2 : h.combo % 2), 0.42); h.combo++
  },
  tick(w, h) {
    const a = h.attack!, big = a.move === 'firestaff2'
    if (!release(a, 0.1)) return
    const kind = big ? 'fireball' : 'firebolt'
    addShot(w, { kind, team: 'hero', ...inFront(h, 8, a.aim), aim: a.aim, speed: big ? 220 : 280, r: big ? 9 : 5, life: 0.8, dmg: big ? 14 : 9, knock: 30, opts: { burn: 1.5, heavy: big }, onEnd: kind })
    emit(w, 'shoot', h, { kind })
  },
  guard(w, h, _wp, released) {
    if (released || h.fuel < 1) { if (h.fuel < 1 && !released && !h.buffs.breathless) { h.buffs.breathless = 0.8; emit(w, 'nofuel', h) } return }
    if (h.buffs.breathless) return
    gainFuel(w, -26 * STEP)
    if (pressed(h)) emit(w, 'shoot', h, { kind: 'breath' })
    hold(w, { kind: 'breath', shape: 'cone', ...inFront(h, 6), aim: h.aim, r: 68 * h.mods.area, arc: 0.85, dmg: 5, every: 0.12, knock: 12, opts: { burn: 2 } })
  },
})
const fireR = (h: Hero) => 1 + 0.15 * cardsOf(h, 'ember2')
shotEnds.firebolt = (w, s) => { burst(w, 'fireburst', s, 20 * fireR(w.hero), 6 + 2 * cardsOf(w.hero, 'ember2'), 40, { burn: 1.5 }) }
shotEnds.fireball = (w, s) => { burst(w, 'fireball', s, 38 * fireR(w.hero), 14 + 3 * cardsOf(w.hero, 'ember2'), 120, { burn: 3, heavy: true }); scorch(w, s, 30, 2) }
const scorch = (w: World, at: Vec, r: number, live: number) => addZone(w, { kind: 'scorch', team: 'hero', x: at.x, y: at.y, r: r * w.hero.mods.area, live, every: 0.4, dmg: 3, knock: 0, opts: { burn: 1, skill: true } })

// Frost wand: a quick stream of shards, the fifth a spike that goes through. Guard: a nova at once, and a wall of ice if held. Great: spikes shatter into splinters.
defWeapon({
  id: 'frostwand', cls: 'mage', reach: 110,
  attack(_w, h) { if (!h.attack) begin(h, 'frostwand' + (h.combo++ % 5 === 4 ? 2 : h.combo % 2), 0.16) },
  tick(w, h, wp) {
    const a = h.attack!, spike = a.move === 'frostwand2'
    if (!release(a, 0.05)) return
    const kind = spike ? 'icespike' : 'shard', side = a.move === 'frostwand0' ? -3 : 3, at = inFront(h, 8, a.aim)
    if (!spike) { at.x -= Math.sin(a.aim) * side; at.y += Math.cos(a.aim) * side }
    addShot(w, { kind, team: 'hero', ...at, aim: a.aim + (spike ? 0 : (w.rnd() - 0.5) * 0.08), speed: spike ? 460 : 400, r: spike ? 6 : 4, life: 0.5, pierce: spike ? 3 : 0, dmg: spike ? 13 : 6, knock: spike ? 90 : 15, opts: { frost: 1.4, heavy: spike, stun: spike ? 0.2 * cardsOf(h, 'deepfrost') : 0 }, ...(spike && wp.great ? { pierce: 0, onEnd: 'shatter' } : {}) })
    emit(w, 'shoot', h, { kind })
  },
  guard(w, h, _wp, released) {
    if (released) return
    const deep = cardsOf(h, 'deepfrost')
    if (pressed(h) && !h.buffs.novawait && pay(w, h, 18)) { h.buffs.novawait = 0.8; burst(w, 'frostnova', h, 54, 14, 190, { frost: 2.5, root: 0.7 + 0.3 * deep }) }
    if (h.guarding > 0.3 && !h.buffs.icewall && h.fuel >= 15) {
      h.buffs.icewall = 4; gainFuel(w, -15)
      const long = 96 * h.mods.area, mid = inFront(h, 46), aim = h.aim + Math.PI / 2
      addZone(w, { kind: 'icewall', team: 'hero', shape: 'line', x: mid.x - Math.cos(aim) * long / 2, y: mid.y - Math.sin(aim) * long / 2, aim, r: long, width: 14, live: 3, every: 0.4, dmg: 3, knock: 0, opts: { frost: 1.5, root: 0.45, skill: true } })
      emit(w, 'explode', mid, { kind: 'icewall' })
    }
  },
})
shotEnds.shatter = (w, s) => { // splinters skip whoever the spike already hit, except one that flies straight back at him
  burst(w, 'shatter', s, 24, 11, 40, { frost: 2 })
  for (let i = 0; i < 6; i++) addShot(w, { kind: 'splinter', team: 'hero', x: s.x - s.vx * STEP, y: s.y - s.vy * STEP, aim: Math.atan2(s.vy, s.vx) + (i * Math.PI) / 3, speed: 300, r: 3, life: 0.25, dmg: 7, knock: 10, hit: [...s.hit], opts: { frost: 1.4 } })
}

// Storm orb: no bolts at all. While attack is held an orb floats where you aim and zaps what is near it; swing the aim and it swings.
// Guard bursts it. Great: every third zap calls the lightning down.
const ORB_FAR = 88 // fixed: px from the hero to where the orb wants to be, nearer if the foe aimed at is nearer
const theOrb = (w: World) => w.shots.find((s) => s.kind === 'stormorb' && s.life > 0)
function zap(w: World, from: Vec, f: Foe, dmg: number, opts: HitOpts, jumps: number, range = 70) {
  const done = [f.id]; let at: Vec = from, to: Foe | undefined = f
  for (let i = 0; to; i++) {
    emit(w, 'chain', at, { n: to.id, kind: 'stormorb' }); hurtFoe(w, to, dmg, at, { ...opts, by: 'lightning' }, 20)
    if (i >= jumps) return
    at = to; dmg *= 0.7
    to = enemiesOf(w, 'hero').filter((o) => !done.includes(o.id) && away(at, o) < range).sort((a, b) => away(at, a) - away(at, b))[0]
    if (to) done.push(to.id)
  }
}
defWeapon({
  id: 'stormorb', cls: 'mage', reach: 86,
  attack(w, h, wp) { // runs every step while held, so the orb follows the hand and not the rhythm
    let s = theOrb(w)
    if (!s) {
      if (h.buffs.orbwait) return
      s = addShot(w, { kind: 'stormorb', team: 'hero', ...inFront(h, 10), aim: h.aim, speed: 200, r: 7, dmg: 4, pierce: 999, knock: 10, onEnd: 'stormorb' }); emit(w, 'shoot', h, { kind: 'stormorb' })
    }
    s.life = 1
    const near = aimedFoe(w, h, ORB_FAR, 0.9), to = inFront(h, near ? Math.min(ORB_FAR, dist(h, bodyCentre(near))) : ORB_FAR), d = dist(s, to), a = angle(s, to), v = Math.min(260, d * 7)
    s.vx += (Math.cos(a) * v - s.vx) * 0.2; s.vy += (Math.sin(a) * v - s.vy) * 0.2
    if (h.buffs.zap) return
    const f = nearest(w, s, 'hero', 62 * h.mods.area)
    if (!f) return
    h.buffs.zap = 0.3 / hasteOf(h)
    const third = h.combo++ % 3 === 2; begin(h, 'stormorb' + (third ? 1 : 0), 0.08)
    zap(w, s, f, 12, {}, 1 + cardsOf(h, 'conductor'))
    if (third && wp.great) burst(w, 'stormbolt', f, 30, 18, 60, { heavy: true, stun: 0.25 })
  },
  tick() {}, // the pose only: attack() does the work
  guard(w, h, _wp, released) {
    if (released || !pressed(h) || h.buffs.orbwait) return
    const s = theOrb(w)
    if (!s || !pay(w, h, 12)) return
    s.life = 0; s.onEnd = undefined; h.buffs.orbwait = 0.5
    burst(w, 'orbburst', s, 54, 30, 200, { stun: 0.7, heavy: true })
  },
})
shotEnds.stormorb = (w, s) => { emit(w, 'explode', s, { kind: 'orbfade' }) }

// Rune tome: writes on the ground, and the ground goes off a moment later. Guard sets every waiting rune off now, harder; with none, one under your own feet.
// Great: every third rune is a grand sigil that drags foes in and strikes three times.
defWeapon({
  id: 'tome', cls: 'mage', reach: 95,
  attack(_w, h, wp) { if (!h.attack) { begin(h, 'tome' + (wp.great && h.combo % 3 === 2 ? 2 : h.combo % 2), 0.36); h.combo++ } },
  tick(w, h) {
    const a = h.attack!, grand = a.move === 'tome2'
    if (!release(a, 0.08)) return
    const f = aimedFoe(w, h, 140, 1), at = f ? { x: f.x + f.vx * 0.25, y: f.y + f.vy * 0.25 } : inFront(h, 70, a.aim) // where he will be
    addZone(w, { kind: grand ? 'sigil' : 'rune', team: 'hero', ...at, r: (grand ? 42 : 27) * h.mods.area, warn: 0.5, live: grand ? 0.5 : 0.1, every: grand ? 0.18 : 0, dmg: grand ? 11 : 16, knock: grand ? -50 : 25, opts: { heavy: grand } })
    emit(w, 'shoot', h, { kind: grand ? 'sigil' : 'rune' })
  },
  guard(w, h, _wp, released) {
    if (released || !pressed(h)) return
    const waiting = w.zones.filter((z) => z.team === 'hero' && (z.kind === 'rune' || z.kind === 'sigil') && z.t < z.warn)
    for (const z of waiting) { z.warn = z.t + 0.001; z.dmg *= 1.35; emit(w, 'explode', z, { kind: z.kind, n: z.r }) }
    if (waiting.length || h.buffs.selfwait || !pay(w, h, 12)) return
    h.buffs.selfwait = 0.8
    addZone(w, { kind: 'selfrune', team: 'hero', x: h.x, y: h.y, r: 44 * h.mods.area, warn: 0.12, dmg: 16, knock: 300, opts: { heavy: true, stun: 0.3 } })
    emit(w, 'shoot', h, { kind: 'selfrune' })
  },
})

// ---------- skills ----------
const skill = (id: string, cost: number, cd: number, cast: SkillDef['cast']) => defSkill({ id, cls: 'mage', cost, cd, cast })
const aimPoint = (w: World, h: Hero, range: number): Vec => { const f = aimedFoe(w, h, range, 1.2); return f ? { x: f.x, y: f.y } : inFront(h, range * 0.6) }

skill('meteor', 40, 8, (w, h) => {
  const at = aimPoint(w, h, 180)
  addZone(w, { kind: 'meteor', team: 'hero', ...at, r: 52 * h.mods.area * fireR(h), warn: 0.6, live: 0.15, dmg: 75, knock: 240, opts: { skill: true, heavy: true, burn: 3, stun: 0.5 } })
  const s = scorch(w, at, 40, 2.4); s.warn = 0.75
  emit(w, 'shoot', at, { kind: 'meteor' }); return true
})
skill('blizzard', 40, 11, (w, h) => {
  addZone(w, { kind: 'blizzard', team: 'hero', ...aimPoint(w, h, 160), r: 64 * h.mods.area, live: 4, every: 0.4, dmg: 9, knock: 0, opts: { skill: true, frost: 1.2, root: 0.12 * cardsOf(h, 'deepfrost') } })
  emit(w, 'explode', h, { kind: 'blizzard' }); return true
})
skill('lightning', 25, 5, (w, h) => {
  const f = aimedFoe(w, h, 190, 1.4) ?? nearest(w, h, 'hero', 90)
  if (!f || !sight(w.level, h, f)) return false
  emit(w, 'explode', f, { kind: 'lightning' }); zap(w, h, f, 68, { skill: true, heavy: true, stun: 0.4 }, 3 + cardsOf(h, 'conductor'), 90); return true
})
skill('blink', 15, 4, (w, h) => {
  burst(w, 'blink', h, 42, 30, 140, { skill: true, frost: 1.5 })
  walk(w.level, h, Math.cos(h.aim) * 105, Math.sin(h.aim) * 105); h.vx = h.vy = 0; h.safe = Math.max(h.safe, 0.35)
  burst(w, 'blink', h, 42, 30, 140, { skill: true, frost: 1.5 }); return true
})
skill('rift', 35, 11, (w, h) => {
  const at = aimPoint(w, h, 160)
  addZone(w, { kind: 'rift', team: 'hero', ...at, r: 66 * h.mods.area, live: 2.2, every: 0.2, dmg: 4, knock: -75, opts: { skill: true } })
  addZone(w, { kind: 'riftend', team: 'hero', ...at, r: 46 * h.mods.area, warn: 2.2, dmg: 45, knock: 220, opts: { skill: true, heavy: true, stun: 0.4 } })
  emit(w, 'explode', at, { kind: 'rift' }); return true
})

// Ward: a second skin. It swallows a pool of damage before it reaches the mage, then breaks outward.
skill('ward', 30, 12, (w, h) => { h.buffs.ward = 6; w.flags.wardHp = h.hp; bubble(w, 'ward', 20, 45 + h.maxHp * 0.1); emit(w, 'explode', h, { kind: 'ward' }); return true })
shotEnds.ward = (w, s: Shot) => {
  const h = w.hero; let left = s.knock
  const eat = (n: number, at: Vec) => { left -= n; emit(w, 'block', at) }
  if (h.hp < w.flags.wardHp) { const n = Math.min(left, w.flags.wardHp - h.hp); h.hp += n; eat(n, h) } // a blow straight from a body
  for (const o of w.shots) if (left > 0 && o.team === 'foe' && o.life > 0 && dist(o, h) < s.r + o.r) { o.life = 0; o.onEnd = undefined; eat(o.dmg, o) }
  for (const z of w.zones) if (left > 0 && h.safe <= 0 && h.roll <= 0 && z.team === 'foe' && z.dmg > 0 && !z.hit.includes(0) && z.t + STEP >= z.warn + (z.every ? z.next : 0) && inZone(z, h)) { h.safe = 0.3; eat(z.dmg, h) } // zones strike right after shots
  w.flags.wardHp = h.hp
  if (left > 0 && h.buffs.ward) return bubble(w, 'ward', 20, left, s)
  delete h.buffs.ward; delete w.flags.wardHp
  burst(w, 'wardbreak', h, 50, 45, 220, { skill: true, frost: 1.5 })
}

// ---------- cards ----------
defCard({ id: 'ember2', cls: 'mage', max: 3, apply: (m, n) => { m.burn = Math.max(m.burn, 1 + n) } }) // and fireR(): bigger, harder bursts
defCard({ id: 'deepfrost', cls: 'mage', max: 3, apply: (m, n) => { m.frost = Math.max(m.frost, 0.6 + 0.6 * n) } }) // and spikes stun, novas and blizzards root
defCard({ id: 'conductor', cls: 'mage', max: 3, apply: (m, n) => { m.chain += 0.15 * n } }) // and one more jump for the orb and lightning
defCard({ id: 'wellspring', cls: 'mage', max: 3, apply: (m, n) => { m.fuelGain *= 1 + 0.25 * n; m.cdr *= 1 - 0.07 * n } })
defCard({ id: 'glasscannon', cls: 'mage', max: 2, apply: (m, n) => { m.dmg *= 1 + 0.2 * n; m.maxHp -= 18 * n } })
