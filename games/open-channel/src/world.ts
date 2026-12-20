import {mirrors} from './mirrors'
import {weatherPanel} from './weather'
import {equipment} from './equipment'
import { foliage } from './surfaces'
import { coachwork } from './coachwork'
// The one small map: track, barrier, cabin, generator shed, weather station, tower path, camp, tower, stream,
// bridge, refuge and the operator's car. Everything is built here from boxes, cylinders and cones; materials come
// from looks.ts so the art pass changes one place. North is -z. The cabin sits at the origin.
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as THREE from 'three'
import { creature } from './creature'
import { M, radioFace, clockFace, handprint, footprintTex } from './looks'

export const EYE = 1.62 // fixed: eye height of a 1.75 m adult
const MAP = { x0: -80, x1: 70, z0: -100, z1: 200 } // fixed: the map is built to these edges
export const CAMP: [number, number] = [44, -32], TOWER: [number, number] = [25, -88.5], HUT: [number, number] = [-66, -50] // fixed: where the camp, the mast and the refuge stand

// ---------- ground ----------
function hash(x: number, z: number) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s) }
function vnoise(x: number, z: number) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf)
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
export const streamX = (z: number) => -40 + 3 * Math.sin(z / 15)
export function ground(x: number, z: number) {
  let h = (vnoise(x / 18, z / 18) - 0.5) * 2.2 + (vnoise(x / 6, z / 6) - 0.5) * 0.35
  h += 7 * Math.exp(-((x - TOWER[0]) ** 2 + (z - TOWER[1]) ** 2) / 700) // the tower hill
  h += 0.04 * (z - 20) * (z > 20 ? 1 : 0) * -0.5 // the track climbs from the barrier
  const ds = Math.abs(x - streamX(z))
  h -= 2.6 * Math.exp(-(ds * ds) / 18) // the stream bed
  const dc = Math.hypot(x - 1, z - 5)
  const flat = Math.min(1, Math.max(0, (dc - 12) / 14))
  h *= flat * flat * (3 - 2 * flat) // the clearing round the cabin is flat
  // Graded approach and level parking apron
  const road = THREE.MathUtils.smoothstep(z, 17, 26) * (1 - THREE.MathUtils.smoothstep(Math.abs(x), 7, 11))
  return THREE.MathUtils.lerp(h, -0.045 * Math.max(0, z - 36), road)
}

// ---------- the navigation graph the autopilot walks, and the trees keep clear of ----------
export const nodes: Record<string, [number, number]> = {
  car: [3.2, 33], gap: [3.6, 29.5], gapN: [3.6, 26.5], bar: [1, 25], t4: [-2.5, 17], yard: [-0.6, 6],
  door_out: [0.75, 3.7], door_in: [0.75, 1.5], room: [0.3, 0.2], seat: [-1.3, 1.0], coffee: [1.9, -1.1], table: [0.9, 0.3], book: [-0.6, 1.3], rack: [2.2, 1.3], hook: [1.5, 1.6],
  shed_out: [2.5, 9.2], shed_in: [2.5, 11.6], station: [-9.0, 14.0],
  p1: [9, 2], p2: [18, -6], p3: [28, -12], p4: [38, -11], p5: [48, -18], camp: [49, -28], p6: [45, -40], p7: [37, -49], fork: [30, -57], left1: [22, -65], p9: [19, -76], tower: [26.5, -84.6], right1: [40, -66], jbox: [8.5, -80], pe1: [-3.2, 14], pe2: [-6, 23], shedE: [6.4, 9.4], drum: [6.4, 12.4],
  w1: [-8, 3], w2: [-15, -3], w3: [-23, -10], w4: [-32, -15], bridgeE: [-36.5, -17.5], bridgeW: [-43.5, -19], w6: [-51, -25], w7: [-57, -36], hut: [-64.4, -47.4], carSpur: [-30, -8], opcar: [-31.5, -5],
}
const edges: [string, string][] = [
  ['car', 'gap'], ['gap', 'gapN'], ['gapN', 'bar'], ['bar', 't4'], ['t4', 'yard'],
  ['yard', 'door_out'], ['door_out', 'door_in'], ['door_in', 'room'], ['door_in', 'hook'], ['door_in', 'rack'], ['room', 'seat'], ['room', 'coffee'], ['room', 'table'], ['room', 'book'], ['room', 'hook'], ['room', 'rack'],
  ['yard', 'shed_out'], ['shed_out', 'shed_in'], ['yard', 'station'],
  ['yard', 'p1'], ['p1', 'p2'], ['p2', 'p3'], ['p3', 'p4'], ['p4', 'p5'], ['p5', 'camp'], ['camp', 'p6'], ['p6', 'p7'], ['p7', 'fork'], ['fork', 'left1'], ['left1', 'p9'], ['p9', 'tower'], ['fork', 'right1'], ['p9', 'jbox'], ['yard', 'pe1'], ['pe1', 'pe2'], ['shed_out', 'shedE'], ['shedE', 'drum'],
  ['yard', 'w1'], ['w1', 'w2'], ['w2', 'w3'], ['w3', 'w4'], ['w4', 'bridgeE'], ['bridgeE', 'bridgeW'], ['bridgeW', 'w6'], ['w6', 'w7'], ['w7', 'hut'], ['w3', 'carSpur'], ['carSpur', 'opcar'], ['w4', 'carSpur'],
]
const outdoorEdges = edges.filter(([a, b]) => !['door_in', 'room', 'seat', 'coffee', 'table', 'book', 'rack', 'hook', 'shed_in'].includes(a) && !['door_in', 'room', 'seat', 'coffee', 'table', 'book', 'rack', 'hook', 'shed_in'].includes(b))
export const neighbours: Record<string, string[]> = {}
for (const [a, b] of edges) { (neighbours[a] ??= []).push(b); (neighbours[b] ??= []).push(a) }

export function route(from: [number, number], to: string): string[] {
  // A* over the graph from the node nearest `from`
  let start = '', best = 1e9
  for (const [k, [x, z]] of Object.entries(nodes)) { const d = Math.hypot(x - from[0], z - from[1]) + (inside(from[0], from[1]) !== inside(x, z) ? 40 : 0); if (d < best) { best = d; start = k } }
  const dist: Record<string, number> = { [start]: 0 }, prev: Record<string, string> = {}, open = new Set([start])
  const h = (k: string) => Math.hypot(nodes[k][0] - nodes[to][0], nodes[k][1] - nodes[to][1])
  while (open.size) {
    let cur = '', cf = 1e9
    for (const k of open) { const f = dist[k] + h(k); if (f < cf) { cf = f; cur = k } }
    if (cur === to) break
    open.delete(cur)
    for (const n of neighbours[cur] ?? []) {
      const d = dist[cur] + Math.hypot(nodes[n][0] - nodes[cur][0], nodes[n][1] - nodes[cur][1])
      if (d < (dist[n] ?? 1e9)) { dist[n] = d; prev[n] = cur; open.add(n) }
    }
  }
  const path = [to]
  while (path[0] !== start && prev[path[0]]) path.unshift(prev[path[0]])
  return path
}
export function inside(x: number, z: number) { return x > -3 && x < 3 && z > -2.5 && z < 2.5 }
export function insideShed(x: number, z: number) { return x > 0.7 && x < 4.3 && z > 10.5 && z < 13.5 }
function segDist(px: number, pz: number, a: [number, number], b: [number, number]) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l))
  return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz)
}
export function pathDistance(x: number, z: number) {
  let d = 1e9
  for (const [a, b] of outdoorEdges) d = Math.min(d, segDist(x, z, nodes[a], nodes[b]))
  return d
}

// ---------- colliders ----------
type Box = { x0: number; x1: number; z0: number; z1: number; on?: () => boolean }
const boxes: Box[] = []
const trees: [number, number][] = []
const grid = new Map<string, [number, number][]>()
export function collide(p: THREE.Vector3, r: number) {
  for (const b of boxes) {
    if (b.on && !b.on()) continue
    const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1))
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz)
    if (d < r) {
      if (d > 1e-5) { p.x = cx + dx / d * r; p.z = cz + dz / d * r }
      else { // centre inside the box: push out the short way
        const opts = [[b.x0 - r - p.x, 0], [b.x1 + r - p.x, 0], [0, b.z0 - r - p.z], [0, b.z1 + r - p.z]].sort((a, c) => Math.hypot(a[0], a[1]) - Math.hypot(c[0], c[1]))[0]
        p.x += opts[0]; p.z += opts[1]
      }
    }
  }
  const gx = Math.floor(p.x / 4), gz = Math.floor(p.z / 4)
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [tx, tz] of grid.get(gx + i + ',' + (gz + j)) ?? []) {
    const dx = p.x - tx, dz = p.z - tz, d = Math.hypot(dx, dz), rr = r + 0.28
    if (d < rr && d > 1e-5) { p.x = tx + dx / d * rr; p.z = tz + dz / d * rr }
  }
  p.x = Math.max(MAP.x0, Math.min(MAP.x1, p.x)); p.z = Math.max(MAP.z0, Math.min(MAP.z1, p.z))
}

// ---------- interactables ----------
export type Thing = { id: string; label: string; pos: THREE.Vector3; stand: string; on: boolean; hold?: number; reach?: number }
export const things: Record<string, Thing> = {}
function thing(id: string, label: string, x: number, y: number, z: number, stand: string, hold = 0, reach = 1.9) {
  things[id] = { id, label, pos: new THREE.Vector3(x, y, z), stand, on: false, hold, reach }
}

// The last operator's bunk, unmade: a timber frame with a headboard, a mattress, a pillow with a dent and a
// wool blanket kicked down towards the foot. Head against the north wall, long side against the west wall.
function bunk(parent: THREE.Object3D) {
  const g = new THREE.Group(); g.position.set(-2.45, 0, -1.4); parent.add(g)
  const wood = M.chair, part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m }
  const W = 0.9, L = 1.9, hx = W / 2 - 0.035, hz = L / 2 - 0.035
  // legs: tall posts at the head, short at the foot
  for (const sx of [-1, 1]) {
    part(new RoundedBoxGeometry(0.07, 0.95, 0.07, 2, 0.012), wood, sx * hx, 0.475, -hz)
    part(new RoundedBoxGeometry(0.07, 0.6, 0.07, 2, 0.012), wood, sx * hx, 0.3, hz)
    part(new RoundedBoxGeometry(0.04, 0.13, L - 0.07, 2, 0.01), wood, sx * hx, 0.27, 0) // side rail
  }
  // headboard: three planks between the posts; footboard: one
  for (let i = 0; i < 3; i++) part(new RoundedBoxGeometry(W - 0.07, 0.12, 0.03, 2, 0.008), wood, 0, 0.47 + i * 0.15, -hz)
  part(new RoundedBoxGeometry(W - 0.07, 0.14, 0.03, 2, 0.008), wood, 0, 0.47, hz)
  for (let i = 0; i < 6; i++) part(new THREE.BoxGeometry(W - 0.1, 0.02, 0.08), wood, 0, 0.33, -hz + 0.12 + i * 0.32) // slats
  // mattress, with a sag where someone lay
  const mat = new RoundedBoxGeometry(W - 0.1, 0.15, L - 0.1, 3, 0.05), mp = mat.attributes.position
  for (let i = 0; i < mp.count; i++) { const y = mp.getY(i); if (y > 0) mp.setY(i, y - 0.025 * Math.exp(-((mp.getZ(i) + 0.1) ** 2) / 0.35) * Math.cos(mp.getX(i) * 3)) }
  mat.computeVertexNormals(); part(mat, M.sheet, 0, 0.415, 0)
  // pillow, squashed and crooked, with the dent of a head
  const pil = new RoundedBoxGeometry(0.56, 0.13, 0.34, 4, 0.06), pp = pil.attributes.position
  for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i); pp.setY(i, y * (1 - 0.35 * (x * x) / 0.08) - (y > 0 ? 0.03 * Math.exp(-(x * x + z * z) / 0.015) : 0)) }
  pil.computeVertexNormals(); const pillow = part(pil, M.sheet, 0.04, 0.53, -hz + 0.26); pillow.rotation.set(0.05, 0.12, 0.03)
  // the blanket: thrown back to the foot in rumpled folds, hanging over the open side
  const bl = new THREE.PlaneGeometry(W + 0.16, 1.15, 24, 30), bp = bl.attributes.position
  for (let i = 0; i < bp.count; i++) {
    const u = bp.getX(i), v = bp.getY(i) // u across, v along (v=+0.575 is the turned-back edge, towards the head)
    let y = 0.06 + 0.025 * Math.sin(v * 17 + u * 3) * Math.cos(u * 9 - v * 4) + 0.05 * Math.exp(-((v - 0.42) ** 2) / 0.006) // a fold where it was thrown back
    const over = Math.abs(u) - (W - 0.1) / 2 // past the mattress edge it drops
    if (over > 0) y -= over * (u > 0 ? 3.2 : 1.2)
    bp.setXYZ(i, u, y, -v)
  }
  bl.computeVertexNormals()
  const blanket = part(bl, M.wool, 0, 0.47, 0.32); (M.wool as THREE.Material).side = THREE.DoubleSide; blanket.rotation.y = 0.04
  boxes.push({ x0: -2.45 - W / 2, x1: -2.45 + W / 2, z0: -1.4 - L / 2, z1: -1.4 + L / 2 })
}

// ---------- build ----------
export function build(scene: THREE.Scene) {
  const root = new THREE.Group(); scene.add(root)
  const add = (m: THREE.Object3D, parent: THREE.Object3D = root) => { parent.add(m); return m }
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, solid = false, parent: THREE.Object3D = root) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = false; m.receiveShadow = false
    if(mat===M.wall || mat===M.planks){
      const uv=m.geometry.attributes.uv, pos=m.geometry.attributes.position
      for(let i=0;i<uv.count;i++){
        const side=Math.abs(m.geometry.attributes.normal.getX(i))>.5
        uv.setXY(i,((side?z+pos.getZ(i):x+pos.getX(i))+.5)/6,(y+h/2+pos.getY(i))/2.4)
      }
    }
    add(m, parent)
    if (solid) boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 })
    return m
  }
  const cyl = (r0: number, r1: number, h: number, mat: THREE.Material, x: number, y: number, z: number, seg = 8, parent: THREE.Object3D = root) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat); m.position.set(x, y + h / 2, z); add(m, parent); return m
  }

  // ground
  const gw = MAP.x1 - MAP.x0 + 40, gd = MAP.z1 - MAP.z0 + 40
  const gg = new THREE.PlaneGeometry(gw, gd, 230, 400); gg.rotateX(-Math.PI / 2)
  const gp = gg.attributes.position as THREE.BufferAttribute
  const tint = new Float32Array(gp.count * 3)
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i) + (MAP.x0 + MAP.x1) / 2, z = gp.getZ(i) + (MAP.z0 + MAP.z1) / 2
    gp.setXYZ(i, x, ground(x, z), z)
    const onPath = Math.max(0, 1 - pathDistance(x, z) / 1.65) * 0.38 + THREE.MathUtils.smoothstep(z, 24, 29) * (1 - THREE.MathUtils.smoothstep(Math.abs(x), 1.8, 3)) * 0.32
    const n = vnoise(x / 3, z / 3) * 0.06
    tint.set([0.93 - onPath - n, 0.95 - onPath - n, 1 - onPath * 0.8 - n], i * 3)
  }
  gg.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  gg.computeVertexNormals()
  const groundMesh = add(new THREE.Mesh(gg, M.snow)) as THREE.Mesh

  // Wheel tracks pressed into the apron, ending at the parked car.
  for(const side of [-1,1]){
    const strip=new THREE.PlaneGeometry(.24,60,1,120).rotateX(-Math.PI/2)
    const points=strip.attributes.position
    for(let i=0;i<points.count;i++){
      const z=points.getZ(i)+64.34
      const x=points.getX(i)+.82*side+4.65*(1-THREE.MathUtils.smoothstep(z,34,51))
      points.setXYZ(i,x,ground(x,z)+.014,z)
    }
    const marks=new THREE.Mesh(strip,new THREE.MeshBasicMaterial({color:0x101a2a,transparent:true,opacity:.35,depthWrite:false}))
    add(marks)
  }
  // stream water and bridge
  const water = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 260, 1, 80).rotateX(-Math.PI / 2), M.water)
  const wp = water.geometry.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < wp.count; i++) { const z = wp.getZ(i) + 20; wp.setXYZ(i, wp.getX(i) + streamX(z), ground(streamX(z), z) + 0.35, z) }
  add(water)
  boxes.push({ x0: -46, x1: -34, z0: -100, z1: -21, on: () => true }, { x0: -46, x1: -34, z0: -16.2, z1: 200 })
  const bz = -18.2, by = ground(-40, bz) + 0.6
  for (let i = 0; i < 9; i++) box(0.9, 0.1, 1.8, M.wood, -43.6 + i * 0.9, by, bz)
  box(8.2, 0.1, 0.08, M.wood, -40, by + 0.9, bz - 0.9); box(8.2, 0.1, 0.08, M.wood, -40, by + 0.9, bz + 0.9)
  for (const x of [-44, -40, -36]) for (const s of [-1, 1]) box(0.1, 1, 0.1, M.wood, x, by, bz + s * 0.9)
  // an amber battery lamp on the bridge rail, blinking slowly
  const bridgeLamp = glow(0xffa020, 1.4); bridgeLamp.position.set(-36, by + 1.1, bz - 0.9); add(bridgeLamp)
  const bridgeLight = new THREE.PointLight(0xffa030, 1.5, 6, 1.6); bridgeLight.position.copy(bridgeLamp.position); add(bridgeLight)

  // ---- cabin ----
  const cab = new THREE.Group(); add(cab)
  box(6.2, 0.1, 5.2, M.floor, 0, -0.05, 0, false, cab)
  const W = M.wall, wh = 2.4, t = 0.15
  box(6.2, wh, t, W, 0, 0, -2.5, true, cab) // north
  box(t, wh, 5.2, W, -3, 0, 0, true, cab) // west
  box(t, wh, 5.2, W, 3, 0, 0, true, cab) // east
  // south wall with the window (x -2.2..-0.4, y 1.0..1.9) and the door (x 0.3..1.2)
  box(0.8, wh, t, W, -2.6, 0, 2.5, true, cab); box(1.8, 1.0, t, W, -1.3, 0, 2.5, true, cab); box(1.8, 0.5, t, W, -1.3, 1.9, 2.5, false, cab)
  box(0.7, wh, t, W, -0.05, 0, 2.5, true, cab); box(0.9, 0.35, t, W, 0.75, 2.05, 2.5, false, cab); box(1.8, wh, t, W, 2.1, 0, 2.5, true, cab)
  // roof
  const roof1 = box(6.8, 0.12, 3.2, M.roof, 0, 0, -1.35, false, cab); roof1.position.y = 2.75; roof1.rotation.x = -0.28
  const roof2 = box(6.8, 0.12, 3.2, M.roof, 0, 0, 1.35, false, cab); roof2.position.y = 2.75; roof2.rotation.x = 0.28
  box(6.2, 0.05, 5.2, M.ceiling, 0, 2.4, 0, false, cab)
  for(const roof of [roof1,roof2]) box(6.88,.085,3.21,M.snowBlock,0,.06,0,false,roof)
  cyl(.12,.12,1.42,M.stove,.3,2.4,-2.2,18,cab)
  cyl(.19,.19,.075,M.metal,.3,3.8,-2.2,18,cab)
  // gables
  const gable = new THREE.Shape([new THREE.Vector2(-2.6, 0), new THREE.Vector2(2.6, 0), new THREE.Vector2(0, 0.75)])
  for (const x of [-3.02, 3.02]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(gable), M.gable); m.rotation.y = Math.PI / 2; m.position.set(x, 2.4, 0); add(m, cab) }
  // window: four panes, a cross, the glass and the snow on the sill outside
  const win = new THREE.Group(); win.position.set(-1.3, 1.45, 2.5); add(win, cab)
  const frame = (w: number, h: number, x: number, y: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.17), M.frame); m.position.set(x, y, 0); win.add(m) }
  frame(1.8, 0.06, 0, 0.45); frame(1.8, 0.06, 0, -0.45); frame(0.06, 0.9, -0.9, 0); frame(0.06, 0.9, 0.9, 0); frame(1.8, 0.05, 0, 0); frame(0.05, 0.9, 0, 0)
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), M.glass); glass.position.z = 0.01; win.add(glass)
  const print = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.26), new THREE.MeshBasicMaterial({ map: handprint(), transparent: true, opacity: 0.55, depthWrite: false })); print.position.set(0.35, 0.12, 0.06); print.rotation.y = Math.PI; print.visible = false; win.add(print)
  const winGlow = glow(0xffb060, 2.6, 0.55); winGlow.position.set(0, 0, 0.3); win.add(winGlow)
  const sill = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1, 0.35), M.snowBlock); sill.position.set(0, -0.45, 0.25); sill.scale.y = 0.05; win.add(sill)
  // the door
  const doorPivot = new THREE.Group(); doorPivot.position.set(0.3, 0, 2.5); add(doorPivot, cab)
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.05, 0.06), M.door); door.position.set(0.45, 1.025, 0); doorPivot.add(door)
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), M.metal); knob.position.set(0.78, 1.0, -0.05); doorPivot.add(knob)
  const handle = knob.clone(); handle.position.z=.06; doorPivot.add(handle)
  box(.17,.032,.04,M.metal,.72,1,.08,false,doorPivot)
  for(const x of [.25,1.25]) box(.1,2.1,.2,M.frame,x,0,2.5,false,cab)
  box(1.13,.09,.22,M.frame,.75,2.05,2.5,false,cab)
  box(1.36,.1,.56,M.planks,.75,0,2.87,false,cab)
  const plaque=document.createElement('canvas'); plaque.width=512; plaque.height=128
  const ink=plaque.getContext('2d')!
  ink.fillStyle='#213038'; ink.fillRect(0,0,512,128)
  ink.strokeStyle=ink.fillStyle='#ede3c9'; ink.lineWidth=4; ink.strokeRect(6,6,500,116)
  ink.font='bold 43px monospace'; ink.textAlign='center'; ink.fillText('REPETIDOR DEL COLL',256,80)
  const enamel=new THREE.CanvasTexture(plaque); enamel.colorSpace=THREE.SRGBColorSpace
  const label=new THREE.Mesh(new THREE.PlaneGeometry(1.18,.295),new THREE.MeshLambertMaterial({map:enamel}))
  label.position.set(2.12,1.52,2.59); cab.add(label)
  const cabinDoor = { open: 0, target: 0 }
  boxes.push({ x0: 0.3, x1: 1.2, z0: 2.42, z1: 2.58, on: () => cabinDoor.open < 0.35 })
  // desk, radio, logbook, chair
  box(2.2, 0.05, 0.7, M.desk, -1.3, 0.72, 2.07, false, cab)
  box(0.05, 0.72, 0.65, M.desk, -2.35, 0, 2.07, false, cab); box(0.05, 0.72, 0.65, M.desk, -0.25, 0, 2.07, false, cab)
  box(2.2, 0.5, 0.04, M.desk, -1.3, 0.22, 2.4, false, cab)
  boxes.push({ x0: -2.4, x1: -0.2, z0: 1.72, z1: 2.45, on: () => true })
  const radio = new THREE.Group(); radio.position.set(-1.3, 0.77, 2.16); add(radio, cab)
  const rbody = new THREE.Mesh(new RoundedBoxGeometry(.56,.24,.32,4,.02), M.radio); rbody.position.y = 0.12; radio.add(rbody)
  const face = radioFace()
  const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.15), new THREE.MeshBasicMaterial({ map: face.texture, toneMapped: false })); facePlane.position.set(-0.06, 0.14, -0.161); facePlane.rotation.y = Math.PI; radio.add(facePlane)
  const tuner = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), M.knob); tuner.rotation.x = Math.PI / 2; tuner.position.set(0.18, 0.12, -0.17); radio.add(tuner)
  const volKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.025, 12), M.knob); volKnob.rotation.x = Math.PI / 2; volKnob.position.set(0.18, 0.04, -0.17); radio.add(volKnob)
  const mic = new THREE.Mesh(new RoundedBoxGeometry(.06,.104,.038,5,.014), M.radio); mic.position.set(0.36, 0.05, -0.05); radio.add(mic)
  for(let i=0;i<6;i++)box(.043,.004,.003,M.knob,0,.033-.009*i,.019,false,mic)
  for(const knob of [tuner,volKnob]){
    const radius=knob===tuner?.035:.022
    const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,.002,6,36),M.metal)
    ring.rotation.x=Math.PI/2;ring.position.y=-.014;knob.add(ring)
    box(.002,.003,.014,M.screen,0,-.017,.012,false,knob)
  }
  for(const x of [-.244,.245])for(const y of [.028,.209]){
    const screw=cyl(.005,.005,.006,M.metal,x,y,-.165,14,radio);screw.rotation.x=1.57
  }
  for(let i=0;i<12;i++)box(.003,.128,.004,M.knob,.116+i*.005,.052,-.161,false,radio)
  for(let i=0;i<6;i++)box(.038,.013,.008,i===0?M.marker:M.knob,-.204+i*.049,.026,-.163,false,radio)
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0x40ff60 })); lamp.position.set(-0.22, 0.2, -0.162); radio.add(lamp)
  const book = box(0.22, 0.025, 0.3, M.book, -0.55, 0.77, 2.02, false, cab)
  box(.205,.014,.29,M.paper,.009,0,0,false,book)
  box(.012,.003,.302,M.boot,.073,.012,0,false,book)
  box(.108,.001,.052,M.paper,-.009,.013,.065,false,book)
  for (let i=0;i<3;i++) box(.07-i*.012,.001,.002,M.radio,0,.014,.055+i*.009,false,book)
  const pencil = cyl(.004,.004,.18,M.marker,-.39,.779,2.0,6,cab)
  pencil.rotation.x=1.57; pencil.position.y=.78; pencil.rotation.z=.2
  const chair = new THREE.Group(); chair.position.set(-1.3, 0, 1.35); add(chair, cab)
  const chairParts = (g: THREE.Group) => {
    box(0.45, 0.05, 0.45, M.chair, 0, 0.44, 0, false, g); for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) box(0.04, 0.44, 0.04, M.chair, x, 0, z, false, g)
    box(0.45, 0.5, 0.04, M.chair, 0, 0.48, -0.21, false, g)
  }
  chairParts(chair)
  // the other chair, against the south wall between the window and the door; it turns towards you
  const chair2 = new THREE.Group(); chair2.position.set(-0.05, 0, 2.08); chair2.rotation.y = 0; add(chair2, cab); chairParts(chair2)
  // table with the dinner
  box(1.2, 0.05, 0.8, M.desk, 0.9, 0.73, -0.9, true, cab)
  for (const [x, z] of [[0.35, -1.25], [1.45, -1.25], [0.35, -0.55], [1.45, -0.55]]) box(0.05, 0.73, 0.05, M.desk, x, 0, z, false, cab)
  const plate = cyl(0.12, 0.1, 0.03, M.plate, 0.8, 0.78, -0.75, 36, cab); cyl(0.1, 0.1, 0.012, M.lentils, 0.8, 0.8, -0.75, 16, cab); box(0.02, 0.01, 0.16, M.metal, 0.86, 0.815, -0.75, false, cab)
  function ring(parent:THREE.Object3D,r:number,t:number,x:number,y:number,z:number,mat:THREE.Material,flat=true) {
    const mesh=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,36),mat)
    mesh.position.set(x,y,z); if(flat) mesh.rotation.x=Math.PI/2; parent.add(mesh)
    return mesh
  }
  ring(plate,.116,.006,0,.015,0,M.plate)
  const spoon=new THREE.Mesh(new THREE.SphereGeometry(.021,14,10),M.metal)
  spoon.scale.set(1,.24,1.4); spoon.position.set(.86,.819,-.83); cab.add(spoon)
  const food=new THREE.InstancedMesh(new THREE.SphereGeometry(.006,6,4),M.lentils,112)
  for(let i=0;i<112;i++){
    const r=.092*Math.sqrt(i/112)
    food.setMatrixAt(i,new THREE.Matrix4().makeTranslation(.8+Math.cos(i*2.4)*r,.813,-.75+Math.sin(i*2.4)*r))
    food.setColorAt(i,new THREE.Color().setScalar(.65+hash(i,8)*1.5))
  }
  cab.add(food)
  cyl(.04,.032,.115,M.glass,1.1,.78,-1.03,32,cab)
  ring(cab,.04,.002,1.1,.895,-1.03,M.plate)
  cyl(.036,.032,.076,M.water,1.1,.78,-1.03,32,cab)
  box(.2,.003,.2,M.paper,1.19,.78,-.72,false,cab).rotation.y=.14
  const tchair = new THREE.Group(); tchair.position.set(0.9, 0, -0.2); tchair.rotation.y = Math.PI; add(tchair, cab); chairParts(tchair)
  // counter, coffee machine, cup
  box(0.6, 0.9, 1.4, M.desk, 2.65, 0, -1.2, true, cab)
  const machine = box(0.12, 0.32, 0.22, M.radio, 2.8, 0.9, -1.5, false, cab)
  const cup = cyl(0.04, 0.035, 0.09, M.plate, 2.6, 0.9, -1.15, 36, cab)
  ring(cup,.029,.006,0,0,.043,M.plate,false).rotation.y=Math.PI/2
  ring(cup,.039,.003,0,.045,0,M.myCar)
  cyl(.036,.036,.002,M.frame,0,.045,0,32,cup)
  box(1.86,.04,.22,M.frame,-1.3,.99,2.38,false,cab)
  // The same mug moves while the player is looking down at the dial.
  function placeCup(onSill:boolean) {
    if(onSill)cup.position.set(-.8,1.075,2.36)
    else cup.position.set(2.6,.945,-1.15)
    cup.rotation.y=onSill?-Math.PI/2:0
    cup.getWorldPosition(things.cup.pos)
    things.cup.stand=onSill?'book':'coffee'
  }
  box(.23,.04,.22,M.radio,2.66,.9,-1.5,false,cab)
  box(.23,.08,.22,M.radio,2.66,1.14,-1.5,false,cab)
  cyl(.035,.076,.124,M.glass,2.65,.94,-1.5,32,cab)
  cyl(.061,.074,.061,M.frame,2.65,.94,-1.5,32,cab)
  ring(cab,.05,.009,2.65,1.008,-1.42,M.knob,false).rotation.y=1.57
  cyl(.066,.035,.075,M.knob,2.65,1.065,-1.5,24,cab)
  box(.005,.021,.032,M.can,2.545,1.167,-1.45,false,cab)
  // bunk, stove, shelves
  bunk(cab)
  box(0.6, 0.8, 0.6, M.stove, 0.3, 0, -2.1, true, cab); cyl(0.07, 0.07, 1.6, M.stove, 0.3, 0.8, -2.2, 8, cab)
  box(0.3, 0.03, 1.2, M.desk, 2.75, 1.4, 0.6, false, cab); box(0.3, 0.03, 1.2, M.desk, 2.75, 1.0, 0.6, false, cab)
  for (let i = 0; i < 6; i++) box(0.2, 0.25 + (i % 3) * 0.04, 0.08, [M.book, M.radio, M.blanket][i % 3], 2.75, 1.43, 0.15 + i * 0.17, false, cab)
  const tin = cyl(0.09, 0.09, 0.08, M.can, 2.72, 1.03, 0.35, 12, cab)
  const handheld = box(0.07, 0.2, 0.05, M.radio, 2.75, 1.03, 0.9, false, cab)
  handheld.geometry=new RoundedBoxGeometry(.071,.20,.052,4,.012)
  handheld.rotation.y=-Math.PI/2
  cyl(.004,.006,.132,M.knob,-.023,.098,0,10,handheld)
  cyl(.011,.011,.021,M.knob,.018,.1,0,12,handheld)
  const lcd=document.createElement('canvas');lcd.width=180;lcd.height=84
  const display=lcd.getContext('2d')!
  display.fillStyle='#b8ce91';display.fillRect(0,0,180,84);display.fillStyle='#1f2c1e'
  display.font='bold 20px monospace';display.fillText('RX        ▂▄▆',9,22)
  display.font='bold 44px monospace';display.fillText('CH 05',12,68)
  const lcdMap=new THREE.CanvasTexture(lcd);lcdMap.colorSpace=THREE.SRGBColorSpace
  box(.054,.032,.004,new THREE.MeshBasicMaterial({map:lcdMap}),0,.035,.026,false,handheld)
  for(let i=0;i<7;i++) box(.048,.004,.005,M.knob,0,-.045+i*.009,.026,false,handheld)
  box(.008,.04,.02,M.marker,-.036,.01,0,false,handheld)
  box(.113,.04,.106,M.knob,2.71,1.03,.9,false,cab)
  const chargeLed = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff3020 })); chargeLed.position.set(2.62, 1.06, 0.8); add(chargeLed, cab)
  // the coat hook by the door, the coat, the boots
  box(0.3, 0.04, 0.04, M.metal, 1.5, 1.75, 2.4, false, cab)
  const coat = new THREE.Group(); coat.position.set(1.5, 1.72, 2.36); add(coat, cab)
  const jacket = new THREE.LatheGeometry([[.001,-.92],[.231,-.948],[.237,-.916],[.224,-.845],[.235,-.626],[.219,-.55],[.231,-.523],[.223,-.49],[.222,-.24],[.248,-.151],[.233,-.098],[.143,-.05],[.095,-.012],[.074,-.005]].map(([r,y])=>new THREE.Vector2(r,y)),40)
  const jp=jacket.attributes.position
  for(let i=0;i<jp.count;i++){
    const x=jp.getX(i), y=jp.getY(i)
    jp.setZ(i,jp.getZ(i)*.61+.012*Math.sin(56*x+y*5)*Math.min(1,-y*4))
  }
  jacket.computeVertexNormals()
  coat.add(new THREE.Mesh(jacket,M.coat))
  for(const side of [-1,1]){
    const sleeve=new THREE.Mesh(new THREE.CapsuleGeometry(.078,.565,7,18),M.coat)
    sleeve.position.set(side*.217,-.425,-.063);sleeve.rotation.z=side*.09;sleeve.rotation.x=.16;coat.add(sleeve)
    cyl(.064,.062,.059,M.knob,side*.243,-.81,-.116,24,coat)
    box(.122,.132,.029,M.coat,side*.094,-.753,-.134,false,coat)
    box(.13,.04,.034,M.coat,side*.094,-.649,-.144,false,coat)
  }
  box(.009,.84,.018,M.knob,0,-.913,-.139,false,coat)
  for(let i=0;i<6;i++)box(.016,.016,.005,M.metal,.015,-.151-i*.137,-.151,false,coat)
  ring(coat,.102,.034,0,-.04,0,M.coat)
  const boots = new THREE.Group(); boots.position.set(1.55, 0, 2.15); boots.visible = false; add(boots, cab)
  for (const x of [-0.08, 0.08]) { box(0.1, 0.22, 0.12, M.boot, x, 0, 0, false, boots); box(0.1, 0.06, 0.28, M.boot, x, 0, 0.08, false, boots) }
  // the rules sheet and the clock
  const rules = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.3), M.paper); rules.position.set(2.3, 1.45, 2.42); rules.rotation.y = Math.PI; add(rules, cab)
  for(let i=0;i<13;i++) {
    if(i%4===0) continue
    box(.09+hash(i,3)*.07,.004,.001,i===11?M.can:M.radio,-.012,.12-i*.02,.001,false,rules)
  }
  box(.023,.016,.004,M.can,0,.138,.002,false,rules)
  const clock = new THREE.Group(); clock.position.set(-0.05, 2.0, 2.41); clock.rotation.y = Math.PI; add(clock, cab)
  const cf = clockFace()
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), new THREE.MeshBasicMaterial({ map: cf })); clock.add(dial)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.012, 6, 24), M.metal); clock.add(rim)
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.08, 0.004), M.hand); hourHand.geometry.translate(0, 0.04, 0); hourHand.position.z = 0.006; clock.add(hourHand)
  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.12, 0.004), M.hand); minHand.geometry.translate(0, 0.06, 0); minHand.position.z = 0.009; clock.add(minHand)
  // lights
  const bulb = new THREE.PointLight(0xffc27a, 0, 11, 1.6); bulb.position.set(0, 2.15, 0.2); add(bulb, cab)
  const bulbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0x332a20 })); bulbMesh.position.copy(bulb.position); add(bulbMesh, cab)
  const deskGlow = new THREE.PointLight(0xffa040, 0, 1.4, 2); deskGlow.position.set(-1.3, 1.0, 1.95); add(deskGlow, cab)
  const windowGlow = new THREE.PointLight(0xffb060, 0, 9, 1.8); windowGlow.position.set(-1.3, 1.3, 3.6); add(windowGlow, cab)

  // ---- generator shed (door on the north side, facing the cabin window) ----
  const shed = new THREE.Group(); add(shed)
  const sx = 2.5, sz = 12
  box(3.6, 2.2, 0.12, M.planks, sx, 0, sz + 1.5, true, shed); box(0.12, 2.2, 3, M.planks, sx - 1.8, 0, sz, true, shed); box(0.12, 2.2, 3, M.planks, sx + 1.8, 0, sz, true, shed)
  box(1.3, 2.2, 0.12, M.planks, sx - 1.15, 0, sz - 1.5, true, shed); box(1.3, 2.2, 0.12, M.planks, sx + 1.15, 0, sz - 1.5, true, shed); box(1.0, 0.2, 0.12, M.planks, sx, 2.0, sz - 1.5, false, shed)
  const sroof = box(4.2, 0.12, 3.6, M.roof, sx, 2.25, sz, false, shed); sroof.rotation.x = 0.12
  box(3.6, 0.05, 3, M.floor, sx, 0.0, sz, false, shed)
  const shedPivot = new THREE.Group(); shedPivot.position.set(sx - 0.5, 0, sz - 1.5); add(shedPivot, shed)
  const shedDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 0.06), M.door); shedDoorMesh.position.set(0.5, 1, 0); shedPivot.add(shedDoorMesh)
  box(.144,.046,.066,M.metal,.84,.99,-.052,false,shedPivot)
  const shedDoor = { open: 0, target: 0 }
  boxes.push({ x0: sx - 0.5, x1: sx + 0.5, z0: sz - 1.56, z1: sz - 1.44, on: () => shedDoor.open < 0.35 })
  const shedBulb = new THREE.PointLight(0xffd0a0, 0, 9, 1.8); shedBulb.position.set(sx, 2.15, sz - 1.8); add(shedBulb, shed)
  const shedBulbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0x302820 })); shedBulbMesh.position.copy(shedBulb.position); add(shedBulbMesh, shed)
  const generator = box(1.2, 0.75, 0.7, M.generator, sx + 0.6, 0, sz + 0.6, true, shed)
  box(0.08, 0.08, 0.2, M.metal, sx + 1.1, 0.75, sz + 0.6, false, shed)

  const genLight = new THREE.PointLight(0xffc070, 0, 4, 2); genLight.position.set(sx, 1.6, sz); add(genLight, shed)
  // footprints from the trees to the shed wall (chapter 4)
  const prints = new THREE.Group(); prints.visible = false; add(prints)
  const ptex = footprintTex()
  for (let i = 0; i < 26; i++) {
    const k = i / 25, x = THREE.MathUtils.lerp(-9, 0.9, k) + (i % 2 ? 0.18 : -0.18), z = THREE.MathUtils.lerp(24, 13.2, k)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ptex, transparent: true, depthWrite: false, opacity: 0.7 }))
    m.position.set(x, ground(x, z) + 0.02, z); m.rotation.y = Math.atan2(0.9 + 9, 13.2 - 24); prints.add(m)
  }
  // footprints out of the cabin door into the trees (the door ending)
  const printsOut = new THREE.Group(); printsOut.visible = false; add(printsOut)
  for (let i = 0; i < 30; i++) {
    const k = i / 29, x = THREE.MathUtils.lerp(0.75, -7, k) + (i % 2 ? 0.15 : -0.15), z = THREE.MathUtils.lerp(3.2, 26, k)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ptex, transparent: true, depthWrite: false, opacity: 0.7 }))
    m.position.set(x, ground(x, z) + 0.02, z); m.rotation.y = Math.atan2(-7.75, 22.8) + Math.PI; printsOut.add(m)
  }

  // ---- weather station ----
  const displayWeather=weatherPanel(root,ground(-10,16))
  boxes.push({ x0: -10.3, x1: -9.7, z0: 15.75, z1: 16.25 })
  cyl(0.04, 0.04, 3.2, M.metal, -11, ground(-11, 16.4), 16.4); const cups = new THREE.Group(); cups.position.set(-11, ground(-11, 16.4) + 3.25, 16.4); add(cups)
  for (let i = 0; i < 3; i++) { const a = i * 2.094, c = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), M.metal); c.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25); cups.add(c) }

  for(let i=0;i<3;i++){
    const a=2.094*i
    box(.262,.017,.017,M.metal,.125*Math.cos(a),0,.125*Math.sin(a),false,cups).rotation.y=-a
  }
  // ---- track, barrier, your car ----
  const bar = new THREE.Group(); bar.position.z = 28; add(bar)
  for (const x of [-2.6, 2.6]) box(0.18, 1.18, 0.18, M.post, x, 0, 0, false, bar)
  boxes.push({ x0: -2.8, x1: 2.8, z0: 27.9, z1: 28.1, on: () => pole.rotation.z < 1 })
  const pole = new THREE.Group(); pole.position.set(-2.6, 1, 0); bar.add(pole)
  box(5.2, .15, .1, M.barrier, 2.6, 0, 0, false, pole)
  for (let i=0;i<7;i++) box(.36,.151,.105,M.snowBlock,.36+i*.74,0,0,false,pole)
  const reflective = new THREE.MeshBasicMaterial({color:0xffb458})
  for (const [x,z] of [[4.7,28],[2.5,24],[-.2,19],[-3.8,14],[-3.2,9],[-1.3,5],[-3,41],[3,47],[-3,54],[3,61],[-3,68],[3,75]]) {
    const y = ground(x,z)
    box(.11,1,.11,M.frame,x,y,z)
    box(.12,.13,.12,reflective,x,y+.82,z)
    box(.14,.05,.14,M.snowBlock,x,y+1,z)
  }
  // Reflective service parking sign
  const sign = document.createElement('canvas'); sign.width = sign.height = 256
  const ctx = sign.getContext('2d')!
  ctx.fillStyle='#153662'; ctx.fillRect(0,0,256,256); ctx.strokeStyle=ctx.fillStyle='#f6fafc'
  ctx.lineWidth=10; ctx.strokeRect(7,7,242,242); ctx.font='bold 206px sans-serif'; ctx.textAlign='center'; ctx.fillText('P',128,204)
  const signMap = new THREE.CanvasTexture(sign); signMap.colorSpace = THREE.SRGBColorSpace
  box(.08,1.8,.08,M.post,5.7,0,29.8)
  const parking = new THREE.Mesh(new THREE.PlaneGeometry(.72,.72),new THREE.MeshBasicMaterial({map:signMap}))
  parking.position.set(5.7,1.55,29.86); add(parking)
  const myCar = car(M.myCar); myCar.position.set(4.65, 0, 33); add(myCar)
  boxes.push({ x0: 3.7, x1: 5.6, z0: 30.9, z1: 35.1 })
  const headL = new THREE.SpotLight(0xfff0d0, 0, 40, 0.5, 0.6, 1.5); headL.position.set(0, 0.82, -2.22); myCar.add(headL); headL.target.position.set(0, -1, -14); myCar.add(headL.target)

  // ---- the relief's car (endings) ----
  const relief = car(M.reliefCar); relief.visible = false; add(relief)
  const reliefLight = new THREE.SpotLight(0xfff0d0, 0, 50, 0.45, 0.6, 1.4); reliefLight.position.set(0, 0.8, -2); relief.add(reliefLight); reliefLight.target.position.set(0, -1, -20); relief.add(reliefLight.target)

  // ---- tower path: markers, camp, tower ----
  const tp = ['yard', 'p1', 'p2', 'p3', 'p4', 'p5', 'camp', 'p6', 'p7', 'fork', 'left1', 'p9', 'tower']
  for (let i = 0; i < tp.length - 1; i++) {
    const [ax, az] = nodes[tp[i]], [bx, bz2] = nodes[tp[i + 1]], len = Math.hypot(bx - ax, bz2 - az)
    for (let d = 6; d < len; d += 11) { const x = ax + (bx - ax) * d / len + 1.4, z = az + (bz2 - az) * d / len; box(0.1, 0.9, 0.1, M.marker, x, ground(x, z), z) }
  }
  const camp = new THREE.Group(); camp.position.set(CAMP[0], ground(CAMP[0], CAMP[1]), CAMP[1]); add(camp)
  const tent = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.4, 4), M.tent); tent.position.y = 0.7; tent.rotation.y = Math.PI / 4; camp.add(tent)
  boxes.push({ x0: CAMP[0] - 1, x1: CAMP[0] + 1, z0: CAMP[1] - 1, z1: CAMP[1] + 1 })
  // a camping lantern left on in the snow by the tent, nearly flat
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.2, 8), new THREE.MeshBasicMaterial({ color: 0xffc070 })); lantern.position.set(1.3, 0.1, 1.2); camp.add(lantern)
  const lanternGlow = glow(0xffa040, 1.6, 0.7); lanternGlow.position.copy(lantern.position); camp.add(lanternGlow)
  const lanternLight = new THREE.PointLight(0xffa050, 2.2, 7, 1.6); lanternLight.position.set(1.3, 0.45, 1.2); camp.add(lanternLight)
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13), M.stone); s.position.set(2.4 + Math.cos(a) * 0.4, 0.06, 1.3 + Math.sin(a) * 0.4); camp.add(s) }
  const campChair = new THREE.Group(); campChair.position.set(2.6, 0, 2.3); campChair.rotation.y = Math.atan2(-CAMP[0], -CAMP[1]); camp.add(campChair)
  box(0.5, 0.04, 0.45, M.tent, 0, 0.4, 0, false, campChair); box(0.5, 0.5, 0.04, M.tent, 0, 0.42, -0.22, false, campChair)
  for (const [x, z] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]]) box(0.03, 0.4, 0.03, M.metal, x, 0, z, false, campChair)
  const tower = new THREE.Group(); tower.position.set(TOWER[0], ground(TOWER[0], TOWER[1]), TOWER[1]); add(tower)
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 22, 5), M.metal); leg.position.set(x * 0.65, 11, z * 0.65); leg.rotation.set(z * 0.03, 0, -x * 0.03); tower.add(leg) }
  for (let y = 2; y < 22; y += 2.5) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.4 - y * 0.02, 0.05, 1.4 - y * 0.02), M.metal); r.position.y = y; tower.add(r) }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshBasicMaterial({ color: 0x401010 })); beacon.position.y = 22.2; tower.add(beacon)
  // landmarks you can steer by from far off: the mast's red lamp, seen through the fog
  const beaconGlow = glow(0xff2a18, 2.2); beaconGlow.position.y = 22.2; tower.add(beaconGlow)
  box(0.8, 1.2, 0.5, M.generator, 0, 0, 1.6, false, tower)
  boxes.push({ x0: TOWER[0] - 1.1, x1: TOWER[0] + 1.1, z0: TOWER[1] - 1.2, z1: TOWER[1] + 1.9 })
  const boxLed = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2010 })); boxLed.position.set(0.25, 1.05, 1.86); tower.add(boxLed)

  // the cable from the mast to a junction box in the trees
  const jb = new THREE.Group(); jb.position.set(7, ground(7, -80.5), -80.5); add(jb)
  box(0.1, 1.2, 0.1, M.post, 0, 0, 0, false, jb); box(0.4, 0.45, 0.2, M.generator, 0, 1.0, 0.1, false, jb)
  // Insulated connector on the loose end, a socket and the mast breaker.
  const plug=new THREE.Group();jb.add(plug)
  const socket=cyl(.049,.049,.043,M.knob,0,1.18,.216,32,jb)
  socket.rotation.x=Math.PI/2; socket.position.y=1.2
  for(const [z,r,d,material] of [[-.065,.021,.06,M.metal],[0,.032,.093,M.knob],[.03,.034,.014,M.marker]] as const){
    const part=cyl(r,r,d,material,0,0,z,24,plug);part.rotation.x=Math.PI/2;part.position.y=0
  }
  const flex=cyl(.011,.011,1,M.knob,0,0,0,10,jb)
  const breaker=new THREE.Group();tower.add(breaker);breaker.position.set(0,.82,1.89)
  box(.21,.32,.045,M.knob,0,.66,1.866,false,tower)
  box(.045,.054,.123,M.metal,0,-.027,.058,false,breaker)
  box(.151,.05,.058,M.marker,0,-.025,.12,false,breaker)
  function connect(k:number,angle:number){
    breaker.rotation.x=angle
    plug.position.set(.103*(1-k),.94+.26*k,.303+.17*Math.sin(k*Math.PI))
    plug.rotation.x=-.64*(1-k)
    const start=new THREE.Vector3(.26,.65,.24),end=new THREE.Vector3(0,0,.045).applyQuaternion(plug.quaternion).add(plug.position)
    flex.position.lerpVectors(start,end,.5);flex.scale.y=start.distanceTo(end)
    flex.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize())
  }
  connect(0,.63)
  const jled = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2010 })); jled.position.set(0.12, 1.35, 0.21); jb.add(jled)
  { const a = new THREE.Vector3(TOWER[0], ground(TOWER[0], TOWER[1]) + 1.2, TOWER[1] + 1.4), b2 = new THREE.Vector3(7, ground(7, -80.5) + 1.2, -80.2)
    for (let i = 0; i < 6; i++) { const p0 = a.clone().lerp(b2, i / 6), p1 = a.clone().lerp(b2, (i + 1) / 6); p0.y = ground(p0.x, p0.z) + 1.1; p1.y = ground(p1.x, p1.z) + 1.1
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, p0.distanceTo(p1), 4), M.knob); seg.position.copy(p0).lerp(p1, 0.5); seg.lookAt(p1); seg.rotateX(Math.PI / 2); add(seg)
      if (i) box(0.08, 1.15, 0.08, M.post, p0.x, ground(p0.x, p0.z), p0.z) } }
  // the diesel drum behind the shed
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 36), M.can); drum.position.set(6.4, 0.45, 13.4); add(drum)
  boxes.push({ x0: 6.1, x1: 6.7, z0: 13.1, z1: 13.7 })

  // ---- refuge and the operator's car ----
  // The stone refuge: dry-stone walls, a pitched roof with snow on it, a timber door hanging half open on one
  // hinge, a small window, and a table with a radio inside. You can walk in.
  const hut = new THREE.Group(); hut.position.set(HUT[0], ground(HUT[0], HUT[1]), HUT[1]); hut.rotation.y = 0.5; add(hut)
  const stoneBox = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = box(w, h, d, M.drystone, x, y, z, false, hut), uv = m.geometry.attributes.uv, pos = m.geometry.attributes.position, nor = m.geometry.attributes.normal
    for (let i = 0; i < uv.count; i++) { const side = Math.abs(nor.getX(i)) > 0.5; uv.setXY(i, ((side ? z + pos.getZ(i) : x + pos.getX(i)) + 5) / 1.6, (y + h / 2 + pos.getY(i)) / 1.6) }
    return m
  }
  const HW = 2.1, HD = 1.7, WH = 1.9, T = 0.45, DW = 0.5 // half width, half depth, wall height, wall thickness, half door width
  stoneBox(HW * 2, WH, T, 0, 0, -HD) // back
  stoneBox(T, WH, HD * 2, -HW, 0, 0); stoneBox(T, WH, HD * 2, HW, 0, 0) // sides
  stoneBox(HW - DW, WH, T, -(HW + DW) / 2, 0, HD); stoneBox(HW - DW, WH, T, (HW + DW) / 2, 0, HD) // front, either side of the door
  stoneBox(DW * 2, WH - 1.55, T, 0, 1.55, HD) // over the door
  box(DW * 2 + 0.3, 0.16, T + 0.1, M.door, 0, 1.5, HD, false, hut) // timber lintel
  // gables and the pitched roof, snow along it
  for (const z of [-HD, HD]) { const gab = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-HW - T / 2, 0), new THREE.Vector2(HW + T / 2, 0), new THREE.Vector2(0, 0.95)])), M.drystone); gab.position.set(0, WH, z + (z > 0 ? T / 2 : -T / 2)); if (z < 0) gab.rotation.y = Math.PI; hut.add(gab) }
  for (const sx of [-1, 1]) {
    const len = Math.hypot(HW + 0.5, 0.95) + 0.1, slab = box(len, 0.12, HD * 2 + T + 0.5, M.roof, 0, 0, 0, false, hut)
    slab.position.set(sx * (HW + 0.5) / 2, WH + 0.5, 0); slab.rotation.z = -sx * Math.atan2(0.95, HW + 0.5)
    const sn = new THREE.Mesh(new RoundedBoxGeometry(len - 0.1, 0.12, HD * 2 + T + 0.4, 3, 0.05), M.snowBlock); sn.position.set(0, 0.1, 0); slab.add(sn)
  }
  // a small window in the side wall, dark glass
  box(0.06, 0.45, 0.6, M.glass, HW + T / 2 + 0.01, 1.0, -0.4, false, hut); box(0.08, 0.06, 0.7, M.door, HW + T / 2 + 0.02, 1.47, -0.4, false, hut)
  // the door: hung on its left hinge, half open
  const hutDoorPivot = new THREE.Group(); hutDoorPivot.position.set(-DW, 0, HD + T / 2); hut.add(hutDoorPivot)
  for (let i = 0; i < 4; i++) box(0.245, 1.48, 0.05, M.door, 0.125 + i * 0.25, 0.02, 0, false, hutDoorPivot)
  for (const y of [0.25, 1.2]) box(0.96, 0.09, 0.03, M.door, DW, y, -0.04, false, hutDoorPivot)
  hutDoorPivot.rotation.y = -0.35
  // inside: floor, table, stool, radio
  const FL = 0.22 // the floor sits above the slope so no snow comes through it
  box(HW * 2 - T, FL + 0.4, HD * 2 - T, M.floor, 0, -0.4, 0, false, hut)
  box(1, 0.05, 0.6, M.desk, 0.9, FL + 0.75, -1.0, false, hut); for (const [lx, lz] of [[0.45, -1.25], [1.35, -1.25], [0.45, -0.75], [1.35, -0.75]]) box(0.05, 0.75, 0.05, M.desk, lx, FL, lz, false, hut)
  box(0.35, 0.45, 0.35, M.desk, 0.6, FL, -0.3, false, hut)
  const hutRadio = box(0.25, 0.12, 0.12, M.radio, 0.9, FL + 0.8, -1.0, false, hut)
  const hutLed = new THREE.PointLight(0xff9040, 0, 3, 2); hutLed.position.set(0.9, FL + 1.0, -0.8); hut.add(hutLed)
  { const c = Math.cos(0.5), s = Math.sin(0.5), cx = HUT[0], cz = HUT[1]
    for (const [lx, lz, w, d] of [[0, -HD, HW * 2, T], [-HW, 0, T, HD * 2], [HW, 0, T, HD * 2], [-(HW + DW) / 2, HD, HW - DW, T], [(HW + DW) / 2, HD, HW - DW, T]]) {
      // walls are thin enough here to keep as axis boxes only roughly: sample them as short segments
      const n = Math.max(1, Math.round(Math.max(w, d) / 0.5))
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n - 0.5, px = lx + (w > d ? f * w : 0), pz = lz + (d > w ? f * d : 0)
        const x = cx + px * c + pz * s, z = cz - px * s + pz * c
        boxes.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3 })
      }
    } }
  const opCar = car(M.opCar); opCar.position.set(-33.5, ground(-33.5, -2), -2); opCar.rotation.y = 0.4; add(opCar)
  boxes.push({ x0: -35, x1: -32, z0: -4.2, z1: 0.2 })
  const opDoor = opCar.door; opDoor.rotation.y = -.95
  const opSnow = new THREE.Mesh(new RoundedBoxGeometry(1.38, 0.12, 2.0,4,.06), M.snowBlock); opSnow.position.set(0, 1.62, 0.44); opCar.add(opSnow)

  const {can,lid,keys,tank,cap}=equipment(generator,drum)
  can.position.set(1.3,.185,13); shed.add(can)
  keys.position.set(2.716,1.116,.35);keys.rotation.x=-1.52;cab.add(keys)
  // ---- trees ----
  const trunkG = new THREE.CylinderGeometry(.036,.235,7.7,10); trunkG.translate(0,3.85,0)
  const leafG = boughs()
  const spots: number[][] = []
  let seed = 7
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const keepClear: [number, number, number][] = [[0, 2, 14], [-9.5, 15, 4], [2.5, 12, 6], [CAMP[0] + 2, CAMP[1] + 1, 7], [TOWER[0], TOWER[1] + 2, 7], [HUT[0], HUT[1], 6], [-33.5, -2, 4.5], [2, 31, 8], [7, -80, 4], [-6.5, 24.5, 3.5]]
  for (let tries = 0; tries < 26000 && spots.length < 1700; tries++) {
    const x = MAP.x0 - 10 + rand() * (MAP.x1 - MAP.x0 + 20), z = MAP.z0 - 10 + rand() * (MAP.z1 - MAP.z0 + 20)
    if ((z > 24 && Math.abs(x) < (z < 49 ? 8 : 4.7)) || pathDistance(x, z) < 3.1) continue
    if (Math.abs(x - streamX(z)) < 3.4) continue
    if (keepClear.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue
    if (spots.some(([sx2, sz2]) => Math.abs(sx2 - x) < 2.2 && Math.abs(sz2 - z) < 2.2)) continue
    spots.push([x, z, 0.75 + rand() * 0.7, rand() * 6])
  }
  // a few dead trees and the trees that the light hides between
  const trunks = new THREE.InstancedMesh(trunkG,M.bark,spots.length)
  const leaves = new THREE.InstancedMesh(leafG,foliage,spots.length)
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3()
  spots.forEach(([x, z, s, r], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r); sc.set(s, s * (0.9 + (r % 1) * 0.4), s); ps.set(x, ground(x, z) - 0.2, z)
    mtx.compose(ps, q, sc); trunks.setMatrixAt(i, mtx);
    trees.push([x, z]); const k = Math.floor(x / 4) + ',' + Math.floor(z / 4); if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push([x, z])
  })
  // Bake contact shading into the snow near trunks and buildings.
  for(let i=0;i<gp.count;i++){
    const x=gp.getX(i), z=gp.getZ(i)
    const footprint=(cx:number,cz:number,w:number,d:number)=>Math.hypot(Math.max(0,Math.abs(x-cx)-w),Math.max(0,Math.abs(z-cz)-d))
    let distance=Math.min(footprint(0,0,3,2.5),footprint(2.5,12,1.8,1.5))
    for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++){
      const cell=grid.get((Math.floor(x/4)+a)+','+(Math.floor(z/4)+b))
      if(cell) for(const [tx,tz] of cell) distance=Math.min(distance,Math.hypot(tx-x,tz-z))
    }
    const shade=.29+.71*THREE.MathUtils.smoothstep(distance,0,2.4)
    for(let c=0;c<3;c++) tint[i*3+c]*=shade
  }
  add(trunks); add(leaves)
  trunks.frustumCulled = leaves.frustumCulled = false
  let lastX=Infinity,lastZ=Infinity
  function forest(x:number,z:number) {
    if(Math.hypot(x-lastX,z-lastZ)<3) return
    lastX=x;lastZ=z;leaves.count=0
    spots.forEach(([tx,tz],i)=>{
      if((x-tx)**2+(z-tz)**2<72*72){
        trunks.getMatrixAt(i,mtx);leaves.setMatrixAt(leaves.count++,mtx)
      }
    })
    leaves.instanceMatrix.needsUpdate=true
  }

  // ---- the light between the trees, and the still figure ----
  const treeLight = new THREE.Group(); treeLight.position.set(-6, ground(-6, 34) + 1.4, 34); treeLight.visible = false; add(treeLight)
  const tlSprite = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffd090, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); tlSprite.scale.set(0.35, 0.35, 1); treeLight.add(tlSprite)
  const tlPoint = new THREE.PointLight(0xffc080, 1.2, 6, 2); treeLight.add(tlPoint)
  const figure = creature(); figure.visible = false; add(figure)
  const intruder = creature(); intruder.visible = false; add(intruder)

  // ---- interactables ----
  thing('barrier', 'barrier', 0, 1.0, 28, 'bar', 0, 2.6)
  thing('door', 'door', 0.75, 1.0, 2.5, 'door_out', 0, 1.8)
  thing('dinner', 'dinner', 0.8, 0.8, -0.75, 'table')
  thing('coat', 'coat', 1.5, 1.3, 2.3, 'hook')
  thing('rules', 'rules', 2.3, 1.45, 2.42, 'rack')
  thing('shedDoor', 'shedDoor', 2.5, 1.0, 10.5, 'shed_out')
  thing('can', 'can', 1.3, 0.3, 13.0, 'shed_in')
  thing('generator', 'generator', 3.0, 0.7, 12.6, 'shed_in')
  thing('book', 'book', -0.55, 0.8, 2.02, 'book')
  thing('radio', 'radio', -1.3, 0.9, 2.1, 'seat')
  thing('coffee', 'coffee', 2.7, 1.05, -1.5, 'coffee')
  thing('cup', 'cup', 2.6, .945, -1.15, 'coffee')
  thing('station', 'station', -10, ground(-10, 16) + 1.25, 16, 'station', 0, 2.85)
  thing('handheld', 'handheld', 2.75, 1.1, 0.9, 'rack')
  thing('tent', 'tent', CAMP[0] + 0.6, ground(CAMP[0], CAMP[1]) + 0.6, CAMP[1] + 1, 'camp', 0, 5.5)
  thing('chair', 'chair', CAMP[0] + 2.6, ground(CAMP[0], CAMP[1]) + 0.5, CAMP[1] + 2.3, 'camp', 0, 5.5)
  thing('tin', 'tin', 2.72, 1.08, 0.35, 'rack', 0, 1.9)
  thing('bunk', 'bunk', -2.45, 0.6, -1.4, 'room', 0, 2.0)
  thing('box', 'box', TOWER[0], ground(TOWER[0], TOWER[1]) + 0.8, TOWER[1] + 1.6, 'tower', 2, 2.6)
  thing('car', 'car', -32.5, ground(-32.5, -3) + 0.8, -3, 'opcar', 0, 2.6)
  thing('hut', 'hut', HUT[0] + 0.77, ground(HUT[0], HUT[1]) + 1, HUT[1] + 1.4, 'hut', 0, 3.2)
  thing('desk', 'desk', -1.3, 0.5, 1.9, 'seat')
  thing('mycar', 'mycar', 3.75, 1, 33, 'car', 0, 2.6)
  thing('footprints', 'footprints', -1.5, 0.1, 15.5, 'shed_out', 0, 5)
  thing('junction', 'junction', 7, ground(7, -80.5) + 1.2, -80.3, 'jbox', 2, 2.4)
  thing('drum', 'drum', 6.4, 0.8, 13.3, 'drum', 3, 2.2)
  thing('off', 'off', -1.3, 0.9, 2.1, 'seat')

  // ---- snow falling ----
  const SNOW = 2600 // fixed: flakes in the box that follows the camera
  const flakes = new THREE.BufferGeometry(), fpos = new Float32Array(SNOW * 3)
  for (let i = 0; i < SNOW; i++) fpos.set([rand() * 40 - 20, rand() * 16 - 4, rand() * 40 - 20], i * 3)
  flakes.setAttribute('position', new THREE.BufferAttribute(fpos, 3))
  const snow = new THREE.Points(flakes, M.flake); snow.frustumCulled = false; scene.add(snow)

  return {
    root, forest, connect, plug, breaker, displayWeather, cups, groundMesh, cabinDoor, doorPivot, shedDoor, shedPivot, win, print, sill, placeCup, chair, chair2, coat, boots, rules, book,
    radio, mic, face, tuner, volKnob, lamp, bulb, beaconGlow, winGlow, bridgeLamp, bridgeLight, lanternGlow, bulbMesh, deskGlow, windowGlow, shedBulb, shedBulbMesh, genLight, generator, can, lid, keys, tank, cap, cup, machine,
    handheld, chargeLed, prints, printsOut, treeLight, figure, intruder, myCar, headL, relief, reliefLight, opCar, opDoor, hutRadio, hutLed, hutDoorPivot, boxLed, beacon, jled, tin,
    clock: { hourHand, minHand, group: clock }, snow, plate, glass, camp, tower, hut, bar, pole,
  }
}
export type World = ReturnType<typeof build>

function boughs() {
  const pos:number[]=[],uv:number[]=[],col:number[]=[],idx:number[]=[]
  for(let layer=0;layer<13;layer++){
    const count=layer<9?8:6
    for(let i=0;i<count;i++){
      const a=i*2*Math.PI/count+layer*2.39+hash(layer,i)*.32
      const length=(2.18-layer*.124)*(.76+.35*hash(i,layer))
      const y=1.46+layer*.49+hash(43+i,layer)*.34
      const drop=length*(.25+.35*hash(i,layer+7))-.06*layer
      const base=pos.length/3, load=hash(layer,31+i)
      for(let k=0;k<4;k++) for(let j=0;j<3;j++){
        const f=k/3,w=(j-1)*length*.51,d=length*f
        pos.push(d*Math.cos(a)-w*Math.sin(a),y-drop*f+.1*Math.sin(f*5)-Math.abs(w)*.44,d*Math.sin(a)+w*Math.cos(a))
        uv.push(.30+.175*j,.215+.385*f)
        const frost=Math.max(0,load*.86+.46*(j===1?1:0)-.36+hash(k+i,layer)*.32)
        col.push(frost,0,0)
        const b=base+k*3+j
        if(k<3 && j<2) idx.push(b,b+1,b+3,b+1,b+4,b+3)
      }
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3))
  geo.setIndex(idx);geo.computeVertexNormals()
  return geo
}

function car(mat: THREE.Material) {
  const g = new THREE.Group()
  const trim = new THREE.MeshPhongMaterial({color:0x171b22, shininess:14})
  const alloy = new THREE.MeshPhongMaterial({color:0x929699})
  const amber = new THREE.MeshBasicMaterial({color:0xff9a47})
  function part(w:number,h:number,d:number,m:THREE.Material,x:number,y:number,z:number,parent=g) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w,h,d,2,Math.min(.08,w/4,h/4,d/4)),m)
    mesh.position.set(x,y,z); parent.add(mesh); return mesh
  }
  const door = new THREE.Group(); door.position.set(-.86,0,-.96); g.add(door)
  coachwork(g,door,mat,trim,alloy)
  part(1.55,.09,3.54,trim,0,.315,0)
  for(const s of [-1,1]){
    part(.57,.61,.22,trim,s*.4,1.04,.45)
    part(.34,.24,.14,trim,s*.4,1.4,.46)
    for(const z of [-1.34,1.32]){
      for(const [r,x,m] of [[.35,.82,trim],[.207,.944,alloy],[.115,.96,trim],[.063,.98,alloy]] as const){
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(r,r,r>.3?.24:.036,28),m)
        tire.rotation.z=Math.PI/2; tire.position.set(s*x,.35,z); g.add(tire)
      }
    }
    part(.46,.104,.018,M.snowBlock,0,.408,s*2.208)
  }
  const reflect=mirrors(g,door,mat===M.myCar)
  const wheel = new THREE.Group(); wheel.position.set(-.39,1.008,-.36); g.add(wheel)
  wheel.rotation.x=-.31
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.193,.018,10,48),trim))
  part(.38,.045,.04,trim,0,0,0,wheel); part(.056,.2,.04,trim,0,-.09,0,wheel)
  part(.15,.102,.069,trim,0,0,.02,wheel)
  const panel = document.createElement('canvas'); panel.width=768; panel.height=256
  const ctx=panel.getContext('2d')!
  ctx.fillStyle='#11161c'; ctx.fillRect(0,0,768,256); ctx.textAlign='center'
  for(const x of [136,400]){
    ctx.save(); ctx.translate(x,128); ctx.rotate(-2.28)
    for(let i=0;i<=40;i++){
      ctx.fillStyle=i>34?'#ff5424':'#ffc080'; ctx.fillRect(-2,-114,4,i%5?7:19)
      if(i%5===0){ctx.font='20px monospace';ctx.fillText(String(i*(x===136?.2:4)),0,-70)}
      ctx.rotate(.114)
    }
    ctx.restore()
  }
  ctx.fillStyle='#ffc080'; ctx.font='44px monospace';ctx.fillText('− 6°C',639,115)
  ctx.font='26px monospace'; ctx.fillText('FM  87.5',639,169)
  const map=new THREE.CanvasTexture(panel); map.colorSpace=THREE.SRGBColorSpace
  const instruments=new THREE.Mesh(new THREE.PlaneGeometry(.51,.17),new THREE.MeshBasicMaterial({map}))
  instruments.position.set(-.31,1.026,-.466);g.add(instruments)
  const needles=[-.475,-.3].map(x=>{
    const n=new THREE.Group(); n.position.set(x,1.025,-.462);g.add(n)
    part(.003,.071,.003,amber,0,.035,0,n);return n
  })
  const wiper=new THREE.Group();wiper.position.set(-.61,.95,-1.035);wiper.rotation.x=.58;g.add(wiper)
  const blade=new THREE.Group();wiper.add(blade)
  part(.01,.43,.01,trim,0,.215,0,blade);part(.021,.37,.012,trim,0,.46,0,blade)
  blade.rotation.z=-1.52
  return Object.assign(g,{wheel,blade,door,needles,reflect})
}

// A soft halo that is not swallowed by the fog, so a light can be seen from far off and steered by.
let haloTex: THREE.Texture | null = null
function glow(color: number, size: number, opacity = 0.9) {
  if (!haloTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.15, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); haloTex = new THREE.CanvasTexture(c)
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }))
  sp.scale.set(size, size, 1); return sp
}

