// The scripted player. It sees the whole World (like a player who has learned the rounds) and acts only
// through the same Input a player has. Before every move it copies the World and plays it forward to check
// that nobody will notice it: that is its "reading the guards".
import { step, newInput, findPath, centre, solid, lineOfSight, STEP, GAME_OF, cost, type World, type Input, type Piece, type Spell } from './sim.ts'
import { DOCK } from './levels.ts'
import { tune } from './tuning.ts'

type Op = { walk: [number, number] } | { face: [number, number] } | { hold: number } | { hex: true } | { use: true } | { wait: number }
const DANGER = 0.3 // fixed: a forecast fails if any guard's notice passes this
const LIGHT_COST = 6 // fixed: how far out of its way the scripted player walks to stay out of a pool of light
// the tiles in a pool of light cost extra to walk through
const shade = (w: World) => (tx: number, tz: number) => {
  const x = tx * 2 + 1, z = tz * 2 + 1
  return !w.lightsOut && w.lights.some((l) => l.on && Math.hypot(l.x - x, l.z - z) < tune.poolRadius) ? LIGHT_COST : 0
}

class Exec {
  ops: Op[]; i = 0; path: [number, number][] = []; t = 0; started = false; castT = 0
  constructor(ops: Op[]) { this.ops = ops }
  get done() { return this.i >= this.ops.length }
  drive(w: World, inp: Input) {
    inp.mx = 0; inp.mz = 0; inp.run = false; inp.useHeld = false
    if (w.cast) { solveCast(w, inp, this); return }
    const op = this.ops[this.i]; if (!op) return
    const p = w.player
    if ('walk' in op) {
      if (!this.started) { this.path = findPath(p.x, p.z, op.walk[0], op.walk[1], shade(w)); this.started = true }
      while (this.path.length && Math.hypot(this.path[0][0] - p.x, this.path[0][1] - p.z) < 0.12) this.path.shift()
      if (!this.path.length) return this.next()
      const [tx, tz] = this.path[0]
      inp.yaw = Math.atan2(-(tx - p.x), -(tz - p.z)); inp.mz = 1
    } else if ('face' in op) { inp.yaw = Math.atan2(-(op.face[0] - p.x), -(op.face[1] - p.z)); this.next() }
    else if ('hold' in op) { inp.useHeld = true; this.t += STEP; if (this.t >= op.hold || p.carrying) this.next() }
    else if ('hex' in op) { if (!this.started) { inp.hex = true; this.started = true } else if (!w.cast) this.next() }
    else if ('use' in op) { inp.use = true; this.next() }
    else if ('wait' in op) { this.t += STEP; if (this.t >= op.wait) this.next() }
  }
  next() { this.i++; this.started = false; this.t = 0; this.path = [] }
}

// a player who knows the minigames: a rune point every 0.2 s, a key every 0.25 s, every beat on time
function solveCast(w: World, inp: Input, ex: Exec) {
  const c = w.cast!
  ex.castT += STEP
  if (c.game === 'rune') { if (ex.castT >= 0.2) { inp.castPoint = c.seq[c.idx]; ex.castT = 0 } }
  else if (c.game === 'combo') { if (ex.castT >= 0.25) { inp.castKey = c.seq[c.idx]; ex.castT = 0 } }
  else { const i = c.beats.findIndex((b, k) => !c.hit[k] && Math.abs(b - c.t) < STEP * 0.75); if (i >= 0) inp.castHit = true }
}

const castSeconds = (s: Spell) => GAME_OF[s] === 'rune' ? tune.runePoints * 0.2 + 0.3 : GAME_OF[s] === 'combo' ? tune.comboKeys * 0.25 + 0.3 : tune.beats * tune.beat + 1.5

// play a copy of the world forward with a plan; fail if anyone notices
export function forecast(w: World, ops: Op[], seconds: number, tail = 0) { return forecastWith(structuredClone(w), new Exec(ops), seconds, tail) }
function forecastWith(c: World, ex: Exec, seconds: number, tail = 0) {
  const w = c, ip = newInput()
  ip.yaw = w.player.yaw
  const n = (seconds + tail) / STEP
  for (let k = 0; k < n; k++) {
    if (ex.done && k * STEP > seconds) { /* stand still for the tail */ }
    ex.drive(c, ip); step(c, ip)
    if (c.phase === 'caught' || c.guards.some((g) => g.notice > DANGER || g.state === 'chase')) return { ok: false, t: k * STEP, w: c }
    if (c.phase === 'won') return { ok: true, t: k * STEP, w: c }
    if (ex.done && k * STEP > seconds + tail) break
  }
  return { ok: ex.done, t: n * STEP, w: c }
}
const travel = (w: World, x: number, z: number) => { const p = findPath(w.player.x, w.player.z, x, z, shade(w)); let d = 0, px = w.player.x, pz = w.player.z; for (const [a, b] of p) { d += Math.hypot(a - px, b - pz); px = a; pz = b } return p.length || Math.hypot(x - w.player.x, z - w.player.z) < 0.2 ? d : Infinity }
const free = (x: number, z: number) => !solid(Math.floor(x / 2), Math.floor(z / 2)) && !solid(Math.floor((x + 0.4) / 2), Math.floor(z / 2)) && !solid(Math.floor((x - 0.4) / 2), Math.floor(z / 2)) && !solid(Math.floor(x / 2), Math.floor((z + 0.4) / 2)) && !solid(Math.floor(x / 2), Math.floor((z - 0.4) / 2))
// where to stand to reach a piece
export function spotFor(pc: Piece): [number, number] | null {
  if (pc.side === 'floor') {
    for (const [dx, dz] of [[0, 1.6], [0, -1.6], [1.6, 0], [-1.6, 0], [1.3, 1.3], [-1.3, 1.3], [1.3, -1.3], [-1.3, -1.3]]) { const l = Math.hypot(dx, dz), ex = pc.wx + dx / l * 0.95, ez = pc.wz + dz / l * 0.95; if (free(pc.wx + dx, pc.wz + dz) && lineOfSight(pc.wx + dx, pc.wz + dz, ex, ez)) return [pc.wx + dx, pc.wz + dz] } // the statue stands on a solid plinth: look at its edge
    return null
  }
  for (const d of [1.5, 2.0, 1.1, 2.5]) { const x = pc.wx + pc.nx * d, z = pc.wz + pc.nz * d; if (free(x, z)) return [x, z] }
  return null
}

export class Bot {
  ex: Exec | null = null; why = ''; checkT = 0; scareCache = new Map<string, { at: number; score: number }>(); log: string[] = []
  drive(w: World, inp: Input) {
    if (w.phase !== 'play') { inp.mx = 0; inp.mz = 0; return }
    if (w.cast) { (this.ex ?? new Exec([])).drive(w, inp); return }
    this.checkT -= STEP
    // check the running plan every half second; replan when it ends or turns unsafe
    if (!this.ex || this.ex.done || (this.checkT <= 0 && !this.stillSafe(w))) this.plan(w)
    if (this.checkT <= 0) this.checkT = 0.5
    this.ex!.drive(w, inp)
  }
  stillSafe(w: World) {
    if (this.why.endsWith('cloak')) return true
    const rest = this.ex!.ops.slice(this.ex!.i)
    return forecast(w, rest, this.secondsOf(w, rest), 1.5).ok
  }
  secondsOf(w: World, ops: Op[]) {
    let s = 0, x = w.player.x, z = w.player.z
    for (const op of ops) {
      if ('walk' in op) { s += travel({ ...w, player: { ...w.player, x, z } } as World, op.walk[0], op.walk[1]) / (w.player.carrying ? tune.carry : tune.walk) + 0.3;[x, z] = op.walk }
      else if ('hold' in op) s += op.hold
      else if ('wait' in op) s += op.wait
      else if ('hex' in op) s += castSeconds(w.known[w.spell])
    }
    return s + 0.2
  }
  set(ops: Op[], why: string, w: World) { this.ex = new Exec(ops); this.why = why; this.log.push(`${w.time.toFixed(0)}s ${why}`); if (this.log.length > 60) this.log.shift() }
  try(w: World, ops: Op[], why: string, tail = 2) {
    const f = forecast(w, ops, this.secondsOf(w, ops), tail)
    if (f.ok) { this.set(ops, why, w); return true }
    return false
  }

  plan(w: World) {
    const p = w.player
    // 1. carrying: out through the dock
    if (p.carrying) {
      const [dx, dz] = centre(...DOCK)
      if (this.try(w, [{ walk: [dx - 0.8, dz] }], 'carry out', 0)) return
      if (this.stage(w, dx - 0.8, dz, 'carry part of the way')) return
      if (this.hexSomething(w)) return
      return this.waitSafe(w)
    }
    // 2. a target we can lift now without being seen
    const targets = w.pieces.filter((x) => x.target && !x.stolen).map((pc) => ({ pc, spot: spotFor(pc) })).filter((x) => x.spot).sort((a, b) => travel(w, ...a.spot!) - travel(w, ...b.spot!))
    for (const { pc, spot } of targets) {
      const left = Math.max(0, tune.liftTime - pc.lift) + 0.2
      if (this.try(w, [{ walk: spot! }, { face: [pc.wx, pc.wz] }, { hold: left }], 'lift ' + pc.id, 3)) return
    }
    // 2b. no safe way to a target yet: get closer, one shadow at a time
    if (targets.length && w.guards.some((g) => g.state === 'away') && this.stage(w, ...targets[0].spot!, 'creep towards ' + targets[0].pc.id)) return
    // 3. the cat is waiting: listen
    if (w.cat.state === 'wait' && w.dread >= tune.catCost && Math.hypot(w.cat.x - p.x, w.cat.z - p.z) < 1.8) { this.set([{ face: [w.cat.x, w.cat.z] }, { use: true }], 'listen to the cat', w); return }
    // 4. a spellbook
    for (const b of w.books.filter((b) => !b.taken).sort((a, c) => travel(w, a.x, a.z) - travel(w, c.x, c.z)).slice(0, 2)) {
      const ok = this.try(w, [{ walk: [b.x + 0.6, b.z] }, { use: true }], 'take a spellbook')
      if (ok) return
    }
    // 5. the best hex we can afford and cast safely
    if (this.hexSomething(w)) return
    this.waitSafe(w)
  }
  hexSomething(w: World) {
    const options: { pc: Piece; spell: number; score: number; spot: [number, number] }[] = []
    for (const pc of w.pieces) {
      if (pc.hex || pc.stolen) continue
      const spot = spotFor(pc); if (!spot) continue
      for (let si = 0; si < w.known.length; si++) {
        const s = w.known[si]; if (w.dread < cost(s)) continue
        const score = this.scareScore(w, pc, s); if (score <= 0) continue
        options.push({ pc, spell: si, score: score - travel(w, ...spot) * 0.02, spot })
      }
    }
    options.sort((a, b) => b.score - a.score)
    for (const o of options.slice(0, 12)) {
      const ops: Op[] = [{ walk: o.spot }, { face: [o.pc.wx, o.pc.wz] }, { hex: true }]
      if (this.tryHex(w, ops, o.spell, `hex ${o.pc.id} with ${w.known[o.spell]}`)) return true
    }
    return false
  }
  tryHex(w: World, ops: Op[], spell: number, why: string) {
    // first plainly; then wearing the cloak from the moment the cast starts
    for (const cloak of [false, true]) {
      if (cloak && (w.player.cloakCharges <= 0 || w.dread < cost(w.known[spell]) + 4)) continue
      // the cloak goes on for the last few metres of the walk, so the light at the piece does not give her away
      const spot = (ops[0] as { walk: [number, number] }).walk
      const wrap = (ex: Exec) => { const orig = ex.drive.bind(ex); ex.drive = (ww: World, inp: Input) => { if (ww.spell !== spell) inp.spell = spell; if (cloak && ex.i === 0 && ww.player.cloakT <= 0 && !ww.cast && Math.hypot(ww.player.x - spot[0], ww.player.z - spot[1]) < 4) inp.cloak = true; orig(ww, inp) }; return ex }
      const c = structuredClone(w)
      const f = forecastWith(c, wrap(new Exec(ops)), this.secondsOf(c, ops) + castSeconds(c.known[spell]), 1.5)
      if (!f.ok) continue
      this.set(ops, why + (cloak ? ' under the cloak' : ''), w); wrap(this.ex!)
      return true
    }
    return false
  }
  // how many guards would a hex on this piece frighten in the next 45 s (witch out of the way)?
  scareScore(w: World, pc: Piece, s: Spell) {
    const key = pc.id + s, hit = this.scareCache.get(key)
    if (hit && w.time - hit.at < 3) return hit.score
    const c = structuredClone(w); c.player.hidden = 0; c.player.cloakT = 0
    c.pieces.find((x) => x.id === pc.id)!.hex = s
    // the guards that matter are the ones near a target
    const ip = newInput(); let score = 0, first = -1
    for (let k = 0; k < 45 / STEP; k++) {
      step(c, ip)
      const scared = c.guards.filter((g) => g.state === 'flee').length
      if (scared && first < 0) first = k * STEP
      if (c.stats.scares > w.stats.scares) { score = 1 + 0.5 * (45 - first) / 45; break }
    }
    this.scareCache.set(key, { at: w.time, score })
    return score
  }
  // walk part of the way to a goal and wait there, if that part is safe: the farthest such point wins
  stage(w: World, x: number, z: number, why: string) {
    const path = findPath(w.player.x, w.player.z, x, z, shade(w))
    if (path.length === 0) return false
    const pts: [number, number][] = []
    let px = w.player.x, pz = w.player.z
    for (const [a, b] of path) { const d = Math.hypot(a - px, b - pz), n = Math.ceil(d / 2.5); for (let i = 1; i <= n; i++) pts.push([px + (a - px) * i / n, pz + (b - pz) * i / n]); px = a; pz = b }
    for (let i = pts.length - 2; i >= 1; i--) {
      if (this.try(w, [{ walk: pts[i] }, { wait: 2.5 }], why, 1)) return true
    }
    return false
  }
  waitSafe(w: World) {
    const p = w.player
    if (forecast(w, [{ wait: 2 }], 2, 1.5).ok) return this.set([{ wait: 1 }], 'wait', w)
    // somewhere dark nearby
    const spots: [number, number][] = []
    for (let dx = -5; dx <= 5; dx++) for (let dz = -5; dz <= 5; dz++) {
      const tx = Math.floor(p.x / 2) + dx, tz = Math.floor(p.z / 2) + dz
      if (solid(tx, tz)) continue
      const [x, z] = centre(tx, tz)
      if (w.lights.some((l) => l.on && !w.lightsOut && Math.hypot(l.x - x, l.z - z) < tune.poolRadius + 0.5)) continue
      spots.push([x, z])
    }
    for (const h of w.hides) spots.push(h)
    spots.sort((a, b) => travel(w, ...a) - travel(w, ...b))
    // the safe ones first; if none is safe, the one where they would find her latest
    let best: { ops: Op[]; t: number; why: string } | null = null
    for (const s of spots.slice(0, 24)) {
      const isHide = w.hides.some(([x, z]) => x === s[0] && z === s[1])
      const ops: Op[] = isHide && !p.carrying ? [{ walk: s }, { use: true }, { wait: 3 }, { use: true }] : [{ walk: s }, { wait: 1.5 }]
      const f = forecast(w, ops, this.secondsOf(w, ops), 2)
      if (f.ok) return this.set(ops, isHide ? 'hide' : 'step into the dark', w)
      if (!best || f.t > best.t) best = { ops, t: f.t, why: 'least bad: ' + (isHide ? 'hide' : 'dark') }
    }
    if (p.cloakCharges > 0 && w.dread > 10) {
      const run: Op[] = [{ wait: 0.2 }]
      this.set(run, 'cloak', w); const ex = this.ex!, orig = ex.drive.bind(ex); ex.drive = (ww, inp) => { if (ww.player.cloakT <= 0) inp.cloak = true; orig(ww, inp) }
      return
    }
    if (best && best.t > 1 && w.guards.some((g) => g.state === 'chase' || g.notice > DANGER)) return this.set(best.ops.slice(0, 1), best.why, w)
    this.set([{ wait: 0.5 }], 'nowhere safe', w)
  }
}
