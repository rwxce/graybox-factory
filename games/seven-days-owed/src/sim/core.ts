// The heart of the simulation: every type, and the helpers that content (weapons, skills, monsters) is built from.
// Pure: no DOM, no clock, no Math.random. Units are native pixels (the screen is 480x270) and seconds. y grows down.
import { tune } from '../tuning.ts'
import { away, some, struck } from './body.ts'

export const STEP = 1 / 60 // fixed: the simulation step everything is timed against
export const TILE = 16 // fixed: the art is drawn on this grid
export type ClassId = 'warrior' | 'mage' | 'archer' | 'necromancer'
export type Team = 'hero' | 'foe'
export type Vec = { x: number; y: number }

export type Input = {
  mx: number; my: number          // move, -1..1
  aim: number                     // radians, 0 = right, PI/2 = down
  attack: boolean                 // held
  guard: boolean                  // held: the weapon's second move (shield, charge, aim…)
  roll: boolean; swap: boolean; use: boolean // presses: the sim clears them
  skill: number                   // press: 0..3, -1 none
  choose: number                  // press: answer to world.choice, -1 none
}
export const newInput = (): Input => ({ mx: 0, my: 0, aim: 0, attack: false, guard: false, roll: false, swap: false, use: false, skill: -1, choose: -1 })

export type TraitId = 'burn' | 'chain' | 'leech' | 'swift' | 'keen' | 'heavy' | 'frost' | 'fuel'
export type Weapon = { id: string; forge: 0 | 1 | 2 | 3; traits: TraitId[]; great: boolean }

// Every number a card, trait or buff may change. 1 = normal for the first line, 0 = none for the second.
export type Mods = {
  dmg: number; speed: number; haste: number; area: number; fuelGain: number; cdr: number; rollCd: number; armour: number; minion: number
  crit: number; leech: number; burn: number; frost: number; chain: number; pierce: number; knock: number; thorns: number; maxHp: number; maxMinions: number; rollHaste: number
}
export const baseMods = (): Mods => ({
  dmg: 1, speed: 1, haste: 1, area: 1, fuelGain: 1, cdr: 1, rollCd: 1, armour: 1, minion: 1,
  crit: 0, leech: 0, burn: 0, frost: 0, chain: 0, pierce: 0, knock: 0, thorns: 0, maxHp: 0, maxMinions: 0, rollHaste: 0,
})

export type Attack = { move: string; t: number; dur: number; aim: number; fired: number } // what the hands are doing now
export type Hero = {
  cls: ClassId; x: number; y: number; vx: number; vy: number; r: number; aim: number
  hp: number; maxHp: number; fuel: number; maxFuel: number
  level: number; xp: number; gold: number; ore: number; relics: number
  weapons: Weapon[]; slot: 0 | 1; stash: Weapon[] // weapons: the one or two carried; stash: left at the smith's
  skills: string[]; cds: number[]; cards: Record<string, number> // up to four actives; cards: id -> times taken
  mods: Mods; buffs: Record<string, number> // buffs: name -> seconds left
  attack: Attack | null; combo: number; comboT: number; guarding: number // guarding: seconds held, 0 = not
  roll: number; rollCd: number; rollAim: number; safe: number; hurtT: number; stepT: number
}

export type Foe = {
  id: number; kind: string; team: Team; x: number; y: number; vx: number; vy: number; r: number; aim: number
  hp: number; maxHp: number; dmg: number; speed: number; elite: boolean; boss: boolean; phase: number
  state: string; t: number; n: number // state: free for the brain; t: seconds in it; n: a counter for patterns
  burn: number; chill: number; stun: number; root: number; curse: number // seconds left
  hurtT: number; awake: boolean; summoned: boolean; life: number // life: seconds until it falls apart; Infinity for most
  data: Record<string, number>
}
export type Shot = {
  id: number; kind: string; team: Team; x: number; y: number; vx: number; vy: number; r: number; dmg: number; life: number; t: number
  pierce: number; knock: number; hit: number[]; home: number; opts: HitOpts; onEnd?: string // onEnd: name in shotEnds
}
// An area on the ground. While t < warn it only announces itself (ember for foes, teal for the hero).
export type Zone = {
  id: number; kind: string; team: Team; shape: 'circle' | 'cone' | 'line' | 'ring'; x: number; y: number
  r: number; aim: number; arc: number; width: number // cone: r + arc (full angle); line: r long, width wide; ring: r outer, width thick
  warn: number; live: number; t: number; every: number; next: number; dmg: number; knock: number; hit: number[]; opts: HitOpts; follow: number; by: number // follow, by: foe ids, 0 none. follow moves with it; by is who gets parried
}
export type HitOpts = { crit?: number; burn?: number; frost?: number; stun?: number; root?: number; curse?: number; fuel?: number; heavy?: boolean; skill?: boolean; by?: string }
export type Corpse = { id: number; kind: string; x: number; y: number; t: number }
export type Pickup = { id: number; kind: 'gold' | 'ore' | 'heart' | 'weapon' | 'relic'; x: number; y: number; n: number; weapon?: Weapon; t: number }
export type Prop = { kind: string; x: number; y: number; solid: number; light?: number } // x,y = its foot; solid = radius, 0 none
export type Thing = { kind: 'chest' | 'exit' | 'smith' | 'captive' | 'shrine'; x: number; y: number; used: boolean; open: boolean } // press E

// What opens the gate of a place (roads.ts). spots: where to stand; way: a line to walk, or where they come from.
export type AimKind = 'graves' | 'restless' | 'feed' | 'lantern' | 'lamps' | 'tide' | 'chase' | 'closing' | 'calm' | 'pair' | 'turns' | 'cords' | 'hold' | 'ward' | 'twin' | 'key'
export type Aim = { kind: AimKind; spots: { x: number; y: number; r: number; n: number; next: number; done: boolean }[]; way: Vec[]; n: number; need: number; t: number; out: number; tick: number; tick2: number; fallen: string; done: boolean }

export type Level = {
  place: string; biome: string; w: number; h: number // in tiles
  solid: Uint8Array; ground: Uint8Array // ground: index in the biome's tiles
  props: Prop[]; things: Thing[]; start: Vec
  waves: { at: Vec; r: number; foes: string[]; woken: boolean }[] // a pack wakes when the hero is within r
  aim?: Aim
}

export type Option = { id: string; label: string; sub?: string; icon?: string; cost?: string; off?: boolean; back?: boolean; args?: Record<string, string | number> }
// back: the answer that only leaves or goes a step back. Escape gives it (ui.ts); a choice without one has to be answered.
export type Choice = { kind: 'place' | 'card' | 'skill' | 'talk' | 'smith' | 'weapon' | 'end'; title: string; args?: Record<string, string | number>; speaker?: string; text?: string[]; options: Option[] }

// by: the kind of the shot, the zone or the blow that did it. aim: which way it went. The view reads from them how a monster dies.
export type GameEvent = { type: string; x: number; y: number; n?: number; kind?: string; by?: string; aim?: number; t: number }
export type World = {
  rnd: () => number; seed: number; time: number; nextId: number
  day: number; step: number // day n is map n; step: where on its road, an index of places
  phase: 'play' | 'won'; ending: string; mode: 'place' | 'lair'
  hero: Hero; foes: Foe[]; shots: Shot[]; zones: Zone[]; corpses: Corpse[]; pickups: Pickup[]
  level: Level; choice: Choice | null; queue: Choice[] // time stands still while a choice is open
  souls: string[]; places: PlaceOffer[]; flags: Record<string, number>
  events: GameEvent[]; slow: number; cleared: boolean
  stats: { kills: number; deaths: number; damage: number; taken: number; lastDecision: number; maxIdle: number; minutes: number }
}
export type PlaceOffer = { id: string; kind: 'wilds' | 'cave' | 'smith' | 'rescue' | 'shrine' | 'lair'; boss?: string; done: boolean }

// ---------- small maths ----------
export const TAU = Math.PI * 2
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)
export const angle = (a: Vec, b: Vec) => Math.atan2(b.y - a.y, b.x - a.x)
export const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export const pick = <T>(w: World, list: readonly T[]): T => list[Math.floor(w.rnd() * list.length)]

export function emit(w: World, type: string, at: Vec, extra: { n?: number; kind?: string; by?: string; aim?: number } = {}) { w.events.push({ type, x: at.x, y: at.y, t: w.time, ...extra }) }
// Call whenever the player had something to decide: the longest gap must stay under 60 s.
export function decided(w: World) { w.stats.maxIdle = Math.max(w.stats.maxIdle, w.time - w.stats.lastDecision); w.stats.lastDecision = w.time }

// ---------- walls ----------
export const solidAt = (l: Level, x: number, y: number) => { const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); return tx < 0 || ty < 0 || tx >= l.w || ty >= l.h || l.solid[ty * l.w + tx] > 0 }
export const blocked = (l: Level, x: number, y: number, r: number) =>
  solidAt(l, x - r, y - r * 0.6) || solidAt(l, x + r, y - r * 0.6) || solidAt(l, x - r, y + r * 0.6) || solidAt(l, x + r, y + r * 0.6)
// Moves a body and slides it along walls and solid props. Returns true if it bumped into something.
export function walk(l: Level, b: Vec & { r: number }, dx: number, dy: number) {
  let bump = false
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6)) // small steps: a fast charge never jumps a wall
  for (let i = 0; i < n; i++) {
    if (!blocked(l, b.x + dx / n, b.y, b.r)) b.x += dx / n; else bump = true
    if (!blocked(l, b.x, b.y + dy / n, b.r)) b.y += dy / n; else bump = true
    for (const p of l.props) {
      if (!p.solid) continue
      const d = Math.hypot(b.x - p.x, b.y - p.y), min = b.r + p.solid
      if (d < min && d > 0.01) {
        const nx = p.x + ((b.x - p.x) / d) * min, ny = p.y + ((b.y - p.y) / d) * min
        if (!blocked(l, nx, ny, b.r)) { b.x = nx; b.y = ny }
        bump = true
      }
    }
  }
  return bump
}
export function sight(l: Level, a: Vec, b: Vec) { const d = dist(a, b), n = Math.ceil(d / 8); for (let i = 1; i < n; i++) if (solidAt(l, a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false; return true }

// ---------- making things ----------
export function addShot(w: World, s: Partial<Shot> & Pick<Shot, 'kind' | 'team' | 'x' | 'y' | 'dmg'> & { aim: number; speed: number }) {
  const { aim, speed, ...rest } = s
  const shot: Shot = { id: w.nextId++, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed, r: 4, life: 1.5, t: 0, pierce: 0, knock: 40, hit: [], home: 0, opts: {}, ...rest }
  w.shots.push(shot); return shot
}
export function addZone(w: World, z: Partial<Zone> & Pick<Zone, 'kind' | 'team' | 'x' | 'y' | 'r' | 'dmg'>) {
  const zone: Zone = { id: w.nextId++, shape: 'circle', aim: 0, arc: Math.PI / 2, width: 20, warn: 0, live: 0.12, t: 0, every: 0, next: 0, knock: 90, hit: [], opts: {}, follow: 0, by: 0, ...z }
  w.zones.push(zone)
  if (zone.warn > 0 && zone.team === 'foe') emit(w, 'warn', zone, { kind: zone.kind })
  return zone
}
export function drop(w: World, kind: Pickup['kind'], at: Vec, n = 1, weapon?: Weapon) {
  const a = w.rnd() * TAU, d = 6 + w.rnd() * 10, x = at.x + Math.cos(a) * d, y = at.y + Math.sin(a) * d
  const free = !blocked(w.level, x, y, 4)
  w.pickups.push({ id: w.nextId++, kind, x: free ? x : at.x, y: free ? y : at.y, n, weapon, t: 0 })
}

// ---------- finding things ----------
export const enemiesOf = (w: World, team: Team) => w.foes.filter((f) => f.team !== team && f.hp > 0)
export function nearest(w: World, at: Vec, team: Team, max = Infinity) {
  let best: Foe | null = null, bd = max
  for (const f of w.foes) if (f.team !== team && f.hp > 0) { const d = away(at, f); if (d < bd) { bd = d; best = f } }
  return best
}
export function inZone(z: Zone, b: Vec & { r: number }) {
  const dx = b.x - z.x, dy = b.y - z.y, d = Math.hypot(dx, dy)
  if (z.shape === 'circle') return d < z.r + b.r
  if (z.shape === 'ring') return d < z.r + b.r && d > z.r - z.width - b.r
  if (z.shape === 'cone') { // inside the arc, or touching one of its two sides
    const side = (a: number) => { const k = clamp(dx * Math.cos(a) + dy * Math.sin(a), 0, z.r); return Math.hypot(dx - Math.cos(a) * k, dy - Math.sin(a) * k) < b.r }
    return d < z.r + b.r && (Math.abs(turn(z.aim, Math.atan2(dy, dx))) < z.arc / 2 || side(z.aim - z.arc / 2) || side(z.aim + z.arc / 2))
  }
  const along = dx * Math.cos(z.aim) + dy * Math.sin(z.aim), across = -dx * Math.sin(z.aim) + dy * Math.cos(z.aim)
  return Math.hypot(along - clamp(along, 0, z.r), Math.max(0, Math.abs(across) - z.width / 2)) < b.r
}
/** Does a zone of the hero's side reach a monster's drawn body? */
export const meets = (z: Zone, f: Foe) => away(z, f) < z.r + z.width + f.r && some(f, (c) => inZone(z, c))

// ---------- damage ----------
// The hero's side hits a foe. dmg is before mods; returns what it took. from: where the blow came from.
export function hurtFoe(w: World, f: Foe, dmg: number, from: Vec, opts: HitOpts = {}, knock = 60) {
  if (f.data.stoned || (f.data.held && f.data.tied)) { if (!(f.data.rang > w.time)) { f.data.rang = w.time + 0.12; emit(w, 'block', f, { kind: f.kind }) } return 0 } // roads.ts: nothing hurts it now. It rings, and no number lies about it
  if (f.hp <= 0 || f.team === 'hero') return 0
  const m = w.hero.mods
  const crit = w.rnd() < (opts.crit ?? 0) + m.crit
  const n = Math.max(1, Math.round(dmg * m.dmg * (crit ? tune.critBonus : 1) * (f.curse > 0 ? tune.curseBonus : 1)))
  f.hp -= n; f.hurtT = 0.12; f.awake = true; w.stats.damage += n; f.data.struck = w.time
  const a = angle(from, f), k = (knock * (1 + m.knock)) / (f.boss ? 12 : f.elite ? 2 : 1)
  f.vx += Math.cos(a) * k; f.vy += Math.sin(a) * k
  const hold = f.boss ? 0.15 : 1 // great monsters shrug most of it off
  f.burn = Math.max(f.burn, opts.burn ?? 0, m.burn); f.chill = Math.max(f.chill, opts.frost ?? 0, m.frost)
  f.stun = Math.max(f.stun, (opts.stun ?? 0) * hold); f.root = Math.max(f.root, (opts.root ?? 0) * hold); f.curse = Math.max(f.curse, opts.curse ?? 0)
  if (m.leech) heal(w, n * m.leech)
  if (opts.fuel) gainFuel(w, opts.fuel)
  emit(w, crit ? 'crit' : opts.heavy ? 'heavy' : 'hit', struck(f, from), { n, kind: f.kind, by: opts.by, aim: a })
  if (m.chain && !opts.skill && w.rnd() < m.chain) {
    const next = w.foes.find((o) => o !== f && o.team === 'foe' && o.hp > 0 && away(f, o) < 70)
    if (next) { emit(w, 'chain', f, { n: next.id }); hurtFoe(w, next, dmg * 0.5, f, { ...opts, skill: true, fuel: 0, by: 'chain' }, 20) }
  }
  return n
}
// A foe hits the hero. Returns false if it was dodged, blocked or parried.
export function hurtHero(w: World, dmg: number, from: Vec, by?: Foe) {
  const h = w.hero
  if (h.safe > 0 || h.roll > 0) { if (h.roll > 0) emit(w, 'dodge', h); return false }
  if (h.guarding > 0 && canBlock(h) && Math.abs(turn(h.aim, angle(h, from))) < 1.2) {
    if (h.guarding < tune.parryWindow) {
      emit(w, 'parry', h); gainFuel(w, 25); h.safe = 0.3; w.slow = 0.25
      if (by) { by.stun = Math.max(by.stun, by.boss ? 0.5 : 1.4); by.vx += Math.cos(angle(h, by)) * 120; by.vy += Math.sin(angle(h, by)) * 120 }
      return false
    }
    emit(w, 'block', h); dmg *= 0.3; gainFuel(w, 6)
  }
  const n = Math.max(1, Math.round((dmg * tune.foeDamage) / h.mods.armour))
  h.safe = h.cls === 'archer' ? 0.9 : 0.55 // light on the feet: time to slip away
  h.hp -= n; h.hurtT = 0.2; w.stats.taken += n
  const a = angle(from, h); h.vx += Math.cos(a) * 130; h.vy += Math.sin(a) * 130
  if (h.cls === 'warrior') gainFuel(w, n * 0.5)
  if (by && h.mods.thorns) hurtFoe(w, by, h.mods.thorns, h, { skill: true, by: 'thorns' }, 40)
  emit(w, 'hurt', h, { n })
  return true
}
export const canBlock = (h: Hero) => h.weapons[h.slot].id === 'sword'
export function heal(w: World, n: number) { const h = w.hero; if (h.hp > 0) h.hp = Math.min(h.maxHp, h.hp + n) }
export function gainFuel(w: World, n: number) { const h = w.hero; h.fuel = clamp(h.fuel + (n > 0 ? n * h.mods.fuelGain : n), 0, h.maxFuel) }
