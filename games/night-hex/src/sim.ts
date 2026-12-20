// The rules of NIGHT HEX, with no drawing: a fixed-step simulation shared by the game, the tests and the
// measuring tools. Everything in a World is plain data, so a world can be copied with structuredClone and
// played forward (that is how the scripted player forecasts the guards).
import { tune } from './tuning.ts'
import { MAP, TILE, PIECES, BOOK_SPOTS, ROUTES, NIGHTS, START, DOCK, CAT_START, POST_DISTANCE, type PieceDef, type Waypoint } from './levels.ts'

export const STEP = 1 / 30 // fixed: the simulation rate; the tests and the scripted player count in these steps
export type Spell = 'gaze' | 'knock' | 'wail'
export const SPELLS: Spell[] = ['gaze', 'knock', 'wail']
export const GAME_OF: Record<Spell, 'rune' | 'combo' | 'rhythm'> = { gaze: 'rune', knock: 'combo', wail: 'rhythm' }
const BEAT_START = 1.1 // fixed: seconds before the first rhythm circle closes, to read the pattern
const CAT_SPEED = 2.4 // fixed: a cat trots; faster than a sneaking witch so it can catch up
const CAT_ROAM = 1.1 // fixed: a cat strolling
const R_PLAYER = 0.33 // fixed: body radius against walls
const CATCH = 0.95 // fixed: distance at which a chasing guard grabs you
const TOUCH = 0.9 // fixed: any guard feels someone this close, light or dark
const DOCK_REACH = 1.6 // fixed: how close to the dock door a piece counts as out
const HIDE_REACH = 1.3 // fixed: how close to a hiding place you must be to slip in
const TORCH_GLOW = 2.4 // fixed: light around a torch a fleeing guard dropped on the floor
const POST_PAUSE = 2 // fixed: a posted guard looks at his piece this many pause times at each end of his beat

export interface Input {
  mx: number; mz: number; run: boolean; yaw: number; pitch: number
  use: boolean; useHeld: boolean; hex: boolean; cancel: boolean; finger: boolean; cloak: boolean
  spellNext: boolean; spell: number
  castPoint: number; castKey: number; castHit: boolean
}
export const newInput = (): Input => ({ mx: 0, mz: 0, run: false, yaw: Math.PI / 2, pitch: 0, use: false, useHeld: false, hex: false, cancel: false, finger: false, cloak: false, spellNext: false, spell: -1, castPoint: -1, castKey: -1, castHit: false })
const PULSES = ['use', 'hex', 'cancel', 'finger', 'cloak', 'spellNext', 'castHit'] as const

export type GuardState = 'patrol' | 'investigate' | 'chase' | 'search' | 'flee' | 'away' | 'return' | 'hunt'
export interface Guard {
  id: number; route: Waypoint[]; wp: number; x: number; z: number; face: number
  state: GuardState; path: [number, number][]; t: number; pause: number; repath: number
  notice: number; sees: boolean; alert: boolean; torch: boolean; skeptic: Spell | null
  lastSeen: [number, number]; lost: number; scaredBy: string[]; scaredAt: number[]; shrugged: string[]; skepticKnown: boolean; post: boolean; piece: string | null
}
export interface Piece extends PieceDef { wx: number; wz: number; nx: number; nz: number; hex: Spell | null; target: boolean; stolen: boolean; delivered: boolean; lift: number }
export interface Cast { spell: Spell; game: 'rune' | 'combo' | 'rhythm'; piece: string; t: number; limit: number; seq: number[]; idx: number; misses: number; last: number; beats: number[]; hit: boolean[] }
export interface Ev { type: string; x?: number; z?: number; guard?: number; piece?: string; spell?: Spell; r?: number; hint?: Hint; reason?: string }
export type Hint = { kind: 'skeptic'; guard: number; spell: Spell } | { kind: 'book'; x: number; z: number } | { kind: 'target'; piece: string } | { kind: 'cloak' }

export interface World {
  night: number; seed: number; rng: number; time: number; steps: number
  phase: 'play' | 'caught' | 'won' | 'over'; phaseT: number; caughtBy: string
  player: { x: number; z: number; yaw: number; pitch: number; finger: boolean; cloakT: number; cloakCharges: number; hidden: number; exposed: boolean; carrying: string | null; lit: boolean; visible: boolean; moving: boolean; noiseT: number }
  dread: number; alarm: number; lockdown: number; lightsOut: boolean; heard: [number, number]; lights: { x: number; z: number; on: boolean }[]
  torches: { x: number; z: number; guard: number }[]
  guards: Guard[]; pieces: Piece[]; books: { x: number; z: number; taken: boolean; revealed: boolean }[]
  hides: [number, number][]; known: Spell[]; spell: number; cast: Cast | null; aim: string | null; liftAim: string | null
  cat: { x: number; z: number; state: 'roam' | 'come' | 'wait'; t: number; cool: number; hiss: number; path: [number, number][]; hints: Hint[] }
  warn: number; warnDir: number; graces: number
  events: Ev[]
  stats: { scares: number; seen: number; hexes: number; botches: number; caught: number; books: number; listened: number; meows: number; hisses: number; lastAction: number; maxIdle: number; shrugs: number }
  errors: number
}

// ---------- the map ----------
const W = MAP[0].length, H = MAP.length
export const cell = (tx: number, tz: number) => (tx < 0 || tz < 0 || tx >= W || tz >= H ? '#' : MAP[tz][tx])
export const solid = (tx: number, tz: number) => { const c = cell(tx, tz); return c === '#' || c === 'o' }
export const centre = (tx: number, tz: number): [number, number] => [tx * TILE + TILE / 2, tz * TILE + TILE / 2]
const tileOf = (x: number) => Math.floor(x / TILE)
const solidAt = (x: number, z: number) => solid(tileOf(x), tileOf(z))
const dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const DEG = Math.PI / 180 // fixed: degrees to radians

// The way a hiding place looks out: away from the wall its curtain hangs on (the top row against the north
// wall looks south, the bottom row looks north). In player yaw, forward is (-sin yaw, -cos yaw).
export const hideYaw = (hz: number) => (hz < 7 * TILE ? Math.PI : 0)

export function lineOfSight(ax: number, az: number, bx: number, bz: number) {
  const d = dist(ax, az, bx, bz), n = Math.ceil(d / 0.25)
  for (let i = 1; i < n; i++) { const t = i / n; if (solidAt(ax + (bx - ax) * t, az + (bz - az) * t)) return false }
  return true
}
// a wide line: the path is clear for a body, not only a ray
function clearWalk(ax: number, az: number, bx: number, bz: number) {
  const d = dist(ax, az, bx, bz) || 1, px = -(bz - az) / d * 0.38, pz = (bx - ax) / d * 0.38
  return lineOfSight(ax + px, az + pz, bx + px, bz + pz) && lineOfSight(ax - px, az - pz, bx - px, bz - pz) && lineOfSight(ax, az, bx, bz)
}

function straightFree(ax: number, az: number, bx: number, bz: number, avoid: (tx: number, tz: number) => number) {
  const n = Math.ceil(dist(ax, az, bx, bz) / 0.5)
  for (let i = 1; i < n; i++) if (avoid(tileOf(ax + (bx - ax) * i / n), tileOf(az + (bz - az) * i / n)) > 0) return false
  return true
}
// A* over tiles, 8 neighbours without cutting corners, then pulled straight where a body fits.
// avoid: extra cost of a tile (the scripted player keeps out of the light); paths are pulled straight only
// where the straight line costs nothing extra.
export function findPath(ax: number, az: number, bx: number, bz: number, avoid?: (tx: number, tz: number) => number): [number, number][] {
  const sx = tileOf(ax), sz = tileOf(az), gx = tileOf(bx), gz = tileOf(bz)
  if (solid(gx, gz)) return []
  const key = (x: number, z: number) => z * W + x
  const g = new Map<number, number>(), from = new Map<number, number>(), open: [number, number, number][] = [[0, sx, sz]]
  g.set(key(sx, sz), 0)
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i
    const [, x, z] = open.splice(bi, 1)[0]
    if (x === gx && z === gz) break
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dz) continue
      const nx = x + dx, nz = z + dz
      if (solid(nx, nz) || (dx && dz && (solid(x + dx, z) || solid(x, z + dz)))) continue
      const ng = g.get(key(x, z))! + (dx && dz ? 1.414 : 1) + (avoid ? avoid(nx, nz) : 0)
      if (ng < (g.get(key(nx, nz)) ?? Infinity)) { g.set(key(nx, nz), ng); from.set(key(nx, nz), key(x, z)); open.push([ng + Math.hypot(gx - nx, gz - nz), nx, nz]) }
    }
  }
  if (!g.has(key(gx, gz))) return []
  if (sx === gx && sz === gz) return [[bx, bz]]
  const tiles: [number, number][] = []
  for (let k = key(gx, gz); k !== key(sx, sz); k = from.get(k)!) tiles.unshift(centre(k % W, Math.floor(k / W)))
  tiles[tiles.length - 1] = [bx, bz]
  const out: [number, number][] = []
  let cx = ax, cz = az, i = 0
  while (i < tiles.length) {
    let j = tiles.length - 1
    while (j > i && !(clearWalk(cx, cz, tiles[j][0], tiles[j][1]) && (!avoid || straightFree(cx, cz, tiles[j][0], tiles[j][1], avoid)))) j--
    out.push(tiles[j]); [cx, cz] = tiles[j]; i = j + 1
  }
  return out
}

// The way out with a piece in your arms: how far the loading dock is along the walkable path, and which way
// the next leg of that path turns from where you are looking (the HUD says it in words, not with an arrow).
export type Turn = 'ahead' | 'left' | 'right' | 'behind' | 'here'
export function dockWay(w: World): { dist: number; turn: Turn } {
  const p = w.player, [dx, dz] = centre(...DOCK)
  const path = findPath(p.x, p.z, dx, dz)
  let d = 0, cx = p.x, cz = p.z
  for (const [x, z] of path) { d += dist(cx, cz, x, z); cx = x; cz = z }
  if (!path.length || d < DOCK_REACH + 0.4) return { dist: Math.max(0, d), turn: 'here' }
  let [nx, nz] = path[0]
  if (dist(p.x, p.z, nx, nz) < 0.6 && path[1]) [nx, nz] = path[1]
  const off = wrap(Math.atan2(-(nx - p.x), -(nz - p.z)) - p.yaw) // yaw grows to the left
  const turn: Turn = Math.abs(off) < 40 * DEG ? 'ahead' : Math.abs(off) > 135 * DEG ? 'behind' : off > 0 ? 'left' : 'right'
  return { dist: d, turn }
}

// ---------- random ----------
function rand(w: World) { w.rng = (w.rng + 0x6d2b79f5) | 0; let t = w.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const pick = <T>(w: World, a: T[]) => a[Math.floor(rand(w) * a.length)]
function shuffle<T>(w: World, a: T[]) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand(w) * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

// ---------- a night ----------
export interface RunCarry { known: Spell[]; graces: number }
export function createWorld(night: number, seed: number, carry: RunCarry = { known: ['gaze'], graces: tune.graces }): World {
  const def = NIGHTS[night]
  const w = { night, seed, rng: seed * 2654435761 | 0, time: 0, steps: 0 } as World
  const [px, pz] = centre(...START)
  w.phase = 'play'; w.phaseT = 0; w.caughtBy = ''
  w.player = { x: px, z: pz, yaw: -Math.PI / 2, pitch: 0, finger: false, cloakT: 0, cloakCharges: tune.cloakCharges, hidden: -1, exposed: false, carrying: null, lit: false, visible: true, moving: false, noiseT: 0 }
  w.heard = [px, pz]; w.dread = tune.dreadStart; w.alarm = 0; w.lockdown = -1; w.lightsOut = false; w.torches = []
  const lights: World['lights'] = []
  MAP.forEach((row, z) => [...row].forEach((c, x) => { if (c === 'g') { const [cx, cz] = centre(x, z); lights.push({ x: cx, z: cz, on: true }) } }))
  for (const l of shuffle(w, lights).slice(0, def.lightsOut)) l.on = false
  w.lights = lights
  w.hides = []
  MAP.forEach((row, z) => [...row].forEach((c, x) => { if (c === 'h') w.hides.push(centre(x, z)) }))
  // pieces: the targets are drawn from the valuable ones
  const targets = new Set(shuffle(w, PIECES.filter((p) => p.valuable)).slice(0, def.targets).map((p) => p.id))
  w.pieces = PIECES.map((p) => {
    const [cx, cz] = centre(p.x, p.z), n = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], floor: [0, 0] }[p.side]
    return { ...p, wx: cx + n[0] * 0.82, wz: cz + n[1] * 0.82, nx: -n[0], nz: -n[1], hex: null, target: targets.has(p.id), stolen: false, delivered: false, lift: 0 }
  })
  w.books = shuffle(w, BOOK_SPOTS).slice(0, def.books).map(([x, z]) => ({ ...xz(centre(x, z)), taken: false, revealed: false }))
  w.known = carry.known.slice(); w.spell = 0; w.cast = null; w.aim = null; w.liftAim = null; w.graces = carry.graces
  // guards: the patrols walk their routes, sometimes the other way round; each target has a guard posted
  // a few metres in front of it, looking at it
  const patrols = def.patrols.map((gd) => {
    let route = ROUTES[gd.route].slice()
    if (gd.reversed !== undefined ? gd.reversed : rand(w) < 0.5) route = route.reverse()
    return { route, wp: gd.start ?? 0 }
  })
  const posts = w.pieces.filter((pc) => pc.target).map((pc) => ({ route: postFor(pc), wp: 0, post: true, piece: pc.id as string | null }))
  w.guards = [...posts, ...patrols.map((x) => ({ ...x, post: false, piece: null }))].map(({ route, wp, post, piece }, id) => {
    const [x, z] = centre(route[wp][0], route[wp][1])
    return { id, route, wp, x, z, face: (90 - route[wp][2]) * DEG, state: 'patrol', path: [], t: 0, pause: 0, repath: 0, notice: 0, sees: false, alert: false, torch: true, skeptic: null, lastSeen: [0, 0], lost: 0, scaredBy: [], scaredAt: [], shrugged: [], skepticKnown: false, post, piece } as Guard
  })
  const sk = pick(w, w.guards)
  if (sk && night > 0) sk.skeptic = pick(w, SPELLS)
  else if (sk) sk.skeptic = pick(w, ['knock', 'wail'] as Spell[])
  for (const g of w.guards) startLeg(g)
  const [cx, cz] = centre(...CAT_START)
  const hints: Hint[] = []
  const skg = w.guards.find((g) => g.skeptic)
  if (skg) hints.push({ kind: 'skeptic', guard: skg.id, spell: skg.skeptic! })
  for (const b of w.books) hints.push({ kind: 'book', x: b.x, z: b.z })
  hints.push({ kind: 'cloak' })
  w.cat = { x: cx, z: cz, state: 'roam', t: 0, cool: 12, hiss: 0, path: [], hints }
  w.warn = 0; w.warnDir = 0; w.events = []
  w.stats = { scares: 0, seen: 0, hexes: 0, botches: 0, caught: 0, books: 0, listened: 0, meows: 0, hisses: 0, lastAction: 0, maxIdle: 0, shrugs: 0 }
  w.errors = 0
  return w
}
const xz = ([x, z]: [number, number]) => ({ x, z })
// can someone at x,z see this piece? Wall pieces are seen from in front; a statue from any side of its plinth.
export function sees(pc: { wx: number; wz: number; nx: number; nz: number; side: string }, x: number, z: number) {
  if (pc.side !== 'floor') return lineOfSight(x, z, pc.wx + pc.nx * 0.3, pc.wz + pc.nz * 0.3)
  const d = Math.hypot(x - pc.wx, z - pc.wz) || 1
  return lineOfSight(x, z, pc.wx + (x - pc.wx) / d * 1.05, pc.wz + (z - pc.wz) / d * 1.05)
}
// a posted guard: a free tile about POST_DISTANCE in front of the piece, and a second one a couple of tiles
// to the side. He paces between them and, at each end, stands looking at his piece.
function postFor(pc: Piece): Waypoint[] {
  const dirs = pc.side === 'floor' ? [[0, 1], [0, -1], [1, 0], [-1, 0]] : [[pc.nx, pc.nz]]
  const spot = (x: number, z: number): Waypoint | null => {
    const tx = tileOf(x), tz = tileOf(z)
    if (solid(tx, tz) || cell(tx, tz) === 'h') return null
    const [cx, cz] = centre(tx, tz)
    if (!sees(pc, cx, cz) || dist(cx, cz, pc.wx, pc.wz) > POST_DISTANCE + 1.6) return null
    return [tx, tz, 90 - Math.atan2(pc.wx - cx, pc.wz - cz) / DEG, POST_PAUSE]
  }
  for (const d of [POST_DISTANCE, POST_DISTANCE - 1, POST_DISTANCE + 1, POST_DISTANCE - 2, 3]) for (const [nx, nz] of dirs) {
    const a = spot(pc.wx + nx * d, pc.wz + nz * d)
    if (!a) continue
    for (const side of [1, -1]) for (const step of [2, 1]) {
      const b = spot(centre(a[0], a[1])[0] - nz * side * step * TILE, centre(a[0], a[1])[1] + nx * side * step * TILE)
      if (b && (b[0] !== a[0] || b[1] !== a[1])) return [a, b]
    }
    return [a]
  }
  return [[tileOf(pc.wx), tileOf(pc.wz), 0, POST_PAUSE]] // never used on this map: the rules test checks every post
}
function startLeg(g: Guard) {
  const [tx, tz] = g.route[g.wp], [x, z] = centre(tx, tz)
  g.path = findPath(g.x, g.z, x, z)
}
function goTo(g: Guard, x: number, z: number) { g.path = findPath(g.x, g.z, x, z) }

function emit(w: World, e: Ev) { w.events.push(e); if (w.events.length > 200) w.events.shift() }
function act(w: World) { w.stats.maxIdle = Math.max(w.stats.maxIdle, w.time - w.stats.lastAction); w.stats.lastAction = w.time }

function noise(w: World, x: number, z: number, r: number, from = -1) {
  emit(w, { type: 'noise', x, z, r })
  for (const g of w.guards) {
    if (g.id === from || dist(g.x, g.z, x, z) > r) continue
    if (from < 0) w.heard = [x, z]
    if (g.state === 'patrol' || g.state === 'investigate' || g.state === 'search' || g.state === 'hunt' || g.state === 'return') {
      g.state = 'investigate'; g.t = tune.lookAround; g.pause = 0; goTo(g, x, z)
    }
  }
}

// ---------- the step ----------
export function step(w: World, inp: Input) {
  try { stepInner(w, inp) } catch (e) { w.errors++; if (w.errors < 3) console.error(e) }
  for (const k of PULSES) (inp as any)[k] = false
  inp.castPoint = -1; inp.castKey = -1; inp.spell = -1
}

function stepInner(w: World, inp: Input) {
  const dt = STEP
  if (w.phase !== 'play') { w.phaseT += dt; return }
  w.time += dt; w.steps++
  const p = w.player
  p.yaw = inp.yaw; p.pitch = inp.pitch

  // spells
  if (inp.spellNext && w.known.length) { w.spell = (w.spell + 1) % w.known.length; act(w) }
  if (inp.spell >= 0 && inp.spell < w.known.length) { w.spell = inp.spell; act(w) }

  // aiming: the piece in front of you, within reach
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw)
  let best: Piece | null = null, bestA = 40 * DEG
  for (const pc of w.pieces) {
    if (pc.stolen) continue
    const d = dist(p.x, p.z, pc.wx, pc.wz)
    if (d > tune.reach + (pc.side === 'floor' ? 0.4 : 0)) continue
    const a = Math.abs(wrap(Math.atan2(pc.wx - p.x, -(pc.wz - p.z)) - Math.atan2(fx, -fz)))
    if (a < bestA) { bestA = a; best = pc }
  }
  w.aim = best ? best.id : null
  w.liftAim = best && best.target && !p.carrying ? best.id : null

  if (w.cast) stepCast(w, inp)
  else if (p.hidden >= 0) { if (inp.use) { p.hidden = -1; p.exposed = false; emit(w, { type: 'unhide' }); act(w) } }
  else stepPlayer(w, inp)

  // dread drains
  if (p.finger) { w.dread -= tune.fingerDrain * dt; if (w.dread <= 0) { p.finger = false; emit(w, { type: 'finger', r: 0 }) } }
  if (p.cloakT > 0) { p.cloakT -= dt; w.dread -= tune.cloakDrain * dt; if (w.dread <= 0) p.cloakT = 0; if (p.cloakT <= 0) emit(w, { type: 'cloakEnd' }) }
  // the dark feeds a witch who waits in it, a little
  if (!p.finger && p.cloakT <= 0 && !w.cast && !p.lit && w.dread < tune.darkFloor) w.dread = Math.min(tune.darkFloor, w.dread + tune.darkRegen * dt)
  w.dread = Math.max(0, Math.min(100, w.dread))

  // light on the witch
  p.lit = p.finger || !!w.cast
  if (!p.lit && !w.lightsOut) for (const l of w.lights) if (l.on && dist(p.x, p.z, l.x, l.z) < tune.poolRadius) { p.lit = true; break }
  if (!p.lit) for (const pc of w.pieces) if (pc.target && !pc.stolen && dist(p.x, p.z, pc.wx + pc.nx * 1.2, pc.wz + pc.nz * 1.2) < tune.displayLight) { p.lit = true; break }
  if (!p.lit) for (const t of w.torches) if (dist(p.x, p.z, t.x, t.z) < TORCH_GLOW) { p.lit = true; break }
  if (!p.lit) for (const g of w.guards) if (inTorch(g, p.x, p.z)) { p.lit = true; break }
  p.visible = p.cloakT <= 0 && p.hidden < 0

  for (const g of w.guards) stepGuard(w, g)
  stepCat(w)

  // warning: the nearest guard still on his feet
  let wd = Infinity, wg: Guard | null = null
  for (const g of w.guards) { if (g.state === 'away' || g.state === 'flee') continue; const d = dist(g.x, g.z, p.x, p.z); if (d < wd) { wd = d; wg = g } }
  w.warn = wg && wd < tune.warnRange ? 1 - wd / tune.warnRange : 0
  w.warnDir = wg ? wrap(Math.atan2(wg.x - p.x, -(wg.z - p.z)) - Math.atan2(fx, -fz)) : 0

  if (w.lockdown >= 0) { w.lockdown -= dt; if (w.lockdown <= 0) { w.lockdown = 0; caught(w, 'lockdown') } }
  if (w.time - w.stats.lastAction > w.stats.maxIdle) w.stats.maxIdle = w.time - w.stats.lastAction
}

function inTorch(g: Guard, x: number, z: number) {
  if (!g.torch || g.state === 'away') return false
  const d = dist(g.x, g.z, x, z)
  if (d > tune.torchRange || d < 0.01) return false
  const a = Math.abs(wrap(Math.atan2(x - g.x, z - g.z) - g.face))
  return a < tune.torchAngle * DEG && lineOfSight(g.x, g.z, x, z)
}

function stepPlayer(w: World, inp: Input) {
  const p = w.player, dt = STEP
  // move
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw)
  let mx = inp.mx * rx + inp.mz * fx, mz = inp.mx * rz + inp.mz * fz
  const len = Math.hypot(mx, mz)
  p.moving = len > 0.05
  const running = inp.run && !p.carrying && p.moving
  const speed = p.carrying ? tune.carry : running ? tune.run : tune.walk
  if (len > 1) { mx /= len; mz /= len }
  move(p, mx * speed * dt, mz * speed * dt)
  p.noiseT -= dt
  if (p.moving && p.noiseT <= 0) {
    if (running) { noise(w, p.x, p.z, tune.runNoise); p.noiseT = 0.5 }
    else if (p.carrying) { noise(w, p.x, p.z, tune.carryNoise); p.noiseT = 0.8 }
  }
  // toggles
  if (inp.finger) { if (p.finger || (w.dread > 0 && !p.carrying)) { p.finger = !p.finger; emit(w, { type: 'finger', r: p.finger ? 1 : 0 }); act(w) } }
  if (p.carrying) p.finger = false
  if (inp.cloak && p.cloakT <= 0 && p.cloakCharges > 0 && w.dread > 2) { p.cloakT = tune.cloakTime; p.cloakCharges--; emit(w, { type: 'cloak' }); act(w) }

  // E: cat, book, hiding place, lifting (held)
  if (inp.use) {
    const cat = w.cat
    const book = w.books.find((b) => !b.taken && dist(p.x, p.z, b.x, b.z) < tune.reach)
    const hide = p.carrying ? -1 : w.hides.findIndex(([x, z]) => dist(p.x, p.z, x, z) < HIDE_REACH)
    if (cat.state === 'wait' && dist(p.x, p.z, cat.x, cat.z) < 1.9) listen(w)
    else if (book) takeBook(w, book)
    else if (hide >= 0) {
      p.hidden = hide; p.finger = false
      p.exposed = w.guards.some((g) => g.state === 'chase' && g.sees)
      const [hx, hz] = w.hides[hide]; p.x = hx; p.z = hz
      emit(w, { type: 'hide' }); act(w)
    }
  }
  const lp = w.liftAim ? w.pieces.find((x) => x.id === w.liftAim)! : null
  if (lp && inp.useHeld) {
    if (lp.lift === 0) act(w)
    if (p.cloakT > 0) { p.cloakT = 0; emit(w, { type: 'cloakEnd' }) } // both hands on the frame: the cloak falls open
    lp.lift += STEP
    if (lp.lift >= tune.liftTime) {
      lp.stolen = true; p.carrying = lp.id; p.finger = false; emit(w, { type: 'lifted', piece: lp.id }); act(w)
      if (w.pieces.every((x) => !x.target || x.stolen) && !w.lightsOut) {
        w.lightsOut = true; w.heard = [p.x, p.z]; for (const l of w.lights) l.on = false
        emit(w, { type: 'lightsOut' })
        for (const g of w.guards) if (g.state === 'patrol' || g.state === 'investigate' || g.state === 'search') { g.state = 'hunt'; g.t = 0 }
      }
    }
  }
  // the hex
  if (inp.hex) {
    const pc = w.aim ? w.pieces.find((x) => x.id === w.aim)! : null
    const spell = w.known[w.spell]
    if (pc && !pc.hex && spell && w.dread >= cost(spell)) startCast(w, pc, spell)
    else emit(w, { type: 'cantHex', reason: !pc ? 'nothing' : pc.hex ? 'already' : 'dread' })
  }
  // the dock
  if (p.carrying) {
    const [dx, dz] = centre(...DOCK)
    if (dist(p.x, p.z, dx, dz) < DOCK_REACH + 0.4) {
      const pc = w.pieces.find((x) => x.id === p.carrying)!
      pc.delivered = true; p.carrying = null; emit(w, { type: 'delivered', piece: pc.id }); act(w)
      if (w.pieces.every((x) => !x.target || x.delivered)) { w.phase = 'won'; w.phaseT = 0; emit(w, { type: 'won' }) }
    }
  }
}

function move(p: { x: number; z: number }, dx: number, dz: number) {
  const hit = (x: number, z: number) => solidAt(x - R_PLAYER, z - R_PLAYER) || solidAt(x + R_PLAYER, z - R_PLAYER) || solidAt(x - R_PLAYER, z + R_PLAYER) || solidAt(x + R_PLAYER, z + R_PLAYER)
  if (!hit(p.x + dx, p.z)) p.x += dx
  if (!hit(p.x, p.z + dz)) p.z += dz
  p.x = Math.min(p.x, W * TILE - 0.6) // the dock door is open; do not walk out into the night
}

export const cost = (s: Spell) => (s === 'gaze' ? tune.costGaze : s === 'knock' ? tune.costKnock : tune.costWail)

// ---------- casting ----------
function startCast(w: World, pc: Piece, spell: Spell) {
  const game = GAME_OF[spell]
  const c: Cast = { spell, game, piece: pc.id, t: 0, limit: 0, seq: [], idx: 0, misses: 0, last: -1, beats: [], hit: [] }
  if (game === 'rune') {
    // a walk over a 3×3 grid of points, each next to the last so the stroke never crosses an unused point
    let cur = Math.floor(rand(w) * 9); c.seq = [cur]
    while (c.seq.length < tune.runePoints) {
      const nb = [] as number[]
      for (let d = 0; d < 9; d++) if (!c.seq.includes(d) && Math.abs((d % 3) - (cur % 3)) <= 1 && Math.abs(Math.floor(d / 3) - Math.floor(cur / 3)) <= 1) nb.push(d)
      if (!nb.length) break
      cur = pick(w, nb); c.seq.push(cur)
    }
    c.limit = tune.runeTime
  } else if (game === 'combo') {
    for (let i = 0; i < tune.comboKeys; i++) c.seq.push(Math.floor(rand(w) * 4))
    c.limit = tune.comboTime
  } else {
    // the rhythm: mostly on the beat, sometimes on the half beat
    let t = BEAT_START
    for (let i = 0; i < tune.beats; i++) { c.beats.push(t); c.hit.push(false); t += rand(w) < 0.25 ? tune.beat / 2 : tune.beat }
    c.limit = t + tune.beatWindow
  }
  w.cast = c; w.player.finger = false
  // the hex glows through the moth-wing cloak: casting ends it
  if (w.player.cloakT > 0) { w.player.cloakT = 0; emit(w, { type: 'cloakEnd' }) }
  emit(w, { type: 'castStart', piece: pc.id, spell }); act(w)
}

function stepCast(w: World, inp: Input) {
  const c = w.cast!
  c.t += STEP
  if (inp.cancel) { w.cast = null; emit(w, { type: 'castCancel' }); act(w); return }
  if (c.game === 'rune') {
    const q = inp.castPoint
    if (q >= 0 && q !== c.last) {
      if (q === c.seq[c.idx]) { c.idx++; c.last = q; emit(w, { type: 'castTick' }) }
      else if (c.idx > 0 && q !== c.seq[c.idx - 1]) return botch(w)
    }
    if (c.idx >= c.seq.length) return hexDone(w)
  } else if (c.game === 'combo') {
    if (inp.castKey >= 0) {
      if (inp.castKey === c.seq[c.idx]) { c.idx++; emit(w, { type: 'castTick' }) }
      else { c.misses++; emit(w, { type: 'castMiss' }); if (c.misses >= 2) return botch(w) }
    }
    if (c.idx >= c.seq.length) return hexDone(w)
  } else {
    if (inp.castHit) {
      let bi = -1, bd = Infinity
      c.beats.forEach((b, i) => { const d = Math.abs(b - c.t); if (!c.hit[i] && d < bd) { bd = d; bi = i } })
      if (bi >= 0 && bd <= tune.beatWindow) { c.hit[bi] = true; c.idx++; emit(w, { type: 'castTick' }) }
      else { c.misses++; emit(w, { type: 'castMiss' }) }
    }
    c.beats.forEach((b, i) => { if (!c.hit[i] && c.t > b + tune.beatWindow && c.last < i) { c.last = i; c.misses++; emit(w, { type: 'castMiss' }) } })
    if (c.misses >= 2) return botch(w)
    if (c.hit.filter(Boolean).length + c.misses >= c.beats.length || c.t > c.limit + 0.2) return hexDone(w)
  }
  if (c.t > c.limit) botch(w)
}
function hexDone(w: World) {
  const c = w.cast!, pc = w.pieces.find((x) => x.id === c.piece)!
  pc.hex = c.spell; w.dread -= cost(c.spell); w.stats.hexes++; w.cast = null
  emit(w, { type: 'hexed', piece: pc.id, spell: c.spell }); act(w)
}
function botch(w: World) {
  const c = w.cast!, p = w.player
  w.dread = Math.max(0, w.dread - cost(c.spell) / 2); w.stats.botches++; w.cast = null
  emit(w, { type: 'botch', spell: c.spell }); act(w)
  noise(w, p.x, p.z, tune.botchNoise)
}

// ---------- the guards ----------
function stepGuard(w: World, g: Guard) {
  const dt = STEP, p = w.player
  const boost = g.alert ? tune.alertBoost : 1
  const hunt = g.state === 'hunt' ? tune.huntBoost : 1
  if (g.state === 'away') {
    g.t -= dt
    if (g.t <= 0) {
      const [dx, dz] = centre(...DOCK); g.x = dx - 0.5; g.z = dz; g.face = -Math.PI / 2
      g.torch = true; g.alert = true; g.notice = 0
      w.torches = w.torches.filter((t) => t.guard !== g.id)
      g.state = w.lightsOut ? 'hunt' : 'return'; g.t = 0
      if (g.state === 'return') nearestWaypoint(g)
      emit(w, { type: 'back', guard: g.id })
    }
    return
  }
  // walk along the path
  const speed = (g.state === 'chase' ? tune.guardChase : g.state === 'flee' ? tune.guardFlee : tune.guardWalk * hunt) * (g.state === 'flee' ? 1 : boost)
  let moved = false
  if (g.path.length && g.pause <= 0) {
    const [tx, tz] = g.path[0], d = dist(g.x, g.z, tx, tz), s = speed * dt
    if (d > 0.001) { const want = Math.atan2(tx - g.x, tz - g.z); g.face += wrap(want - g.face) * Math.min(1, dt * 7) }
    if (d <= s) { g.x = tx; g.z = tz; g.path.shift() } else { g.x += (tx - g.x) / d * s; g.z += (tz - g.z) / d * s }
    moved = true
  }
  // what to do next
  switch (g.state) {
    case 'patrol': case 'return':
      if (!g.path.length) {
        if (g.pause <= 0 && !moved) {
          const wp = g.route[g.wp]
          g.pause = wp[3] * tune.pauseTime; g.t = 0
          if (g.pause <= 0) { g.wp = (g.wp + 1) % g.route.length; startLeg(g); g.state = 'patrol' }
        } else if (g.pause > 0) {
          const wp = g.route[g.wp]; g.t += dt; g.pause -= dt
          // face the heading, sweeping ±45° (heading 0 east, 90 south: in our angle, east is atan2(1,0) = 90°)
          const head = (90 - wp[2]) * DEG
          g.face += wrap(head + Math.sin(g.t * 1.6) * 45 * DEG - g.face) * Math.min(1, dt * 4)
          if (g.pause <= 0) { g.wp = (g.wp + 1) % g.route.length; startLeg(g); g.state = 'patrol' }
        }
      }
      break
    case 'investigate': case 'search':
      if (!g.path.length) {
        g.t -= dt; g.face += dt * 1.8
        if (g.t <= 0) { g.state = w.lightsOut ? 'hunt' : 'patrol'; g.pause = 0; if (g.state === 'patrol') nearestWaypoint(g) }
      }
      break
    case 'hunt':
      g.t -= dt
      if (g.t <= 0 || !g.path.length) {
        g.t = tune.huntRetarget
        for (let k = 0; k < 8; k++) {
          const a = rand(w) * Math.PI * 2, r = rand(w) * tune.huntGuess, x = w.heard[0] + Math.cos(a) * r, z = w.heard[1] + Math.sin(a) * r
          if (!solidAt(x, z)) { goTo(g, x, z); break }
        }
      }
      break
    case 'chase':
      g.repath -= dt
      if (g.sees) { g.lastSeen = [p.x, p.z]; g.lost = 0 } else g.lost += dt
      if (g.repath <= 0) { g.repath = 0.4; goTo(g, g.lastSeen[0], g.lastSeen[1]) }
      if (g.lost > tune.loseTime) { g.state = 'search'; g.t = tune.lookAround; goTo(g, g.lastSeen[0], g.lastSeen[1]); g.alert = true }
      if (dist(g.x, g.z, p.x, p.z) < CATCH && (p.hidden < 0 || p.exposed) && p.cloakT <= 0) return caught(w, 'guard')
      break
    case 'flee':
      if (!g.path.length) { g.state = 'away'; g.t = tune.fleeTime; g.x = 999; g.z = 999 }
      return
  }
  // seeing the witch
  g.sees = false
  const d = dist(g.x, g.z, p.x, p.z)
  if (p.visible) {
    const range = (p.lit ? tune.sightLit : tune.sightDark) * boost
    const a = Math.abs(wrap(Math.atan2(p.x - g.x, p.z - g.z) - g.face))
    if (d < TOUCH || (d < range && a < tune.fov * boost * DEG && lineOfSight(g.x, g.z, p.x, p.z))) g.sees = true
  } else if (p.hidden >= 0 && p.exposed && d < 3) g.sees = true
  if (g.sees) g.notice += dt / tune.noticeTime * (1 + Math.max(0, 1 - d / 6))
  else g.notice = Math.max(0, g.notice - dt * 0.5)
  if (g.notice >= 1 && g.state !== 'chase') {
    g.notice = 1; w.heard = [p.x, p.z]; g.state = 'chase'; g.lost = 0; g.lastSeen = [p.x, p.z]; g.repath = 0; g.pause = 0
    w.alarm++; w.stats.seen++
    emit(w, { type: 'spotted', guard: g.id, x: g.x, z: g.z })
    if (w.alarm >= tune.alarmMax && w.lockdown < 0) { w.lockdown = tune.lockdown; emit(w, { type: 'lockdown' }) }
  }
  // the hexes
  if (g.state === 'chase') return
  for (const pc of w.pieces) {
    if (!pc.hex || pc.stolen) continue
    const k = g.scaredBy.indexOf(pc.id)
    if (k >= 0 && w.time - g.scaredAt[k] < tune.immuneTime) continue
    const dp = dist(g.x, g.z, pc.wx, pc.wz)
    let fires = false
    if (pc.hex === 'gaze') fires = dp < tune.gazeRange && Math.abs(wrap(Math.atan2(pc.wx - g.x, pc.wz - g.z) - g.face)) < tune.fov * DEG && sees(pc, g.x, g.z)
    else if (pc.hex === 'knock') fires = dp < tune.knockRange
    else fires = dp < tune.wailRange && sees(pc, g.x, g.z)
    if (!fires) continue
    if (g.skeptic === pc.hex) {
      if (!g.shrugged.includes(pc.id)) { g.shrugged.push(pc.id); g.skepticKnown = true; w.stats.shrugs++; emit(w, { type: 'shrug', guard: g.id, piece: pc.id, spell: pc.hex }) }
      continue
    }
    scare(w, g, pc)
    return
  }
}
function nearestWaypoint(g: Guard) {
  let bi = 0, bd = Infinity
  g.route.forEach(([x, z], i) => { const [cx, cz] = centre(x, z), d = dist(g.x, g.z, cx, cz); if (d < bd) { bd = d; bi = i } })
  g.wp = bi; startLeg(g)
}
function scare(w: World, g: Guard, pc: Piece) {
  const spell = pc.hex!
  pc.hex = null; const k = g.scaredBy.indexOf(pc.id); if (k >= 0) g.scaredAt[k] = w.time; else { g.scaredBy.push(pc.id); g.scaredAt.push(w.time) }
  w.stats.scares++
  w.dread = Math.min(100, w.dread + tune.scareGain)
  if (g.torch) w.torches.push({ x: g.x, z: g.z, guard: g.id })
  g.torch = false; g.state = 'flee'; g.notice = 0; g.pause = 0
  const [dx, dz] = centre(...DOCK); goTo(g, dx + 0.6, dz)
  emit(w, { type: 'scare', guard: g.id, piece: pc.id, spell, x: g.x, z: g.z }); act(w)
  noise(w, g.x, g.z, tune.screamNoise, g.id)
}

function caught(w: World, why: string) {
  if (w.phase !== 'play') return
  w.phase = 'caught'; w.phaseT = 0; w.caughtBy = why; w.cast = null; w.stats.caught++; w.graces--
  emit(w, { type: 'caught', reason: why })
}

// ---------- the cat ----------
function stepCat(w: World) {
  const c = w.cat, p = w.player, dt = STEP
  c.cool -= dt; c.hiss -= dt
  const chased = w.guards.some((g) => g.state === 'chase')
  const dp = dist(c.x, c.z, p.x, p.z)
  if (c.state === 'roam') {
    if (c.cool <= 0 && c.hints.length && !chased && !p.carrying && dp < 26) { c.state = 'come'; c.path = findPath(c.x, c.z, p.x, p.z) }
    else if (!c.path.length) {
      for (let k = 0; k < 6; k++) { const x = c.x + (rand(w) - 0.5) * 10, z = c.z + (rand(w) - 0.5) * 10; if (!solidAt(x, z)) { c.path = findPath(c.x, c.z, x, z); break } }
    }
  }
  if (c.state === 'come') {
    if (dp < 1.4) { c.state = 'wait'; c.t = tune.catWait; c.path = []; emit(w, { type: 'catHere' }) }
    else if (!c.path.length || Math.floor(w.time * 2) !== Math.floor((w.time - dt) * 2)) c.path = findPath(c.x, c.z, p.x, p.z)
    if (chased) { c.state = 'roam'; c.cool = 10 }
  }
  if (c.state === 'wait') {
    c.t -= dt
    if (dp > 2.2 && (!c.path.length || Math.floor(w.time * 2) !== Math.floor((w.time - dt) * 2))) c.path = findPath(c.x, c.z, p.x, p.z)
    if (dp <= 1.3) c.path = []
    if (c.t <= 0) { w.stats.meows++; emit(w, { type: 'meow', x: c.x, z: c.z }); noise(w, c.x, c.z, tune.catNoise); c.state = 'roam'; c.cool = 40 }
  }
  if (c.path.length) {
    const [tx, tz] = c.path[0], d = dist(c.x, c.z, tx, tz), s = (c.state === 'roam' ? CAT_ROAM : CAT_SPEED) * dt
    if (d <= s) { c.x = tx; c.z = tz; c.path.shift() } else { c.x += (tx - c.x) / d * s; c.z += (tz - c.z) / d * s }
  }
  // the hiss: a guard is about to find you
  if (c.hiss <= 0 && dp < 9 && w.warn > 0.15 && !w.guards.some((g) => g.sees)) {
    c.hiss = 12; w.stats.hisses++; emit(w, { type: 'hiss', x: c.x, z: c.z })
  }
}
function listen(w: World) {
  const c = w.cat
  if (w.dread < tune.catCost) { emit(w, { type: 'cantListen' }); return }
  w.dread -= tune.catCost; w.stats.listened++
  const hint = c.hints.shift()!
  if (hint.kind === 'skeptic') w.guards[hint.guard].skepticKnown = true
  if (hint.kind === 'book') { const b = w.books.find((b) => b.x === hint.x && b.z === hint.z); if (b) b.revealed = true }
  emit(w, { type: 'hint', hint }); act(w)
  c.state = 'roam'; c.cool = 30; c.path = []
}
function takeBook(w: World, b: World['books'][number]) {
  b.taken = true; w.stats.books++
  const next = SPELLS.find((s) => !w.known.includes(s))
  if (next) { w.known.push(next); w.spell = w.known.length - 1 } else w.dread = Math.min(100, w.dread + 20)
  w.cat.hints = w.cat.hints.filter((h) => !(h.kind === 'book' && h.x === b.x && h.z === b.z))
  emit(w, { type: 'book', spell: next }); act(w)
}

// What the tests read: plain numbers and booleans.
export function snapshot(w: World) {
  const p = w.player
  return {
    night: w.night, phase: w.cast ? 'cast' : w.phase === 'play' ? (w.lightsOut ? 'hunt' : p.carrying ? 'carry' : 'sneak') : w.phase,
    time: +w.time.toFixed(2),
    player: { x: +p.x.toFixed(2), z: +p.z.toFixed(2), yaw: +p.yaw.toFixed(3), lit: p.lit, visible: p.visible, hidden: p.hidden >= 0, cloak: p.cloakT > 0, cloakCharges: p.cloakCharges, finger: p.finger, carrying: p.carrying },
    dread: Math.round(w.dread), alarm: w.alarm, lockdown: w.lockdown < 0 ? -1 : Math.ceil(w.lockdown), lightsOut: w.lightsOut,
    guards: w.guards.map((g) => ({ id: g.id, state: g.state, x: +g.x.toFixed(2), z: +g.z.toFixed(2), notice: +g.notice.toFixed(2), sees: g.sees, alert: g.alert, skeptic: g.skepticKnown ? g.skeptic : null })),
    pieces: w.pieces.map((pc) => ({ id: pc.id, hexed: pc.hex, target: pc.target, stolen: pc.stolen, delivered: pc.delivered })),
    cast: w.cast ? { kind: w.cast.game, spell: w.cast.spell, progress: w.cast.game === 'rhythm' ? w.cast.hit.filter(Boolean).length / w.cast.beats.length : w.cast.idx / w.cast.seq.length, misses: w.cast.misses } : null,
    known: w.known.slice(), spell: w.known[w.spell], aim: w.aim, warn: +w.warn.toFixed(2),
    cat: { x: +w.cat.x.toFixed(2), z: +w.cat.z.toFixed(2), state: w.cat.state, hints: w.cat.hints.length },
    graces: w.graces, stats: { ...w.stats, maxIdle: +w.stats.maxIdle.toFixed(1) }, won: w.phase === 'won', caught: w.phase === 'caught', over: w.phase === 'over', errors: w.errors,
  }
}

// After a night ends: the same night again with a new shuffle if you were caught, the next one if you won.
// Returns null when the run is over (no graces left) or finished (the last night won).
export function nextWorld(w: World): World | null {
  const carry = { known: w.known.slice(), graces: w.graces }
  if (w.phase === 'caught') return w.graces > 0 ? createWorld(w.night, w.seed + 101, carry) : null
  if (w.phase === 'won') return w.night + 1 < NIGHTS.length ? createWorld(w.night + 1, w.seed + 7, carry) : null
  return null
}
