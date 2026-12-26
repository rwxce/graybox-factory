// The necromancer: fights in person, spends the fallen, and points the dead at whatever must die next.
// Souls (h.fuel, 0-5) come from kills in sim.ts; blows add a fraction, so a lone great monster still feeds them.
import {
  TAU, addShot, addZone, angle, dist, emit, enemiesOf, heal, hurtFoe, meets, sight, walk,
  type Foe, type Hero, type Vec, type World,
} from '../core.ts'
import { away, bodyCentre } from '../body.ts'
import { FOES, defCard, defFoe, defSkill, defWeapon, shotEnds } from '../content.ts'
import { head } from '../foes.ts'
import { spawn } from '../sim.ts'
import { act, aimedFoe, aimedSpot, landing, lunge, rate } from './archer.ts'

const times = (h: Hero, card: string) => h.cards[card] ?? 0
export const thralls = (w: World) => w.foes.filter((f) => f.kind === 'thrall' && f.team === 'hero' && f.hp > 0)
const most = (h: Hero) => 5 + h.mods.maxMinions
const cold = (h: Hero) => times(h, 'gravecold') * 0.9 // seconds of chill

// ---------- the raised ----------
defFoe({
  id: 'thrall', hp: 50, dmg: 6, speed: 84, r: 6, xp: 0, gold: 0,
  think(w, f, _target, dt) {
    const h = w.hero, d = f.data, pace = h.buffs.toll ? 1.5 : 1
    f.t += dt * (pace - 1); d.order = Math.max(0, (d.order ?? 0) - dt)
    if (f.state === 'strike') {
      if (f.t >= 0.16 && !f.n) {
        f.n = 1; f.vx += Math.cos(f.aim) * 90; f.vy += Math.sin(f.aim) * 90
        addZone(w, { kind: 'thrallclaw', team: 'hero', shape: 'cone', x: f.x, y: f.y, r: 28, aim: f.aim, arc: 1.4, live: 0.06, dmg: (f.dmg * h.mods.minion * (d.rush ? 2 : 1)) / h.mods.dmg, knock: 25, opts: { frost: cold(h), heavy: !!d.rush, skill: true } })
        d.rush = 0
      }
      if (f.t > 0.45) { f.state = 'walk'; f.t = 0; f.n = 0 }
      return
    }
    // The order first, then whoever threatens the master. Sleeping packs are left alone.
    // One that falls behind, or that a wall keeps from its master, climbs out of the ground beside them.
    const far = dist(f, h); d.lost = d.order > 0 || (far < 150 && sight(w.level, f, h)) ? 0 : (d.lost ?? 0) + dt
    if (far > 260 && d.order <= 0 || d.lost > 2.5) { f.x = h.x; f.y = h.y; f.vx = f.vy = 0; f.state = 'walk'; f.t = 0; d.lost = d.order = 0; emit(w, 'raise', f, { kind: 'raise' }); return }
    let prey: Foe | null = null
    if (d.order > 0 && d.prey) { prey = w.foes.find((o) => o.id === d.prey && o.hp > 0) ?? null; if (!prey) d.order = 0 }
    const post: Vec = d.order > 0 ? { x: d.px, y: d.py } : h
    if (!prey) { let bd = Infinity; for (const o of enemiesOf(w, 'hero')) if (o.awake && away(post, o) < (d.order > 0 ? 70 : 140) && sight(w.level, f, o)) { const n = away(f, o); if (n < bd) { bd = n; prey = o } } }
    if (prey) {
      const a = angle(f, prey)
      if (away(f, prey) < 17 + prey.r) { f.aim = angle(f, bodyCentre(prey)); if (f.t > 0.52 || d.rush) { f.state = 'strike'; f.t = 0; f.n = 0 } }
      else { f.state = 'walk'; head(w, f, a, f.speed * pace * (d.rush ? 2.2 : 1)) }
      return
    }
    const slot = f.id * 2.4, to = d.order > 0 ? { x: post.x + Math.cos(slot) * 14, y: post.y + Math.sin(slot) * 14 } : { x: h.x - Math.cos(h.aim) * 16 + Math.cos(slot) * 22, y: h.y - Math.sin(h.aim) * 16 + Math.sin(slot) * 22 }
    const gap = dist(f, to)
    if (gap > 10) { f.state = 'walk'; head(w, f, angle(f, to), Math.min(f.speed * 1.35, gap * 5)) } else f.state = 'idle'
  },
})
function rise(w: World, at: Vec, kind = '') {
  const h = w.hero, strong = kind && FOES[kind] ? Math.min(85, Math.max(50, FOES[kind].hp * 1.3)) : 50 // a bigger corpse makes a tougher servant
  spawn(w, 'thrall', at, { team: 'hero', summoned: true, awake: true, elite: false, hp: strong * (1 + 0.25 * times(h, 'bonelord')) })
  addZone(w, { kind: 'gravehands', team: 'hero', x: at.x, y: at.y, r: 30 * h.mods.area, dmg: 14, knock: 60, live: 0.12, opts: { stun: 0.4, frost: cold(h), skill: true } })
  emit(w, 'raise', at, { kind: 'raise' })
}

// ---------- weapons ----------
// Bone scythe: wide hooks that drag them in; every body touched is part of a soul.
defWeapon({
  id: 'scythe', cls: 'necromancer', reach: 34,
  attack(w, h) {
    if (h.attack) return
    const step = h.combo % 3
    act(h, 'scythe' + step, step === 2 ? 0.62 : 0.46); emit(w, 'swing', h, { kind: 'scythe', n: step })
  },
  tick(w, h, wp) {
    const a = h.attack!, step = Number(a.move.slice(6)), at = step === 3 ? 0.05 : step === 2 ? 0.17 : 0.1
    if (a.fired || a.t < at) return
    a.fired = 1
    if (step === 3) { // the reaping: whoever is nearly dead dies now
      const z = addZone(w, { kind: 'reap', team: 'hero', x: h.x, y: h.y, r: 58 * h.mods.area, dmg: 32, knock: -110, live: 0.1, opts: { fuel: 0.35, heavy: true } })
      for (const f of enemiesOf(w, 'hero')) if (!f.boss && f.hp < f.maxHp * 0.25 && meets(z, f)) { z.hit.push(f.id); hurtFoe(w, f, f.hp + 20, h, { ...z.opts, by: 'reap' }, 0) }
    } else {
      lunge(w, h, a.aim, 60)
      addZone(w, { kind: 'scythe', team: 'hero', shape: 'cone', x: h.x, y: h.y, r: (step === 2 ? 50 : 44) * h.mods.area, aim: a.aim, arc: step === 2 ? TAU : 2.7, dmg: step === 2 ? 28 : 19, knock: -70, live: 0.07, opts: { fuel: 0.15, heavy: step === 2 } })
    }
    if (wp.great) addShot(w, { kind: 'crescent', team: 'hero', x: h.x, y: h.y, aim: a.aim, speed: 260, r: 14, life: 0.7, pierce: 9, dmg: 9, knock: 30, opts: { fuel: 0.05 } }) // great form: the cut flies on
  },
  guard(w, h, _wp, released) { // hold to raise the blade, let go to reap
    if (!released) { if (h.guarding * rate(h) >= 0.45 && !h.buffs.ready) emit(w, 'swing', h, { kind: 'scythe', n: 4 }); if (h.guarding * rate(h) >= 0.45) h.buffs.ready = 0.1; return }
    if (h.guarding * rate(h) < 0.45) return
    act(h, 'scythe3', 0.38); emit(w, 'swing', h, { kind: 'scythe', n: 3 })
  },
})

// Soul lantern: wisps that find their own way, or open the shutter and burn them with the light.
function wisp(w: World, at: Vec, aim: number, dmg: number, home: number, more: { hit?: number[]; onEnd?: string } = {}) {
  addShot(w, { kind: 'soulwisp', team: 'hero', x: at.x, y: at.y, aim, speed: 210, r: 5, life: 1.5, dmg, knock: 25, home, opts: { fuel: 0.1 }, ...more })
}
defWeapon({
  id: 'lantern', cls: 'necromancer', reach: 110,
  attack(w, h, wp) {
    if (h.attack || h.buffs.rest) return
    const side = h.combo % 2 ? 0.5 : -0.5
    act(h, 'lantern' + (h.combo % 2), 0.14, 0.22)
    wisp(w, h, h.aim + side, 14, aimedFoe(w, h, 220, 0.9)?.id ?? 0, { onEnd: wp.great ? 'wispleap' : undefined })
    emit(w, 'shoot', h, { kind: 'lantern' })
  },
  tick() {},
  guard(w, h, _wp, released) {
    if (released || h.buffs.light) return
    h.buffs.light = 0.25 / rate(h)
    addZone(w, { kind: 'lanternlight', team: 'hero', shape: 'cone', x: h.x, y: h.y, r: 92 * h.mods.area, aim: h.aim, arc: 0.8, live: 0.1, dmg: 7, knock: 12, opts: { frost: 0.4, fuel: 0.03 } })
    emit(w, 'swing', h, { kind: 'lantern' })
  },
})
shotEnds.wispleap = (w, s) => { // great form: a wisp that has fed leaps to the next one, or circles back for a second bite
  if (!s.hit.length) return
  const near = enemiesOf(w, 'hero').filter((f) => away(s, f) < 110).sort((a, b) => away(s, a) - away(s, b)), next = near.find((f) => !s.hit.includes(f.id))
  if (next) wisp(w, landing(w, s), angle(s, bodyCentre(next)), s.dmg * 0.8, next.id, { hit: [...s.hit], onEnd: s.hit.length < 4 ? 'wispleap' : undefined })
  else if (near[0]) wisp(w, landing(w, s), Math.atan2(-s.vy, -s.vx) + 0.6, s.dmg * 0.5, near[0].id)
}

// Grave bell: rings all around. It pushes, it curses, and the dead hurry when they hear it.
function toll(w: World, h: Hero, great: boolean, r: number, dmg: number, knock: number, stun: number, hurry: number) {
  addZone(w, { kind: 'bellwave', team: 'hero', x: h.x, y: h.y, r: r * h.mods.area, dmg, knock, live: 0.2, opts: { curse: 2.5, stun, fuel: 0.1, heavy: stun > 0 } })
  h.buffs.toll = Math.max(h.buffs.toll ?? 0, hurry)
  if (!great) return // great form: the ring answers itself, and every thrall is a bell
  addZone(w, { kind: 'bellecho', team: 'hero', x: h.x, y: h.y, r: r * 0.8 * h.mods.area, dmg: dmg * 0.3, knock: 40, warn: 0.3, live: 0.15 })
  for (const f of thralls(w)) addZone(w, { kind: 'bellecho', team: 'hero', x: f.x, y: f.y, r: 34 * h.mods.area, dmg: 2 * h.mods.minion, knock: 40, warn: 0.12, live: 0.15 })
}
defWeapon({
  id: 'bell', cls: 'necromancer', reach: 48,
  attack(w, h, wp) {
    if (h.attack) return
    act(h, 'bell0', 0.6); toll(w, h, wp.great, 64, 13, 130, 0, 1.6); emit(w, 'swing', h, { kind: 'bell', n: 0 })
  },
  tick() {},
  guard(w, h, wp, released) { // the deep toll: longer held, wider heard; at full it stuns and mends the dead
    const k = Math.min(1, (h.guarding * rate(h)) / 0.7)
    if (!released) { if (k >= 1 && !h.buffs.ready) emit(w, 'swing', h, { kind: 'bell', n: 2 }); if (k >= 1) h.buffs.ready = 0.1; return }
    if (k < 0.3) return
    act(h, 'bell1', 0.4); toll(w, h, wp.great, 50 + 54 * k, 4 + 16 * k * k, 100 + 160 * k, k >= 1 ? 0.7 : 0, 1 + 3 * k)
    if (k >= 1) for (const f of thralls(w)) f.hp = Math.min(f.maxHp, f.hp + 12)
    emit(w, 'swing', h, { kind: 'bell', n: 1 })
  },
})

// Blood dagger: each stab costs a drop of your own and leaves a wound; tear the wounds open to drink it back.
const WOUNDS = 8 // fixed: past this a wound adds nothing, so tear
defWeapon({
  id: 'blooddagger', cls: 'necromancer', reach: 20,
  attack(w, h) {
    if (h.attack) return
    const step = h.combo % 2, paid = h.hp > 8
    act(h, 'blooddagger' + step, 0.25); lunge(w, h, h.aim, 70)
    if (paid) h.hp -= 1
    const z = addZone(w, { kind: 'bloodstab', team: 'hero', shape: 'cone', x: h.x, y: h.y, r: 30 * h.mods.area, aim: h.aim, arc: 1.4, live: 0.05, dmg: paid ? 8 : 5, knock: 12, opts: { fuel: 0.07 } })
    for (const f of enemiesOf(w, 'hero')) if (meets(z, f)) f.data.wound = Math.min(WOUNDS, (f.data.wound ?? 0) + 1)
    emit(w, 'swing', h, { kind: 'blooddagger', n: step })
  },
  tick() {},
  guard(w, h, wp, released) {
    if (released || h.attack) return
    act(h, 'blooddagger2', 0.4); lunge(w, h, h.aim, 190)
    const z = addZone(w, { kind: 'bloodrip', team: 'hero', shape: 'cone', x: h.x, y: h.y, r: 44 * h.mods.area, aim: h.aim, arc: 1.7, live: 0.1, dmg: 6, knock: 60, opts: { fuel: 0.1, heavy: true } })
    let drunk = 0
    for (const f of enemiesOf(w, 'hero')) if (meets(z, f) && f.data.wound) {
      const n = f.data.wound; f.data.wound = 0; drunk += n; z.hit.push(f.id)
      hurtFoe(w, f, 9 + 3.5 * n, h, { ...z.opts, by: 'bloodrip' }, 60)
      if (wp.great && n >= 4) { addZone(w, { kind: 'bloodnova', team: 'hero', x: f.x, y: f.y, r: 40 * h.mods.area, warn: 0.12, dmg: 3 * n, knock: 80 }); emit(w, 'explode', f, { kind: 'blooddagger', n: 40 }) } // great form: the blood bursts out of them
    }
    heal(w, Math.min(22, drunk * 1.25))
    emit(w, 'swing', h, { kind: 'blooddagger', n: 2 })
  },
})

// ---------- skills ----------
defSkill({ id: 'raise', cls: 'necromancer', cost: 1, cd: 5, cast(w, h) { // one press for all of them
  const near = w.corpses.filter((c) => dist(c, h) < 150).sort((a, b) => dist(a, h) - dist(b, h)), mine = thralls(w)
  const room = most(h) - mine.length, dig = times(h, 'exhume')
  if (room <= 0) { // no room: the corpse feeds the ones already standing
    if (!near.length || !mine.some((f) => f.hp < f.maxHp)) return false
    w.corpses = w.corpses.filter((c) => c !== near[0]); for (const f of mine) f.hp = f.maxHp
    emit(w, 'raise', near[0], { kind: 'raise' }); return true
  }
  const used = near.slice(0, room), bare = Math.min(room - used.length, dig)
  if (!used.length && !bare) return false
  for (let i = 0; i < bare; i++) { const at = { x: h.x, y: h.y, r: 6 }, a = h.aim + (i ? 0.7 : 0); walk(w.level, at, Math.cos(a) * 26, Math.sin(a) * 26); rise(w, at) }
  w.corpses = w.corpses.filter((c) => !used.includes(c))
  for (const c of used) rise(w, c, c.kind)
  return true
} })
defSkill({ id: 'detonate', cls: 'necromancer', cost: 1, cd: 0.7, cast(w, h) {
  const at = aimedSpot(w, h, 200, 70)
  let corpse = null, thrall: Foe | null = null, best = 80 // px from the aimed spot
  for (const c of w.corpses) if (dist(c, at) < best) { best = dist(c, at); corpse = c }
  if (!corpse) for (const f of thralls(w)) if (dist(f, at) < best) { best = dist(f, at); thrall = f } // the living dead only when no corpse will do
  const bomb = corpse ?? thrall; if (!bomb) return false
  if (corpse) w.corpses = w.corpses.filter((c) => c !== corpse); else thrall!.hp = 0
  const r = 52 * h.mods.area
  addZone(w, { kind: 'detonate', team: 'hero', x: bomb.x, y: bomb.y, r, dmg: thrall ? 48 * h.mods.minion : 40, knock: 200, live: 0.12, opts: { heavy: true, frost: cold(h), skill: true } })
  emit(w, 'explode', bomb, { kind: 'detonate', n: r }); return true
} })
defSkill({ id: 'command', cls: 'necromancer', cost: 0, cd: 4, cast(w, h) { // a skull shows the way, so it is a blow even with nobody to command
  const f = aimedFoe(w, h, 240, 0.8), at = f ?? aimedSpot(w, h, 160, 120)
  for (const t of thralls(w)) {
    Object.assign(t.data, { order: 5, prey: f?.id ?? 0, px: at.x, py: at.y, rush: 1 })
    const a = angle(t, at); t.vx += Math.cos(a) * 180; t.vy += Math.sin(a) * 180
  }
  addShot(w, { kind: 'skull', team: 'hero', x: h.x, y: h.y, aim: h.aim, speed: 320, r: 7, life: 0.8, dmg: 26, knock: 60, home: f?.id ?? 0, opts: { curse: 3, frost: cold(h), skill: true } })
  emit(w, 'shoot', h, { kind: 'command' }); return true
} })
defSkill({ id: 'boneprison', cls: 'necromancer', cost: 2, cd: 8, cast(w, h) {
  const at = aimedSpot(w, h, 180, 90)
  addZone(w, { kind: 'boneprison', team: 'hero', x: at.x, y: at.y, r: 38 * h.mods.area, live: 2.2, every: 0.5, dmg: 10, knock: -20, opts: { root: 0.6, frost: cold(h), skill: true } })
  emit(w, 'raise', at, { kind: 'boneprison' }); return true
} })
defSkill({ id: 'drain', cls: 'necromancer', cost: 1, cd: 5, cast(w, h) { // a river of life from them to you
  const f = aimedFoe(w, h, 130), aim = f ? angle(h, bodyCentre(f)) : h.aim
  const z = addZone(w, { kind: 'drain', team: 'hero', shape: 'line', x: h.x, y: h.y, aim, r: 135 * h.mods.area, width: 20, live: 0.5, every: 0.1, dmg: 8, knock: -15, opts: { skill: true, frost: cold(h) } })
  const n = enemiesOf(w, 'hero').filter((o) => meets(z, o) && sight(w.level, h, o)).length
  heal(w, Math.min(24, 8 * n)); emit(w, 'swing', h, { kind: 'drain', n }); return true
} })
defSkill({ id: 'plague', cls: 'necromancer', cost: 2, cd: 8, cast(w, h) { // each carrier drags its own cloud, so a crowd rots together
  const f = aimedFoe(w, h, 200, 0.8); if (!f) return false
  const sick = enemiesOf(w, 'hero').filter((o) => away(f, o) < 60 * h.mods.area).sort((a, b) => away(f, a) - away(f, b)).slice(0, 6)
  for (const o of sick) addZone(w, { kind: 'plague', team: 'hero', x: o.x, y: o.y, r: 24 * h.mods.area, live: 4, every: 0.5, dmg: 4, knock: 0, follow: o.id, opts: { curse: 1, frost: cold(h), skill: true } })
  emit(w, 'explode', f, { kind: 'plague', n: 60 }); return true
} })

// ---------- cards (their second half is read above, from h.cards) ----------
defCard({ id: 'legion', cls: 'necromancer', max: 3, apply: (m, n) => { m.maxMinions += n } })
defCard({ id: 'bonelord', cls: 'necromancer', max: 4, apply: (m, n) => { m.minion *= 1 + 0.15 * n } }) // and thralls rise with 25% more health
defCard({ id: 'gravecold', cls: 'necromancer', max: 2, apply: (m, n) => { m.area *= 1 + 0.06 * n } }) // and thralls and skills chill
defCard({ id: 'bloodpact', cls: 'necromancer', max: 3, apply: (m, n) => { m.dmg *= 1 + 0.1 * n; m.leech += 0.01 * n; m.maxHp -= 8 * n } })
defCard({ id: 'exhume', cls: 'necromancer', max: 2, apply: () => {} }) // raise brings one more out of the bare ground
