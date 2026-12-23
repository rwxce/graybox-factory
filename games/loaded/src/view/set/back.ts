// What is behind the rival. It is built and lit as a real place, drawn once, painted over with soft strokes like the
// rivals, and shown as one picture: a phone pays for a single rectangle, and the back is out of focus as it should be.
import * as THREE from 'three'
import { frame } from '../stage.ts'
import { bent, geometry, glow, mesh, put, seeded, shared, stone, texturesIn } from './kit.ts'
import { armchair, barrel, beam, board, bottle, braid, candle, clock, coat, curtain, drawers, ham, herbs, jar, lampshade, plate, rope, sampler, sausages, shelves, tooth, wallpaper } from './props.ts'

const WALL = -10.6, SHELF = -9.4 // fixed: the first two planes; the vault behind the arch is the third
export const DEEP = '#1d1420'
/** Each table is further down: what is there, the colour of the air, and of the light at the end of the vault. */
type Look = { air: string; fill: string; end: string; far: number; odd: 'duck' | 'fish' | 'teeth' | 'moustache' | 'die'; warm: number }
const LOOKS: Look[] = [
  { air: '#1f1624', fill: '#75608a', end: '#a07fa8', far: 0.8, odd: 'duck', warm: 1 }, { air: '#20122a', fill: '#7d4f94', end: '#c05a9a', far: 0.9, odd: 'fish', warm: 1 }, { air: '#161a2a', fill: '#54689a', end: '#e0a050', far: 1.1, odd: 'die', warm: 0.9 },
  { air: '#241318', fill: '#8a5058', end: '#d0563a', far: 0.8, odd: 'duck', warm: 1.1 }, { air: '#14201f', fill: '#4d8078', end: '#7fb89a', far: 0.9, odd: 'teeth', warm: 0.9 }, { air: '#1a1b22', fill: '#6b6f86', end: '#a8a48c', far: 0.7, odd: 'moustache', warm: 0.85 }, { air: '#2a1620', fill: '#a06a78', end: '#ffb060', far: 1, odd: 'fish', warm: 1.5 },
]
export const lookOf = (table: number) => LOOKS[Math.max(0, Math.min(6, table))]

// ---------- the building ----------
function vault(back: THREE.Scene, x: number, w: number, top: number) {
  const wall = new THREE.Shape(); wall.moveTo(-26, -8); wall.lineTo(26, -8); wall.lineTo(26, 14); wall.lineTo(-26, 14); wall.closePath()
  const hole = new THREE.Path(), r = w / 2, s = top - r * 0.86; hole.moveTo(x - r, -8); hole.lineTo(x - r, s); for (let i = 1; i < 24; i++) { const a = Math.PI - (i / 24) * Math.PI; hole.lineTo(x + Math.cos(a) * r, s + Math.sin(a) * r * 0.86) } hole.lineTo(x + r, s); hole.lineTo(x + r, -8); hole.closePath(); wall.holes.push(hole)
  const g = new THREE.ExtrudeGeometry(wall, { depth: 1.4, bevelEnabled: false, curveSegments: 20 }), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 8, uv.getY(i) / 8); put(back, mesh(g, stone()), 0, 0, WALL - 1.4)
  const block = (seed: number, a: number, b: number, c: number) => { const q = seeded(seed), m = mesh(bent(new THREE.BoxGeometry(a, b, c, 5, 5, 2), (p) => { const k = 1 - Math.max(0, Math.abs(p.x / a) + Math.abs(p.y / b) - 0.72) * 0.3; p.x *= k; p.y *= k; p.z += (q() - 0.5) * 0.09 }), stone(['#d8bccd', '#c0a4bb', '#e6cdd2'][seed % 3])); const v = m.geometry.attributes.uv, o = q(); for (let i = 0; i < v.count; i++) v.setXY(i, v.getX(i) * 0.14 + o, v.getY(i) * 0.14 + o * 0.7); return m }
  for (let i = 0; i <= 12; i++) { const a = Math.PI * (i / 12), m = block(i, 1.15, (Math.PI * r) / 12 - 0.06, 0.8); m.position.set(x + Math.cos(a) * (r + 0.45), s + Math.sin(a) * (r * 0.86 + 0.45), WALL + 0.1); m.rotation.z = a; back.add(m) }
  for (const k of [-1, 1]) for (let y = s - 0.75, i = 0; y > -6; y -= 1.18, i++) put(back, block(20 + i + k, 1.15 + (i % 2) * 0.35, 1.12, 0.8), x + k * (r + 0.45 + (i % 2) * 0.17), y, WALL + 0.1)
  // The passage: ribs of stone that go down and to the left, into the mist.
  const pos: number[] = [], u: number[] = [], idx: number[] = [], M = 18, L = 16; for (let j = 0; j <= L; j++) for (let i = 0; i <= M; i++) { const a = Math.PI * (i / M), z = -1.4 - j * 0.95, drop = j * -0.1, k = 1.04 + (j % 4 === 0 ? -0.09 : 0); pos.push(x + Math.cos(a) * r * k - (j * 0.055) ** 2 * 3, (i === 0 || i === M ? -9 : s + Math.sin(a) * r * 0.86 * k) + drop, WALL + z); u.push(i / M * 2, j / 7) }
  for (let j = 0; j < L; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i; idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1) } const tunnel = mesh(geometry(pos, idx, u), shared('tunnel', () => { const m = stone().clone(); m.side = THREE.DoubleSide; return m })); back.add(tunnel)
}
const floor = (back: THREE.Scene) => { const g = new THREE.PlaneGeometry(70, 60), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 8, uv.getY(i) * 7); const f = mesh(g, stone('#6b5a70')); f.rotation.x = -Math.PI / 2; put(back, f, 0, -6.4, 0); f.rotation.x = -Math.PI / 2 }
/** A row that never stands quite straight. */
const row = (to: THREE.Group, from: number, till: number, step: number, seed: number, make: (i: number) => THREE.Object3D | null) => { const r = seeded(seed); let i = 0; for (let x = from; x <= till; x += step * (0.9 + r() * 0.25), i++) { const o = make(i); if (o) { const s = 0.9 + r() * 0.2; o.scale.multiplyScalar(s); put(to, o, x, 0, (r() - 0.5) * 0.35, (r() - 0.5) * 0.6) } } }

function build(table: number) {
  const L = lookOf(table), back = new THREE.Scene(), cosy = table === 6; back.background = new THREE.Color(L.air); back.fog = new THREE.Fog(L.air, 19, 47)
  const mid = -0.5; vault(back, mid, 5, 5.9); floor(back)
  // The right: jars, and among them the odd one, where it is seen beside the head on a phone too.
  const lid = cosy ? 'crochet' : 'cloth', rack = shelves(8.4, [0.5, 2.95, 5.4], (b, k) => row(b, -3.45, 3.7, 1.52, 50 + k * 7 + table, (i) => {
    if (k === 1 && i === 0) return jar(3, { odd: L.odd, lid, bright: 0.6 })
    if (cosy && k === 1 && i % 2) { const p = plate(i); p.children[0].position.y = 0.84; return p } if (table === 2 && k === 1 && i > 1) return bottle(i); if (table === 1 && k === 2 && i === 2) return candle(1.2, 5, 0.24)
    return i === 3 && k === 1 ? bottle(i + table) : jar(i * 5 + k * 3 + table, { lid: (i + k) % 3 === 2 && !cosy ? 'tin' : lid, bright: 0.2 + ((i * 7 + k) % 4) * 0.07 })
  })); put(back, rack, 6.55, 0, SHELF)
  const add = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, turn = 0) => put(back, o, x, y, z, turn), hang = (o: THREE.Object3D, x: number, y: number, z: number, s = 1) => { o.scale.setScalar(s); return add(o, x, y, z) }
  const casks = (list: [number, number, number][]) => list.forEach(([x, y, R], i) => add(barrel(R, i + table * 3 + 1, i !== 1), x, y, SHELF - 0.4 + (i % 2) * 0.3, (i - 1) * 0.05))
  if (table === 0) { casks([[-5.1, 0.9, 2.15], [-9.6, 0.8, 2.1], [-7.3, 4.7, 2.05], [-12.2, 4.6, 2]]); hang(braid(2), -3.7, 8.2, -8.6, 1.15); hang(rope(2.6, 4, 'hook'), -5, 8.8, -8.4); hang(braid(5, true), -9.9, 9, -8.4, 1.1) }
  if (table === 1) { add(curtain(5.6, 15, '#6a2a5c', -1), -5.9, 1.6, -9.6); add(curtain(5, 15, '#54224e', -1), -11, 1.6, -9.9); const s = shelves(3.2, [3.2], () => {}); add(s, -8.6, -0.4, -8.6); for (const [x, h] of [[-9.4, 1.3], [-8.7, 0.8], [-8.1, 1.6], [-7.6, 0.6]]) add(candle(h, Math.round(-x * 9), 0.22), x, 2.8, -8.4); hang(herbs(2, '#7a6a48'), -3.6, 7.2, -8.6, 1.1); hang(herbs(5, '#8a5a70'), -5, 7.7, -8.6, 1.1); hang(herbs(8, '#6f7450'), -2.5, 7.9, -8.9) }
  if (table === 2) { for (let k = 0; k < 3; k++) add(beam(7.6, 1.5, 2.2 - k * 0.6, 90 + k, '#6d5a62'), -7.4, 0.2 + k * 1.5, SHELF - k * 0.35); const r = seeded(8); for (let i = 0; i < 17; i++) { const k = i % 3; add(candle(0.5 + r() * 1.5, i, 0.17 + r() * 0.12), -10.7 + r() * 0.5 + i * 0.42, 1 + k * 1.5, SHELF + 0.6 - k * 0.45) } hang(rope(4.4, 2), -3.4, 9.4, -8.6, 1.2) }
  if (table === 3) { add(beam(12, 0.5, 0.5, 77), -7.5, 7.5, -8.7); hang(ham(3), -3.55, 6.5, -8.6, 1.15); hang(ham(6), -8.4, 6.6, -8.6, 1.25); hang(ham(9), -10.7, 6.2, -8.8, 1.1); add(sausages(7, 3, 2), -6, 7.2, -8.4); hang(rope(1.1, 6, 'hook'), -2.3, 8, -8.8); hang(rope(1.4, 7, 'hook'), 2.6, 9.4, -8.5); casks([[-6, 1.2, 2], [-10.3, 1.3, 2]]) }
  if (table === 4) { add(shelves(8, [0.5, 2.95, 5.4], (b, k) => row(b, -3.4, 3.5, 1.5, 90 + k, (i) => (i === 3 - k ? jar(i, { odd: 'teeth', bright: 0.7, lid: 'tin' }) : k === 1 && i === 1 ? bottle(2) : jar(i + k * 5, { lid: 'tin', bright: 0.4 })))), -7.2, 0, SHELF); hang(tooth(), -3.4, 5.05, -7.9, 0.72).rotation.y = 0.25 }
  if (table === 5) { add(board(6.2, 4.6), -7.6, 4.6, WALL + 0.35); add(drawers(5.6, 5, 3), -7.8, -4.4, SHELF); hang(coat('#6a5648'), -3.7, 5.2, SHELF + 0.2, 0.95); const p = beam(2.2, 0.35, 0.3, 4); add(p, -3.7, 5.75, WALL + 0.4) }
  if (cosy) {
    const paper = wallpaper(), wall = (x: number, w: number) => { const t = paper.clone(); t.repeat.set(w / 3.6, 16 / 3.6); t.needsUpdate = true; const m = mesh(new THREE.PlaneGeometry(w, 16), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); add(m, x, 3, WALL + 0.06); add(beam(w, 0.34, 0.35, 31, '#8a5a40'), x, 0.6, WALL + 0.2); for (let k = 0; k < w; k += 1.1) { const p = beam(6, 0.14, 1.04, 200 + Math.round(k * 9), '#7a4a3a'); p.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'ZYX'); add(p, x - w / 2 + k + 0.55, -2.4, WALL + 0.12) } }
    wall(-10.3, 14); wall(9.7, 14); add(lampshade(), -4, 5.1, -8.8); add(armchair(), -7.9, 1.9, -9.4, 0.32); add(sampler(), -8, 5.9, WALL + 0.25); add(clock(), -11.6, 4.8, WALL + 0.2); add(curtain(2.2, 13, '#8a3c48', -1), -1.95, 2, WALL + 0.7); add(curtain(2.2, 13, '#8a3c48', 1), 0.95, 2, WALL + 0.7)
  }
  // Light: what is left of the lamp, the breath of the jars, and something burning far down the vault.
  const lamp = new THREE.PointLight(cosy ? '#ffa860' : '#ff9d4a', 150 * L.warm, 40, 1.6); lamp.position.set(-1.6, 7.4, 0.4); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.004; lamp.shadow.normalBias = 0.05; lamp.shadow.radius = 5
  const jars = new THREE.PointLight('#9cc53b', 11, 9, 1.5); jars.position.set(5.6, 5.6, -7.4); const low = new THREE.PointLight('#9cc53b', 9, 9, 1.5); low.position.set(7.4, 2, -7.6)
  const end = new THREE.PointLight(L.end, 110 * L.far, 18, 1.5); end.position.set(mid - 0.5, 1.5, WALL - 8); back.add(new THREE.HemisphereLight(L.fill, '#6a4a68', 4.2), lamp, jars, low, end); const far = glow(9, L.end, 0.3 * L.far); far.position.set(mid - 0.8, 1.6, WALL - 11); back.add(far)
  if (cosy) { const s = new THREE.PointLight('#ffb466', 26, 14, 1.5); s.position.set(-4, 4.6, -7.6); back.add(s) }
  return back
}

// ---------- the painting ----------
const QUAD = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }'
// Kuwahara: each point takes the colour of the calmest of the four squares around it. Edges stay, detail turns into strokes.
const PAINT = `uniform sampler2D map; uniform vec2 px; varying vec2 u; const int R = 4;
void main() { vec3 best = vec3(0.); float least = 1e9; for (int q = 0; q < 4; q++) { vec2 s = vec2(q == 0 || q == 2 ? -1. : 1., q < 2 ? -1. : 1.); vec3 a = vec3(0.), b = vec3(0.);
  for (int j = 0; j <= R; j++) for (int i = 0; i <= R; i++) { vec3 c = sqrt(min(texture2D(map, u + vec2(float(i), float(j)) * s * px).rgb, vec3(6.))); a += c; b += c * c; }
  a /= 25.; b = abs(b / 25. - a * a); float v = b.r + b.g + b.b; if (v < least) { least = v; best = a; } } gl_FragColor = vec4(best * best, 1.); }`
const SHOW_V = 'uniform mat4 seen; varying vec4 at; void main() { vec4 w = modelMatrix * vec4(position, 1.); at = seen * w; gl_Position = projectionMatrix * viewMatrix * w; }'
const SHOW_F = `uniform sampler2D map; uniform float lamp, red, t, ready; uniform vec3 air; uniform vec2 px; varying vec4 at;
void main() { vec2 u = at.xy / at.w * .5 + .5; u = clamp(u, .002, .998); vec3 c = (texture2D(map, u + px * vec2(.5, 1.3)).rgb + texture2D(map, u + px * vec2(-1.3, .5)).rgb + texture2D(map, u + px * vec2(-.5, -1.3)).rgb + texture2D(map, u + px * vec2(1.3, -.5)).rgb) * .25; c = c * .74 + air * .42; float green = clamp((c.g - max(c.r, c.b)) * 6., 0., 1.); c *= mix(lamp, 1. + .1 * sin(t * .8 + u.x * 9.), green); c = mix(c, vec3(dot(c, vec3(.5, .4, .1))) * vec3(1., .42, .34), red * .45);
  gl_FragColor = vec4(mix(air, c, ready), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
const MARGIN = 1.3 // fixed: painted wider than the page, so that leaning in or a knock never shows the edge
export class Backdrop {
  readonly card: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; triangles = 0
  private table = 0; private scene: THREE.Scene | null = null; private key = ''; private target: THREE.WebGLRenderTarget | null = null
  private brush = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: PAINT, depthTest: false, depthWrite: false, uniforms: { map: { value: null }, px: { value: new THREE.Vector2() } } }))
  private renderer: THREE.WebGLRenderer
  constructor(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer; this.brush.frustumCulled = false
    this.card = new THREE.Mesh(new THREE.PlaneGeometry(130, 90), new THREE.ShaderMaterial({ vertexShader: SHOW_V, fragmentShader: SHOW_F, depthWrite: false, uniforms: { map: { value: null }, px: { value: new THREE.Vector2() }, seen: { value: new THREE.Matrix4() }, lamp: { value: 1 }, red: { value: 0 }, t: { value: 0 }, ready: { value: 0 }, air: { value: new THREE.Color(DEEP) } } })); this.card.position.z = -9; this.card.renderOrder = -1
    renderer.domElement.addEventListener('webglcontextrestored', () => { this.key = '' })
  }
  dress(table: number) { if (table === this.table && this.scene) return; this.table = table; this.drop(); this.key = '' }
  private drop() { this.scene?.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); if ((o as THREE.PointLight).isPointLight) (o as THREE.PointLight).dispose() }); this.scene = null }
  /** Draws again only when the page, the table or the textures have changed. */
  update(camera: THREE.PerspectiveCamera, t: number, lamp: number, red: number) {
    const u = this.card.material.uniforms; u.lamp.value = lamp; u.red.value = red; u.t.value = t
    const key = `${this.table} ${frame.w} ${frame.h} ${texturesIn()}`; if (texturesIn() < 0 || key === this.key) return
    this.key = key; this.scene ??= build(this.table); u.air.value.set(lookOf(this.table).air); const r = this.renderer, s = Math.min(r.getPixelRatio(), 1.5) * MARGIN, k = Math.min(1, 2048 / (Math.max(frame.w, frame.h) * s)), w = Math.round(frame.w * s * k), h = Math.round(frame.h * s * k)
    const eye = camera.clone(); eye.projectionMatrix.premultiply(new THREE.Matrix4().makeScale(1 / MARGIN, 1 / MARGIN, 1)); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld()
    const raw = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); this.target?.dispose(); this.target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false })
    const was = r.getRenderTarget(); r.setRenderTarget(raw); r.render(this.scene, eye); this.triangles = r.info.render.triangles
    const b = this.brush.material.uniforms; b.map.value = raw.texture; b.px.value.set(1 / w, 1 / h); r.setRenderTarget(this.target); r.render(this.brush, eye); r.setRenderTarget(was); raw.dispose()
    u.map.value = this.target.texture; u.px.value.set(1 / w, 1 / h); u.seen.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); u.ready.value = 1
  }
}
