// A throw is played in secret first, with real physics, and recorded. Only then does each die learn which face is where, so it
// ends on the face the rules chose and nobody sees a hand helping it. Everything inside is measured in dice: 1 is one die wide.
import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { AXIS, rng, type Lie } from '../sim/dice.ts'
import { quatFor } from './dice.ts'

export type Hit = { t: number; i: number; force: number; on: 'table' | 'die' }
export type Plan = { hits: Hit[]; pose(i: number, t: number, p: THREE.Vector3, q: THREE.Quaternion): void; tries: number }
export type ThrowOptions = {
  lies: Lie[]; heavy: boolean[]; from: [number, number, number]; box: { x: number; z0: number; z1: number }; size: number; seconds: number; seed: number
  keep?: [number, number][] // x, z of the dice that stay on the table: the others go round them or bounce off
  tries?: number // 0 goes straight to the drawn throw. For tests
}

const DT = 1 / 120 // fixed: the step the rest was adjusted with
const G = 48 // fixed: dice this big would fall slower; they have to feel small and dense
const ROUND = 0.12 // fixed: the radius of the worn edge the dice rock on
const SKIN = 0.018 // fixed: dice are played this much bigger than drawn, so two that touch never cut into each other
const STEPS = 216 // fixed: a throw still moving after this is thrown away
const ENOUGH = 240 // fixed: steps played, over all the seeds, after which any throw that ends well will do. Counted in steps and not in ms: the same seed gives the same throw on every machine
const BUDGET = 500 // fixed: steps played before drawing the throw by hand. About 25 ms on a laptop
const UP = new THREE.Vector3(0, 1, 0)

let ready: Promise<void> | null = null
export const initPhysics = () => (ready ??= RAPIER.init())

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
/** How far the lowest point of a turned die is below its centre. */
const drop = (q: { x: number; y: number; z: number; w: number }) => ROUND + (0.5 - ROUND) * (Math.abs(2 * (q.x * q.y + q.w * q.z)) + Math.abs(1 - 2 * (q.x * q.x + q.z * q.z)) + Math.abs(2 * (q.y * q.z - q.w * q.x)))
const smooth = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }

// ---------- things lying flat on the table ----------
type Flat = { x: number; z: number; yaw: number; hx: number; hz: number }
/** The gap between two rectangles on the table. Negative: they overlap. */
export function gap(a: Flat, b: Flat): number {
  let best = -Infinity
  for (const yaw of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) {
    const ux = Math.cos(yaw), uz = -Math.sin(yaw)
    const reach = (r: Flat) => r.hx * Math.abs(Math.cos(r.yaw) * ux - Math.sin(r.yaw) * uz) + r.hz * Math.abs(Math.sin(r.yaw) * ux + Math.cos(r.yaw) * uz)
    best = Math.max(best, Math.abs((a.x - b.x) * ux + (a.z - b.z) * uz) - reach(a) - reach(b))
  }
  return best
}
const square = (x: number, z: number, yaw: number, h = 0.5): Flat => ({ x, z, yaw, hx: h, hz: h })
/** The room between a die and the sides of the box. */
const room = (d: Flat, box: ThrowOptions['box']) => { const r = d.hx * (Math.abs(Math.cos(d.yaw)) + Math.abs(Math.sin(d.yaw))); return Math.min(box.x - Math.abs(d.x) - r, d.z - r - box.z0, box.z1 - d.z - r) }

const v = new THREE.Vector3(), w = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion()
/** Which side of a turned cube is up, how far it leans, and how it is turned on the table (-45 to 45 degrees). */
function reading(q: THREE.Quaternion) {
  let up = -1, axis = 0, side = 1
  for (let k = 0; k < 3; k++) { v.set(+(k === 0), +(k === 1), +(k === 2)).applyQuaternion(q); if (Math.abs(v.y) > up) { up = Math.abs(v.y); axis = k; side = Math.sign(v.y) } }
  const k = (axis + 1) % 3; v.set(+(k === 0), +(k === 1), +(k === 2)).applyQuaternion(q)
  let yaw = Math.atan2(-v.z, v.x); yaw -= Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2)
  return { lean: Math.acos(Math.min(1, up)), axis, side, yaw }
}
/** The same turn, laid perfectly flat. */
function flatten(q: THREE.Quaternion, out: THREE.Quaternion) {
  const { axis, side } = reading(q); v.set(+(axis === 0), +(axis === 1), +(axis === 2)).multiplyScalar(side).applyQuaternion(q)
  return out.setFromUnitVectors(v, UP).multiply(q)
}

// ---------- the end of a throw: rocking from edge to edge, or a lead die going over ----------
type Arc = { t: number; w: number; sign: number }
type Tail = { at: number; d: [number, number]; pull: number; long: Arc[]; cross: Arc[]; over: number; end: number }
/** A block that falls flat goes on over its other edge, lower each time. The physics engine swallows this, so it is worked out here. */
function rocking(speed: number, pull: number, sign: number, keep: number): Arc[] {
  const out: Arc[] = []; let t = 0
  for (let s = speed; (s * s) / (2 * pull) > 0.006; s *= keep) { out.push({ t, w: s, sign }); t += (2 * s) / pull; sign = -sign }
  return out
}
const last = (arcs: Arc[], pull: number) => (arcs.length ? arcs[arcs.length - 1].t + (2 * arcs[arcs.length - 1].w) / pull : 0)
const angle = (arcs: Arc[], pull: number, t: number) => { for (const a of arcs) { const s = t - a.t; if (s >= 0 && s < (2 * a.w) / pull) return a.sign * (a.w * s - (pull * s * s) / 2) } return 0 }
/** Lead: it climbs onto its edge, hangs there, and drops over. Angle against time, both from 0 to 1. */
const OVER = (() => {
  const top = 0.72, out = [0]; let a = 0, s = Math.sqrt(2 * (1 - Math.cos(top)) * 1.07)
  while (a < Math.PI / 2) { s += Math.sin(a - top) * 0.01; a += s * 0.01; out.push(Math.min(1, a / (Math.PI / 2))) }
  return out
})()
const over = (k: number) => { const x = clamp(k, 0, 1) * (OVER.length - 1), i = Math.min(OVER.length - 2, Math.floor(x)); return (OVER[i] + (OVER[i + 1] - OVER[i]) * (x - i)) * (Math.PI / 2) }
/** Rolls a flat die over its rounded edge towards (dx, dz), without slipping or sinking. */
function roll(p: THREE.Vector3, q: THREE.Quaternion, dx: number, dz: number, a: number) {
  if (!a) return
  if (a < 0) { a = -a; dx = -dx; dz = -dz }
  const arm = 0.5 - ROUND, cx = p.x + dx * arm, cz = p.z + dz * arm
  qc.setFromAxisAngle(v.set(dz, 0, -dx), a)
  w.set(p.x - cx, p.y - ROUND, p.z - cz).applyQuaternion(qc)
  p.set(cx + dx * ROUND * a + w.x, ROUND + w.y, cz + dz * ROUND * a + w.z); q.premultiply(qc)
}
const STRIDE = 2 * (0.5 - ROUND) + (ROUND * Math.PI) / 2 // fixed: how far a die gets by going over once

// ---------- the recording ----------
type Tape = { n: number; steps: number; done: boolean; P: Float32Array; Q: Float32Array; hits: { step: number; i: number; force: number; on: 'table' | 'die' }[] }
const tape = (n: number): Tape => ({ n, steps: 0, done: false, P: new Float32Array(n * (STEPS + 1) * 3), Q: new Float32Array(n * (STEPS + 1) * 4), hits: [] })
function read(m: Tape, i: number, at: number, p: THREE.Vector3, q: THREE.Quaternion) {
  const s = clamp(at, 0, m.steps), a = Math.min(Math.floor(s), Math.max(0, m.steps - 1)), b = Math.min(a + 1, m.steps), k = s - a, x = (a * m.n + i) * 3, y = (b * m.n + i) * 3
  p.set(m.P[x] + (m.P[y] - m.P[x]) * k, m.P[x + 1] + (m.P[y + 1] - m.P[x + 1]) * k, m.P[x + 2] + (m.P[y + 2] - m.P[x + 2]) * k)
  q.fromArray(m.Q, (a * m.n + i) * 4).slerp(qb.fromArray(m.Q, (b * m.n + i) * 4), k)
}

const TABLE = 1, DIE = 2, WALL = [4, 8, 16, 32] // fixed: one bit each, for who meets whom
const groups = (is: number, meets: number) => ((is << 16) | meets) >>> 0
type Setting = { n: number; heavy: boolean[]; from: number[]; box: ThrowOptions['box']; keep: [number, number][] }

function simulate(o: Setting, rnd: () => number): Tape {
  const world = new RAPIER.World({ x: 0, y: -G, z: 0 }), events = new RAPIER.EventQueue(true), m = tape(o.n), { box } = o
  world.timestep = DT; world.integrationParameters.contact_natural_frequency = 60; world.integrationParameters.numSolverIterations = 2
  const fixed = (hx: number, hy: number, hz: number, x: number, y: number, z: number, group: number) =>
    world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRestitution(0.3).setFriction(0.8).setCollisionGroups(groups(group, DIE)))
  fixed(40, 1, 40, 0, -1, 0, TABLE)
  const mid = (box.z0 + box.z1) / 2, IN = 0.03, roof = [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [x * 0.52, 0, z * 0.52, x * 0.52, 0.98, z * 0.52])).concat([0, 1.4, 0])
  fixed(1, 30, 40, -box.x - 1 + IN, 0, mid, WALL[0]); fixed(1, 30, 40, box.x + 1 - IN, 0, mid, WALL[1]); fixed(40, 30, 1, 0, 0, box.z0 - 1 + IN, WALL[2]); fixed(40, 30, 1, 0, 0, box.z1 + 1 - IN, WALL[3])
  // Dice that stay have a slippery little roof nobody sees, so that nothing comes to rest on top of them.
  for (const [x, z] of o.keep) world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(roof))!.setTranslation(x, 0, z).setRestitution(0.3).setFriction(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setCollisionGroups(groups(TABLE, DIE)))
  // The hand opens: the dice leave together, near each other, towards one spot, each with its own spin.
  const tx = (rnd() - 0.5) * box.x * 0.9, tz = mid + (rnd() - 0.5) * (box.z1 - box.z0) * 0.3, [fx, fy, fz] = o.from
  const fall = (o.keep.length ? 0.33 : 0.25) + rnd() * 0.06, dx = tx - fx, dz = tz - fz, far = Math.hypot(dx, dz) || 1, ux = dx / far, uz = dz / far, speed = clamp(far / fall, 6, 19), lift = (G * fall) / 2 - (Math.max(1, fy) - 0.6) / fall // to come down on that spot
  const bodies = Array.from({ length: o.n }, (_, i) => {
    const row = Math.floor(i / 2), side = o.n === 1 ? 0 : (i % 2 ? 0.66 : -0.66) * (o.n % 2 && i === o.n - 1 ? 0 : 1)
    const q = qa.setFromEuler(new THREE.Euler(rnd() * 7, rnd() * 7, rnd() * 7)), spin = 9 + rnd() * 13, own = 0.85 + rnd() * 0.3
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(fx - uz * side - ux * row * 0.5, Math.max(1, fy) + row * 1.2 + rnd() * 0.15, fz + ux * side - uz * row * 0.5).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      .setLinvel(ux * speed * own - uz * (side * 2.5 + (rnd() - 0.5) * 3), lift + (rnd() - 0.5) * 2, uz * speed * own + ux * (side * 2.5 + (rnd() - 0.5) * 3))
      .setAngvel({ x: uz * spin + (rnd() - 0.5) * 12, y: (rnd() - 0.5) * 12, z: -ux * spin + (rnd() - 0.5) * 12 })
      .setLinearDamping(0.15).setAngularDamping(o.heavy[i] ? 1.6 : 0.3).setCanSleep(false))
    const c = RAPIER.ColliderDesc.roundCuboid(0.5 - ROUND, 0.5 - ROUND, 0.5 - ROUND, ROUND + SKIN).setFriction(0.22).setRestitution(o.heavy[i] ? 0.02 : 0.34)
      .setCollisionGroups(groups(DIE, TABLE | DIE)).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
    // Lead is off centre: it limps while it rolls.
    if (o.heavy[i]) c.setMassProperties(2.6, { x: 0, y: 0.14, z: 0 }, { x: 0.36, y: 0.36, z: 0.36 }, { x: 0, y: 0, z: 0, w: 1 }); else c.setDensity(1)
    return { body, col: world.createCollider(c, body), walls: 0, quiet: 0, heard: -99, v: body.linvel() }
  })
  const byHandle = new Map(bodies.map((b, i) => [b.col.handle, i]))
  const note = () => bodies.forEach(({ body }, i) => { const p = body.translation(), q = body.rotation(), k = m.steps * o.n + i; m.P.set([p.x, Math.max(p.y - SKIN, drop(q)), p.z], k * 3); m.Q.set([q.x, q.y, q.z, q.w], k * 4) })
  note()
  let still = 0, lost = false
  while (m.steps < STEPS && still < 5 && !lost) {
    world.step(events); m.steps++; note()
    const met = new Set<number>()
    events.drainCollisionEvents((a, b, on) => { const i = byHandle.get(a), j = byHandle.get(b); if (on && i !== undefined && j !== undefined) { met.add(i); met.add(j) } })
    let calm = true, told = false
    bodies.forEach((b, i) => {
      const p = b.body.translation(), s = b.body.linvel(), t = b.body.angvel(), jolt = Math.hypot(s.x - b.v.x, s.y - b.v.y + G * DT, s.z - b.v.z)
      b.v = s
      const die = met.has(i) && !told
      if (jolt > 1.1 && m.steps - b.heard > 5 && (die || (!met.has(i) && p.y < 0.95))) { b.heard = m.steps; if (die) told = true; m.hits.push({ step: m.steps, i, force: clamp(jolt / 20, 0.05, 1), on: die ? 'die' : 'table' }) }
      // On top of another die: slide off it, as if the bone were slipperier than it is.
      if (p.y > 0.64 && p.y < 1.7 && Math.abs(s.y) < 2 && m.steps > 45 && m.steps < 170) {
        const under = [...bodies.filter((_, j) => j !== i).map((x) => x.body.translation()), ...o.keep.map(([x, z]) => ({ x, y: 0.5, z }))].filter((c) => c.y < p.y - 0.2)
        if (under.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 1.4)) {
          let gx = 0, gz = 0, d = 99
          for (let x = 0.62 - box.x; x < box.x - 0.6; x += 0.35) for (let z = box.z0 + 0.62; z < box.z1 - 0.6; z += 0.35) { const k = Math.hypot(x - p.x, z - p.z); if (k < d && under.every((c) => Math.hypot(c.x - x, c.z - z) > 1.25)) { d = k; gx = x; gz = z } }
          if (d < 99) { const k = 0.45 / (d || 1); b.v = { x: s.x + (gx - p.x) * k, y: s.y, z: s.z + (gz - p.z) * k }; b.body.setLinvel(b.v, true); calm = false }
        }
      }
      if (Math.hypot(s.x, s.y, s.z) > 0.25 || Math.hypot(t.x, t.y, t.z) > 0.5) calm = false
      // A side of the box only exists for a die that is already in: the hand is outside it.
      if (b.walls !== 60) {
        const e = b.body.rotation(), rx = ROUND + (0.5 - ROUND) * (Math.abs(1 - 2 * (e.y * e.y + e.z * e.z)) + Math.abs(2 * (e.x * e.y - e.w * e.z)) + Math.abs(2 * (e.x * e.z + e.w * e.y))), rz = ROUND + (0.5 - ROUND) * (Math.abs(2 * (e.x * e.z - e.w * e.y)) + Math.abs(2 * (e.y * e.z + e.w * e.x)) + Math.abs(1 - 2 * (e.x * e.x + e.y * e.y)))
        const now = (p.x > rx - box.x ? 4 : 0) | (p.x < box.x - rx ? 8 : 0) | (p.z > box.z0 + rz ? 16 : 0) | (p.z < box.z1 - rz ? 32 : 0), all = b.walls | now
        if (all !== b.walls) { b.walls = all; b.col.setCollisionGroups(groups(DIE, TABLE | DIE | all)) }
        if (all !== 60) {
          calm = false; if (m.steps > 110) lost = true
          // Fell short: the table leans a little its way.
          if (m.steps > 30) { b.v = { x: s.x + (all & 4 ? 0 : 0.35) - (all & 8 ? 0 : 0.35), y: s.y, z: s.z + (all & 16 ? 0 : 0.35) - (all & 32 ? 0 : 0.35) }; b.body.setLinvel(b.v, true) }
        }
      }
    })
    still = calm ? still + 1 : 0
  }
  events.free(); world.free()
  m.done = still >= 5; return m
}

/** When nothing thrown ends well: each die hops to a free place of its own, drawn by hand. Always works. */
function drawn(o: Setting, rnd: () => number, seconds: number): Tape {
  const m = tape(o.n), { box } = o, all: [number, number][] = [], far = (a: number[], b: number[]) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))
  for (let x = 0.56 - box.x; x <= box.x - 0.56; x += 0.1) for (let z = box.z0 + 0.56; z <= box.z1 - 0.56; z += 0.1) if (o.keep.every((k) => far(k, [x, z]) > 1.12)) all.push([x, z])
  // Places picked blindly until all fit. If they never do (a full table), the best try goes: a throw may look tight, it may never stop the game.
  let free: [number, number][] = []
  for (let go = 0; go < 60 && free.length < o.n; go++) { const got: [number, number][] = []; for (let k = 0; k < 80 && got.length < o.n && all.length; k++) { const c = all[Math.floor(rnd() * all.length)]; if (got.every((g) => far(g, c) > 1.16)) got.push(c) } if (got.length > free.length) free = got }
  while (free.length < o.n) free.push([(free.length - (o.n - 1) / 2) * 1.2, (box.z0 + box.z1) / 2])
  const spots = free.slice(0, o.n).sort((a, b) => a[0] - b[0]), total = Math.min(STEPS, Math.round((seconds * 0.62) / DT))
  m.steps = total
  spots.forEach(([x, z], i) => {
    const fx = o.from[0] + (i - (o.n - 1) / 2) * 1.05, fy = Math.max(1, o.from[1]), fz = o.from[2], dx = x - fx, dz = z - fz, d = Math.hypot(dx, dz) || 1, end = total * (0.8 + 0.2 * rnd()), yaw = (rnd() - 0.5) * 0.12, turns = (3 + Math.floor(rnd() * 3)) * (Math.PI / 2)
    const lands = [0.42, 0.72, 0.9, 1]
    for (let s = 0; s <= total; s++) {
      const k = Math.min(1, s / end), run = 1 - (1 - k) * (1 - k), a = turns * (1 - run), n = lands.findIndex((l) => k <= l), from = n ? lands[n - 1] : 0, u = (k - from) / (lands[n] - from)
      const hop = n ? [0, 0.9, 0.35, 0.08][n] * 4 * u * (1 - u) : (fy - 0.5) * (1 - u * u), q = qa.setFromAxisAngle(v.set(dz / d, 0, -dx / d), -a).multiply(qb.setFromAxisAngle(UP, yaw))
      const lean = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].reduce((sum, e) => sum + 0.5 * Math.abs(v.set(e[0], e[1], e[2]).applyQuaternion(q).y), 0)
      m.P.set([fx + dx * run, Math.max(lean, 0.5 + hop), fz + dz * run], (s * o.n + i) * 3); m.Q.set([q.x, q.y, q.z, q.w], (s * o.n + i) * 4)
    }
    lands.forEach((l, n) => m.hits.push({ step: Math.round(l * end), i, force: [0.8, 0.45, 0.25, 0.15][n], on: 'table' }))
  })
  return m
}

// ---------- the plan ----------
type Ending = { tails: Tail[]; speed: number; good: boolean }
/** Finds where each die falls flat for the last time and works out what it does from there. Null when the throw ends badly. */
function ending(m: Tape, o: Setting, rnd: () => number, seconds: number, drawnByHand: boolean): Ending | null {
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), f = new THREE.Quaternion(), rest: Flat[] = [], at: number[] = [], spin: THREE.Vector3[] = []
  for (let i = 0; i < m.n; i++) {
    read(m, i, m.steps, p, q); const r = reading(q)
    if (r.lean > 0.03 || Math.abs(p.y - 0.5) > 0.03) return null
    rest.push(square(p.x, p.z, r.yaw))
    let s = m.steps; while (s > 1) { read(m, i, s - 1, p, q); if (reading(q).lean > (o.heavy[i] ? 0.16 : 0.05) || p.y > (o.heavy[i] ? 0.62 : 0.56)) break; s-- }
    at.push(s)
    // The way it was turning as it fell, from the last few steps.
    read(m, i, s, p, q); read(m, i, Math.max(0, s - 4), p, f); f.invert().premultiply(q); if (f.w < 0) f.set(-f.x, -f.y, -f.z, -f.w)
    spin.push(new THREE.Vector3(f.x, f.y, f.z).multiplyScalar(2 / (4 * DT)))
  }
  const kept = o.keep.map(([x, z]) => square(x, z, 0)), final = rest.map((r) => ({ ...r })), clear = (d: Flat, i: number) => Math.min(room(d, o.box) + 0.02, ...kept.map((k) => gap(d, k)), ...final.filter((_, j) => j !== i).map((x) => gap(d, x)))
  let good = true
  const pull = 30 * (1.6 / seconds) ** 2, tails: Tail[] = rest.map((r, i) => {
    // The four ways it can lean, the one it was already going first.
    const ways = [0, 1, 2, 3].map((k): [number, number] => { const a = r.yaw + (k * Math.PI) / 2; return [Math.cos(a), -Math.sin(a)] }).sort((a, b) => (b[0] * -spin[i].z + b[1] * spin[i].x) - (a[0] * -spin[i].z + a[1] * spin[i].x))
    const tail: Tail = { at: at[i], d: ways[0], pull, long: [], cross: [], over: 0, end: 0 }
    if (o.heavy[i] && !drawnByHand) for (const d of ways.slice(0, 3)) {
      const to = square(r.x + d[0] * STRIDE, r.z + d[1] * STRIDE, r.yaw); if (clear(to, i) < 0.05) continue
      const lane: Flat = { x: r.x + (d[0] * STRIDE) / 2, z: r.z + (d[1] * STRIDE) / 2, yaw: Math.atan2(-d[1], d[0]), hx: 0.5 + STRIDE / 2, hz: 0.5 }
      // Somebody may still be rolling through there.
      const busy = rest.some((_, j) => { if (j === i) return false; for (let s = at[i]; s <= m.steps; s += 6) { read(m, j, s, p, q); if (gap(lane, square(p.x, p.z, reading(q).yaw)) < 0.03) return true } return false })
      if (busy) continue
      tail.d = d; tail.over = tail.end = 0.3 * seconds; final[i] = to; break
    }
    if (o.heavy[i] && !tail.over) good = false
    return tail
  })
  for (let i = 0; i < m.n; i++) if (!drawnByHand && clear(final[i], i) < 0.012) return null
  const latest = at.indexOf(Math.max(...at))
  tails.forEach((t, i) => {
    if (o.heavy[i]) return // dead: it does not rock
    const most = clamp(clear(final[i], i) * 0.8, 0.02, 0.17) * (i === latest ? 1 : 0.35 + rnd() * 0.5), s = Math.sqrt(2 * pull * most)
    t.long = rocking(s, pull, 1, 0.66); t.cross = rocking(s * 0.55, pull * 0.9, rnd() < 0.5 ? 1 : -1, 0.6); t.end = Math.max(last(t.long, pull), last(t.cross, pull * 0.9))
  })
  // The whole recording runs a little faster or slower so that the last die is quiet just in time. Same as another gravity.
  const speed = Math.min((seconds * 0.98) / ((m.steps - 4) * DT), ...tails.map((t) => (seconds * 0.97 - Math.max(t.end, 0.08)) / (t.at * DT)))
  if (speed < 0.62 && !drawnByHand) return null
  return { tails, speed: Math.min(speed, 1.2), good: good && speed > 0.75 && speed < 1.4 }
}

export function planThrow(opts: ThrowOptions): Plan {
  const n = opts.lies.length, k = opts.size
  const o: Setting = { n, heavy: opts.heavy, from: opts.from.map((x) => x / k), box: { x: opts.box.x / k, z0: opts.box.z0 / k, z1: opts.box.z1 / k }, keep: (opts.keep ?? []).map(([x, z]) => [x / k, z / k]) }
  let best: { m: Tape; e: Ending } | null = null, tries = 0
  for (let played = 0; tries < (opts.tries ?? 99) && !best?.e.good && played < (best ? ENOUGH : BUDGET); tries++) {
    const rnd = rng(opts.seed + tries * 7919), m = simulate(o, rnd); played += m.steps
    const e = m.done ? ending(m, o, rnd, opts.seconds, false) : null
    if (e && (!best || e.good)) best = { m, e }
  }
  if (!best) {
    const rnd = rng(opts.seed), m = drawn(o, rnd, opts.seconds), e = ending(m, o, rnd, opts.seconds, true)
    best = { m, e: e! }; tries = 0
  }
  const { m, e: { tails, speed } } = best, step = DT * speed, flat = new THREE.Quaternion()
  /** Where the recorded cube is, before it knows its faces. */
  const raw = (i: number, t: number, p: THREE.Vector3, q: THREE.Quaternion) => {
    const a = tails[i], since = t - a.at * step
    read(m, i, t / step, p, q); if (since <= 0) return
    const settle = smooth(since / 0.07); q.slerp(flatten(q, flat), settle); p.y += (0.5 - p.y) * settle
    if (a.over) roll(p, q, a.d[0], a.d[1], over(since / a.over))
    else { roll(p, q, a.d[0], a.d[1], angle(a.long, a.pull, since)); roll(p, q, -a.d[1], a.d[0], angle(a.cross, a.pull * 0.9, since)) }
  }
  const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion()
  // Now that it is known how each cube ends, turn the die inside it so the right face is on top and the front looks at the player.
  const faces = opts.lies.map((lie, i) => { raw(i, opts.seconds, p0, q0); return flatten(q0, new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromAxisAngle(UP, reading(q0).yaw)).multiply(quatFor(lie)) })
  const hits: Hit[] = m.hits.filter((h) => h.step <= tails[h.i].at + 1 || h.on === 'die').map(({ step: s, ...h }) => ({ t: s * step, ...h }))
  tails.forEach((a, i) => {
    const t = a.at * step
    if (a.over) hits.push({ t: t + a.over, i, force: 0.9, on: 'table' })
    a.long.slice(1).forEach((x) => hits.push({ t: t + x.t, i, force: clamp(x.w / 14, 0.03, 0.3), on: 'table' }))
  })
  hits.sort((a, b) => a.t - b.t)
  return { hits, tries, pose(i, t, p, q) { raw(i, clamp(t, 0, opts.seconds), p, q); p.multiplyScalar(k); q.multiply(faces[i]) } }
}

// ---------- the proof ----------
export type Check = { flat: boolean; face: boolean; inside: boolean; apart: boolean; still: boolean; sink: number; jump: number; meet: number; ok: boolean }
/** Looks at a finished plan from outside. sink: how deep a corner goes under the table; jump: the biggest turn in 1/120 s after landing starts, in radians; meet: how deep two dice go into each other. */
export function checkThrow(o: ThrowOptions, plan: Plan): Check {
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), p2 = new THREE.Vector3(), q2 = new THREE.Quaternion(), c = { flat: true, face: true, inside: true, apart: true, still: true, sink: 0, jump: 0, meet: 0, ok: false }, rest: Flat[] = []
  const box = { x: o.box.x / o.size, z0: o.box.z0 / o.size, z1: o.box.z1 / o.size }, was = o.lies.map(() => new THREE.Quaternion())
  o.lies.forEach((lie, i) => {
    plan.pose(i, o.seconds, p, q); plan.pose(i, o.seconds - 0.02, p2, q2)
    if (p.distanceTo(p2) > 0.004 || q.angleTo(q2) > 0.01) c.still = false
    if (Math.abs(p.y - o.size / 2) > 1e-3 || reading(q).lean > 1e-3) c.flat = false
    if (new THREE.Vector3(...AXIS[lie.top]).applyQuaternion(q).y < 0.999 || new THREE.Vector3(...AXIS[lie.front]).applyQuaternion(q).z < 0.7) c.face = false
    const f = square(p.x / o.size, p.z / o.size, reading(q).yaw); rest.push(f); if (room(f, box) < -0.02) c.inside = false
  })
  const all = [...rest, ...(o.keep ?? []).map(([x, z]) => square(x / o.size, z / o.size, 0))]
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => { if (gap(a, b) < 0.005) c.apart = false }))
  for (let t = 0; t <= o.seconds; t += DT) {
    const at = o.lies.map((_, i) => {
      plan.pose(i, t, p, q); const y = p.y / o.size; c.sink = Math.max(c.sink, drop(q) - y)
      if (t) c.jump = Math.max(c.jump, was[i].angleTo(q)); was[i].copy(q)
      return { ...square(p.x / o.size, p.z / o.size, reading(q).yaw), low: y < 0.55 && reading(q).lean < 0.1 }
    })
    at.forEach((a, i) => at.slice(i + 1).forEach((b) => { if (a.low && b.low) c.meet = Math.max(c.meet, -gap(a, b)) }))
  }
  c.ok = c.flat && c.face && c.inside && c.apart && c.still
  return c
}
