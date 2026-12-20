// The rules of SPOOK HEIST, with no drawing and no browser: one room, the monster, the guards and the traps.
// Plain data in, plain data out, so the game, the playtest and the measuring script all run the same code.
import { FLOOR_H, LEVELS, kindOf } from './levels.ts'
import type { Connector, GuardType, Kind, Level, Spot, TrapDef } from './levels.ts'
import type { Tune } from './tuning.ts'

export const STEP = 1 / 60 // fixed: the simulation always advances in sixtieths of a second
const REACH = 1.1 // fixed: how close the monster must stand to use a prop, matches the drawings
const THRESHOLD: Record<GuardType, number> = { normal: 3, brave: 5, headphones: 3, torch: 3, dog: 99 } // fixed: from GAME.md

export interface Input {
  moveX: number // -1..1, walk left or right
  climb: number // -1 down, 1 up: take the stairs or duct you stand at
  interact: boolean // prepare / climb in / open, consumed when read
  trigger: boolean // fire the next prepared trap, consumed when read
  target: Spot | null // walk there (tap or click)
  act: string | null // walk to this prop and use it (tap or click on it)
}
export const noInput = (): Input => ({ moveX: 0, climb: 0, interact: false, trigger: false, target: null, act: null })

type Step = { floor: number; x: number } | { via: number; from: 'a' | 'b' }
interface Mover { floor: number; x: number; y: number; transit: { via: number; from: 'a' | 'b'; t: number } | null; route: Step[] }

export interface Monster extends Mover {
  dir: 1 | -1
  inShadow: boolean
  hidden: boolean
  inside: string | null
  busy: { what: string; t: number; total: number } | null
  goal: string | null // prop to use on arrival
  walking: boolean
  keys: number
}
export type GuardState = 'patrol' | 'scared' | 'alert' | 'investigate' | 'called' | 'flee' | 'gone' | 'distracted'
export interface Guard extends Mover {
  id: string
  type: GuardType
  home: number
  dir: 1 | -1
  fear: number
  threshold: number
  fearT: number
  state: GuardState
  stateT: number
  sees: boolean
  alerted: boolean
  leg: number
  waitT: number
  speed: number
  spot: Spot | null // where the last scare came from, or the toy
  scares: number
  walking: boolean
}
export type Trap = Kind & TrapDef & {
  armed: boolean
  fired: number
  spent: boolean
  prepared: number // how many times it was prepared
  work: number // seconds of preparing already done: stopping halfway keeps it
  lampId: string | null
  age: number // seconds since it last went off
}
export interface Ev { type: string; id?: string; floor?: number; x?: number; n?: number }

export interface Sim {
  room: number
  level: Level
  time: number // game seconds in this attempt
  roomTime: number // game seconds in this room, all attempts together
  monster: Monster
  guards: Guard[]
  traps: Trap[]
  lampsOn: Record<string, boolean>
  queue: string[]
  chain: { length: number; timer: number; count: number; best: number }
  keys: Spot[]
  hasPiece: boolean
  caseOpen: boolean
  seen: number
  caught: { by: string; t: number } | null
  won: boolean
  stars: [boolean, boolean, boolean]
  scares: number
  errors: number
  events: Ev[]
}

export function create(room: number, carry?: { seen: number; roomTime: number }): Sim {
  const level = LEVELS[room]
  const lamps = level.lamps
  const traps: Trap[] = level.traps.map((d) => {
    const k = kindOf(d)
    const lamp = k.lamp ? lamps.filter((l) => l.floor === d.floor).sort((p, q) => Math.abs(p.x - d.x) - Math.abs(q.x - d.x))[0] : null
    return { ...k, armed: false, fired: 0, spent: false, prepared: 0, work: 0, lampId: lamp ? lamp.id : null, age: 99 }
  })
  const guards: Guard[] = level.guards.map((g) => {
    const first = g.path[0], second = g.path[1] ?? first
    const x = first.x + (second.x - first.x) * (g.start ?? 0)
    return {
      id: g.id, type: g.type, home: g.floor, floor: g.floor, x, y: g.floor * FLOOR_H, transit: null, route: [],
      dir: second.x >= first.x ? 1 : -1, fear: 0, threshold: THRESHOLD[g.type], fearT: 0, state: 'patrol', stateT: 0,
      sees: false, alerted: false, leg: g.start ? 1 : 0, waitT: g.delay ?? 0, speed: g.speed ?? 1, spot: null, scares: 0, walking: false,
    }
  })
  return {
    room, level, time: 0, roomTime: carry?.roomTime ?? 0,
    monster: {
      floor: level.vent.floor, x: level.vent.x + 0.6, y: level.vent.floor * FLOOR_H, transit: null, route: [], dir: 1,
      inShadow: true, hidden: false, inside: null, busy: null, goal: null, walking: false, keys: 0,
    },
    guards, traps, lampsOn: Object.fromEntries(lamps.map((l) => [l.id, true])), queue: [],
    chain: { length: 0, timer: 0, count: 0, best: 0 }, keys: [], hasPiece: false, caseOpen: false,
    seen: carry?.seen ?? 0, caught: null, won: false, stars: [false, false, false], scares: 0, errors: 0, events: [],
  }
}

// ---------- space ----------

export function lit(s: Sim, floor: number, x: number, tune: Tune): boolean {
  for (const l of s.level.lamps) if (l.floor === floor && s.lampsOn[l.id] && Math.abs(x - l.x) <= l.r) return true
  for (const g of s.guards) if (g.type === 'torch' && torchOn(g) && g.floor === floor && !g.transit) {
    const ahead = (x - g.x) * g.dir
    if (ahead >= -0.2 && ahead <= tune.torchReach) return true
  }
  return false
}
export const torchOn = (g: Guard) => g.state !== 'gone' && g.state !== 'flee'

const ends = (c: Connector, from: 'a' | 'b') => (from === 'a' ? [c.a, c.b] : [c.b, c.a])

// Shortest way there in time, over stairs and (for the monster) ducts, including the crawl-ducts
// in the ceiling that join two points of the same floor. Rooms are small: Dijkstra over the connector ends.
export function route(level: Level, from: Spot, to: Spot, ducts: boolean): Step[] {
  type Node = { floor: number; x: number }
  const nodes: Node[] = [from, to]
  const links: { a: number; b: number; via: number; side: 'a' | 'b'; cost: number }[] = []
  level.connectors.forEach((c, i) => {
    if (c.kind === 'duct' && !ducts) return
    const ia = nodes.push(c.a) - 1, ib = nodes.push(c.b) - 1
    const cost = c.kind === 'duct' ? 1.6 * (1 + Math.abs(c.a.x - c.b.x) / 20) : Math.hypot(c.a.x - c.b.x, FLOOR_H) / 1.5
    links.push({ a: ia, b: ib, via: i, side: 'a', cost }, { a: ib, b: ia, via: i, side: 'b', cost })
  })
  const n = nodes.length
  const dist = new Array(n).fill(Infinity), prev: ({ node: number; link: (typeof links)[number] | null } | null)[] = new Array(n).fill(null)
  const done = new Array(n).fill(false)
  dist[0] = 0
  for (;;) {
    let u = -1
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i
    if (u < 0 || u === 1) break
    done[u] = true
    // walk along the floor to any node on it
    for (let v = 0; v < n; v++) if (v !== u && nodes[v].floor === nodes[u].floor) {
      const d = dist[u] + Math.abs(nodes[v].x - nodes[u].x) / 2
      if (d < dist[v]) { dist[v] = d; prev[v] = { node: u, link: null } }
    }
    for (const l of links) if (l.a === u && dist[u] + l.cost < dist[l.b]) { dist[l.b] = dist[u] + l.cost; prev[l.b] = { node: u, link: l } }
  }
  if (dist[1] === Infinity) return []
  const steps: Step[] = []
  let v = 1
  while (v !== 0) {
    const p = prev[v]!
    if (p.link) steps.unshift({ via: p.link.via, from: p.link.side })
    else steps.unshift({ floor: nodes[v].floor, x: nodes[v].x })
    v = p.node
  }
  return steps
}

function connectorTime(s: Sim, c: Connector, speed: number, tune: Tune) {
  if (c.kind === 'duct') return tune.ductTime * (1 + Math.abs(c.a.x - c.b.x) / 20)
  return Math.hypot(c.a.x - c.b.x, FLOOR_H * Math.abs(c.a.floor - c.b.floor)) / speed
}

// Moves along the route; returns true when it has arrived.
function travel(s: Sim, m: Mover & { dir: 1 | -1; walking: boolean }, speed: number, dt: number, tune: Tune): boolean {
  m.walking = false
  if (m.transit) {
    const c = s.level.connectors[m.transit.via]
    const [near, far] = ends(c, m.transit.from)
    m.transit.t += dt / connectorTime(s, c, speed, tune)
    const t = Math.min(1, m.transit.t)
    m.x = near.x + (far.x - near.x) * t
    m.y = (near.floor + (far.floor - near.floor) * t) * FLOOR_H
    m.floor = t < 0.5 ? near.floor : far.floor
    m.walking = true
    if (far.x !== near.x) m.dir = far.x > near.x ? 1 : -1
    if (t >= 1) { m.transit = null; m.floor = far.floor; m.x = far.x; m.y = far.floor * FLOOR_H }
    return false
  }
  const next = m.route[0]
  if (!next) return true
  if ('via' in next) { m.route.shift(); m.transit = { via: next.via, from: next.from, t: 0 }; return false }
  const dx = next.x - m.x
  if (Math.abs(dx) <= speed * dt) { m.x = next.x; m.route.shift(); return m.route.length === 0 }
  m.dir = dx > 0 ? 1 : -1
  m.x += m.dir * speed * dt
  m.walking = true
  return false
}

function setRoute(s: Sim, m: Mover, to: Spot, ducts: boolean) {
  const from = m.transit ? null : { floor: m.floor, x: m.x }
  if (!from) return
  m.route = route(s.level, from, to, ducts)
}

// ---------- the monster ----------

export function nearestUsable(s: Sim): string | null {
  const m = s.monster
  if (m.transit) return null
  if (m.inside) return m.inside
  let best: string | null = null, bd = REACH
  for (const t of s.traps) {
    if (t.floor !== m.floor || t.armed || t.spent) continue
    const d = Math.abs(t.x - m.x)
    if (d <= bd) { bd = d; best = t.id }
  }
  const p = s.level.piece
  if (!s.hasPiece && p.floor === m.floor && Math.abs(p.x - m.x) <= REACH && m.keys > 0) best = 'case'
  return best
}

function startUse(s: Sim, what: string, tune: Tune) {
  const m = s.monster
  if (what === 'case') {
    if (m.keys <= 0 || s.hasPiece) return
    m.busy = { what, t: 0, total: tune.openCase }
    return
  }
  const t = s.traps.find((q) => q.id === what)
  if (!t || t.armed || t.spent) return
  m.x = t.hide ? t.x : m.x
  m.busy = { what, t: t.work, total: t.prep * (t.hide ? 1 : tune.prepScale) }
  s.events.push({ type: 'prep', id: t.id })
}

function finishUse(s: Sim, what: string) {
  const m = s.monster
  if (what === 'case') {
    s.hasPiece = true; s.caseOpen = true; m.keys -= 1
    s.events.push({ type: 'piece' })
    return
  }
  const t = s.traps.find((q) => q.id === what)!
  t.armed = true; t.prepared += 1; t.work = 0
  if (t.lampId) { s.lampsOn[t.lampId] = false; s.events.push({ type: 'lamp-off', id: t.lampId }) }
  if (t.hide) m.inside = t.id
  if (!t.passive) s.queue.push(t.id)
  s.events.push({ type: 'armed', id: t.id })
}

function leave(s: Sim) {
  const m = s.monster
  if (!m.inside) return
  const t = s.traps.find((q) => q.id === m.inside)!
  if (t.armed) { t.armed = false; s.queue = s.queue.filter((id) => id !== t.id) }
  m.inside = null
  s.events.push({ type: 'leave', id: t.id })
}

function updateMonster(s: Sim, input: Input, dt: number, tune: Tune) {
  const m = s.monster
  const wantsMove = input.moveX !== 0 || input.climb !== 0 || input.target || input.act
  if (wantsMove && m.busy) {
    // a half-loosened painting stays half-loosened
    const t = s.traps.find((q) => q.id === m.busy!.what)
    if (t) t.work = m.busy.t
    m.busy = null
  }
  if (wantsMove && m.inside && !m.transit) {
    const stay = input.act === m.inside
    if (!stay) leave(s)
  }
  if (input.target && !m.transit) { setRoute(s, m, input.target, true); m.goal = null; input.target = null }
  if (input.act && !m.transit) {
    const id = input.act
    input.act = null
    const spot = id === 'case' ? s.level.piece : s.traps.find((t) => t.id === id)
    if (spot && !(m.inside === id)) {
      const side = Math.abs(spot.x - m.x) < 0.4 ? m.x : spot.x - Math.sign(spot.x - m.x || 1) * 0.5
      setRoute(s, m, { floor: spot.floor, x: id === 'case' ? side : (kindOf(spot as TrapDef).hide ? spot.x : side) }, true)
      m.goal = id
    }
  }
  if (input.interact) {
    input.interact = false
    if (!m.busy && !m.transit) {
      if (m.inside && !s.traps.find((t) => t.id === m.inside)!.armed) startUse(s, m.inside, tune)
      else if (m.inside) leave(s)
      else { const u = nearestUsable(s); if (u) startUse(s, u, tune) }
    }
  }
  if (m.busy) {
    m.busy.t += dt
    if (m.busy.t >= m.busy.total) { const what = m.busy.what; m.busy = null; finishUse(s, what) }
  } else if (input.climb !== 0 && !m.transit && !m.route.length) {
    const i = s.level.connectors.findIndex((c, i) => {
      for (const side of ['a', 'b'] as const) {
        const [near, far] = ends(c, side)
        if (near.floor === m.floor && Math.abs(near.x - m.x) < 0.8 && Math.sign(far.floor - near.floor) === Math.sign(input.climb)) { m.route = [{ via: i, from: side }]; return true }
      }
      return false
    })
    if (i < 0) m.walking = false
  } else if (input.moveX !== 0 && !m.transit) {
    m.route = []; m.goal = null
    const f = s.level.floors[m.floor]
    m.dir = input.moveX > 0 ? 1 : -1
    m.x = Math.max(f.x0 + 0.4, Math.min(f.x1 - 0.4, m.x + Math.sign(input.moveX) * Math.min(1, Math.abs(input.moveX)) * tune.sneak * dt))
    m.walking = true
  }
  if (!m.busy && (m.route.length || m.transit)) {
    const arrived = travel(s, m, tune.sneak, dt, tune)
    if (arrived && m.goal) { const g = m.goal; m.goal = null; if (g === 'case' || !s.traps.find((t) => t.id === g)?.armed) startUse(s, g, tune) }
  } else if (input.moveX === 0) m.walking = m.walking && !!m.transit

  // pick up keys, leave with the piece
  for (let i = s.keys.length - 1; i >= 0; i--) {
    const k = s.keys[i]
    if (k.floor === m.floor && !m.transit && Math.abs(k.x - m.x) < 0.7 && !m.inside) { s.keys.splice(i, 1); m.keys += 1; s.events.push({ type: 'keys' }) }
  }
  const v = s.level.vent
  if (s.hasPiece && !m.transit && m.floor === v.floor && Math.abs(m.x - v.x) < 0.9) win(s)

  m.hidden = !!m.inside || (!!m.transit && s.level.connectors[m.transit.via].kind === 'duct')
  m.inShadow = !lit(s, m.floor, m.x, tune)
}

// ---------- traps and fear ----------

function fire(s: Sim, t: Trap, tune: Tune) {
  t.armed = false; t.fired += 1; t.age = 0
  if (t.once) t.spent = true
  if (s.chain.timer > 0) s.chain.length += 1
  else { s.chain.length = 1; s.chain.count += 1 }
  s.chain.timer = tune.chainWindow
  s.chain.best = Math.max(s.chain.best, s.chain.length)
  s.events.push({ type: 'fire', id: t.id, n: s.chain.length })
  const floors = t.floors ?? [t.floor]
  const before = s.scares
  for (const g of s.guards) {
    if (g.transit || !floors.includes(g.floor) || Math.abs(g.x - t.x) > t.radius) continue
    if (g.type === 'dog') {
      if (t.dog && g.state !== 'gone') { g.state = 'distracted'; g.stateT = tune.distract; g.spot = { floor: t.floor, x: t.x }; s.events.push({ type: 'dog-toy', id: g.id }) }
      continue
    }
    if (g.state === 'flee' || g.state === 'gone') continue
    const hears = t.sense !== 'sight' && g.type !== 'headphones'
    const facing = (t.x - g.x) * g.dir >= -0.3 || Math.abs(t.x - g.x) < 1.5 || g.state === 'scared'
    const sees = t.sense !== 'sound' && facing
    if (hears || sees) scare(s, g, t, tune)
  }
  if (s.scares === before && !t.passive) s.events.push({ type: 'miss', id: t.id })
}

function scare(s: Sim, g: Guard, t: Trap, tune: Tune) {
  g.fear += t.power; g.fearT = tune.fearMemory; g.scares += 1; s.scares += 1
  g.spot = { floor: t.floor, x: t.x }
  if (Math.abs(t.x - g.x) > 0.2) g.dir = t.x > g.x ? 1 : -1
  g.route = []
  s.events.push({ type: 'scare', id: g.id, x: g.x, floor: g.floor, n: g.fear })
  if (g.fear >= g.threshold) {
    g.state = 'flee'; g.stateT = tune.fleeSpin
    s.keys.push({ floor: g.floor, x: g.x })
    s.events.push({ type: 'flee', id: g.id, x: g.x, floor: g.floor })
    const f = s.level.floors[g.floor]
    g.route = [{ floor: g.floor, x: t.x > g.x ? f.x0 - 1.5 : f.x1 + 1.5 }]
    return
  }
  g.state = 'scared'; g.stateT = tune.scaredTime
}

// One scare alone: once the fright passes he is on alert and radios his partner over.
function callPartner(s: Sim, g: Guard) {
  if (g.alerted || !g.spot) return
  g.alerted = true
  const partner = s.guards.filter((o) => o !== g && o.type !== 'dog' && o.state === 'patrol').sort((p, q) => dist(p, g) - dist(q, g))[0]
  if (!partner) return
  partner.state = 'called'; partner.spot = { ...g.spot }
  setRoute(s, partner, g.spot, false)
  s.events.push({ type: 'call', id: g.id, n: s.guards.indexOf(partner) })
}
const dist = (a: Mover, b: Mover) => Math.abs(a.floor - b.floor) * 20 + Math.abs(a.x - b.x)

function updateGuard(s: Sim, g: Guard, dt: number, tune: Tune) {
  if (g.fear > 0) { g.fearT -= dt; if (g.fearT <= 0) g.fear = 0 }
  const speed = tune.guardSpeed * g.speed * (g.alerted || g.state === 'called' || g.state === 'investigate' ? tune.alertSpeed : 1)
  g.walking = false
  switch (g.state) {
    case 'gone': return
    case 'scared':
      g.stateT -= dt
      if (g.stateT <= 0) { g.state = 'alert'; g.stateT = tune.alertLook; callPartner(s, g) }
      return
    case 'alert':
      g.stateT -= dt
      if (Math.floor(g.stateT / 1.1) !== Math.floor((g.stateT + dt) / 1.1)) g.dir = (g.dir * -1) as 1 | -1
      if (g.stateT <= 0 && g.spot) { g.state = 'investigate'; g.stateT = tune.investigate; setRoute(s, g, g.spot, false) }
      return
    case 'flee':
      if (g.stateT > 0) { g.stateT -= dt; return }
      if (travel(s, g, tune.fleeSpeed, dt, tune)) { g.state = 'gone'; s.events.push({ type: 'gone', id: g.id }) }
      return
    case 'called':
    case 'investigate':
      if (g.route.length || g.transit) { travel(s, g, speed, dt, tune); return }
      if (g.state === 'called') { g.state = 'investigate'; g.stateT = tune.investigate }
      g.stateT -= dt
      if (Math.floor(g.stateT / 1.3) !== Math.floor((g.stateT + dt) / 1.3)) g.dir = (g.dir * -1) as 1 | -1
      if (g.stateT <= 0) { g.state = 'patrol'; g.waitT = 0 }
      return
    case 'distracted':
      if (g.route.length || g.transit) { travel(s, g, speed * 2.2, dt, tune); return }
      if (g.spot && Math.abs(g.x - g.spot.x) > 0.6 && g.floor === g.spot.floor) { setRoute(s, g, { floor: g.spot.floor, x: g.spot.x - 0.6 }, false); return }
      g.stateT -= dt
      if (g.stateT <= 0) { g.state = 'patrol'; g.waitT = 0 }
      return
    case 'patrol': {
      if (g.floor !== g.home || g.transit) {
        if (!g.route.length && !g.transit) setRoute(s, g, { floor: g.home, x: g.x }, false)
        travel(s, g, speed, dt, tune)
        return
      }
      const path = s.level.guards.find((d) => d.id === g.id)!.path
      const leg = path[g.leg % path.length]
      if (g.waitT > 0) {
        const before = g.waitT
        g.waitT -= dt
        if (before > leg.wait / 2 && g.waitT <= leg.wait / 2) g.dir = (g.dir * -1) as 1 | -1 // a look back
        if (g.waitT <= 0) {
          g.leg = (g.leg + 1) % path.length
          const next = path[g.leg]
          g.dir = next.x >= g.x ? 1 : -1
        }
        return
      }
      g.route = [{ floor: g.floor, x: leg.x }]
      if (travel(s, g, speed, dt, tune)) { g.waitT = leg.wait; if (leg.wait <= 0) g.leg = (g.leg + 1) % path.length }
    }
  }
}

function look(s: Sim, tune: Tune) {
  const m = s.monster
  let by: string | null = null
  for (const g of s.guards) {
    g.sees = false
    if (m.hidden || g.transit || g.floor !== m.floor || g.state === 'gone' || g.state === 'flee' || g.state === 'scared') continue
    const dx = m.x - g.x, ax = Math.abs(dx)
    if (g.type === 'dog') { g.sees = g.state !== 'distracted' && ax <= tune.dogNose; if (g.sees) by = g.id; continue }
    const facing = dx * g.dir >= 0 || ax < 0.3
    const range = tune.view * (g.alerted ? tune.alertView : 1)
    g.sees = (facing && ax <= range && !m.inShadow) || (facing && ax <= tune.closeView) || ax < 0.5
    if (g.sees) by = g.id
  }
  if (by && !s.caught) { s.caught = { by, t: 0 }; s.seen += 1; s.events.push({ type: 'seen', id: by }) }
}

function win(s: Sim) {
  if (s.won) return
  s.won = true
  const humans = s.guards.filter((g) => g.type !== 'dog')
  const allFled = humans.every((g) => g.state === 'gone' || g.state === 'flee')
  s.stars = [s.seen === 0, allFled, allFled && s.chain.count === 1]
  s.events.push({ type: 'won' })
}

// ---------- one step ----------

export function step(s: Sim, input: Input, tune: Tune, dt = STEP) {
  s.events.length = 0
  if (s.won) return
  if (s.caught) { s.caught.t += dt; return }
  s.time += dt; s.roomTime += dt
  if (input.trigger) {
    input.trigger = false
    const id = s.queue.shift()
    if (id) {
      const t = s.traps.find((q) => q.id === id)!
      if (s.monster.inside === id) { /* the monster stays inside the prop it just moved */ }
      fire(s, t, tune)
    } else s.events.push({ type: 'empty' })
  }
  updateMonster(s, input, dt, tune)
  for (const g of s.guards) updateGuard(s, g, dt, tune)
  for (const t of s.traps) {
    t.age += dt
    if (t.passive && t.armed) {
      const g = s.guards.find((g) => g.type !== 'dog' && g.floor === t.floor && !g.transit && Math.abs(g.x - t.x) < t.radius && (g.state === 'patrol' || g.state === 'investigate' || g.state === 'called' || g.state === 'alert'))
      if (g) fire(s, t, tune)
    }
  }
  if (s.chain.timer > 0) { s.chain.timer -= dt; if (s.chain.timer <= 0) { s.chain.timer = 0; s.chain.length = 0; s.events.push({ type: 'chain-end' }) } }
  look(s, tune)
  const m = s.monster
  if (!Number.isFinite(m.x) || !Number.isFinite(m.y) || s.guards.some((g) => !Number.isFinite(g.x))) s.errors += 1
}

// One step, and the room starts again once the lights have been on long enough.
export function tick(s: Sim, input: Input, tune: Tune): Sim {
  step(s, input, tune)
  if (s.caught && s.caught.t >= tune.caughtTime) return create(s.room, { seen: s.seen, roomTime: s.roomTime })
  return s
}

export function phase(s: Sim): 'prepare' | 'scare' | 'escape' {
  return s.hasPiece ? 'escape' : s.chain.count > 0 ? 'scare' : 'prepare'
}

// What the tests read: plain numbers and booleans, as GAME.md lists them.
export function view(s: Sim) {
  const m = s.monster
  return {
    room: s.room,
    roomId: s.level.id,
    phase: phase(s),
    time: Number(s.time.toFixed(2)),
    roomTime: Number(s.roomTime.toFixed(2)),
    monster: { x: Number(m.x.toFixed(2)), y: Number(m.y.toFixed(2)), floor: m.floor, inShadow: m.inShadow, hidden: m.hidden, inside: m.inside, busy: m.busy ? m.busy.what : null, keys: m.keys, moving: !!(m.route.length || m.transit) },
    traps: s.traps.map((t) => ({ id: t.id, kind: t.kind, floor: t.floor, x: t.x, armed: t.armed, fired: t.fired, spent: t.spent, passive: !!t.passive, hide: !!t.hide, radius: t.radius, sense: t.sense, power: t.power, floors: t.floors ?? [t.floor], dog: !!t.dog, work: Number(t.work.toFixed(2)) })),
    guards: s.guards.map((g) => ({ id: g.id, type: g.type, floor: g.floor, x: Number(g.x.toFixed(2)), dir: g.dir, fear: g.fear, threshold: g.threshold, state: g.state, sees: g.sees, alerted: g.alerted, transit: !!g.transit })),
    queue: [...s.queue],
    chain: { length: s.chain.length, timer: Number(s.chain.timer.toFixed(2)), count: s.chain.count, best: s.chain.best },
    chainLength: s.chain.length,
    keys: s.keys.length,
    hasPiece: s.hasPiece,
    seen: s.seen,
    caught: !!s.caught,
    stars: [...s.stars],
    won: s.won,
    errors: s.errors,
    lit: !m.inShadow,
    usable: nearestUsable(s),
    keySpots: s.keys.map((k) => ({ ...k })),
    frame: Math.round(s.time * 60),
    vent: s.level.vent,
  }
}
export type View = ReturnType<typeof view>
