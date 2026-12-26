// The scripted player: plays through inputs only, like a person. Used by the rules check, the measure and the tests.
// It notices things late, forgets some, aims a little off, and knows nothing the screen does not show.
import {
  TAU, angle, blocked, canBlock, dist, inZone, meets, rng, sight,
  type Choice, type Foe, type Hero, type Input, type Level, type Pickup, type Vec, type Weapon, type World, type Zone,
} from './core.ts'
import { away, bodyCentre } from './body.ts'
import { SKILLS, WEAPONS } from './content.ts'
import { PRICE } from './days.ts'
import { depth, depths, visitor } from './roads.ts'
import { tune } from '../tuning.ts'

export type Skill = 'novice' | 'decent'
const PERSON = { // react: seconds to notice; miss: share of blows never noticed; parry: share a shield tries to parry; aim: radians off; blur: seconds it misjudges a blow by; look: seconds between two decisions of the feet; rest: seconds the hands pause between flurries; think: speed of reading
  novice: { react: 0.35, miss: 0.5, parry: 0.1, aim: 0.16, blur: 0.16, look: 0.2, rest: 0.55, think: 1.3 },
  decent: { react: 0.22, miss: 0.08, parry: 0.4, aim: 0.07, blur: 0.1, look: 0.11, rest: 0.3, think: 1 },
}
const THINK: Record<Choice['kind'], number> = { place: 3, card: 4, skill: 5, talk: 1, smith: 1.8, weapon: 3, end: 3 } // seconds a person looks at a panel, plus LINE per line of text
const HUNTS = new Set(['pair', 'turns', 'cords', 'chase', 'key']) // rules that send you after somebody
const LINE = 2 // fixed: seconds to read one line of dialogue

// ---------- finding the way ----------
const CELL = 8 // fixed: half a tile, so the middle of a one-tile gap is on the grid
class Ground {
  w: number; h: number; open: Uint8Array; level: Level; far: Int32Array; goal = -1
  constructor(l: Level) {
    this.level = l; this.w = l.w * 2 + 1; this.h = l.h * 2 + 1; this.open = new Uint8Array(this.w * this.h); this.far = new Int32Array(this.w * this.h)
    const solids = l.props.filter((p) => p.solid)
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const px = x * CELL, py = y * CELL; if (!blocked(l, px, py, 6.5) && !solids.some((p) => Math.hypot(p.x - px, p.y - py) < p.solid + 7)) this.open[y * this.w + x] = 1 }
  }
  free(x: number, y: number) { return this.open[Math.round(y / CELL) * this.w + Math.round(x / CELL)] === 1 }
  near(p: Vec) { // the closest open cell
    const cx = Math.round(p.x / CELL), cy = Math.round(p.y / CELL); let best = -1, bd = Infinity
    for (let r = 0; r < 6 && best < 0; r++) for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (x >= 0 && y >= 0 && x < this.w && y < this.h && this.open[y * this.w + x]) { const d = Math.hypot(x * CELL - p.x, y * CELL - p.y); if (d < bd) { bd = d; best = y * this.w + x } }
    return best
  }
  flood(to: Vec) { // steps to the goal from everywhere
    const g = this.near(to); if (g === this.goal || g < 0) return
    this.goal = g; this.far.fill(-1); this.far[g] = 0
    const todo = [g]; for (let k = 0; k < todo.length; k++) for (const d of [1, -1, this.w, -this.w]) { const j = todo[k] + d; if (j >= 0 && j < this.open.length && this.open[j] && this.far[j] < 0) { this.far[j] = this.far[todo[k]] + 1; todo.push(j) } }
  }
  clear(a: Vec, b: Vec) { const d = dist(a, b), n = Math.ceil(d / 4); for (let i = 1; i <= n; i++) if (!this.free(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false; return true }
  // The very next cell, when the straight lines keep catching on a corner.
  step(from: Vec, to: Vec): Vec {
    this.flood(to); const i = this.near(from), d = [1, -1, this.w, -this.w].find((k) => this.far[i + k] >= 0 && this.far[i + k] < this.far[i]) ?? 0
    return { x: ((i + d) % this.w) * CELL, y: Math.floor((i + d) / this.w) * CELL }
  }
  // The furthest point of the way that can be walked to in a straight line.
  next(from: Vec, to: Vec): Vec {
    if (this.clear(from, to)) return to
    this.flood(to); let i = this.near(from), out: Vec | null = null
    if (i < 0 || this.far[i] < 0) return to
    for (let n = 0; n < 40 && this.far[i] > 0; n++) {
      for (const d of [1, -1, this.w, -this.w, this.w + 1, this.w - 1, 1 - this.w, -1 - this.w]) if (this.far[i + d] >= 0 && this.far[i + d] < this.far[i] && this.open[i + d]) { i += d; break }
      const p = { x: (i % this.w) * CELL, y: Math.floor(i / this.w) * CELL }
      if (out && dist(from, out) > 14 && !this.clear(from, p)) break // a point underfoot leads nowhere
      out = p
    }
    return out ?? to
  }
}

// ---------- what hurts, and when ----------
// Marks that carry no harm themselves: a body or a volley follows them for that many seconds.
const FOLLOWED: Record<string, number> = { dash: 0.45, swoop: 0.6, charge: 0.75, lunge: 0.5, millstone: 0.55, drag: 0.5, aim: 0.6, spray: 0.9, gale: 1.2, pounce: 0.1 }
const HARMLESS = new Set(['spark'])
type Threat = { z: Zone; from: number; to: number; seen: number; missed: boolean; late: number; wide: number; parry: boolean; off: number; long: boolean; soft: boolean }
const LOOK = 1.25 // fixed: seconds ahead a person can judge

// ---------- likes ----------
const CARD: Record<string, number> = {
  might: 9, swift: 8, vigour: 7, leech: 7, keen: 6.5, quick: 4, thorns: 2, greed: 2,
  rage: 6, ironhide: 7, cleave: 6, momentum: 4, secondwind: 6, ember2: 6, deepfrost: 5, conductor: 6, wellspring: 8, glasscannon: 5,
  steady: 7, barbed: 5, fleet: 5, doubleshot: 9, trapper: 4, legion: 6, bonelord: 7, gravecold: 5, bloodpact: 6, exhume: 7,
}
const LIKED: Record<string, number> = { // active skills, by what they do for a person who dodges late
  whirl: 7, leap: 8, warcry: 5, charge: 7, groundsplit: 9, bulwark: 6, meteor: 9, blizzard: 7, lightning: 8, blink: 5, ward: 7, rift: 7,
  volley: 8, trapfield: 5, shadowstep: 5, mark: 7, piercer: 9, hawk: 8, raise: 10, detonate: 6, command: 8, boneprison: 6, drain: 7, plague: 7,
}
const TRAIT: Record<string, number> = { swift: 0.2, heavy: 0.18, keen: 0.16, leech: 0.16, burn: 0.12, chain: 0.12, frost: 0.08, fuel: 0.08 }
export const worthOf = (p: Weapon) => (1 + p.forge * 0.2 + (p.great ? 0.6 : 0)) * (1 + p.traits.reduce((n, t) => n + (TRAIT[t] ?? 0.1), 0))

type Plan = { x: number; y: number; roll: boolean; hits: number; calm: number }
type Scene = { target: Foe | null; tough: boolean; near: number; crowd: number; open: boolean; calm: number; d: number }

export class Bot {
  skill: Skill; fond: string; rnd: () => number; log: string[] = []
  ground: Ground | null = null; threats = new Map<number, Threat>(); shots = new Map<number, { seen: number; missed: boolean }>()
  plan: Plan = { x: 0, y: 0, roll: false, hits: 0, calm: 9 }; next = 0; off = 0; offT = 0; targetId = 0; held = 0; hold = 0; durs: Record<string, number> = {}
  choice: Choice | null = null; thinkT = 0; over = new Set<string>()
  lost = { x: 0, y: 0, t: 0, until: 0 }; stuck = { x: 0, y: 0, t: 0, until: 0, aim: 0 }; side = 1; sideT = 0; flurry = 0; lull = 0; swapT = 0; left = 0
  // fond: a weapon it always prefers, to measure that one
  constructor(skill: Skill = 'decent', seed = 1, fond = '') { this.fond = fond; this.skill = skill; this.rnd = rng(seed * 7919 + 17) }

  drive(w: World, inp: Input) {
    const h = w.hero, me = PERSON[this.skill]
    inp.mx = inp.my = 0; inp.attack = false; const guarded = inp.guard; inp.guard = false
    if (w.choice) { this.answer(w, inp); return }
    this.choice = null
    if (this.ground?.level !== w.level) { this.ground = new Ground(w.level); this.threats.clear(); this.shots.clear(); this.over.clear(); this.next = 0; this.targetId = 0; this.hold = 0; this.stuck.t = w.time }
    this.notice(w)
    if (w.time >= this.offT) { this.offT = w.time + 0.25 + this.rnd() * 0.3; this.off = (this.rnd() + this.rnd() - 1) * me.aim }
    if (h.attack) this.durs[h.weapons[h.slot].id] = h.attack.dur

    const target = this.target(w), errand = this.duty(w, target) ?? this.errand(w, target)
    const def = WEAPONS[h.weapons[h.slot].id], d = target ? Math.max(0, away(h, target) - target.r) : 999
    const s: Scene = {
      target, d, tough: !!target && (target.boss || target.elite || target.kind === 'knight'), calm: this.plan.calm, open: !!target && (target.stun > 0 || ['tired', 'pant', 'spent', 'rage'].includes(target.state)),
      near: this.crowd(w, h, 60), crowd: target ? this.crowd(w, target, 60) : 0,
    }
    if (w.time >= this.next) { this.next = w.time + me.look * (0.7 + this.rnd() * 0.6); this.plan = this.move(w, s, errand); if (this.plan.roll) { inp.roll = true; this.hold = 0 } }
    inp.mx = this.plan.x; inp.my = this.plan.y
    if (target) { const lead = def.reach > 60 ? d / 420 : 0, m = bodyCentre(target); inp.aim = Math.atan2(m.y + target.vy * lead - h.y, m.x + target.vx * lead - h.x) + this.off } else if (inp.mx || inp.my) inp.aim = Math.atan2(inp.my, inp.mx)

    if (this.shield(w, inp)) return
    if (w.time > this.flurry + 1.6 + this.lull) { this.flurry = w.time; this.lull = me.rest * (0.5 + this.rnd()) }
    if (target && (!errand || errand.fight) && h.roll <= 0 && (w.time - this.flurry > this.lull || s.open || guarded)) this.fight(w, inp, s, guarded)
    if (h.cls === 'necromancer' && !inp.roll && inp.skill < 0) this.raise(w, inp)
    if (errand?.use && dist(h, errand.at) < errand.reach && !h.attack) { // a found weapon takes the place of the one in hand: hold the worse one
      if (errand.weapon && h.weapons.length > 1 && this.value(h.weapons[h.slot]) > this.value(h.weapons[1 - h.slot])) inp.swap = true
      else inp.use = true
      this.swapT = w.time + 1
    }
    this.unstick(w, inp, errand?.at ?? target, !!errand || (!!target && (d > def.reach * 1.1 || !sight(w.level, h, target))))
  }

  // ---------- eyes ----------
  notice(w: World) {
    const me = PERSON[this.skill], now = w.time
    for (const z of w.zones) if (z.team === 'foe' && !this.threats.has(z.id) && !HARMLESS.has(z.kind)) {
      const tail = z.dmg > 0 ? z.live : FOLLOWED[z.kind] ?? 0.1
      this.threats.set(z.id, { z, from: now + z.warn - z.t, to: now + z.warn - z.t + tail, seen: now + me.react * (0.8 + this.rnd() * 0.5), missed: this.rnd() < me.miss + 0.05 * this.threats.size, late: (this.rnd() + this.rnd() - 1) * me.blur, wide: 1 + this.rnd() * 7, parry: this.rnd() < me.parry, off: (this.rnd() - 0.5) * 0.14, long: tail > 0.7 && z.dmg > 0, soft: z.dmg <= 0 })
    }
    for (const [id, t] of this.threats) {
      const by = t.z.by ? w.foes.find((f) => f.id === t.z.by) : null, on = w.zones.includes(t.z)
      if (on && t.z.dmg > 0) { t.from = now + t.z.warn - t.z.t; t.to = t.from + t.z.live }
      if (now > t.to || (t.z.by && (!by || by.stun > 0) && t.soft) || (!on && t.z.dmg > 0)) this.threats.delete(id)
      else if (t.missed && t.long && now > t.from + 0.4) t.missed = false // nobody goes on standing in it
    }
    for (const s of w.shots) if (s.team === 'foe' && !this.shots.has(s.id)) this.shots.set(s.id, { seen: now + me.react * (0.8 + this.rnd() * 0.5), missed: this.rnd() < me.miss })
    if (this.shots.size > 200) this.shots.clear()
  }
  crowd(w: World, at: Vec, r: number) { let n = 0; for (const f of w.foes) if (f.team === 'foe' && f.hp > 0 && away(at, f) < r + f.r) n++; return n }

  // What the rule of this road asks of the feet right now, as the mark on the ground shows it. The hands go on fighting meanwhile.
  duty(w: World, target: Foe | null): { at: Vec; reach: number; use: boolean; weapon?: boolean; fight?: boolean } | null {
    const a = w.level.aim, h = w.hero, he = visitor(w), gate = w.level.things.find((t) => t.kind === 'exit' && t.open)
    if (he && gate && h.hp < h.maxHp * 0.5) return { at: this.beside(gate, 8), reach: 4, use: false, fight: true } // it has looked long enough
    if (!a || a.done) return null
    const stand = (at: Vec, reach = 4) => ({ at, reach, use: false, fight: true }), close = target?.awake ? dist(h, target) : 999
    const s = a.spots[0], inside = (p: Vec, r: number, k = 0.75, side = 26) => (dist(h, p) > r * k ? stand(this.beside(p, side)) : null)
    switch (a.kind) {
      case 'graves': case 'restless': {
        const g = a.spots.filter((q) => !q.done).sort((p, q) => dist(h, p) - dist(h, q))[0]; if (!g) return null
        const on = dist(h, g) < g.r, many = this.crowd(w, h, 90); return on ? (many > 3 ? null : stand(this.beside(g, 18))) : close < 90 && many > 1 ? null : stand(this.beside(g, 18)) // thins them out first, then stands
      }
      case 'feed': case 'hold': return inside(s, s.r)
      case 'ward': return dist(h, s) > 60 && close > 60 ? stand(this.beside(s, 26)) : null
      case 'twin': { const soon = a.tick2 < 1.2, q = a.spots[soon ? 1 - a.tick : a.tick]; return inside(q, q.r) }
      case 'lantern': return inside(s, s.r, 0.6, 6)
      case 'closing': return inside(s, a.out ? s.r : 60, 0.7)
      case 'lamps': {
        const left = a.spots.filter((q) => !q.done).sort((p, q) => dist(h, p) - dist(h, q))[0], lit = a.spots.filter((q) => q.done).sort((p, q) => dist(h, p) - dist(h, q))[0]
        if (a.n < 0.3 && lit && (!left || dist(h, lit) < dist(h, left))) return stand(this.beside(lit, 14))
        return left && (close > 90 || a.n < 0.45) ? stand(this.beside(left, 14)) : null
      }
      case 'tide': {
        const here = a.spots.findIndex((q) => dist(h, q) < q.r), up = a.tick2 > tune.ebbTime, left = tune.ebbTime - a.tick2, last = a.spots.length - 1
        if (up) return here >= 0 ? inside(a.spots[here], a.spots[here].r, 0.6, 6) : stand([...a.spots].sort((p, q) => dist(h, p) - dist(h, q))[0])
        const next = Math.min(last, 1 + a.spots.reduce((n, q, k) => (q.done ? k : n), 0)), far = Math.max(0, dist(h, a.spots[next]) - a.spots[next].r) // the first one not reached yet
        if (far < left * 80) return stand(a.spots[next])
        return here >= 0 ? inside(a.spots[here], a.spots[here].r, 0.6, 6) : stand([...a.spots].sort((p, q) => dist(h, p) - dist(h, q))[0])
      }
      case 'chase': {
        const guard = w.foes.find((f) => f.data.guard && f.hp > 0); if (!guard) return null
        const lead = depth(w.level, depths(w.level), h) - a.n, gift = w.level.things.find((t) => t.kind !== 'exit' && t.open && !t.used)
        if (gift && lead > 150 && dist(h, gift) < 260 && !this.over.has(gift.kind)) return { at: this.beside(gift, 14), reach: 12, use: true, fight: true }
        return dist(h, guard) > 130 && (lead < 330 || close > 70) ? stand(guard) : null
      }
      case 'pair': { // brings the one that is nearly down to the other
        if (target?.awake && target.data.bond && dist(h, target) > 230) this.left = target.id // it does not follow: no more leading, it falls where it is
        if (target?.elite && target.data.bond && target.id !== this.left && target.hp < target.maxHp * 0.35) { const o = w.foes.find((f) => f.id === target.data.bond && f.hp > 0); if (o && dist(o, h) > 150) return stand(o) }
        const last = s && w.foes.find((f) => f.id === s.n); return last && dist(last, h) > 60 ? stand(last) : null
      }
    }
    return null
  }
  beside(p: Vec, r: number) { const l = [Math.PI / 2, 0, Math.PI, -Math.PI / 2, 0.8, 2.3].map((a) => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r })); return l.find((q) => this.ground!.free(q.x, q.y)) ?? p }

  target(w: World): Foe | null {
    const aim = w.level.aim?.done ? undefined : w.level.aim, near = aim && !HUNTS.has(aim.kind) // whom the rule does not need, and sleeps far away, is left asleep
    const h = w.hero, reach = WEAPONS[h.weapons[h.slot].id].reach; let best: Foe | null = null, low = Infinity
    for (const f of w.foes) {
      if (f.team !== 'foe' || f.hp <= 0) continue
      const d = dist(h, f); if (near && !f.awake && d > 110) continue
      if (aim?.kind === 'chase' && !f.data.guard && (d > 100 || !f.awake)) continue
      if (f.data.stoned || (f.data.held && f.data.tied)) continue // a blow there is wasted, and it shows
      if (near && aim.kind === 'lantern' && dist(f, aim.spots[0]) > aim.spots[0].r + 60) continue
      let s = d + ((aim?.kind === 'pair' || aim?.kind === 'turns') && !f.data.bond && d > 90 ? 260 : 0) + (f.data.bond && aim?.kind === 'pair' && aim.spots.length ? -200 : 0) + (f.data.cord ? -150 : 0) + (f.data.thief && f.awake ? -120 : 0) + (f.awake ? 0 : 300) + (f.data.hidden && d > 70 && !f.boss ? 500 : 0) // unseen: looked for only when nothing else is left
      if (!sight(w.level, h, f)) s += 150
      if (f.boss) s += reach > 60 ? -20 : 40 // his helpers first, unless he is right here
      if (f.kind === 'cultist' || f.kind === 'wisp' || f.kind === 'bowbones') s -= 45
      if (f.kind === 'shieldbones' && f.stun <= 0) s += 30
      if (f.kind === 'bloat') s += reach > 60 ? -10 : 25
      if (f.id === this.targetId) s -= 30
      s -= (1 - f.hp / f.maxHp) * 20
      if (s < low) { low = s; best = f }
    }
    const old = w.foes.find((f) => f.id === this.targetId && f.hp > 0 && f.team === 'foe')
    if (old && best && !old.awake && !best.awake && dist(h, best) > 100) best = old // no dithering between two sleeping packs,
    if (old?.awake && best && dist(h, best) > 60 && !sight(w.level, h, old) && !sight(w.level, h, best)) best = old // nor between two behind walls
    this.targetId = best?.id ?? 0
    return best
  }

  // Something worth walking to that is not a fight.
  errand(w: World, target: Foe | null): { at: Vec; reach: number; use: boolean; weapon?: boolean; fight?: boolean } | null {
    const h = w.hero, busy = !!target && target.awake && dist(h, target) < 230, boss = !!target?.boss
    let best: Pickup | null = null, bd = Infinity
    for (const p of w.pickups) {
      if (p.kind === 'heart' && h.hp > h.maxHp - 12) continue
      if (p.kind === 'weapon' && !this.better(h, p.weapon!)) continue
      const d = dist(h, p), want = p.kind === 'heart' && h.hp < h.maxHp * 0.5
      if (busy && !(want && d < 130 && this.plan.hits === 0)) continue
      if (boss && p.kind !== 'heart') continue
      if (d < bd) { bd = d; best = p }
    }
    if (best) {
      return { at: best, reach: best.kind === 'weapon' ? 14 : 4, use: best.kind === 'weapon', weapon: best.kind === 'weapon' }
    }
    if (target) return null
    const things = w.level.things.filter((t) => t.open && !t.used && !this.over.has(t.kind))
    const t = things.find((o) => o.kind !== 'exit') ?? things[0]
    if (!t) return null
    const sides = [Math.PI / 2, 0, Math.PI, 1, 2.1, -1, -2.1].map((a) => ({ x: t.x + Math.cos(a) * 14, y: t.y + Math.sin(a) * 14 }))
    return { at: sides.find((p) => this.ground!.free(p.x, p.y)) ?? sides[0], reach: 12, use: true }
  }
  better(h: Hero, p: Weapon) { return h.weapons.length < 2 || this.value(p) > Math.min(...h.weapons.map((x) => this.value(x))) * 1.05 }
  value(p: Weapon) { return worthOf(p) * (this.fond === p.id ? 3 : 1) }

  // ---------- feet ----------
  // Tries every direction in the mind's eye and takes the one that ends best: unhurt first, then where the weapon wants to be.
  move(w: World, s: Scene, errand: { at: Vec } | null): Plan {
    const h = w.hero, g = this.ground!, now = w.time, body = { x: 0, y: 0, r: h.r }
    const v = tune.walk * h.mods.speed * (h.buffs.speed ? 1.35 : 1), haste = h.mods.haste * (h.buffs.haste ? 1.35 : 1)
    const known: Threat[] = [], shots = w.shots.filter((o) => { const k = this.shots.get(o.id); return o.team === 'foe' && k && !k.missed && now >= k.seen && dist(o, h) < 170 })
    let calm = 9
    for (const t of this.threats.values()) if (!t.missed && now >= t.seen && t.from - now < LOOK) known.push(t)
    const busy = h.attack ? (h.attack.dur - h.attack.t) / haste : 0
    const wp = h.weapons[h.slot].id, commit = this.durs[wp] ? Math.min(0.6, this.durs[wp] / haste) : 0.3

    const at = { x: 0, y: 0 }, walkTo = (a: number, far: number, t: number, slow: number) => { const m = Math.min(far, v * (t - Math.min(t, slow) * 0.5)); at.x = h.x + Math.cos(a) * m; at.y = h.y + Math.sin(a) * m }
    const harm = (a: number, far: number, slow: number, roll: boolean) => {
      let sum = 0, first = 9
      const place = (t: number) => { if (roll) { const m = Math.min(far, tune.rollSpeed * Math.min(t, tune.rollTime) + v * Math.max(0, t - tune.rollTime)); at.x = h.x + Math.cos(a) * m; at.y = h.y + Math.sin(a) * m } else walkTo(a, far, t, slow); body.x = at.x; body.y = at.y }
      const safe = roll ? tune.rollTime : h.safe
      for (const t of known) {
        body.r = h.r + t.wide
        const a0 = Math.max(0.02, t.from + t.late - now), b0 = Math.min(LOOK, t.to + t.late - now); let hit = 0
        for (let k = a0; k <= Math.max(a0, b0); k += 0.12) { if (k < safe) continue; place(k); if (inZone(t.z, body)) { hit += t.long ? 0.35 : 1; first = Math.min(first, k); if (!t.long) break } }
        sum += hit * (t.soft ? 18 : Math.max(10, t.z.dmg))
      }
      for (const o of shots) for (let k = 0.04; k < Math.min(0.8, o.life); k += 0.06) { if (k < safe) continue; place(k); if (Math.hypot(o.x + o.vx * k - at.x, o.y + o.vy * k - at.y) < o.r + h.r + 3) { sum += Math.max(8, o.dmg); first = Math.min(first, k); break } }
      return { sum, first }
    }
    const reachOf = (a: number, max: number) => { let d = 0; while (d < max && g.free(h.x + Math.cos(a) * (d + 5), h.y + Math.sin(a) * (d + 5))) d += 5; return d }

    // Where to be.
    const def = WEAPONS[wp], ranged = def.reach > 60, target = s.target
    let goal: Vec | null = errand ? g.next(h, errand.at) : null, want = 0, keep = 0
    if (!goal && target) {
      const seen = sight(w.level, h, target)
      if (now > this.sideT) { this.sideT = now + 1.5 + this.rnd() * 2; this.side = this.rnd() < 0.5 ? -1 : 1 }
      if (!seen || s.d > Math.max(140, def.reach + 50) || (s.d > def.reach * 1.1 && !g.clear(h, target))) goal = g.next(h, target)
      else {
        want = def.reach * (ranged ? 0.85 : 0.6)
        keep = ranged ? 72 : h.hp < h.maxHp * 0.3 ? 40 : 0
        if (target.data.hidden && target.boss) { want = 130; keep = 0 }
        if (target.kind === 'bloat' && !ranged && target.hp < target.maxHp * 0.62) want = 90
      }
    }
    const flank = target && !ranged && !target.boss && target.stun <= 0 && (target.kind === 'shieldbones' || wp === 'daggers')
    const like = (x: number, y: number) => {
      if (goal) return Math.hypot(goal.x - x, goal.y - y) * 0.35
      if (!target) return 0
      let c = Math.abs(away({ x, y }, target) - target.r - want) * (ranged ? 0.2 : 0.35)
      if (flank) { const b = target.aim + Math.PI; c += Math.hypot(target.x + Math.cos(b) * (want + target.r) - x, target.y + Math.sin(b) * (want + target.r) - y) * 0.25 }
      for (const f of w.foes) if (f.team === 'foe' && f.hp > 0 && f !== target || (ranged && f === target)) { if (f.team !== 'foe') continue; const d = Math.hypot(f.x - x, f.y - y) - f.r; if (d < keep) c += (keep - d) * 0.3; else if (!f.awake && d < 95) c += (95 - d) * 0.06 }
      if (!g.free(x, y)) c += 4
      if (ranged) { let walls = 0; for (let i = 0; i < 8; i++) if (!g.free(x + Math.cos((i * TAU) / 8) * 30, y + Math.sin((i * TAU) / 8) * 30)) walls++; c += walls * 0.9 } // do not get cornered
      return c
    }
    let best = { a: 0, k: 0, c: Infinity, sum: 0, first: 9 }
    const old = Math.atan2(this.plan.y, this.plan.x), moving = !!(this.plan.x || this.plan.y), drift = Math.atan2(this.side * Math.sin(1), Math.cos(1))
    for (let i = 0; i <= 16; i++) {
      const a = i === 16 ? 0 : goal && i === 0 ? angle(h, goal) : (i * TAU) / 16, k = i === 16 ? 0 : 1, far = k ? reachOf(a, v * LOOK) : 0
      if (k && far < 5) continue
      const n = harm(a, far, busy, false); walkTo(a, far, goal ? 0.25 : 0.3, 0)
      let c = n.sum * 4 + like(at.x, at.y) + (k && moving ? (1 - Math.cos(a - old)) * 0.6 : 0.5)
      if (k && target && ranged && !goal) c -= Math.cos(a - angle(h, target) - drift) * 0.5 // strafes instead of standing there
      if (c < best.c) best = { a, k, c, sum: n.sum, first: n.first }
    }
    if (best.sum > 0 && h.roll <= 0 && h.rollCd <= 0) {
      let top = best.c - 24, dir = -1 // a dodge is not free: it waits half a second for the next
      for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12, far = reachOf(a, 130), n = harm(a, far, 0, true), m = Math.min(far, 70), c = n.sum * 4 + like(h.x + Math.cos(a) * m, h.y + Math.sin(a) * m) * 0.5 + (far < 20 ? 8 : 0); if (c < top) { top = c; dir = a } }
      if (dir >= 0) return { x: Math.cos(dir), y: Math.sin(dir), roll: true, hits: 0, calm: 0 }
    }
    const x = Math.cos(best.a) * best.k, y = Math.sin(best.a) * best.k
    // Is there time for a blow? It halves the pace while it lasts.
    const far = best.k ? reachOf(best.a, 130) : 0, slow = harm(best.a, far, commit, false)
    calm = known.length || shots.length ? Math.min(slow.first, best.first) : 9
    return { x, y, roll: false, hits: best.sum, calm }
  }
  unstick(w: World, inp: Input, to: Vec | null, going: boolean) {
    const s = this.stuck, o = this.lost, h = w.hero
    if (!going || !to || dist(h, o) > 60 || w.time < o.t) { if (w.time >= o.until || !going) { o.x = h.x; o.y = h.y; o.t = w.time; o.until = 0 } } else if (w.time - o.t > 4 && !o.until) o.until = w.time + 3
    if (w.time < o.until && to) { const p = this.ground!.step(h, to), a = angle(h, p); inp.mx = Math.cos(a); inp.my = Math.sin(a); return }
    if (o.until) { o.until = 0; o.t = w.time }
    if (w.time < s.until) { inp.mx = Math.cos(s.aim); inp.my = Math.sin(s.aim); return }
    if (!going || dist(h, s) > 10) { s.x = h.x; s.y = h.y; s.t = w.time; return }
    if (w.time - s.t > 1.2) { s.aim = this.rnd() * TAU; s.until = w.time + 0.35; s.t = w.time + 0.35 }
  }

  // ---------- hands ----------
  // Sword and shield: raise it just before the blow, facing it. True while it is up.
  shield(w: World, inp: Input) {
    const h = w.hero; if (!canBlock(h) || h.roll > 0) return false
    for (const t of this.threats.values()) {
      const left = t.from - w.time
      if (!t.parry || t.missed || t.long || w.time < t.seen || left > 0.42 || w.time > t.to + 0.1) continue
      if (left > 0 && !inZone(t.z, { x: h.x, y: h.y, r: h.r + 4 })) continue
      const by = w.foes.find((f) => f.id === t.z.by), src = t.z.shape === 'circle' && dist(t.z, h) < 12 && by ? by : t.z
      inp.aim = angle(h, src); inp.mx = inp.my = 0; inp.roll = false
      inp.guard = left < 0.12 + t.off // a parry is the first fifth of a second; too soon is only a block
      return true
    }
    return false
  }

  fight(w: World, inp: Input, s: Scene, guarded: boolean) {
    const h = w.hero, wp = h.weapons[h.slot], def = WEAPONS[wp.id], t = s.target!, haste = h.mods.haste * (h.buffs.haste ? 1.35 : 1)
    if (this.changeHand(w, s)) { inp.swap = true; return }
    if (!sight(w.level, h, t) || (t.data.hidden && t.boss)) return
    const inReach = s.d < def.reach * (def.reach > 60 ? 1.35 : 1.05) + 2, ready = t.awake || inReach
    const time = s.calm > (this.durs[wp.id] ?? 0.4) / haste * 0.7 // enough of it for a blow
    if (ready && s.calm > 0.35 && !h.attack) { const k = this.cast(w, s); if (k >= 0) { inp.skill = k; return } }
    if (guarded) this.held += 1 / 60; else this.held = 0
    const attack = () => { inp.attack = inReach && (time || !!h.attack) }
    const keepHolding = this.hold > 0 && guarded
    const close = this.crowd(w, h, 50)
    switch (wp.id) {
      case 'greatsword': case 'scythe': case 'bell': { // hold, then let go
        const full = wp.id === 'greatsword' ? 0.82 : (wp.id === 'scythe' ? 0.47 : 0.72) / haste, range = { greatsword: 50, scythe: 44, bell: 90 }[wp.id]!
        const begin = !h.attack && s.calm > full + 0.25 && (wp.id === 'greatsword' ? s.d < 80 : wp.id === 'scythe' ? s.d < 40 && (close > 2 || t.hp < t.maxHp * 0.25 || s.tough) && this.rnd() < 0.5 : s.d < 70 && close + s.crowd > 2)
        if ((keepHolding || begin) && s.calm > 0.3) { if (!keepHolding) this.hold = full + this.rnd() * 0.12; if (this.held < this.hold || (s.d > range && this.held < 2)) inp.guard = true; else this.hold = 0; if (inp.guard) return }
        this.hold = 0; attack(); break
      }
      case 'longbow': { // the drawn arrow when there is time, quick ones when there is not
        const full = 0.8 / haste + 0.08
        if ((keepHolding || (!h.attack && !h.buffs.rest && s.calm > 1 && s.near === 0)) && s.calm > 0.3) { if (!keepHolding) this.hold = full + (this.rnd() - 0.4) * 0.16; if (this.held < this.hold) { inp.guard = true; return } this.hold = 0; return }
        this.hold = 0; attack(); break
      }
      case 'axes': if (!h.buffs.axeout && !h.attack && s.d < 110 && time) inp.guard = true; else attack(); break
      case 'hammer': if (!h.buffs.slamwait && !h.attack && (close > 1 || (close && s.tough)) && s.calm > 0.35) inp.guard = true; else attack(); break
      case 'firestaff': if (s.d < 50 && h.fuel > (guarded ? 2 : 30) && s.calm > 0.2) inp.guard = true; else attack(); break
      case 'frostwand': if (close && h.fuel > 45 && !h.buffs.novawait && !guarded) inp.guard = true; else attack(); break
      case 'stormorb': { const orb = w.shots.find((o) => o.kind === 'stormorb'); if (orb && h.fuel > 55 && !guarded && away(orb, t) < 45 + t.r && !h.attack) inp.guard = true; else inp.attack = inReach; break }
      case 'tome': if (!guarded && !h.attack && w.zones.some((z) => z.team === 'hero' && (z.kind === 'rune' || z.kind === 'sigil') && z.t < z.warn && meets(z, t))) inp.guard = true; else attack(); break
      case 'crossbow': if (!h.attack && !h.buffs.rest && s.d < 45 && (w.flags.spent ?? 0) < 2 && !guarded) inp.guard = true; else attack(); break
      case 'daggers': if (!h.buffs.fan && !h.attack && !guarded && s.d < 90 && (s.d > 26 || s.calm < 0.5 || close > 2)) inp.guard = true; else if (s.d > 40 && s.d < 120 && !guarded && !h.attack) inp.guard = true; else attack(); break
      case 'traplauncher': { const laid = w.shots.filter((o) => o.kind === 'trap'), ripe = laid.filter((o) => away(o, t) < 36 + t.r).length; if (!guarded && !h.attack && (ripe > 1 || (ripe && t.root <= 0 && !t.boss) || (!laid.length && close && !h.buffs.caltrops))) inp.guard = true; else attack(); break }
      case 'lantern': if (s.d < 75 && s.near > 1 && s.calm > 0.3) inp.guard = true; else attack(); break
      case 'blooddagger': if (!h.attack && s.d < 40 && ((t.data.wound ?? 0) >= 6 || (h.hp < h.maxHp * 0.5 && (t.data.wound ?? 0) >= 3))) inp.guard = true; else inp.attack = inReach && time && h.hp > 12; break
      default: attack()
    }
    if (s.open && inReach && !inp.guard) inp.attack = true // it is out of breath: now
  }
  // The better weapon, or the one that suits the distance when both are as good.
  changeHand(w: World, s: Scene) {
    const h = w.hero; if (h.weapons.length < 2 || h.attack || w.time < this.swapT) return false
    const a = h.weapons[h.slot], b = h.weapons[1 - h.slot], suits = (p: Weapon) => this.value(p) * (WEAPONS[p.id].reach > 60 && s.tough ? 1.06 : 1) * (WEAPONS[p.id].reach < 60 && s.near > 2 ? 1.06 : 1)
    if (suits(b) <= suits(a) * 1.12) return false
    this.swapT = w.time + 6; return true
  }

  // ---------- skills ----------
  cast(w: World, s: Scene) {
    const h = w.hero, t = s.target!; let best = -1, top = 0
    h.skills.forEach((id, i) => {
      const k = SKILLS[id]; if (!k || id === 'raise' || h.cds[i] > 0 || h.fuel < k.cost) return
      const n = this.worth(w, id, s, t); if (n > top) { top = n; best = i }
    })
    return best >= 0 && this.rnd() < 0.25 ? best : -1 // the thumb takes a moment
  }
  worth(w: World, id: string, s: Scene, t: Foe): number { // 0: not now
    const h = w.hero, hurt = h.hp / h.maxHp, big = s.tough || t.hp > 60, pack = s.crowd > 1, d = s.d
    switch (id) {
      case 'whirl': return s.near > 1 || (big && d < 30) ? 2 + s.near : 0
      case 'leap': return d > 25 && d < 130 && (big || pack) ? 4 : d < 30 && big ? 3 : 0
      case 'warcry': return s.near > 1 || (s.tough && d < 90) ? 3 : 0
      case 'charge': return d > 20 && d < 120 && (big || pack) ? 3.5 : 0
      case 'groundsplit': return d < 110 && (big || pack) ? 5 : 0
      case 'bulwark': return hurt < 0.6 && (s.near > 1 || (s.tough && d < 90)) ? 5 : 0
      case 'meteor': return d < 170 && (big || pack) ? 5 : 0
      case 'blizzard': return d < 150 && (s.crowd > 2 || s.tough) ? 4 : 0
      case 'lightning': return d < 180 && (big || pack) ? 4.5 : 0
      case 'blink': return 0 // kept for running away, below
      case 'ward': return hurt < 0.75 && (s.near > 0 || s.tough) ? 5 : 0
      case 'rift': return d < 150 && (s.crowd > 2 || s.tough) ? 4 : 0
      case 'volley': return d < 180 && (big || pack) ? 4 : 0
      case 'trapfield': return s.near > 1 || (s.tough && d < 60) ? 3.5 : 0
      case 'shadowstep': return d < 150 && big && (s.open || s.near > 1) ? 3 : 0
      case 'mark': return s.tough && !h.buffs.mark && d < 220 ? 6 : 0
      case 'piercer': return d < 220 && (big || pack) ? 5 : 0
      case 'hawk': return big || pack ? 4.5 : 0
      case 'command': return d < 230 && t.awake && (big || pack || w.foes.some((f) => f.kind === 'thrall')) ? 3.5 : 0
      case 'detonate': { const few = w.foes.filter((f) => f.kind === 'thrall' && f.hp > 0).length < 3; return w.corpses.some((c) => away(c, t) < 50 + t.r) && (!few || h.fuel >= 2) && (pack || big) ? 4 : 0 }
      case 'boneprison': return d < 170 && (s.crowd > 2 || s.tough) && h.fuel >= 3 ? 3 : 0
      case 'drain': return d < 110 && hurt < 0.75 ? 6 : 0
      case 'plague': return d < 190 && (s.crowd > 2 || s.tough) && h.fuel >= 3 ? 3.5 : 0
    }
    return 0
  }
  raise(w: World, inp: Input) {
    const h = w.hero, i = h.skills.indexOf('raise'); if (i < 0 || h.cds[i] > 0 || h.fuel < 1 || h.attack || this.plan.calm < 0.3) return
    const mine = w.foes.filter((f) => f.kind === 'thrall' && f.hp > 0), body = w.corpses.some((c) => dist(c, h) < 145) || !!h.cards.exhume
    if (body && (mine.length < 5 + h.mods.maxMinions || mine.some((f) => f.hp < f.maxHp * 0.4)) && this.rnd() < 0.1) inp.skill = i
  }

  // ---------- the panels ----------
  answer(w: World, inp: Input) {
    const c = w.choice!, me = PERSON[this.skill]
    if (this.choice !== c) { this.choice = c; this.thinkT = (THINK[c.kind] + LINE * (c.kind === 'talk' ? c.text?.length ?? 1 : 0)) * me.think }
    if ((this.thinkT -= 1 / 60) > 0) return
    const list = c.options.map((o, i) => ({ o, i, s: o.off ? -Infinity : this.rate(w, c, o.id, i) + this.rnd() * 0.4 })).sort((a, b) => b.s - a.s)
    if (!list.length) return
    const pick = list[0]; inp.choose = pick.i; this.log.push(`d${w.day}.${w.step} ${c.kind}:${c.title} ${pick.o.id}`)
    if (pick.o.id === 'leave' || pick.o.id === 'unused') this.over.add(pick.o.id === 'leave' ? 'smith' : 'shrine')
  }
  rate(w: World, c: Choice, id: string, i: number): number {
    const h = w.hero, [verb, a, b] = id.split(':'), mine = h.weapons.map((p) => this.value(p)), best = mine.indexOf(Math.max(...mine)), worst = mine.indexOf(Math.min(...mine))
    if (c.kind === 'card') return (CARD[id] ?? 4) - (h.cards[id] ?? 0) * 0.6 + (id === 'vigour' && w.stats.deaths > w.day ? 2 : 0) + this.rnd() * 2
    if (c.kind === 'skill') { // a full bar only opens for something better than its worst
      const low = Math.min(...h.skills.map((k) => LIKED[k]))
      if (SKILLS[id]) return h.skills.length < 4 || LIKED[id] > low ? LIKED[id] : 0
      return verb === 'forget' ? 10 - LIKED[h.skills[Number(a)]] : verb === 'keep' ? 6 : -9
    }
    if (c.kind === 'weapon') {
      const need = h.ore < 5
      if (verb === 'weapon') return h.weapons.length < 2 || this.value(read(a)) > mine[worst] * 1.05 ? 8 : 1
      if (verb === 'take') return Number(a) === worst ? 5 : 0
      return verb === 'ore' ? (need ? 6 : 4) : verb === 'gold' ? 5 : 1
    }
    if (c.kind === 'smith') return c.title !== 'smith.title' && Number.isNaN(Number(a)) ? 2 : this.rateSmith(w, verb, Number(a), b, id, best, worst)
    if (c.title === 'shrine.title') {
      if ((CARD[a] ?? 0) < 4) return verb === 'unused' ? 9 : 0
      return verb === 'gold' ? (h.gold > 230 ? 8 : 3) : verb === 'blood' ? (h.hp > h.maxHp * 0.6 ? 5 : 0) : 2
    }
    return c.kind === 'end' ? this.rnd() : verb === 'why' ? this.rnd() : -i * 0.1
  }
  rateSmith(w: World, verb: string, k: number, slot: string, id: string, best: number, worst: number): number {
    const h = w.hero, main = h.weapons[best], price = PRICE.forge[main.forge] ?? PRICE.forge[h.weapons[worst].forge], cheap = h.gold - (price?.gold ?? 0) >= PRICE.trait.gold
    const dull = main.traits.length < 2 || main.traits.some((t) => TRAIT[t] < 0.1), kept = h.stash.map((p) => this.value(p)), top = kept.indexOf(Math.max(...kept))
    if (Number.isNaN(k)) { // the front page
      if (verb === 'great') return main.forge === 3 && !main.great ? 9 : 0
      if (verb === 'stash') return kept[top] > this.value(h.weapons[worst]) * 1.1 ? 8.5 : 0
      if (verb === 'forge') return price ? (h.gold >= price.gold && h.ore >= price.ore ? 8 : 0) : 0
      if (verb === 'trait') return dull && cheap && h.gold >= PRICE.trait.gold && h.ore >= PRICE.trait.ore + (price?.ore ?? 0) ? 7 : 0
      return 2 // leave
    }
    if (verb === 'forge') return k === best ? 5 : main.forge === 3 ? 4 : 0
    if (verb === 'great') return k === best ? 5 : 0
    if (verb === 'out') return k !== best ? 0 : main.traits[Number(slot)] ? 4 - TRAIT[main.traits[Number(slot)]] * 10 : 6
    if (verb === 'in') return 3 + TRAIT[id.split(':')[3]] * 10
    if (verb === 'fetch') return k === top ? 5 : 0
    return verb === 'swap' && k === worst ? 5 : 0
  }
}
// A weapon as the chest writes it: id.forge.trait+trait
function read(code: string): Weapon { const [id, forge, traits] = code.split('.'); return { id, forge: Number(forge) as Weapon['forge'], traits: traits.split('+').filter(Boolean) as Weapon['traits'], great: false } }
