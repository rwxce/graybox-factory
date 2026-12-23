// The workshop: a big die in a small ball vice, a candle that burns a mark for each job, jars of strange parts, and a tray to try a die.
// Three places side by side on one long bench; the camera walks between them. Your row of dice hangs in front of the camera, in pixels, under the buttons.
import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { settings } from '../settings.ts'
import { AXIS, lie, opposite, rng, type Die, type Face, type Lie, type PartId } from '../sim/dice.ts'
import type { Tool } from '../sim/run.ts'
import { DieMesh, quatFor } from './dice.ts'
import { plank, wood } from './set/kit.ts'
import { jar as cellarJar } from './set/props.ts'
import { initPhysics, planThrow, type Plan } from './throw.ts'

export type Rect = { x: number; y: number; w: number; h: number } // the centre and the size, in CSS pixels
export type Place = 'vice' | 'jars' | 'tray'
export type Slot = { die: Die | null; at: Rect; away: boolean } // away: in the vice or under the finger
const FACES: Face[] = [1, 2, 3, 4, 5, 6]
const TAN = Math.tan(THREE.MathUtils.degToRad(15)) // half of a 30 degree lens: a big die without a big nose
const NEAR = 2 // fixed: how far from the eye the row of dice hangs, in front of everything
const SEAT = 1.08 // fixed: centre of the clamped die over the ball of the vice
const PULL = 7 // fixed: how fast a die that was let go loses its spin
const LAZY = 2.4 // fixed: radians a second under which the vice takes it
const JARS_X = -6.2, TRAY_X = 7.2 // fixed: where the jars and the tray stand on the bench
const SMALL = 0.52 // fixed: size of the die thrown in the tray
const SHOT = 192 // fixed: pixels of the picture of a small die
const POT = { x: -1.16, z: -0.62 } // the jug the tools stand in
const WAX = 0.27 // fixed: how much candle a job burns
export const THROWS = 20 // fixed: enough to see lead, few enough to watch
const ORDER = FACES.flatMap((top) => FACES.filter((f) => f !== top && f !== opposite(top)).map((front) => ({ top, front, q: quatFor({ top, front }) })))
const rnd = rng(5), clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x) }
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

// ---------- surfaces, painted by hand once ----------
function paintOn(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, colour = true) {
  const e = document.createElement('canvas'); e.width = w; e.height = h; draw(e.getContext('2d')!)
  const t = new THREE.CanvasTexture(e); t.anisotropy = 4; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t
}
function planks(c: CanvasRenderingContext2D, grey: boolean) {
  const r = rng(11), { width: w, height: h } = c.canvas, n = 4
  for (let i = 0; i < n; i++) {
    const y = i * h / n, l = 24 + r() * 7; c.fillStyle = grey ? '#8a8a8a' : `hsl(${13 + r() * 5} ${38 + r() * 6}% ${l}%)`; c.fillRect(0, y, w, h / n)
    for (let k = 0; k < 150; k++) { const yy = y + r() * h / n, a = 2 + r() * 5, x = r() * w, len = w * (0.15 + r() * 0.6); c.strokeStyle = r() < 0.6 ? `rgba(20,8,10,${0.08 + r() * 0.24})` : `rgba(225,160,100,${0.03 + r() * 0.09})`; c.lineWidth = 0.6 + r() * 1.6; c.beginPath(); c.moveTo(x, yy); c.bezierCurveTo(x + len * 0.3, yy + a, x + len * 0.6, yy - a, x + len, yy + a * 0.4); c.stroke() }
    for (let k = 0; k < 2; k++) { const x = r() * w, yy = y + h / n * (0.3 + r() * 0.4); for (let j = 7; j > 0; j--) { c.strokeStyle = `rgba(22,9,8,${0.5 - j * 0.05})`; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, yy, j * 5, j * 2.1, 0, 0, 7); c.stroke() } }
    c.fillStyle = 'rgba(8,3,8,.85)'; c.fillRect(0, y, w, 3); c.fillStyle = 'rgba(230,170,110,.12)'; c.fillRect(0, y + 3, w, 2)
  }
  for (let k = 0; k < 60; k++) { const x = r() * w, y = r() * h; c.strokeStyle = r() < 0.5 ? 'rgba(15,6,8,.5)' : 'rgba(235,185,130,.16)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 90, y + (r() - 0.5) * 40); c.stroke() }
}
const speckle = (c: CanvasRenderingContext2D, n: number, ink: string[], size: number, seed: number) => { const r = rng(seed), { width: w, height: h } = c.canvas; for (let i = 0; i < n; i++) { c.fillStyle = ink[Math.floor(r() * ink.length)]; c.beginPath(); c.arc(r() * w, r() * h, size * (0.4 + r()), 0, 7); c.fill() } }
const glow = (stops: [number, string][]) => paintOn(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [k, s] of stops) g.addColorStop(k, s); c.fillStyle = g; c.fillRect(0, 0, 64, 64) })
/** What metal and glass reflect: the candle, a dim warm ceiling and a little green from the shelves. */
function room() {
  const w = 64, h = 32, d = new Uint16Array(w * h * 4), put = THREE.DataUtils.toHalfFloat, blob = (x: number, y: number, cx: number, cy: number, s: number) => { const dx = Math.min(Math.abs(x - cx), w - Math.abs(x - cx)); return Math.exp(-(dx * dx + (y - cy) ** 2) / (s * s)) }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const up = y / h, a = blob(x, y, 4, 17, 2.6) * 26, b = blob(x, y, 22, 24, 7) * 1.5, g = blob(x, y, 42, 15, 4) * 0.5, i = (y * w + x) * 4
    d[i] = put(0.055 + 0.05 * up + a + b); d[i + 1] = put(0.035 + 0.02 * up + a * 0.55 + b * 0.72 + g); d[i + 2] = put(0.06 + 0.03 * up + a * 0.2 + b * 0.48 + g * 0.2); d[i + 3] = put(1)
  }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}

// ---------- shapes ----------
const lathe = (points: [number, number][], seg = 24) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg)
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, to?: THREE.Object3D, at: [number, number, number] = [0, 0, 0], shadow = true) => { const o = new THREE.Mesh(g, m); o.position.set(...at); o.castShadow = o.receiveShadow = shadow; to?.add(o); return o }
const tube = (points: THREE.Vector3[], r: number, seg = 16, sides = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg, r, sides)
const std = (color: string, roughness: number, metalness = 0, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more })
function materials() {
  const grain = paintOn(128, 128, (c) => { c.fillStyle = '#8f8f8f'; c.fillRect(0, 0, 128, 128); speckle(c, 700, ['#777', '#a5a5a5', '#5e5e5e'], 1.5, 3) }, false); grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  const teeth = paintOn(128, 256, (c) => { c.fillStyle = '#8f8b92'; c.fillRect(0, 0, 128, 256); for (let i = -128; i < 384; i += 7) { c.lineWidth = 2.6; c.strokeStyle = '#37323c'; c.beginPath(); c.moveTo(0, i); c.lineTo(128, i + 90); c.stroke(); c.lineWidth = 1.3; c.strokeStyle = '#dcd6da'; c.beginPath(); c.moveTo(0, i + 60); c.lineTo(128, i - 40); c.stroke() } })
  const turned = paintOn(16, 128, (c) => { const r = rng(4); for (let y = 0; y < 128; y++) { c.fillStyle = `hsl(18 ${40 + r() * 8}% ${27 + r() * 9}%)`; c.fillRect(0, y, 16, 1) } })
  return {
    iron: std('#5d6379', 0.4, 0.72, { bumpMap: grain, bumpScale: 0.6 }), dark: std('#3b3540', 0.55, 0.8, { bumpMap: grain, bumpScale: 1.2 }), steel: std('#c9c3c8', 0.24, 1), brass: std('#c9963f', 0.3, 0.95, { bumpMap: grain, bumpScale: 0.3 }),
    file: std('#ffffff', 0.45, 0.75, { map: teeth }), wood: std('#ffffff', 0.5, 0, { map: turned }), clay: std('#8a5a48', 0.75, 0, { bumpMap: grain, bumpScale: 1 }), bone: std('#efe3c8', 0.4), cloth: std('#7c4148', 0.95, 0, { bumpMap: grain, bumpScale: 2, side: THREE.DoubleSide }), string: std('#c9a878', 0.9),
    hair: std('#4b3026', 0.9), green: std('#9cc53b', 0.28), molten: std('#c9ccd4', 0.12, 1, { emissive: '#8f96a8', emissiveIntensity: 0.25 }), leather: std('#43283f', 0.8, 0, { bumpMap: grain, bumpScale: 2.5 }),
    glassIn: std('#b8d0b0', 0.1, 0.1, { transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false }), glass: std('#d8e8cc', 0.06, 0.1, { transparent: true, opacity: 0.2, depthWrite: false }), brine: std('#7d9a35', 0.2, 0, { transparent: true, opacity: 0.2, emissive: '#5b7a1c', emissiveIntensity: 0.2, depthWrite: false }),
  }
}
type Mats = ReturnType<typeof materials>
const JAR: [number, number][] = [[0, 0], [0.36, 0], [0.42, 0.03], [0.44, 0.1], [0.44, 0.72], [0.41, 0.82], [0.34, 0.88], [0.33, 0.93], [0.36, 0.95], [0.36, 0.99]]
/** A pickle jar: glass, brine and a cloth cap tied with string. */
function jar(m: Mats, seed: number, seg = 22) {
  const g = new THREE.Group(), glass = lathe(JAR, seg), back = mesh(glass, m.glassIn, g, [0, 0, 0], false), brine = mesh(lathe([[0, 0.05], [0.37, 0.05], [0.405, 0.12], [0.405, 0.7], [0, 0.7]], seg - 2), m.brine, g, [0, 0, 0], false), front = mesh(glass, m.glass, g, [0, 0, 0], false)
  back.renderOrder = 1; brine.renderOrder = 3; front.renderOrder = 4
  const cap = lathe([[0, 1.06], [0.2, 1.055], [0.34, 1.02], [0.375, 0.97], [0.365, 0.92], [0.42, 0.85], [0.46, 0.8]], seg + 10), p = cap.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), out = clamp((0.93 - y) / 0.13), k = 1 + out * 0.09 * Math.sin(a * 9 + seed) + 0.012 * Math.sin(a * 4 + seed); p.setXYZ(i, x * k, y + out * 0.02 * Math.sin(a * 5 + seed * 2), z * k) }
  cap.computeVertexNormals(); const lid = new THREE.Group(); mesh(cap, m.cloth, lid, [0, 0, 0], false); mesh(new THREE.TorusGeometry(0.372, 0.016, 5, 22).rotateX(Math.PI / 2), m.string, lid, [0, 0.915, 0], false); g.add(lid)
  return g
}
/** The eight strange parts, small enough for a jar. */
function part(id: PartId, m: Mats): THREE.Object3D {
  const g = new THREE.Group()
  if (id === 'seven') {
    const pips = [[-1, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [1, 1]]; mesh(new RoundedBoxGeometry(0.42, 0.42, 0.1, 3, 0.04), m.bone, g)
    for (const [x, y] of pips) mesh(new THREE.SphereGeometry(0.036, 10, 6).scale(1, 1, 0.45), x || y ? m.dark : m.green, g, [x * 0.12, y * 0.12, 0.052]); g.rotation.set(-0.15, -0.35, 0.12)
  } else if (id === 'twin') {
    for (const s of [-1, 1]) { const d = new THREE.Group(); mesh(new RoundedBoxGeometry(0.21, 0.21, 0.21, 3, 0.035), m.bone, d); for (const [x, y] of [[-1, 1], [0, 0], [1, -1]]) mesh(new THREE.SphereGeometry(0.02, 8, 5).scale(1, 1, 0.4), m.dark, d, [x * 0.055, y * 0.055, 0.106]); d.position.set(s * 0.15, s * 0.1 - 0.05, 0); d.rotation.set(0.3, s * 0.5, s * 0.3); g.add(d) }
    mesh(tube([v3(-0.15, -0.05), v3(-0.13, 0.17, 0.03), v3(0.02, 0.24), v3(0.15, 0.15)], 0.012, 18, 6), m.string, g)
  } else if (id === 'mirror') {
    mesh(new THREE.CircleGeometry(0.16, 28), std('#f4f8fa', 0.03, 1), g, [0, 0.08, 0.012]); mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 28), m.brass, g, [0, 0.08, 0]); mesh(new THREE.CircleGeometry(0.17, 24).rotateY(Math.PI), m.brass, g, [0, 0.08, -0.01]); mesh(lathe([[0, -0.32], [0.03, -0.31], [0.036, -0.27], [0.018, -0.2], [0.026, -0.14], [0.02, -0.1]], 12), m.brass, g); g.rotation.set(-0.12, 0.25, -0.3)
  } else if (id === 'hiccup') {
    const c: THREE.Vector3[] = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 10; c.push(v3(Math.cos(a) * 0.14, i / 60 * 0.44 - 0.22, Math.sin(a) * 0.14)) } mesh(tube(c, 0.02, 110, 6), m.steel, g); g.rotation.z = 0.35
  } else if (id === 'soap') {
    const s = new RoundedBoxGeometry(0.46, 0.17, 0.3, 4, 0.075); mesh(s, std('#e7a9a0', 0.22), g); mesh(new THREE.TorusGeometry(0.085, 0.009, 6, 26).rotateX(Math.PI / 2).scale(1.5, 1, 1), std('#c98379', 0.4), g, [0, 0.086, 0]); const b = std('#ffffff', 0.04, 0.1, { transparent: true, opacity: 0.4 }); for (const [x, y, r] of [[0.2, 0.17, 0.045], [0.1, 0.24, 0.03], [-0.14, 0.19, 0.055], [-0.02, 0.29, 0.024]]) mesh(new THREE.SphereGeometry(r, 12, 8), b, g, [x, y, 0.05], false); g.rotation.set(0.45, 0.4, 0.15)
  } else if (id === 'ice') {
    mesh(new RoundedBoxGeometry(0.33, 0.33, 0.33, 3, 0.045), std('#cfeaf5', 0.05, 0, { transparent: true, opacity: 0.55, emissive: '#4f90a8', emissiveIntensity: 0.25 }), g, [0, 0, 0], false); mesh(new THREE.IcosahedronGeometry(0.075, 0).scale(1, 1.5, 0.7), std('#ffffff', 0.2, 0, { transparent: true, opacity: 0.7 }), g, [0.03, 0.02, 0], false); g.rotation.set(0.45, 0.6, 0.1)
  } else if (id === 'cat') {
    const t = lathe([[0, 0.3], [0.018, 0.27], [0.05, 0.15], [0.08, 0], [0.09, -0.1], [0.075, -0.16], [0.085, -0.22], [0.05, -0.27], [0, -0.28]], 16), p = t.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.28; p.setX(i, p.getX(i) + y * y * 0.55) } t.computeVertexNormals(); mesh(t, m.bone, g, [-0.05, 0, 0]); g.rotation.z = 0.25
  } else {
    const e: [number, number][] = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI, y = -Math.cos(a); e.push([Math.sin(a) * 0.19 * (1 - y * 0.14), y * 0.25]) } mesh(lathe(e, 22), std('#e8cdb0', 0.38), g); g.rotation.z = 0.3
  }
  return g
}

type Row = { mesh: DieMesh; key: string; stale: boolean; shot: THREE.WebGLRenderTarget; card: THREE.Mesh; shade: THREE.Mesh; born: number }
type Mote = { p: THREE.Vector3; v: THREE.Vector3; life: number; size: number; floor: number }
type Try = { die: DieMesh; plans: { plan: Plan; lie: Lie }[]; tops: Face[]; k: number; t: number; hit: number; heavy: boolean; turn: THREE.Quaternion }

export class BenchView {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(30, 1, 0.3, 40)
  /** The face on top changed: while turning too. */
  onFace: (f: Face) => void = () => {}
  onHit: (force: number, heavy: boolean) => void = () => {}
  onClamp: () => void = () => {}
  onThrow: (face: Face, k: number) => void = () => {}
  top: Face = 1
  private m = materials(); private w = 1; private h = 1
  private place: Place = 'vice'; private view = { c: v3(0, 1.4, 0), w: 3, h: 2, tilt: 0.66, at: { x: 0, y: 0, w: 1, h: 1 } as Rect, fresh: true }; private goal: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private head = new THREE.Group(); private jaws: THREE.Group[] = []; private screw = new THREE.Group(); private cradle = new THREE.Group()
  private die: DieMesh | null = null; private q = new THREE.Quaternion(); private spin = v3(); private held = false; private grip = 1; private to: THREE.Quaternion | null = null; private fly = 1; private from = v3(); private fromSize = 0.2; private bump = 0
  private tools = {} as Record<Tool, THREE.Group>; private hammer = new THREE.Group(); private stream: THREE.Mesh; private blob: THREE.Mesh; private tool: Tool | null = null; private work: { tool: Tool; p: number; from: THREE.Quaternion; seat: THREE.Quaternion; spot: THREE.Vector3 } | null = null; private pile: THREE.Mesh
  private wax: THREE.Mesh; private tip = new THREE.Group(); private flame: THREE.Sprite; private halo: THREE.Sprite; private marks: THREE.Group[] = []; private burn = 1; private burnTo = 1; private candle = new THREE.PointLight('#ffa94a', 14, 0, 1.6); private spot = new THREE.SpotLight('#ffb35a', 46, 14, 0.75, 0.7, 1.7); private flare = 0
  private jars: { group: THREE.Group; inside: THREE.Object3D; id: PartId }[] = []; private jarOn: PartId | null = null; private shelf = new THREE.Group()
  private near = new THREE.Group(); private rows = new Map<number, Row>(); private slots: Slot[] = []; private mat: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; private matKey = ''; private carried: { id: number; x: number; y: number } | null = null
  private studio = new THREE.Scene(); private lensOf = new THREE.PerspectiveCamera(16, 1, 1, 20)
  private motes: Mote[] = []; private dust: THREE.InstancedMesh; private next = 0
  private tray = new THREE.Group(); private trial: Try | null = null

  constructor() {
    const { scene, m } = this; scene.background = new THREE.Color('#1d1420'); scene.fog = new THREE.Fog('#1d1420', 9, 20); scene.environment = room(); scene.environmentIntensity = 0.75
    scene.add(new THREE.HemisphereLight('#6b4a78', '#2a1410', 0.55)); const fill = new THREE.DirectionalLight('#ffd9a8', 0.85); fill.position.set(-1.5, 3, 5); scene.add(fill)
    // the bench, the wall behind it and the shelf with its dim jars
    const relief = paintOn(1024, 512, (c) => planks(c, true), false); relief.wrapS = relief.wrapT = THREE.RepeatWrapping; relief.repeat.set(3.7, 1)
    for (let i = 0, z = -2.2; z < 3.4; i++) { const w = 1.05 + rnd() * 0.5, b = new THREE.Mesh(plank(26, 0.3, w - 0.025, { seed: 60 + i, seg: 40, wear: 0.035, bend: 0.008, shade: 0.9 }), wood('#8a5c42')); b.position.set(0, -0.15 - rnd() * 0.008, z + w / 2); b.receiveShadow = true; scene.add(b); z += w } // the same scarred wood as the table upstairs
    const wall = mesh(new THREE.PlaneGeometry(34, 7), std('#3a2436', 0.95, 0, { bumpMap: relief, bumpScale: 5 }), scene, [0, 3, -3.4], false); wall.receiveShadow = true
    for (const [y, tint] of [[-0.35, '#4a2f28'], [0.18, '#543529']] as const) { const b = new THREE.Mesh(plank(34, 0.5, 0.2, { seed: 30 + y * 10, seg: 50, wear: 0.03, bend: 0.01, shade: 0.55 }), wood(tint)); b.position.set(0, y, -3.2); this.shelf.add(b) }
    const board = new THREE.Mesh(plank(34, 0.13, 0.75, { seed: 9, seg: 50, wear: 0.03, bend: 0.01, shade: 0.7 }), wood('#6d4636')); board.position.set(0, 0.5, -2.85); board.receiveShadow = true; this.shelf.add(board)
    const dim = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: paintOn(128, 64, (c) => { c.scale(1, 0.5); const g = c.createRadialGradient(64, 64, 18, 64, 64, 64); g.addColorStop(0, 'rgba(8,3,6,.92)'); g.addColorStop(0.55, 'rgba(8,3,6,.6)'); g.addColorStop(1, 'rgba(8,3,6,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128) }) }) // what makes a jar stand on its shelf
    for (const [x, odd, seed] of [[-2.1, 'teeth', 1], [-1, undefined, 4], [1.7, 'fish', 7], [2.8, undefined, 2], [-7.3, undefined, 5]] as const) { const j = cellarJar(seed, { odd, bright: odd ? 0.4 : 0.26 }); j.position.set(x, 0.56, -2.92); j.scale.setScalar(0.5 + (seed % 3) * 0.05); this.shelf.add(j)
      const foot = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.6).rotateX(-Math.PI / 2), dim); foot.position.set(x, 0.572, -2.86); foot.renderOrder = 1; this.shelf.add(foot) } scene.add(this.shelf)
    this.vice(); this.toolbox(); scene.onBeforeRender = (to) => this.photograph(to as THREE.WebGLRenderer)
    this.lensOf.position.set(1.9, 4.2, 5.2); this.lensOf.lookAt(0, 0, 0); this.studio.add(new THREE.HemisphereLight('#ffe2c0', '#4a2c44', 1.5)); const key = new THREE.DirectionalLight('#ffd29a', 3.4); key.position.set(3, 5, 1.5); this.studio.add(key)
    this.stream = mesh(new THREE.CylinderGeometry(0.026, 0.04, 1, 8), m.molten, scene, [0, 0, 0], false); this.blob = mesh(new THREE.SphereGeometry(0.085, 14, 8).scale(1, 0.35, 1), m.green, this.head, [0, 0, 0], false); this.stream.visible = this.blob.visible = false
    const heap = lathe([[0, 0.1], [0.12, 0.085], [0.3, 0.035], [0.52, 0.008], [0.62, 0]], 26), hp = heap.attributes.position as THREE.BufferAttribute; for (let i = 0; i < hp.count; i++) hp.setY(i, hp.getY(i) * (0.7 + 0.6 * rnd())); heap.computeVertexNormals(); this.pile = mesh(heap, std('#dccba4', 1), scene, [0.45, 0.002, 1.05])
    const spill = mesh(new THREE.PlaneGeometry(3.4, 1.9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: paintOn(512, 256, (c) => { const r = rng(8); for (let i = 0; i < 1500; i++) { const a = r() * 7, d = Math.sqrt(-Math.log(1 - r() * 0.97)) * 0.3; c.fillStyle = `rgba(239,227,200,${0.15 + r() * 0.5})`; c.beginPath(); c.arc(256 + Math.cos(a) * d * 400, 128 + Math.sin(a) * d * 200, 0.6 + r() * 1.7, 0, 7); c.fill() } }), transparent: true, roughness: 1, depthWrite: false }), scene, [0.15, 0.006, 0.8], false); spill.receiveShadow = true
    // the candle: a mark of red wax and a brass pin for each job, as in the old candle clocks
    const stand = new THREE.Group(); stand.position.set(1.42, 0, -0.25); scene.add(stand)
    mesh(lathe([[0, 0], [0.42, 0], [0.44, 0.03], [0.4, 0.06], [0.16, 0.1], [0.08, 0.16], [0.065, 0.3], [0.12, 0.36], [0.065, 0.42], [0.06, 0.66], [0.1, 0.72], [0.3, 0.78], [0.33, 0.83], [0.3, 0.83], [0.2, 0.8], [0, 0.8]], 24), m.brass, stand, [0, 0, 0], false)
    const gradient = paintOn(4, 64, (c) => { const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#7a4a28'); g.addColorStop(1, '#160a06'); c.fillStyle = g; c.fillRect(0, 0, 4, 64) })
    const waxy = std('#ecd6ac', 0.45, 0, { emissive: '#ff9a3c', emissiveMap: gradient, emissiveIntensity: 0.85 }), plainWax = std('#ecd2a4', 0.45, 0, { emissive: '#ff8a30', emissiveIntensity: 0.16 })
    this.wax = mesh(new THREE.CylinderGeometry(0.15, 0.16, 1, 20).translate(0, 0.5, 0), waxy, stand, [0, 0.8, 0], false); mesh(lathe([[0.27, 0], [0.24, 0.035], [0.18, 0.06], [0.15, 0.12]], 18), plainWax, stand, [0, 0.8, 0], false)
    for (let i = 0; i < 3; i++) { const g = new THREE.Group(); mesh(new THREE.TorusGeometry(0.156, 0.014, 6, 24).rotateX(Math.PI / 2), std('#b3382a', 0.4), g, [0, 0, 0], false); const pin = mesh(lathe([[0, 0], [0.012, 0], [0.012, 0.09], [0.034, 0.095], [0.03, 0.115], [0, 0.12]], 10), m.brass, g, [-0.08, 0, 0.13]); pin.rotation.set(Math.PI / 2, 0, 0.5); stand.add(g); this.marks.push(g) }
    mesh(lathe([[0, -0.01], [0.09, -0.015], [0.12, 0.012], [0.15, 0.02], [0.164, 0], [0.156, -0.05]], 20), plainWax, this.tip, [0, 0, 0], false); for (const [a, l] of [[0.5, 0.2], [2.1, 0.11], [2.7, 0.27], [4.4, 0.15]]) mesh(lathe([[0, -l], [0.026, -l + 0.02], [0.022, -l * 0.5], [0.014, 0], [0, 0.012]], 8), plainWax, this.tip, [Math.cos(a) * 0.152, 0, Math.sin(a) * 0.152], false)
    mesh(tube([v3(0, 0), v3(0.004, 0.04), v3(0.018, 0.075)], 0.011, 6, 5), m.dark, this.tip, [0, 0, 0], false)
    const fire = paintOn(64, 128, (c) => { const shape = (k: number, s: string) => { c.fillStyle = s; c.beginPath(); c.moveTo(32, 122 - 108 * k); c.bezierCurveTo(36 + 12 * k, 122 - 58 * k, 34 + 24 * k, 120 - 30 * k, 32, 120); c.bezierCurveTo(30 - 24 * k, 120 - 30 * k, 28 - 12 * k, 122 - 58 * k, 32, 122 - 108 * k); c.fill() }; for (const [from, step, ink] of [[1, 0.03, '#ff8a1e'], [0.8, 0.025, '#ffc65a'], [0.58, 0.03, '#fff4d0']] as const) for (let i = 0; i < 9; i++) { c.globalAlpha = 0.24; shape(from - i * step, ink) } })
    this.flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: fire, transparent: true, depthWrite: false, fog: false })); this.flame.center.set(0.5, 0.08); this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow([[0, 'rgba(255,176,72,.55)'], [0.35, 'rgba(255,140,50,.16)'], [1, 'rgba(255,120,40,0)']]), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); this.halo.scale.setScalar(2); this.tip.add(this.flame, this.halo); stand.add(this.tip)
    this.spot.castShadow = true; this.spot.shadow.mapSize.set(1024, 1024); this.spot.shadow.bias = -0.0006; this.spot.shadow.normalBias = 0.02; this.spot.shadow.radius = 5; this.spot.shadow.camera.near = 0.4; this.spot.shadow.camera.far = 9; scene.add(this.candle, this.spot, this.spot.target)
    const shine = new THREE.PointLight('#ffc98a', 11, 7, 1.5); shine.position.set(JARS_X + 0.5, 1.5, 2.3); scene.add(shine)
    // the tray to try a die in: a leather floor and four turned rails
    this.tray.position.set(TRAY_X, 0, 0.1); scene.add(this.tray); mesh(new RoundedBoxGeometry(3.3, 0.08, 2.3, 1, 0.03), m.leather, this.tray, [0, 0.04, 0]); const rail = (l: number, x: number, z: number, turn: number) => { const r = mesh(lathe([[0, -l / 2 - 0.07], [0.05, -l / 2 - 0.06], [0.08, -l / 2], [0.055, -l / 2 + 0.05], [0.07, -l / 2 + 0.12], [0.07, l / 2 - 0.12], [0.055, l / 2 - 0.05], [0.08, l / 2], [0.05, l / 2 + 0.06], [0, l / 2 + 0.07]], 12), m.wood, this.tray, [x, 0.12, z]); r.rotation.set(turn ? Math.PI / 2 : 0, 0, turn ? 0 : Math.PI / 2) }
    rail(3.3, 0, -1.18, 0); rail(3.3, 0, 1.18, 0); rail(2.3, -1.66, 0, 1); rail(2.3, 1.66, 0, 1)
    this.dust = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.02), new THREE.MeshStandardMaterial({ roughness: 1 }), 90); this.dust.frustumCulled = false; scene.add(this.dust); for (let i = 0; i < 90; i++) { this.motes.push({ p: v3(0, -9, 0), v: v3(), life: 0, size: 0, floor: 0 }); this.dust.setColorAt(i, new THREE.Color('#efe3c8')) }
    this.mat = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, fog: false, toneMapped: false })); this.mat.renderOrder = 8; this.near.add(this.mat); scene.add(this.near); this.setJobs(0, true)
  }
  private vice() {
    const { m, head } = this, base = lathe([[0, 0], [0.74, 0], [0.78, 0.04], [0.76, 0.12], [0.66, 0.17], [0.6, 0.24], [0.63, 0.29], [0.6, 0.34], [0.52, 0.34], [0, 0.3]], 32); mesh(base, m.dark, this.scene); mesh(new THREE.SphereGeometry(0.55, 24, 12), m.iron, this.scene, [0, 0.52, 0], false)
    head.position.set(0, 0.52, 0); head.quaternion.setFromAxisAngle(v3(0, 1, 0), -0.34).multiply(new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), 0.44)); this.scene.add(head)
    mesh(lathe([[0, 0.36], [0.5, 0.36], [0.66, 0.4], [0.69, 0.44], [0.69, 0.5], [0.66, 0.53], [0, 0.53]], 32), m.iron, head); mesh(new THREE.TorusGeometry(0.69, 0.012, 6, 36).rotateX(Math.PI / 2), m.brass, head, [0, 0.47, 0], false)
    mesh(new RoundedBoxGeometry(1.86, 0.16, 0.62, 2, 0.03), m.dark, head, [0, 0.5, 0]) // the bed the jaws slide on
    for (const z of [-0.2, 0.2]) mesh(new RoundedBoxGeometry(1.72, 0.06, 0.1, 1, 0.02), m.steel, head, [0, 0.575, z])
    const side = new THREE.Shape(); side.moveTo(0, 0); side.lineTo(0, 0.44); side.lineTo(0.05, 0.47); side.lineTo(0.12, 0.46); side.quadraticCurveTo(0.17, 0.26, 0.3, 0.17); side.lineTo(0.32, 0.1); side.lineTo(0.32, 0); side.closePath()
    const jaw = toCreasedNormals(new THREE.ExtrudeGeometry(side, { depth: 0.66, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 2, curveSegments: 8 }).translate(0.02, 0, -0.33), 0.6)
    for (const s of [-1, 1]) { const g = new THREE.Group(); const j = mesh(jaw, m.iron, g); if (s < 0) j.rotation.y = Math.PI; for (let i = 0; i < 6; i++) mesh(new RoundedBoxGeometry(0.02, 0.03, 0.6, 1, 0.006), m.leather, g, [s * 0.008, 0.08 + i * 0.062, 0], false); for (const z of [-0.2, 0.2]) mesh(lathe([[0, 0.02], [0.034, 0.018], [0.04, 0]], 10), m.brass, g, [s * 0.2, 0.235, z], false).rotation.z = -s * 0.75; mesh(new RoundedBoxGeometry(0.34, 0.1, 0.6, 1, 0.02), m.iron, g, [s * 0.18, -0.02, 0]); g.position.y = 0.6; head.add(g); this.jaws.push(g) }
    // the screw that closes it, with the bar you turn it by
    mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 12).rotateZ(Math.PI / 2), m.steel, this.screw, [0.08, 0, 0]); mesh(lathe([[0, 0], [0.08, 0.005], [0.09, 0.05], [0.08, 0.13], [0, 0.14]], 14).rotateZ(-Math.PI / 2), m.iron, this.screw, [0.26, 0, 0]); mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), m.steel, this.screw, [0.33, 0, 0]); for (const y of [-0.25, 0.25]) mesh(new THREE.SphereGeometry(0.036, 10, 8), m.iron, this.screw, [0.33, y, 0]); this.screw.position.set(0.3, 0.08, 0); this.jaws[1].add(this.screw)
    for (const o of [head, this.screw]) o.traverse((x) => { x.castShadow = false }); for (const j of this.jaws) j.children[0].castShadow = true // the die, the jaws, the base and the tools are shadow enough
    head.add(this.cradle)
  }
  private toolbox() { // each one along Y with its working end at the origin, pointing down
    const { m } = this, g = (['paint', 'lead', 'file'] as Tool[]).map((k) => { const x = new THREE.Group(); this.tools[k] = x; this.scene.add(x); return x })
    mesh(lathe([[0, 0], [0.018, 0.03], [0.045, 0.09], [0.052, 0.14]], 12), m.green, g[0]); mesh(lathe([[0.052, 0.14], [0.056, 0.2], [0.05, 0.27]], 12), m.hair, g[0]); mesh(lathe([[0.052, 0.26], [0.056, 0.28], [0.052, 0.3], [0.056, 0.32], [0.044, 0.44], [0.036, 0.46]], 14), m.brass, g[0]); mesh(lathe([[0.036, 0.45], [0.05, 0.56], [0.054, 0.68], [0.036, 0.9], [0.024, 1.2], [0.018, 1.42], [0, 1.44]], 14), m.wood, g[0])
    // Liquid metal: dark skin at the rim, a bright eye where the candle looks in.
    const pool = new THREE.MeshBasicMaterial({ map: paintOn(256, 256, (c) => { const b = c.createRadialGradient(120, 120, 10, 128, 128, 128); b.addColorStop(0, '#8b8c98'); b.addColorStop(0.6, '#62626f'); b.addColorStop(0.86, '#393742'); b.addColorStop(1, '#17131a'); c.fillStyle = b; c.fillRect(0, 0, 256, 256); const r = rng(12); for (let i = 0; i < 9; i++) { c.strokeStyle = `rgba(214,216,228,${0.06 + r() * 0.12})`; c.lineWidth = 2 + r() * 5; c.beginPath(); c.ellipse(128 + r() * 24 - 12, 128 + r() * 24 - 12, 30 + r() * 70, 24 + r() * 60, r() * 3, r() * 6, r() * 6 + 1.6); c.stroke() } c.translate(168, 92); c.rotate(0.5); c.scale(1, 0.5); const g = c.createRadialGradient(0, 0, 0, 0, 0, 52); g.addColorStop(0, '#fff6dc'); g.addColorStop(0.3, '#ffcf83'); g.addColorStop(1, '#ffb64800'); c.fillStyle = g; c.fillRect(-60, -60, 120, 120) }) })
    const bowl = new THREE.Group(); mesh(lathe([[0, -0.2], [0.1, -0.19], [0.19, -0.12], [0.23, 0], [0.24, 0.02], [0.215, 0.02], [0.2, 0], [0.16, -0.09], [0, -0.13]], 22), m.dark, bowl); mesh(new THREE.CircleGeometry(0.205, 40).rotateX(-Math.PI / 2), pool, bowl, [0, -0.012, 0], false); mesh(tube([v3(0.21, 0.01), v3(0.34, 0.06), v3(0.5, 0.24), v3(0.6, 0.5)], 0.028, 14, 8), m.iron, bowl); const grip = mesh(lathe([[0, 0], [0.04, 0.01], [0.055, 0.1], [0.045, 0.24], [0.058, 0.38], [0.04, 0.44], [0, 0.45]], 14), m.wood, bowl, [0.59, 0.46, 0]); grip.rotation.z = -0.36; g[1].add(bowl); bowl.name = 'bowl'; mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.06, 6, 1, true).rotateZ(Math.PI / 2), m.dark, bowl, [-0.235, 0.0, 0], false)
    const blade = new RoundedBoxGeometry(0.16, 1.05, 0.05, 1, 0.012).translate(0, 0.525, 0), p = blade.attributes.position as THREE.BufferAttribute, uv = blade.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i); uv.setXY(i, p.getX(i) / 0.16 + 0.5, y); p.setX(i, p.getX(i) * (0.55 + 0.45 * Math.min(1, y / 0.45))) } blade.computeVertexNormals()
    mesh(blade, m.file, g[2]); mesh(new THREE.CylinderGeometry(0.022, 0.045, 0.12, 8), m.steel, g[2], [0, 1.1, 0]); mesh(lathe([[0.045, 0], [0.05, 0.04]], 12), m.brass, g[2], [0, 1.12, 0]); mesh(lathe([[0.048, 0.04], [0.06, 0.1], [0.078, 0.22], [0.07, 0.36], [0.082, 0.44], [0.06, 0.5], [0, 0.52]], 14), m.wood, g[2], [0, 1.12, 0])
    mesh(lathe([[0, -0.17], [0.075, -0.165], [0.085, -0.14], [0.085, -0.06], [0.055, -0.04], [0.055, 0.04], [0.085, 0.06], [0.085, 0.14], [0.07, 0.17], [0, 0.17]], 16), m.iron, this.hammer); mesh(lathe([[0, -0.08], [0.028, -0.08], [0.026, 0.3], [0.042, 0.6], [0.038, 0.82], [0, 0.85]], 12), m.wood, this.hammer).rotation.z = -Math.PI / 2; this.scene.add(this.hammer); this.hammer.visible = false
    const pot = lathe([[0, 0], [0.28, 0], [0.32, 0.04], [0.36, 0.22], [0.35, 0.42], [0.3, 0.54], [0.31, 0.6], [0.34, 0.62], [0.31, 0.63], [0.27, 0.58], [0.3, 0.42], [0.3, 0.1], [0, 0.08]], 26); mesh(pot, m.clay, this.scene, [POT.x, 0, POT.z])
  }

  // ---------- what the screen says ----------
  size(w: number, h: number) { this.w = w; this.h = h; this.camera.aspect = w / h; this.view.fresh = true }
  /** Where the picture has to be centred, in pixels. */
  frame(at: Rect) { this.goal = at }
  go(p: Place) { this.place = p }
  /** The leather under the buttons, and the dice that lie on it. */
  row(slots: Slot[], mat: Rect, sockets: Rect[]) {
    this.slots = slots; const ids = new Set(slots.map((s) => s.die?.id))
    for (const [id, r] of this.rows) if (!ids.has(id)) { this.near.remove(r.card, r.shade); r.mesh.dispose(); r.shot.dispose(); (r.card.material as THREE.Material).dispose(); this.rows.delete(id) }
    for (const { die } of slots) if (die) {
      const key = JSON.stringify(die); let r = this.rows.get(die.id); if (r?.key === key) continue
      if (r) { r.mesh.refresh(die); r.key = key; r.stale = true; continue }
      const shot = new THREE.WebGLRenderTarget(SHOT, SHOT, { type: THREE.HalfFloatType, samples: 4 }), card = new THREE.Mesh(this.mat.geometry, new THREE.MeshBasicMaterial({ map: shot.texture, fog: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), shade = new THREE.Mesh(this.mat.geometry, SHADE())
      shade.renderOrder = 9; card.renderOrder = 10; this.near.add(card, shade); r = { mesh: new DieMesh(die), key, stale: true, shot, card, shade, born: 0 }; this.rows.set(die.id, r)
    }
    const key = [mat.w, mat.h, ...sockets.flatMap((s) => [s.x - mat.x, s.y - mat.y, s.w, s.h])].map(Math.round).join(); if (key === this.matKey) { this.mat.userData.at = mat; return }
    this.matKey = key; this.mat.userData.at = mat; this.mat.material.map?.dispose(); const d = Math.min(2, devicePixelRatio || 1)
    this.mat.material.map = paintOn(Math.max(2, Math.round(mat.w * d)), Math.max(2, Math.round(mat.h * d)), (c) => leather(c, d, mat, sockets)); this.mat.material.needsUpdate = true
  }
  /** Small dice are photographed once, when they change: ten of them live would cost more than the whole workshop. */
  private photograph(to: THREE.WebGLRenderer) {
    for (const r of this.rows.values()) if (r.stale) {
      r.stale = false; const die = this.slots.find((s) => s.die && this.rows.get(s.die.id) === r)?.die; if (!die) continue
      const was = to.getRenderTarget(), colour = to.getClearColor(new THREE.Color()), a = to.getClearAlpha(), shadows = to.shadowMap.autoUpdate; r.mesh.group.quaternion.copy(quatFor(lieOf(die))); this.studio.add(r.mesh.group)
      to.shadowMap.autoUpdate = false; to.setRenderTarget(r.shot); to.setClearColor(0, 0); to.clear(); to.render(this.studio, this.lensOf); to.setRenderTarget(was); to.setClearColor(colour, a); to.shadowMap.autoUpdate = shadows; this.studio.remove(r.mesh.group)
    }
  }
  carry(c: { id: number; x: number; y: number } | null) { this.carried = c }

  // ---------- the die in the vice ----------
  hold(d: Die, start: Lie, from: Rect | null) {
    this.drop(); this.filed = [...d.file]; this.die = new DieMesh(d, false, true); this.die.group.traverse((o) => { o.castShadow = o.receiveShadow = true }); this.cradle.add(this.die.group); this.q.copy(this.filed.includes(start.top) ? this.seatOf(start.top).q : quatFor(start)); this.to = null; this.spin.set(0, 0, 0); this.face(start.top); this.grip = 0
    if (from) { this.fly = 0; this.lens(); const k = this.scaleAt(NEAR); this.camera.updateMatrixWorld(); this.from.set((from.x - this.view.at.x) * k, -(from.y - this.view.at.y) * k, -NEAR).applyMatrix4(this.camera.matrixWorld); this.head.updateMatrixWorld(); this.head.worldToLocal(this.from); this.fromSize = 34 * k } else { this.fly = 1; this.grip = 1 }
  }
  drop() { if (this.die) { this.cradle.remove(this.die.group); this.die.dispose(); this.die = null } this.held = false; this.work = this.back = null; this.blob.visible = this.stream.visible = this.hammer.visible = false }
  changed(d: Die) { this.filed = [...d.file]; this.die?.refresh(d); this.die?.group.traverse((o) => { o.castShadow = o.receiveShadow = true }); this.bump = 1 }
  private face(f: Face) { if (f !== this.top) { this.top = f; this.onFace(f) } }
  private nearest(top?: Face) { let best = ORDER[0], far = -1; for (const o of ORDER) { if (top && o.top !== top) continue; const k = Math.abs(o.q.dot(this.q)); if (k > far) { far = k; best = o } } return best }
  grab() { if (!this.die || this.work) return false; this.back = null; this.held = true; this.to = null; this.spin.set(0, 0, 0); return true }
  private turn = new THREE.Quaternion(); private axis = v3()
  private rotate(w: THREE.Vector3, k: number) { const a = w.length() * k; if (a > 1e-6) this.q.premultiply(this.turn.setFromAxisAngle(this.axis.copy(w).normalize(), a)).normalize(); this.face(this.nearest().top) }
  /** The finger moved: the side you see goes with it. */
  drag(dx: number, dy: number, dt: number) {
    if (!this.held) return; const r = 0.58 / this.scaleAt(this.far()), w = v3(dy / r, dx / r, 0).applyQuaternion(this.camera.quaternion).applyQuaternion(this.turn.copy(this.head.quaternion).invert())
    this.rotate(w, 1); this.spin.lerp(w.multiplyScalar(1 / Math.max(0.006, dt)), 0.5).clampLength(0, 22)
  }
  /** One quarter turn, from the keyboard. */
  nudge(x: number, y: number) { this.held = false; this.to = null; const w = v3(y, x, 0); this.turn.setFromAxisAngle(w, Math.PI / 2); const q = this.nearest().q.clone().premultiply(this.turn), o = ORDER.reduce((a, b) => (Math.abs(b.q.dot(q)) > Math.abs(a.q.dot(q)) ? b : a)); this.to = o.q; this.face(o.top) }
  release(still: boolean) { if (!this.held) return; this.held = false; if (still) this.spin.set(0, 0, 0) }
  show(f: Face) { if (!this.die || this.work) return; this.held = false; this.spin.set(0, 0, 0); this.to = this.seatOf(f).q; this.face(f) }
  /** A filed face is shown with its lost corner on the left edge, where the die is seen to be short of a piece. */
  private filed: Face[] = []
  private seatOf(f: Face) { if (!this.filed.includes(f)) return this.nearest(f); const c = v3(...CORNER[f]); return ORDER.find((o) => { if (o.top !== f) return false; const q = c.clone().applyQuaternion(o.q); return q.x > 0 && q.z > 0 }) ?? this.nearest(f) }
  /** The face of the big die under a point of the page. */
  faceAt(x: number, y: number): Face | null {
    if (!this.die) return null; const k = this.scaleAt(1), o = this.camera.position.clone(), d = v3((x - this.view.at.x) * k, -(y - this.view.at.y) * k, -1).applyQuaternion(this.camera.quaternion), inv = this.die.group.matrixWorld.clone().invert(); o.applyMatrix4(inv); d.transformDirection(inv)
    const hit = new THREE.Ray(o, d).intersectBox(new THREE.Box3(v3(-0.5, -0.5, -0.5), v3(0.5, 0.5, 0.5)), v3()); if (!hit) return null
    return FACES.reduce((a, f) => (hit.dot(this.axis.set(...AXIS[f])) > hit.dot(v3(...AXIS[a])) ? f : a), 1 as Face)
  }
  /** Which way a finger has to go to bring this face up. */
  wayTo(f: Face): 'up' | 'down' | 'left' | 'right' | null { const a = v3(...AXIS[f]).applyQuaternion(this.q); return a.y > 0.8 ? null : a.z < -0.5 ? 'down' : a.x > 0.5 ? 'left' : a.x < -0.5 ? 'right' : 'up' }
  get steady() { return !this.held && !this.to && this.fly >= 1 && this.grip > 0.9 && this.spin.lengthSq() < 0.01 }

  // ---------- tools ----------
  take(t: Tool | null) { this.tool = t }
  /** The tools standing in the pot. */
  have(list: Tool[]) { for (const k of Object.keys(this.tools) as Tool[]) this.tools[k].visible = list.includes(k) }
  /** p from 0 to 1 while the button is held. */
  working(tool: Tool, p: number, pips: number) {
    if (!this.work) {
      const f = this.nearest().top, corner = v3(...CORNER[f]), all = ORDER.filter((o) => o.top === f), near = this.nearest(f)
      const seat = tool === 'file' ? all.find((o) => { const c = corner.clone().applyQuaternion(o.q); return c.x > 0 && c.z > 0 })! : near // the corner that goes comes to the front
      this.to = null; this.spin.set(0, 0, 0); this.work = { tool, p: 0, from: this.q.clone(), seat: seat.q, spot: newPip(f, pips).applyQuaternion(near.q) }
    }
    const w = this.work, crossed = (k: number) => w.p < k && p >= k
    if (tool === 'file') for (let i = 1; i <= 4; i++) if (crossed(i * 0.23)) this.puff(9, '#efe3c8', v3(0.4, SEAT + 0.42, 0.42), 1.1)
    if (tool === 'paint') for (const k of [0.45, 0.8]) if (crossed(k)) this.puff(3, '#9cc53b', v3(w.spot.x, SEAT + 0.55, w.spot.z), 0.8)
    if (tool === 'lead') { if (crossed(0.35)) this.puff(6, '#ffb648', v3(0, SEAT + 0.55, 0), 1.3); for (const k of [0.72, 0.84, 0.96]) if (crossed(k)) { this.bump = 0.6; this.onHit(0.6, true); this.puff(5, '#c9ccd4', v3(0, SEAT + 0.55, 0), 1.4) } }
    w.p = p
  }
  /** Finished or let go too soon. */
  stop(done: boolean) { const w = this.work; if (!w) return; this.work = null; this.blob.visible = this.stream.visible = this.hammer.visible = false; if (w.tool === 'lead') this.back = { in: done ? 0.55 : 0, face: this.nearestOf(w.seat) }; if (w.tool === 'file' && done) this.back = { in: 0.45, face: this.nearestOf(w.seat) } // seen where it was made, then the die turns it away from the jaw
    if (done) this.puff(12, w.tool === 'paint' ? '#9cc53b' : '#efe3c8', v3(0, SEAT + 0.55, 0), 1.8) }
  private back: { in: number; face: Face } | null = null // the lead goes in from below: a look at it, and the die turns over again
  private nearestOf(q: THREE.Quaternion) { let b = ORDER[0], k = -1; for (const o of ORDER) { const d = Math.abs(o.q.dot(q)); if (d > k) { k = d; b = o } } return b.top }
  setPile(k: number) { const s = 0.5 + Math.min(1, k * 0.14); this.pile.scale.set(s, s * 1.2, s) }
  setJobs(n: number, now = false) { this.burnTo = 0.2 + n * WAX; if (now) this.burn = this.burnTo; else this.flare = 1 }
  /** Where the flame is on the page, for the label under it. */
  candleAt() { return this.onPage(v3(1.42, 0.8 + this.burn, -0.25)) }

  // ---------- strange parts ----------
  offer(ids: PartId[]) {
    if (ids.join() === this.jars.map((j) => j.id).join()) return
    for (const j of this.jars) this.scene.remove(j.group); this.jarOn = null
    this.jars = ids.map((id, i) => { const g = jar(this.m, i * 2 + 1), inside = part(id, this.m); inside.position.y = 0.41; inside.scale.setScalar(1.18); inside.traverse((o) => { o.renderOrder = 2; o.castShadow = false }); const hang = new THREE.Group(); hang.add(inside); g.add(hang); g.position.set(JARS_X + (i - (ids.length - 1) / 2) * 1.12, 0, 0); this.scene.add(g); return { group: g, inside: hang, id } })
  }
  pickJar(id: PartId | null) { this.jarOn = id }
  /** The box round a jar on the page, with room below for its name. */
  jarAt(i: number) { const { x, y } = this.jars[i].group.position, a = this.onPage(v3(x - 0.5, y + 0.5, 0)), b = this.onPage(v3(x + 0.5, y + 0.5, 0)), c = this.onPage(v3(x, y + 1.14, 0)), d = this.onPage(v3(x, y, 0.44)), h = d.y - c.y + 28; return { x: (a.x + b.x) / 2, y: c.y + h / 2, w: b.x - a.x, h } }
  fitted() { this.puff(26, '#9cc53b', v3(0, SEAT + 0.4, 0), 2.6); this.bump = 1 }

  // ---------- trying it ----------
  async startTrial(d: Die, tops: Face[]) {
    this.endTrial(); await initPhysics(); const heavy = !!d.lead, die = new DieMesh(d, false, true), r = rng(Math.floor(rnd() * 1e9)), t: Try = { die, plans: [], tops, k: 0, t: 0, hit: 0, heavy, turn: new THREE.Quaternion() }
    die.group.traverse((o) => { o.castShadow = o.receiveShadow = true }); die.group.scale.setScalar(SMALL); die.group.visible = false; this.tray.add(die.group); this.trial = t; this.plan(t, r); this.trialRnd = r
  }
  private trialRnd = rnd
  private plan(t: Try, r: () => number) { const l = lie(t.tops[0], r); t.plans.push({ lie: l, plan: planThrow({ lies: [l], heavy: [t.heavy], from: [2.5, 2.4, 1.6], box: { x: 2.7, z0: -1.75, z1: 1.75 }, size: 1, seconds: 1, seed: Math.floor(r() * 1e9) }) }) }
  /** The rest at once, for whoever has seen enough. */
  hurry() { const t = this.trial; if (!t) return; while (t.k < t.tops.length) this.onThrow(t.tops[t.k], ++t.k); t.t = 1; this.rest(t) }
  endTrial() { if (this.trial) { this.tray.remove(this.trial.die.group); this.trial.die.dispose(); this.trial = null } }
  private rest(t: Try) { this.posed(t, t.tops[t.tops.length - 1], t.plans[(t.tops.length - 1) % t.plans.length], 1) }
  private posed(t: Try, top: Face, p: { plan: Plan; lie: Lie }, at: number) { // the same throw serves for any face: the die is turned inside it
    const g = t.die.group; p.plan.pose(0, at, g.position, g.quaternion); g.position.multiplyScalar(SMALL); g.position.y += 0.08; g.quaternion.multiply(t.turn.copy(quatFor(p.lie)).invert()).multiply(quatFor({ top, front: FACES.find((f) => f !== top && f !== opposite(top))! })); g.visible = true
  }
  private tryStep(dt: number) {
    const t = this.trial; if (!t || t.k >= t.tops.length || Math.abs(this.view.c.x - TRAY_X) > 0.5) return
    if (t.plans.length < 5 && t.k >= t.plans.length - 1 && t.t === 0) this.plan(t, this.trialRnd)
    const p = t.plans[t.k % t.plans.length]; t.t += dt / Math.max(0.16, 1.05 * 0.8 ** t.k); while (t.hit < p.plan.hits.length && p.plan.hits[t.hit].t <= t.t) { const h = p.plan.hits[t.hit++]; if (t.k < 6 || t.hit === 1) this.onHit(h.force * 0.8, t.heavy) }
    this.posed(t, t.tops[t.k], p, Math.min(1, t.t)); if (t.t >= (t.k < 5 ? 1.12 : 1)) { this.onThrow(t.tops[t.k], ++t.k); t.t = 0; t.hit = 0 }
  }

  // ---------- every frame ----------
  private scaleAt(d: number) { return 2 * d * TAN / this.h }
  private far() { const { at, w, h } = this.view; return this.h / (2 * TAN) * Math.max(w / at.w, h / at.h) }
  private lens() {
    const { camera: c, view: v } = this, tilt = v.tilt, d = this.far(); c.position.set(v.c.x, v.c.y + Math.sin(tilt) * d, v.c.z + Math.cos(tilt) * d); c.lookAt(v.c); const fog = this.scene.fog as THREE.Fog; fog.near = d + 2.4; fog.far = d + 9 // a tall screen stands further back: the dark goes with it
    c.setViewOffset(this.w, this.h, this.w / 2 - v.at.x, this.h / 2 - v.at.y, this.w, this.h); c.updateMatrixWorld()
  }
  private onPage(p: THREE.Vector3) { p.project(this.camera); return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h } }
  private puff(n: number, colour: string, at: THREE.Vector3, force: number) {
    const c = new THREE.Color(colour), o = this.head.localToWorld(at); for (let i = 0; i < (settings.reduced ? n / 3 : n); i++) { const k = this.next = (this.next + 1) % this.motes.length, x = this.motes[k]; x.p.copy(o).add(v3((rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.12)); x.v.set((rnd() - 0.5) * force, rnd() * force * 1.2, (rnd() - 0.2) * force); x.life = 1.5 + rnd(); x.size = 0.5 + rnd() * 1.1; this.dust.setColorAt(k, c) } this.dust.instanceColor!.needsUpdate = true
  }
  update(dt: number, time: number) {
    const v = this.view, tall = this.goal.h < 270, want: { c: THREE.Vector3; w: number; h: number; tilt?: number } = this.place === 'vice' ? { c: v3(0.08, tall ? 1.5 : 1.36, 0.45), w: 3.1, h: tall ? 1.95 : 2.35 } : this.place === 'jars' ? { c: v3(JARS_X, 0.45, 0), w: 3.45, h: 1.6, tilt: 0.3 } : { c: v3(TRAY_X, 0.25, 0.1), w: 3.8, h: 2.2 }
    const e = v.fresh ? 1 : 1 - Math.exp(-dt * 7); v.fresh = false; v.c.lerp(want.c, e); v.w += (want.w - v.w) * e; v.h += (want.h - v.h) * e; v.tilt += ((want.tilt ?? 0.66) - v.tilt) * e; for (const k of ['x', 'y', 'w', 'h'] as const) v.at[k] += (this.goal[k] - v.at[k]) * e
    this.lens(); this.moveDie(dt); this.moveTools(dt, time); this.moveCandle(dt, time); this.moveRow(dt); this.moveMotes(dt); this.tryStep(dt)
    this.jars.forEach((j, i) => { const on = j.id === this.jarOn, k = 1 - Math.exp(-dt * 9); j.group.position.y += ((on ? 0.14 : 0) - j.group.position.y) * k; j.inside.rotation.y = Math.sin(time * 0.7 + i * 2) * (on ? 0.6 : 0.35); j.inside.position.y = Math.sin(time * 1.3 + i) * 0.025 })
  }
  private moveDie(dt: number) {
    if (this.fly < 1) { this.fly = Math.min(1, this.fly + dt / 0.36); if (this.fly >= 1) this.bump = 0.4 }
    if (this.back && (this.back.in -= dt) <= 0) { const f = this.back.face; this.back = null; if (!this.held) this.show(f) }
    if (!this.held && !this.work && !this.back) {
      if (this.to) { this.q.slerp(this.to, 1 - Math.exp(-dt * 15)); if (Math.abs(this.q.dot(this.to)) > 0.99995) { this.q.copy(this.to); this.to = null } }
      else if (this.spin.lengthSq() > 0) { this.rotate(this.spin, dt); this.spin.multiplyScalar(Math.exp(-dt * PULL)); if (this.spin.length() < LAZY) { this.spin.set(0, 0, 0); this.to = this.nearest().q } }
      else { const n = this.nearest(); if (Math.abs(n.q.dot(this.q)) < 0.99995) this.to = n.q }
    }
    const open = this.held || !!this.to || this.spin.lengthSq() > 0 || this.fly < 1 || (this.work?.tool === 'lead' && this.work.p < 0.3), was = this.grip; this.grip = clamp(this.grip + (open ? -dt / 0.09 : dt / 0.13)); if (was < 1 && this.grip === 1) { this.onClamp(); this.bump = Math.max(this.bump, 0.25) }
    const g = soft(this.grip); for (const [i, j] of this.jaws.entries()) j.position.x = (i ? 1 : -1) * (0.5 + (1 - g) * 0.4); this.screw.rotation.x = g * 5
    this.bump = Math.max(0, this.bump - dt * 3.2); const k = this.bump, squash = settings.reduced ? 0 : Math.sin(k * k * 9) * k * 0.09, f = soft(this.fly); this.cradle.position.lerpVectors(this.from, this.axis.set(0, SEAT + (1 - g) * 0.27, 0), f); if (this.fly < 1) this.cradle.position.y += Math.sin(f * Math.PI) * 0.35
    const s = this.fromSize + (1 - this.fromSize) * f; this.cradle.scale.set(s * (1 + squash), s * (1 - squash), s * (1 + squash)); this.die?.group.quaternion.copy(this.q)
  }
  private moveTools(dt: number, time: number) {
    const ease = 1 - Math.exp(-dt * 12), w = this.work, q = new THREE.Quaternion(), p = v3(), e = new THREE.Euler(), surface = SEAT + 0.5
    for (const [i, k] of (['paint', 'lead', 'file'] as Tool[]).entries()) {
      const g = this.tools[k], bowl = k === 'lead' ? g.children[0] : null, mine = this.tool === k && this.place === 'vice'; let tilt = 0
      if (w?.tool === k) { // at work, in the space of the vice's head
        if (k === 'paint') { this.q.copy(w.from).slerp(w.seat, soft(w.p * 7)); const d = Math.abs(Math.sin(w.p * Math.PI * 3.5)); p.set(w.spot.x + Math.sin(w.p * 22) * 0.025, surface + 0.02 + (1 - d) * 0.1, w.spot.z + Math.cos(w.p * 22) * 0.02); e.set(0.35, 0, -0.6 + d * 0.08); this.blob.visible = w.p > 0.2; this.blob.position.set(w.spot.x, surface, w.spot.z); this.blob.scale.setScalar(0.3 + 0.7 * soft(w.p * 1.3 - 0.25)) }
        else if (k === 'file') { const go = -0.5 + Math.sin(w.p * Math.PI * 8.5) * 0.24; this.q.copy(w.from).slerp(w.seat, soft(w.p * 7)); p.set(0.4, SEAT + 0.4, 0.4).addScaledVector(OUT, 0.1 - 0.03 * w.p).addScaledVector(ALONG, go) }
        else { const pour = soft((w.p - 0.2) * 8) * (1 - soft((w.p - 0.6) * 10)); p.set(0.25 + (w.p > 0.62 ? soft((w.p - 0.62) * 6) * 1.4 : 0), surface + 0.5, 0); tilt = pour * 0.75; e.set(0, 0, 0); this.stream.visible = w.p > 0.3 && w.p < 0.62; this.blob.visible = false
          if (this.stream.visible) { this.stream.position.copy(this.head.localToWorld(v3(-0.02, surface + 0.2, 0))); this.stream.scale.y = 0.46 }
          this.hammer.visible = w.p > 0.62; if (this.hammer.visible) { const beat = ((w.p - 0.6) / 0.12) % 1; this.hammer.position.copy(this.head.localToWorld(v3(0, surface + 0.17 + Math.sin(beat * Math.PI) * 0.34, 0))); this.hammer.quaternion.copy(this.head.quaternion).multiply(q.setFromEuler(new THREE.Euler(0, -0.4, Math.sin(beat * Math.PI) * 0.6))) }
          const over = new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), Math.PI * soft(w.p / 0.24)); this.q.copy(w.from).slerp(w.seat, soft(w.p * 7)).premultiply(over) }
        if (k === 'file') q.copy(FILING); else q.setFromEuler(e); q.premultiply(this.head.quaternion); this.head.localToWorld(p); g.position.lerp(p, k === 'file' ? 1 - Math.exp(-dt * 34) : 1 - Math.exp(-dt * 26))
      } else if (mine) { p.set(k === 'lead' ? 1.0 : 0.82, 2.35 + Math.sin(time * 2) * 0.03, k === 'lead' ? 0.25 : 0.45); if (k === 'file') p.set(0.68, 2.2, 0.75); e.set(0.1, 0, k === 'lead' ? 0 : k === 'file' ? -0.75 : -0.7); q.setFromEuler(e); g.position.lerp(p, ease) }
      else if (k === 'lead') { p.set(-0.98, 0.21, 0.3); q.setFromEuler(e.set(0, 0.6, 0)); g.position.lerp(p, ease) }
      else { const long = k === 'file' ? 1.62 : 1.42; q.setFromEuler(e.set(Math.PI, 0.4, i ? -0.13 : 0.16)); p.set(0, -long, 0).applyQuaternion(q); p.x += POT.x + (i ? 0.08 : -0.1); p.y += 0.12; p.z += POT.z; g.position.lerp(p, ease) }
      g.quaternion.slerp(q, w ? 1 - Math.exp(-dt * 24) : ease); if (bowl) bowl.rotation.z += (tilt - bowl.rotation.z) * ease
    }
  }
  private moveCandle(dt: number, time: number) {
    this.burn += (this.burnTo - this.burn) * (1 - Math.exp(-dt * 2.6)); this.flare = Math.max(0, this.flare - dt * 0.9); this.wax.scale.y = this.burn; this.tip.position.y = 0.8 + this.burn
    this.marks.forEach((g, i) => { const y = 0.2 + (i + 0.62) * WAX; g.position.y = 0.8 + y; g.visible = y < this.burn - 0.02 })
    const f = settings.reduced ? 1 : 1 + Math.sin(time * 9) * 0.04 + Math.sin(time * 23 + 1) * 0.035 + Math.sin(time * 3.1) * 0.03 + this.flare * 0.5; this.flame.scale.set(0.2 * (2 - Math.min(1.5, f)), 0.42 * f, 1); this.flame.material.rotation = settings.reduced ? 0 : Math.sin(time * 2.3) * 0.05; this.flame.position.y = 0.05; this.halo.position.y = 0.25
    this.candle.position.set(1.42, 1.1 + this.burn, -0.05); this.candle.intensity = 8 * f; const side = this.place === 'tray' ? 1 : 0; this.spot.position.set(1.5, 2.6 + this.burn * 0.3, 0.6); this.spot.intensity = 34 * f; this.spot.target.position.x += ((side ? TRAY_X : -0.2) - this.spot.target.position.x) * (1 - Math.exp(-dt * 7)); this.spot.target.position.y = 0.6
  }
  private moveRow(dt: number) { // one unit is one pixel, seen from the middle of the picture
    const k = this.scaleAt(NEAR), z = NEAR / k, { x: cx, y: cy } = this.view.at; this.near.position.copy(this.camera.position); this.near.quaternion.copy(this.camera.quaternion); this.near.scale.setScalar(k)
    const put = (o: THREE.Object3D, x: number, y: number, back: number) => { const r = (z + back) / z; o.position.set((x - cx) * r, -(y - cy) * r, -(z + back)); return r }
    const at = this.mat.userData.at as Rect | undefined; this.mat.visible = !!at; if (at) { const r = put(this.mat, at.x, at.y, 60); this.mat.scale.set(at.w * r, at.h * r, 1) }
    const ease = 1 - Math.exp(-dt * 16)
    for (const s of this.slots) { const r = s.die && this.rows.get(s.die.id); if (!r) continue; const mine = this.carried?.id === s.die!.id, g = r.card, x = mine ? this.carried!.x : s.at.x, y = mine ? this.carried!.y - 26 : s.at.y, was = g.position.clone(); g.visible = r.shade.visible = !s.away || mine; put(g, x, y, mine ? -40 : 0); if (r.born && !mine) g.position.lerpVectors(was, g.position.clone(), ease); r.born = 1; const size = Math.min(s.at.w, s.at.h) * 1.24 * (mine ? 1.15 : 1); g.scale.setScalar(size); const q = put(r.shade, x + 2, y + size * 0.2, 45); r.shade.scale.set(size * 1.1 * q, size * 0.7 * q, 1) }
  }
  private mm = new THREE.Matrix4(); private one = v3()
  private moveMotes(dt: number) {
    this.motes.forEach((x, i) => { if (x.life > 0) { x.life -= dt; x.v.y -= 5.5 * dt; x.p.addScaledVector(x.v, dt); if (x.p.y < 0.02) { x.p.y = 0.02; x.v.set(0, 0, 0) } } this.turn.set(i, 1, x.p.y * 3, 1).normalize(); this.dust.setMatrixAt(i, this.mm.compose(x.p, this.turn, this.one.setScalar(x.life > 0 ? x.size * Math.min(1, x.life * 2) : 0))) }); this.dust.instanceMatrix.needsUpdate = true
  }
}
/** The row shows what is special about each die. */
export const lieOf = (d: Die): Lie => { const top = d.part === 'mirror' ? 1 : d.part === 'seven' ? 6 : (d.paint.at(-1) ?? d.file.at(-1) ?? (d.lead ? opposite(d.lead) : ([2, 3, 4, 5, 6] as Face[])[d.id % 5])); return lie(top, () => 0.3) }
// The same places as in dice.ts: pips on a face, and the corner each filed face loses.
const SPOTS: [number, number][][] = [[], [[0, 0]], [[-1, 1], [1, -1]], [[-1, 1], [0, 0], [1, -1]], [[-1, 1], [1, 1], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]]]
const CORNER: Record<Face, [number, number, number]> = { 1: [1, 1, 1], 2: [-1, -1, 1], 3: [1, -1, -1], 4: [-1, 1, -1], 5: [1, 1, -1], 6: [1, -1, 1] }
/** Where the next pip will be on a face that has n, on the body of the die. */
function newPip(f: Face, n: number) {
  const free = [...(SPOTS[n + 1] ?? SPOTS[6])]; for (const [x, y] of SPOTS[n] ?? []) { let b = 0; free.forEach((s, i) => { if (Math.hypot(s[0] - x, s[1] - y) < Math.hypot(free[b][0] - x, free[b][1] - y) - 1e-6) b = i }); free.splice(b, 1) }
  const [x, y] = free[0] ?? [0, 0], out = v3(...AXIS[f]), up = f === 1 ? v3(0, 0, -1) : f === 6 ? v3(0, 0, 1) : v3(0, 1, 0); return out.clone().multiplyScalar(0.5).addScaledVector(up.clone().cross(out), x * 0.235).addScaledVector(up, y * 0.235)
}
const OUT = v3(1, 1, 1).normalize(), ALONG = v3(1, 0, -1).normalize(), FILING = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ALONG.clone().cross(OUT), ALONG, OUT)) // flat on the corner, the handle away to the right
let shade: THREE.MeshBasicMaterial | null = null
const SHADE = () => (shade ??= new THREE.MeshBasicMaterial({ map: glow([[0, 'rgba(12,5,12,.85)'], [0.45, 'rgba(12,5,12,.5)'], [1, 'rgba(12,5,12,0)']]), transparent: true, depthWrite: false, fog: false, toneMapped: false }))
/** The leather apron the buttons lie on: worn, stitched, with a hollow for each die. */
function leather(c: CanvasRenderingContext2D, d: number, mat: Rect, sockets: Rect[]) {
  const { width: w, height: h } = c.canvas, r = rng(21), box = (x: number, y: number, bw: number, bh: number, k: number) => { c.beginPath(); c.roundRect(x, y, bw, bh, k) }
  c.save(); box(0, 0, w, h, 18 * d); c.clip(); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4a2c44'); g.addColorStop(0.5, '#3a2236'); g.addColorStop(1, '#271726'); c.fillStyle = g; c.fillRect(0, 0, w, h)
  for (let i = 0; i < w * h / 260; i++) { c.fillStyle = r() < 0.5 ? 'rgba(12,5,14,.16)' : 'rgba(255,190,150,.04)'; c.beginPath(); c.ellipse(r() * w, r() * h, d * (0.6 + r() * 1.6), d * (0.5 + r()), r() * 3, 0, 7); c.fill() }
  for (let i = 0; i < 16; i++) { const x = r() * w, y = r() * h; c.strokeStyle = 'rgba(230,160,120,.10)'; c.lineWidth = d * 0.8; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 30 * d, y + (r() - 0.5) * 30 * d, x + (r() - 0.2) * 90 * d, y + (r() - 0.5) * 40 * d); c.stroke() }
  c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 3 * d; box(0, 0, w, h, 18 * d); c.stroke(); c.setLineDash([7 * d, 5 * d]); c.strokeStyle = 'rgba(214,168,118,.55)'; c.lineWidth = 1.5 * d; box(5 * d, 5 * d, w - 10 * d, h - 10 * d, 14 * d); c.stroke(); c.setLineDash([]); c.restore()
  for (const s of sockets) { const x = (s.x - mat.x - s.w / 2) * d + w / 2, y = (s.y - mat.y - s.h / 2) * d + h / 2; c.fillStyle = 'rgba(14,6,14,.42)'; box(x, y, s.w * d, s.h * d, 11 * d); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 2 * d; box(x, y + d, s.w * d, s.h * d, 11 * d); c.stroke(); c.strokeStyle = 'rgba(255,200,150,.13)'; c.lineWidth = d; box(x, y + 1.5 * d, s.w * d, s.h * d, 11 * d); c.stroke() }
}
