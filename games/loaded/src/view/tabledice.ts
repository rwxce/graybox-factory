// The ten dice on the table: thrown, resting in their places, being tipped, hopping.
import * as THREE from 'three'
import { tipped, type Die, type Dir, type Lie } from '../sim/dice.ts'
import { eggFace, type Duel } from '../sim/duel.ts'
import { tune } from '../tuning.ts'
import { DieMesh, quatFor } from './dice.ts'
import { planThrow, type Plan, type ThrowOptions } from './throw.ts'
import { scene } from './stage.ts'
export const spot = (i: number, his = false) => (his ? new THREE.Vector3((i - 2) * 0.95, 0.35, -2.2) : new THREE.Vector3((i - 2) * 1.3, 0.5, 2.2))
/** Where each one throws. His reaches well in front of his row: the dice he keeps lie in the middle of it, and the others need a whole die of free table. */
export const tray = (his: boolean): Pick<ThrowOptions, 'from' | 'box' | 'size'> => (his ? { from: [1.4, 2.2, -4.2], box: { x: 2.6, z0: -3.4, z1: -0.75 }, size: 0.7 } : { from: [1.2, 2.4, 4.6], box: { x: 3.1, z0: -0.6, z1: 3.2 }, size: 1 })
type Piece = { mesh: DieMesh; id: number; p: THREE.Vector3; q: THREE.Quaternion; hop: number; hopH: number; gone: number }
type Flight = { plan: Plan; dice: number[]; t: number; seconds: number; hit: number; his: boolean }
const SIDE: Record<Dir, { axis: [number, number, number]; turn: number; pivot: [number, number, number] }> = { up: { axis: [1, 0, 0], turn: -1, pivot: [0, -0.5, -0.5] }, down: { axis: [1, 0, 0], turn: 1, pivot: [0, -0.5, 0.5] }, left: { axis: [0, 0, 1], turn: 1, pivot: [-0.5, -0.5, 0] }, right: { axis: [0, 0, 1], turn: -1, pivot: [0.5, -0.5, 0] } }
/** The dark a die leaves on the mat: full under it, gone a third of a die further. */
const footprint = () => {
  const n = 64, px = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const x = Math.abs((i % n) / (n - 1) - 0.5) * 1.8, y = Math.abs(Math.floor(i / n) / (n - 1) - 0.5) * 1.8, far = Math.hypot(Math.max(0, x - 0.44), Math.max(0, y - 0.44)); px[i * 4 + 3] = 255 * Math.max(0, 1 - far / 0.4) ** 1.7 }
  const t = new THREE.DataTexture(px, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}
export class TableDice {
  mine: (Piece | null)[] = [null, null, null, null, null]; his: (Piece | null)[] = [null, null, null, null, null]
  flights: Flight[] = []; onHit: (force: number, on: 'table' | 'die', heavy: boolean, x: number, z: number) => void = () => {}
  root = new THREE.Group(); lost: { mesh: DieMesh; t: number; kind: 'sleeve' | 'up' }[] = []
  /** The dark line where a die touches the mat. The lamp's shadow alone leaves a lit gap under it, and the die floats. */
  private dark = footprint(); private feet = Array.from({ length: 10 }, (_, i) => { const w = i < 5 ? 1.8 : 1.26, m = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ map: this.dark, color: '#0f0710', transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; return m })
  constructor() { scene.add(this.root, ...this.feet) }
  private stand() { [...this.mine, ...this.his].forEach((x, i) => { const f = this.feet[i], h = i < 5 ? 0.5 : 0.35; f.visible = !!x && x.p.y < h * 2.4; if (!x) return; const g = x.mesh.group.position; f.position.set(g.x, 0.012 + i * 0.0004, g.z); f.material.opacity = 0.98 * Math.max(0, 1 - Math.abs(g.y - h) / h) }) }
  clear() { for (const s of [this.mine, this.his]) s.forEach((x, i) => { if (x) { this.root.remove(x.mesh.group); x.mesh.dispose() } s[i] = null }); this.flights = []; for (const l of this.lost) { this.root.remove(l.mesh.group); l.mesh.dispose() } this.lost = [] }
  private sync(row: (Piece | null)[], dice: (Die | null)[], lies: Lie[], his: boolean) {
    dice.forEach((d, i) => {
      const x = row[i]
      if (x && x.id !== d?.id) { this.lost.push({ mesh: x.mesh, t: 0, kind: 'sleeve' }); row[i] = null }
      if (d && !row[i]) { const mesh = new DieMesh(d, his); mesh.group.traverse((o) => { o.castShadow = true; o.receiveShadow = true }); this.root.add(mesh.group); const p = spot(i, his); if (!his) p.z += 2.5; row[i] = { mesh, id: d.id, p, q: quatFor(lies[i]), hop: 0, hopH: 0, gone: 0 } } else if (d) row[i]!.mesh.refresh(d)
    })
  }
  thrown(d: Duel, his: boolean, places: number[]) {
    const s = his ? d.him : d.me, seconds = his ? tune.hisRoll : tune.rollTime; this.sync(his ? this.his : this.mine, s.dice, s.lies, his)
    const plan = planThrow({ lies: places.map((i) => s.lies[i]), heavy: places.map((i) => !!s.dice[i]?.lead), ...tray(his), seconds, seed: d.seed, keep: s.dice.flatMap((x, i) => { if (!x || places.includes(i)) return []; const to = spot(i, his); return [[to.x, to.z + (!his && s.kept[i] ? 0.5 : 0)] as [number, number]] }) })
    this.flights = this.flights.filter((f) => f.his !== his); this.flights.push({ plan, dice: places, t: 0, seconds, hit: 0, his })
  }
  hop(i: number, h: number, his = false) { const x = (his ? this.his : this.mine)[i]; if (x) { x.hop = 0.45; x.hopH = h } }
  update(d: Duel, dt: number) {
    this.sync(this.mine, d.me.dice, d.me.lies, false); this.sync(this.his, d.him.dice, d.him.lies, true)
    const flying = new Set<Piece>()
    for (const f of this.flights) {
      f.t += dt; const s = f.his ? d.him : d.me
      while (f.hit < f.plan.hits.length && f.plan.hits[f.hit].t <= f.t) { const h = f.plan.hits[f.hit++]; const at = (f.his ? this.his : this.mine)[f.dice[h.i]]?.p; this.onHit(h.force * (f.his ? 0.6 : 1), h.on, !!s.dice[f.dice[h.i]]?.lead, at?.x ?? 0, at?.z ?? 0) }
      f.dice.forEach((i, k) => { const x = (f.his ? this.his : this.mine)[i]; if (!x) return; flying.add(x); f.plan.pose(k, Math.min(f.t, f.seconds), x.p, x.q); x.mesh.group.position.copy(x.p); x.mesh.group.quaternion.copy(x.q) })
    }
    this.flights = this.flights.filter((f) => f.t < f.seconds)
    const ease = 1 - Math.exp(-dt * 13)
    const rest = (x: Piece, i: number, his: boolean) => {
      const s = his ? d.him : d.me, to = spot(i, his), q = quatFor(s.lies[i]); if (!his && s.thrown && s.kept[i]) to.z += 0.5
      if (!his && d.push?.i === i) {
        const e = SIDE[d.push.dir], a = Math.min(1, d.push.p) ** 1.15 * Math.PI / 2 * e.turn, r = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...e.axis), a), piv = new THREE.Vector3(...e.pivot)
        x.p.copy(piv).multiplyScalar(-1).applyQuaternion(r).add(piv).add(to); x.q.copy(r).multiply(q); x.mesh.group.position.copy(x.p); x.mesh.group.quaternion.copy(x.q); return
      }
      if (!his && d.phase === 'roll' && d.egg > 0 && s.dice[i]!.part === 'egg' && !s.kept[i]) { q.copy(quatFor({ top: eggFace(d), front: eggFace(d) === 2 || eggFace(d) === 5 ? 1 : 2 })); to.y += 0.12 }
      x.p.lerp(to, ease); x.q.slerp(q, ease); x.mesh.group.position.copy(x.p); x.mesh.group.quaternion.copy(x.q)
      if (x.hop > 0) { x.hop -= dt; const k = 1 - Math.max(0, x.hop) / 0.45; x.mesh.group.position.y += Math.sin(k * Math.PI) * x.hopH }
    }
    this.mine.forEach((x, i) => x && !flying.has(x) && rest(x, i, false)); this.his.forEach((x, i) => x && !flying.has(x) && rest(x, i, true))
    this.stand()
    for (const l of this.lost) { l.t += dt; const k = l.t / 0.35, g = l.mesh.group; if (l.kind === 'sleeve') { g.position.z += dt * 9; g.position.x += dt * 4 } else { g.position.y += dt * 9; g.position.z += dt * 7 } g.scale.setScalar(Math.max(0.01, 1 - k)) }
    this.lost = this.lost.filter((l) => l.t < 0.35 || (this.root.remove(l.mesh.group), l.mesh.dispose(), false))
  }
  /** What a push of this die would bring up, side by side for the hints. */
  static sides(l: Lie) { return (['up', 'left', 'right', 'down'] as Dir[]).map((dir) => ({ dir, face: tipped(l, dir).top })) }
}
