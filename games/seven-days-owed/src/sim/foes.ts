// Common monsters: ten that each ask for a different answer. The helpers at the top also serve bosses.ts.
import { TAU, addShot, addZone, angle, blocked, clamp, dist, emit, hurtFoe, hurtHero, sight, solidAt, turn, type Foe, type Level, type Vec, type World, type Zone } from './core.ts'
import { defFoe, type FoeDef } from './content.ts'
import { wayTo } from './levels.ts'
import { spawn, steer } from './sim.ts'
import { tune } from '../tuning.ts'

export type Body = Vec & { r: number }
export const go = (f: Foe, state: string) => { f.state = state; f.t = 0 }
export const plant = (f: Foe) => { f.vx = f.vy = 0 } // stops dead, so the blow goes where the ember says
// True in the one step where f.t passes a moment. A stunned foe's clock stands still, so no moment is skipped.
export const at = (f: Foe, moment: number, dt: number) => f.t >= moment && f.t - dt < moment
export const put = (w: World, f: Foe, z: Partial<Zone> & Pick<Zone, 'kind' | 'r'>) => addZone(w, { team: f.team, x: f.x, y: f.y, dmg: f.dmg, by: f.id, ...z })

const free = (w: World, x: number, y: number, r: number) => !blocked(w.level, x, y, r) && !w.level.props.some((p) => p.solid && Math.hypot(p.x - x, p.y - y) < p.solid + r)
// The way to the hero round the walls, worked out a few times a second for all of them together.
const ways = new WeakMap<Level, { t: number; way: (p: Vec) => Vec | null }>()
function way(w: World, f: Foe) {
  let known = ways.get(w.level)
  if (!known || w.time > known.t + 0.4 || w.time < known.t) ways.set(w.level, known = { t: w.time, way: wayTo(w.level, w.hero, 8) })
  return known.way(f)
}
// Walks towards an angle and feels its way round walls and trees. One that cannot see the hero comes the long way round.
export function head(w: World, f: Foe, aim: number, speed = f.speed) {
  const open = (a: number) => free(w, f.x + Math.cos(a) * (f.r + 8), f.y + Math.sin(a) * (f.r + 8), f.r * 0.8)
  const round = (f.team === 'foe' ? !f.boss : f.kind === 'thrall' && !(f.data.order > 0)) && !sight(w.level, f, w.hero) ? way(w, f) : null
  let a = round ? angle(f, round) : aim
  if (!round && !open(a)) {
    const side = (f.data.side ||= f.id % 2 ? 1 : -1)
    for (const k of [0.6, 1.1, 1.6, 2.2]) {
      if (open(aim + side * k)) { a = aim + side * k; break }
      if (open(aim - side * k)) { a = aim - side * k; f.data.side = -side; break } // remember the way round, or it dithers
    }
  }
  steer(f, a, speed)
}
// Circles a target at a distance, always facing it.
export function orbit(w: World, f: Foe, t: Vec, range: number, speed = f.speed) {
  const a = angle(f, t), side = (f.data.side ||= f.id % 2 ? 1 : -1)
  head(w, f, a + side * (Math.PI / 2) * (1 - clamp((dist(f, t) - range) / 30, -1, 1)), speed)
  f.aim = a
}
export function rush(f: Foe, speed: number) { if (f.root > 0) return; f.vx = Math.cos(f.aim) * speed; f.vy = Math.sin(f.aim) * speed }
// A moving body or thing that hurts what it touches, the hero once per attack (reset f.data.touched when it begins).
export function touch(w: World, f: Foe, p: Vec, r: number, dmg = f.dmg) {
  for (const o of w.foes) if (o.team !== f.team && o.hp > 0 && o.hurtT <= 0 && dist(p, o) < r + o.r) {
    if (f.team === 'hero') hurtFoe(w, o, dmg, p); else { o.hp -= dmg; o.hurtT = 0.12; emit(w, 'allyhit', o) }
  }
  const h = w.hero
  if (f.team === 'hero' || f.data.touched || dist(p, h) >= r + h.r || (h.safe > 0 && h.roll <= 0)) return
  f.data.touched = 1; hurtHero(w, dmg, p, f)
}
// How far a line runs before a wall.
export function reach(w: World, p: Vec, aim: number, max: number) {
  let d = 0
  while (d < max && !solidAt(w.level, p.x + Math.cos(aim) * (d + 8), p.y + Math.sin(aim) * (d + 8))) d += 8
  return Math.min(d, max)
}
// A free place near a point.
export function spot(w: World, p: Vec, spread: number, r: number, or: Vec): Vec {
  for (let i = 0; i < 12; i++) {
    const a = w.rnd() * TAU, d = Math.sqrt(w.rnd()) * spread, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d
    if (free(w, x, y, r)) return { x, y }
  }
  return { x: or.x, y: or.y }
}
// Armour: gives back part of what was lost since the last thought. A foe that was stunned meanwhile gets nothing back.
export function soak(w: World, f: Foe, part: number) {
  const lost = (f.data.hp ?? f.hp) - f.hp
  if (lost > 0 && part > 0 && !stunned(w, f)) f.hp += Math.round(lost * part)
  return lost
}
export const remember = (w: World, f: Foe) => { f.data.hp = f.hp; f.data.seen = w.time }
const stunned = (w: World, f: Foe) => f.data.seen !== undefined && w.time - f.data.seen > 0.03 // fixed: brains run every 1/60 s unless stunned
export const forget = (w: World, f: Foe) => { w.zones = w.zones.filter((z) => z.by !== f.id || z.t >= z.warn) }

// ---------- what the common ones share ----------
const STRIKING = new Set(['strike', 'bite', 'crouch', 'dash', 'pounce', 'bash', 'blow1', 'blow2', 'blow3'])
const TOKENS = 3 // fixed: more blows at once than this cannot be read
const mayStrike = (w: World, f: Foe) => w.foes.filter((o) => o !== f && !o.boss && o.hp > 0 && o.stun <= 0 && o.team === f.team && STRIKING.has(o.state)).length < TOKENS
const big = (f: Foe) => (f.elite ? 1.25 : 1)
const warn = (s: number) => s * tune.warnTime

// `block`: how much of a blow it turns, from the push the blow gave it.
function common(d: FoeDef & { block?: (f: Foe, from: number) => number; fuse?: boolean }) {
  defFoe({
    ...d,
    think(w, f, target, dt) {
      if (stunned(w, f) && !d.fuse) { forget(w, f); go(f, 'walk') } // whatever it was about to do is lost
      const kx = f.vx - (f.data.kx ?? f.vx), ky = f.vy - (f.data.ky ?? f.vy)
      const from = Math.hypot(kx, ky) > 3 ? Math.atan2(-ky, -kx) : angle(f, w.hero)
      const turned = (f.hurtT > 0 && d.block?.(f, from)) || 0, ward = (f.data.ward ?? 0) > 0 ? 0.6 : 0
      if (soak(w, f, Math.max(turned, ward)) > 1 && turned) emit(w, 'block', f, { kind: f.kind })
      f.data.ward = Math.max(0, (f.data.ward ?? 0) - dt)
      d.think(w, f, target, dt)
      const k = Math.exp(-dt * 7) // the same braking sim.ts applies: what differs next time is a blow
      f.data.kx = f.vx * k; f.data.ky = f.vy * k
      remember(w, f)
    },
  })
}

// ---------- the ten ----------
common({ // walks at you, arms up, lunges
  id: 'ghoul', hp: 34, dmg: 11, speed: 58, r: 7, xp: 5, gold: 3,
  think(w, f, target, dt) {
    const d = dist(f, target), a = angle(f, target), blow = warn(0.5)
    if (f.state === 'strike') {
      if (at(f, blow - 0.04, dt)) rush(f, 170)
      if (f.t > blow + 0.6) go(f, 'walk')
    } else if (d < 26 + target.r && f.t > 0.3 && mayStrike(w, f)) {
      go(f, 'strike'); plant(f); f.aim = a
      put(w, f, { kind: 'claw', shape: 'cone', r: 32 * big(f), aim: a, arc: 1.5, warn: blow, live: 0.1, follow: f.id })
    } else {
      f.state = 'walk'
      if (d < 55 && !mayStrike(w, f)) orbit(w, f, target, 48, f.speed * 0.6)
      else head(w, f, a + Math.sin(w.time * 1.5 + f.id * 2) * Math.min(0.5, d / 120))
    }
  },
})

common({ // tiny: bold in a swarm, shy alone. Answer: wide blows
  id: 'crawler', hp: 11, dmg: 9, speed: 88, r: 4, xp: 2, gold: 1,
  think(w, f, target, dt) {
    const d = dist(f, target), a = angle(f, target), blow = warn(0.42)
    if (f.state === 'bite') {
      if (at(f, blow - 0.05, dt)) rush(f, 240)
      if (f.t > blow + 0.45) { go(f, 'walk'); f.data.side = w.rnd() < 0.5 ? 1 : -1 }
      return
    }
    f.state = 'walk'
    if (d < 24 + target.r && f.t > 0.35 && mayStrike(w, f)) {
      go(f, 'bite'); plant(f); f.aim = a
      put(w, f, { kind: 'bite', shape: 'cone', r: 24 * big(f), aim: a, arc: 1, warn: blow, live: 0.1, knock: 30, follow: f.id })
      return
    }
    const swarm = w.foes.filter((o) => o.kind === 'crawler' && o.hp > 0 && o.team === f.team && dist(o, f) < 90).length
    if ((swarm < 3 && f.t < 2.2) || !mayStrike(w, f)) orbit(w, f, target, 55) // alone it needs two seconds of courage
    else head(w, f, a + Math.sin(w.time * 9 + f.id * 1.7) * 0.8, f.speed * (swarm > 4 ? 1.15 : 1))
  },
})

common({ // circles, crouches, crosses in a straight line. Answer: step aside, hit it while it pants
  id: 'hound', hp: 30, dmg: 15, speed: 92, r: 7, xp: 6, gold: 3,
  think(w, f, target) {
    const crouch = warn(0.55), dash = 0.42
    if (f.state === 'crouch') { if (f.t > crouch) { go(f, 'dash'); f.data.touched = 0 } }
    else if (f.state === 'dash') { rush(f, 340); touch(w, f, f, f.r); if (f.t > dash) go(f, 'pant') }
    else if (f.state === 'pant') { if (f.t > 0.8) { go(f, 'walk'); f.data.side = w.rnd() < 0.5 ? 1 : -1; f.data.wait = 1.1 + w.rnd() * 1.3 } }
    else {
      f.state = 'walk'; orbit(w, f, target, 84)
      if (f.t > (f.data.wait ??= 0.8 + w.rnd()) && dist(f, target) < 125 && sight(w.level, f, target) && mayStrike(w, f)) {
        go(f, 'crouch'); plant(f); f.aim = angle(f, target)
        put(w, f, { kind: 'dash', shape: 'line', r: reach(w, f, f.aim, 340 * dash + 8), aim: f.aim, width: f.r * 2 + 4, warn: crouch, live: 0.05, dmg: 0, follow: f.id })
      }
    }
  },
})

common({ // keeps its distance; the ember line follows you, then holds still, then the arrow. Answer: close in, or step off the line
  id: 'bowbones', hp: 26, dmg: 14, speed: 46, r: 6, xp: 6, gold: 4,
  think(w, f, target) {
    const d = dist(f, target), a = angle(f, target), aim = warn(0.85), hold = aim * 0.6
    if (f.state === 'aim') {
      const line = w.zones.find((z) => z.by === f.id && z.kind === 'aim')
      if (f.t < hold) { f.aim += clamp(turn(f.aim, a), -0.04, 0.04); if (line) { line.aim = f.aim; line.r = reach(w, f, f.aim, 240) } }
      if (f.t > aim) {
        go(f, 'loose'); emit(w, 'shoot', f, { kind: 'bone' })
        addShot(w, { kind: 'bone', team: f.team, x: f.x + Math.cos(f.aim) * 8, y: f.y + Math.sin(f.aim) * 8, aim: f.aim, speed: 270, r: 3, dmg: f.dmg, life: 1.1 })
      }
    } else if (f.state === 'loose') { if (f.t > 0.5) { go(f, 'walk'); f.data.wait = 0.9 + w.rnd() * 0.9 } }
    else {
      f.state = 'walk'
      if (d < 70) { head(w, f, a + Math.PI, f.speed * 1.15); f.aim = a } else orbit(w, f, target, 125, f.speed * 0.8)
      if (f.t > (f.data.wait ??= 0.5 + w.rnd()) && d < 200 && sight(w.level, f, target)) {
        go(f, 'aim'); plant(f); f.aim = a
        put(w, f, { kind: 'aim', shape: 'line', r: reach(w, f, a, 240), aim: a, width: 5, warn: aim, live: 0.05, dmg: 0, follow: f.id })
      }
    }
  },
})

const BURST = 0.5 // fixed: below half health it is already bursting, since a dead foe has no brain left to burst with
common({ // slow bag of rot. Answer: burst it from afar, or among its friends
  id: 'bloat', hp: 84, dmg: 19, speed: 27, r: 10, xp: 7, gold: 4, fuse: true,
  think(w, f, target) {
    if (f.state === 'swell') {
      if (f.t < f.data.fuse) return
      emit(w, 'explode', f, { kind: 'bloat', n: 48 })
      for (const o of w.foes) if (o !== f && o.team === f.team && !o.boss && o.hp > 0 && dist(o, f) < 48 + o.r) hurtFoe(w, o, f.dmg * 1.6, f, { skill: true }, 120)
      f.hp = 0
    } else if (dist(f, target) < 28 + target.r || f.hp < f.maxHp * BURST) {
      go(f, 'swell'); f.data.fuse = warn(f.hp < f.maxHp * BURST ? 0.6 : 0.85)
      put(w, f, { kind: 'burst', r: 48 * big(f), warn: f.data.fuse, knock: 160, by: 0 }) // stays even if it is killed first
    } else { f.state = 'walk'; head(w, f, angle(f, target) + Math.sin(w.time * 2 + f.id) * 0.3) }
  },
})

common({ // floats and spits a slow light that follows you while the wisp lives. Answer: kill the wisp, or run the light into a wall
  id: 'wisp', hp: 20, dmg: 13, speed: 40, r: 6, xp: 6, gold: 3,
  think(w, f, target, dt) {
    const light = w.shots.find((s) => s.id === f.data.shot)
    if (light) {
      const v = Math.hypot(light.vx, light.vy), a = Math.atan2(light.vy, light.vx), n = a + clamp(turn(a, angle(light, target)), -1.7 * dt, 1.7 * dt)
      light.vx = Math.cos(n) * v; light.vy = Math.sin(n) * v
    }
    if (f.state === 'spit') {
      if (at(f, warn(0.6), dt)) {
        f.aim = angle(f, target); emit(w, 'shoot', f, { kind: 'wisp' })
        f.data.shot = addShot(w, { kind: 'wisp', team: f.team, x: f.x, y: f.y, aim: f.aim, speed: 74, r: 5, dmg: f.dmg, life: 4 }).id
      }
      if (f.t > warn(0.6) + 0.5) { go(f, 'walk'); f.data.wait = 2.4 + w.rnd() }
    } else {
      f.state = 'walk'; orbit(w, f, target, 100 + Math.sin(w.time * 1.3 + f.id) * 25)
      if (f.t > (f.data.wait ??= 0.6 + w.rnd()) && !light && dist(f, target) < 190) {
        go(f, 'spit'); put(w, f, { kind: 'spark', r: 13, warn: warn(0.6), live: 0.05, dmg: 0, follow: f.id })
      }
    }
  },
})

common({ // turns blows from the front, and turns round slowly. Answer: flank it, stun it, parry it, or wait for the bash
  id: 'shieldbones', hp: 42, dmg: 16, speed: 42, r: 8, xp: 9, gold: 5,
  block: (f, from) => (f.data.shield && Math.abs(turn(f.aim, from)) < 1.15 ? 0.85 : 0),
  think(w, f, target, dt) {
    const d = dist(f, target), a = angle(f, target), blow = warn(0.6), face = f.aim + clamp(turn(f.aim, a), -1.9 * dt, 1.9 * dt)
    f.data.shield = 1
    if (f.state === 'bash') {
      if (at(f, blow - 0.05, dt)) rush(f, 190)
      f.data.shield = f.t < blow ? 1 : 0
      if (f.t > blow + 0.95) go(f, 'walk')
    } else if (d < 27 + target.r && f.t > 0.6 && Math.abs(turn(f.aim, a)) < 0.5 && mayStrike(w, f)) {
      go(f, 'bash'); plant(f); put(w, f, { kind: 'bash', shape: 'cone', r: 36 * big(f), aim: f.aim, arc: 1.3, warn: blow, live: 0.1, knock: 150, follow: f.id })
    } else {
      f.state = 'walk'
      if (d > 24) head(w, f, d < 60 && !mayStrike(w, f) ? a + Math.PI : a, f.speed * (d < 60 && !mayStrike(w, f) ? 0.4 : 1))
      f.aim = face
    }
  },
})

common({ // nearly unseen until it pounces from behind. Answer: listen, move when the ember circle shows, punish the landing
  id: 'stalker', hp: 36, dmg: 18, speed: 74, r: 6, xp: 9, gold: 5,
  think(w, f, target) {
    const blow = warn(0.62), leap = 0.18 // the last part of the warning is spent in the air
    f.data.hidden = 0
    if (f.state === 'pounce') {
      if (f.t > blow - leap && f.t < blow) rush(f, f.data.far / leap)
      if (f.t >= blow) { f.vx = f.vy = 0; f.data.touched = 0; touch(w, f, f, 18); go(f, 'spent') }
    } else if (f.state === 'spent') { if (f.t > 1.1) { go(f, 'slink'); f.data.wait = 1.4 + w.rnd() } }
    else if (f.state === 'slink') { head(w, f, angle(target, f), f.speed * 1.2); f.data.hidden = f.t > 0.5 && f.hurtT <= 0 ? 1 : 0; if (f.t > f.data.wait) go(f, 'walk') }
    else {
      f.state = 'walk'; f.data.hidden = f.hurtT > 0 ? 0 : 1
      const back = (target === w.hero ? w.hero.aim : angle(f, target)) + Math.PI, behind = { x: target.x + Math.cos(back) * 58, y: target.y + Math.sin(back) * 58 }
      const d = dist(f, target)
      if (d > 45 && dist(f, behind) > 8) head(w, f, angle(f, behind)); else orbit(w, f, target, 58)
      if (f.t > 0.8 && d < 82 && sight(w.level, f, target) && mayStrike(w, f)) {
        go(f, 'pounce'); plant(f); f.aim = angle(f, target); f.data.hidden = 0; f.data.far = d
        put(w, f, { kind: 'pounce', x: target.x, y: target.y, r: 18, warn: blow, live: 0.05, dmg: 0 }) // touch() does the harm, so killing it in time saves you
      }
    }
  },
})

common({ // wards the others and calls the fallen back. Answer: kill it first
  id: 'cultist', hp: 38, dmg: 14, speed: 44, r: 6, xp: 10, gold: 7,
  think(w, f, target, dt) {
    const d = dist(f, target), a = angle(f, target)
    for (const o of w.foes) if (o !== f && o.team === f.team && !o.boss && o.kind !== 'cultist' && o.hp > 0 && dist(o, f) < 95) o.data.ward = 0.1
    f.data.raise = (f.data.raise ?? 2) - dt
    if (f.state === 'chant') {
      if (at(f, 1.1, dt)) {
        const i = w.corpses.findIndex((c) => c.id === f.data.corpse)
        if (i >= 0) { const c = w.corpses.splice(i, 1)[0]; spawn(w, 'ghoul', spot(w, c, 14, 9, f), { team: f.team, awake: true, summoned: true, hp: 22 }); emit(w, 'raise', c, { kind: 'cultist' }) }
      }
      if (f.t > 1.5) { go(f, 'walk'); f.data.raise = 4 }
    } else if (f.state === 'hex') { if (f.t > warn(0.8) + 0.4) { go(f, 'walk'); f.data.wait = 2.2 + w.rnd() } }
    else {
      f.state = 'walk'
      if (d < 85) { head(w, f, a + Math.PI, f.speed * 1.1); f.aim = a } else orbit(w, f, target, 130, f.speed * 0.7)
      const corpse = f.data.raise <= 0 && w.foes.filter((o) => o.summoned && o.hp > 0 && o.team === f.team).length < 4 ? w.corpses.find((c) => dist(c, f) < 170) : undefined
      if (corpse) { go(f, 'chant'); f.data.corpse = corpse.id; f.aim = angle(f, corpse) }
      else if (f.t > (f.data.wait ??= 1 + w.rnd()) && d < 190) { go(f, 'hex'); f.aim = a; put(w, f, { kind: 'hex', x: target.x, y: target.y, r: 24, warn: warn(0.8), by: 0 }) }
    }
  },
})

common({ // slow and heavy: left, right, down. Answer: bait all three blows, then strike
  id: 'knight', hp: 90, dmg: 18, speed: 36, r: 10, xp: 18, gold: 10,
  think(w, f, target, dt) {
    const d = dist(f, target), a = angle(f, target), k = big(f), first = warn(0.7), second = warn(0.5), third = warn(0.7)
    const blow = (state: string) => {
      go(f, state); plant(f); f.aim += state === 'blow1' ? turn(f.aim, a) : clamp(turn(f.aim, a), -0.9, 0.9)
      if (state === 'blow3') put(w, f, { kind: 'cleave', shape: 'line', r: 66 * k, aim: f.aim, width: 26, warn: third, knock: 170, follow: f.id })
      else put(w, f, { kind: 'swing', shape: 'cone', r: 46 * k, aim: f.aim, arc: 1.9, warn: state === 'blow1' ? first : second, live: 0.1, follow: f.id })
    }
    if (f.state === 'blow1') { if (at(f, first - 0.06, dt)) rush(f, 150); if (f.t > first + 0.15) blow('blow2') }
    else if (f.state === 'blow2') { if (at(f, second - 0.06, dt)) rush(f, 190); if (f.t > second + 0.15) blow('blow3') }
    else if (f.state === 'blow3') { if (f.t > third + 0.15) go(f, 'tired') }
    else if (f.state === 'tired') { if (f.t > 1.4) go(f, 'walk') }
    else {
      f.state = 'walk'
      if (d < 38 + target.r && f.t > 0.4 && mayStrike(w, f)) blow('blow1')
      else if (d < 60 && !mayStrike(w, f)) orbit(w, f, target, 55, f.speed * 0.6)
      else head(w, f, a)
    }
  },
})
