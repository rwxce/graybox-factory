// What every piece of the cellar is made of: the textures, a worn block, turned shapes, soft spots of light and shadow.
import * as THREE from 'three'
const files = import.meta.glob<string>('../../assets/tex/*.webp', { eager: true, query: '?url', import: 'default' })
export type Rnd = () => number
export const seeded = (s: number): Rnd => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
/** Smooth noise from -1 to 1 along a line. */
export const wave = (x: number, s = 0) => (Math.sin(x * 1.7 + s * 3.1) + Math.sin(x * 3.9 + s * 7.7) * 0.6 + Math.sin(x * 8.3 + s * 1.9) * 0.35) / 1.95

let waiting = 0, version = 0
/** Changes each time a texture arrives: whoever has drawn with them draws again. */
export const texturesIn = () => (waiting ? -1 : version)
const loader = new THREE.TextureLoader(), maps = new Map<string, THREE.Texture>()
export function tex(name: string, color = name.endsWith('_col')) {
  let t = maps.get(name)
  if (!t) { const done = () => { waiting--; version++ }; waiting++; t = loader.load(files[`../../assets/tex/${name}.webp`], done, undefined, done); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; maps.set(name, t) }
  return t
}
export const drawn = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }

const mats = new Map<string, THREE.Material>()
/** One material for each key, however many things use it. */
export function shared<T extends THREE.Material>(key: string, make: () => T): T { let m = mats.get(key) as T | undefined; if (!m) { m = make(); mats.set(key, m) } return m }
export const wood = (tint = '#a4694a') => shared('wood' + tint, () => new THREE.MeshStandardMaterial({ map: tex('wood_col'), normalMap: tex('wood_nor'), normalScale: new THREE.Vector2(1.3, 1.3), color: tint, roughness: 0.62, vertexColors: true }))
export const stone = (tint = '#cdb2d6') => shared('stone' + tint, () => new THREE.MeshStandardMaterial({ map: tex('stone_col'), normalMap: tex('stone_nor'), normalScale: new THREE.Vector2(1.4, 1.4), color: tint, roughness: 0.95 }))
export const plain = (color: string, roughness = 0.8, more: THREE.MeshStandardMaterialParameters = {}) => shared(color + roughness + JSON.stringify(more), () => new THREE.MeshStandardMaterial({ color, roughness, ...more }))

const GRAIN = 5.2 // fixed: how many units one tile of the wood covers
/** A sawn piece of wood, `long` along x, with soft worn edges that wander. Never a perfect box. */
export function plank(long: number, high: number, deep: number, o: { seed?: number; seg?: number; wear?: number; bend?: number; shade?: number } = {}) {
  const { seed = 1, seg = Math.max(2, Math.round(long * 1.6)), wear = 0.05, bend = 0.02, shade = 1 } = o, r = seeded(seed * 977 + 13), h = high / 2, d = deep / 2, c = Math.min(h, d, 0.09) * 0.9
  const ring: [number, number, number][] = [[-d, -h + c, 0], [-d, h - c, 0], [-d + c * 0.35, h - c * 0.35, 1], [-d + c, h, 1], [-d / 3, h, 0], [d / 3, h, 0], [d - c, h, 1], [d - c * 0.35, h - c * 0.35, 1], [d, h - c, 0], [d, -h + c, 0], [d - c, -h, 0], [-d + c, -h, 0], [-d, -h + c, 0]]
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], u0 = r() * 9, v0 = r() * 9, tone = shade * (0.86 + r() * 0.28), n = ring.length
  for (let i = 0; i <= seg; i++) {
    const x = (i / seg - 0.5) * long, sag = wave(x * 0.5, seed) * bend; let len = 0
    ring.forEach(([z, y, edge], k) => {
      if (k) len += Math.hypot(z - ring[k - 1][0], y - ring[k - 1][1])
      const bite = edge * wear * Math.max(0, wave(x * 2.6, seed + (z > 0 ? 5 : 0)) + r() * 0.5 - 0.1); pos.push(x + (i === 0 || i === seg ? wave(z * 2, seed) * 0.05 : 0), y + sag - bite, z - Math.sign(z) * bite + wave(x * 0.8, seed + 2) * bend)
      uv.push(u0 + len / GRAIN, v0 + x / GRAIN); const t = tone * (y > h - c * 1.2 ? 1 + edge * 0.35 : 0.34); col.push(t, t, t)
    })
  }
  for (let i = 0; i < seg; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + 1, e = a + n, f = e + 1; idx.push(a, b, e, b, f, e) }
  for (const end of [0, seg]) { const s = pos.length / 3; for (let k = 0; k < n - 1; k++) { const j = (end * n + k) * 3; pos.push(pos[j], pos[j + 1], pos[j + 2]); uv.push(u0 + ring[k][0] / GRAIN, v0 + ring[k][1] / GRAIN); col.push(tone * 0.6, tone * 0.6, tone * 0.6) } for (let k = 1; k < n - 2; k++) idx.push(...(end ? [s, s + k, s + k + 1] : [s, s + k + 1, s + k])) }
  return geometry(pos, idx, uv, col)
}
export function geometry(pos: number[], idx: number[], uv?: number[], col?: number[]) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
/** A turned shape: pairs of radius and height, rounded off between them. */
export function turned(profile: [number, number][], round = 24, steps = profile.length * 3, sharp = false) {
  const p = profile.map(([r, y]) => new THREE.Vector2(r, y)); return new THREE.LatheGeometry(sharp ? p : new THREE.SplineCurve(p).getPoints(steps).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), round)
}
/** Moves every point of a shape. */
export function bent(g: THREE.BufferGeometry, f: (p: THREE.Vector3) => void) { const a = g.attributes.position as THREE.BufferAttribute, p = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); f(p); a.setXYZ(i, p.x, p.y, p.z) } g.computeVertexNormals()
  const n = g.attributes.normal as THREE.BufferAttribute, sum = new Map<string, THREE.Vector3>(), key = (i: number) => `${Math.round(a.getX(i) * 2e3)},${Math.round(a.getY(i) * 2e3)},${Math.round(a.getZ(i) * 2e3)}` // the two ends of a turned shape meet: no seam in the light
  for (let i = 0; i < a.count; i++) { const k = key(i), v = sum.get(k) ?? new THREE.Vector3(); sum.set(k, v.add(p.fromBufferAttribute(n, i))) } for (let i = 0; i < a.count; i++) { p.copy(sum.get(key(i))!).normalize(); n.setXYZ(i, p.x, p.y, p.z) } return g }
export const tube = (pts: [number, number, number][], r: number, seg = 24, round = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, round)
export function put<T extends THREE.Object3D>(to: THREE.Object3D, o: T, x = 0, y = 0, z = 0, turn = 0) { o.position.set(x, y, z); o.rotation.y = turn; to.add(o); return o }
export const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x }

const spotTex = drawn(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 10; i++) r.addColorStop(i / 10, `rgba(255,255,255,${(1 - i / 10) ** 2.1})`); g.fillStyle = r; g.fillRect(0, 0, 128, 128) })
/** A soft dark patch lying on the table, where something rests. */
export function contact(w: number, d: number, dark: number, y = 0.012) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: spotTex, color: '#0f0710', transparent: true, opacity: dark, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; return m }
export const glow = (size: number, color: string, k: number) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spotTex, color, transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s }
