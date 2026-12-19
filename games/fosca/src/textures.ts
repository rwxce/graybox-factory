// Every surface in the game is painted here at load: a height field per material, from which colour,
// normals and roughness are derived so they always agree with each other. No image files.
import * as THREE from 'three'
import { clamp, fbm, lerp, noise2, ridged, smooth, worley } from './noise'

export type Surface = { map: THREE.DataTexture; normalMap: THREE.DataTexture; ormMap: THREE.DataTexture }
type RGB = [number, number, number]
type Recipe = {
  size: number
  height: (u: number, v: number) => number
  // h is the height, c the cavity (0 in pits, 1 on crests)
  color: (h: number, c: number, u: number, v: number) => RGB
  rough: (h: number, c: number, u: number, v: number) => number
  metal?: (h: number, c: number, u: number, v: number) => number
  bump: number
}

const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
const hex = (n: number): RGB => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]

function tex(data: Uint8Array, size: number, srgb: boolean) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.needsUpdate = true
  return t
}

function bake(r: Recipe): Surface {
  const n = r.size, H = new Float32Array(n * n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] = r.height(x / n, y / n)
  const at = (x: number, y: number) => H[((y + n) % n) * n + ((x + n) % n)]
  const col = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4), orm = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, h = at(x, y)
    const dx = (at(x + 1, y) - at(x - 1, y)) * r.bump * n / 256, dy = (at(x, y + 1) - at(x, y - 1)) * r.bump * n / 256
    const l = 1 / Math.hypot(dx, dy, 1)
    nor[i] = (-dx * l * 0.5 + 0.5) * 255; nor[i + 1] = (-dy * l * 0.5 + 0.5) * 255; nor[i + 2] = (l * 0.5 + 0.5) * 255; nor[i + 3] = 255
    // Cavity: how much lower this texel sits than its surroundings. Darkens pits like baked occlusion.
    const around = (at(x + 3, y) + at(x - 3, y) + at(x, y + 3) + at(x, y - 3) + at(x + 6, y + 6) + at(x - 6, y - 6) + at(x + 6, y - 6) + at(x - 6, y + 6)) / 8
    const c = clamp(0.5 + (h - around) * 6)
    const u = x / n, v = y / n
    const [cr, cg, cb] = r.color(h, c, u, v)
    const occ = 0.55 + 0.45 * smooth(0.1, 0.6, c)
    // Stored sRGB: gamma-encode the linear colours we computed.
    col[i] = Math.pow(clamp(cr * occ), 1 / 2.2) * 255; col[i + 1] = Math.pow(clamp(cg * occ), 1 / 2.2) * 255; col[i + 2] = Math.pow(clamp(cb * occ), 1 / 2.2) * 255; col[i + 3] = 255
    orm[i] = occ * 255; orm[i + 1] = clamp(r.rough(h, c, u, v)) * 255; orm[i + 2] = clamp(r.metal ? r.metal(h, c, u, v) : 0) * 255; orm[i + 3] = 255
  }
  return { map: tex(col, n, true), normalMap: tex(nor, n, false), ormMap: tex(orm, n, false) }
}

export type Surfaces = ReturnType<typeof paint>

export function paint() {
  // Basalt: stacked strata, split by cracks, with barnacle-like speckles on the crests.
  const rock = bake({
    size: 512, bump: 5.5,
    height: (u, v) => {
      const warp = fbm(u * 4, v * 4, 3, 11, 4) * 0.35
      const strata = ridged(u * 5 + warp, v * 10 + warp, 5, 3, 5)
      const [a, b] = worley(u * 4 + warp * 1.6, v * 4 + fbm(u * 8, v * 8, 2, 7, 8) * 0.3, 5, 4)
      const crack = smooth(0.0, 0.05, b - a)
      const pit = smooth(0.25, 0.0, worley(u * 31, v * 31, 9, 31)[0]) * 0.12
      return clamp(strata * 0.7 + fbm(u * 24, v * 24, 3, 2, 24) * 0.2 + 0.16) * (0.72 + 0.28 * crack) - pit
    },
    color: (h, c, u, v) => {
      const tone = fbm(u * 3, v * 3, 4, 40, 3) * 0.5 + 0.5
      let k = mix(hex(0x2b3138), hex(0x6c6a62), smooth(0.15, 0.8, h))
      k = mix(k, hex(0x7a5c46), smooth(0.45, 0.8, tone) * 0.55)
      k = mix(k, hex(0x3d5a4e), smooth(0.55, 0.2, tone) * smooth(0.3, 0.7, c) * 0.5)
      const speck = smooth(0.78, 0.9, noise2(u * 90, v * 90, 6, 90) * 0.5 + 0.5) * smooth(0.5, 0.8, c)
      return mix(k, hex(0xc9c2ad), speck * 0.7)
    },
    rough: (h, c) => 0.95 - 0.25 * smooth(0.5, 1, c) * h,
  })

  // Sand: wind-like ripples bent by a slow warp, coarse grain, the odd shell fragment.
  const sand = bake({
    size: 512, bump: 3.2,
    height: (u, v) => {
      const warp = fbm(u * 3, v * 3, 3, 21, 3)
      const ripple = Math.sin((v * 13 + warp * 1.4 + Math.sin(u * Math.PI * 2 * 2 + warp * 3) * 0.12) * Math.PI * 2)
      const grain = noise2(u * 160, v * 160, 4, 160) * 0.07
      const pebble = smooth(0.2, 0.0, worley(u * 19, v * 19, 2, 19)[0]) * 0.35
      return 0.5 + (Math.sign(ripple) * Math.pow(Math.abs(ripple), 0.7)) * 0.22 + grain + pebble + fbm(u * 6, v * 6, 3, 8, 6) * 0.12
    },
    color: (h, c, u, v) => {
      const tone = fbm(u * 4, v * 4, 4, 60, 4) * 0.5 + 0.5
      let k = mix(hex(0x8f7d5e), hex(0xe3d3a8), smooth(0.2, 0.85, h))
      k = mix(k, hex(0xb9a27c), tone * 0.5)
      const shell = smooth(0.1, 0.0, worley(u * 19, v * 19, 2, 19)[0])
      k = mix(k, hex(0xf3ead6), shell * 0.8)
      const dark = smooth(0.86, 0.95, noise2(u * 120, v * 120, 14, 120) * 0.5 + 0.5)
      return mix(k, hex(0x4a4238), dark * 0.6)
    },
    rough: (h) => 0.82 + 0.15 * (1 - h),
  })

  // Hull paint: pressed panels, rivet rows, scratches down to bare steel along the worn edges.
  const hull = bake({
    size: 512, bump: 4,
    height: (u, v) => {
      const px = u * 4, py = v * 4, fx = px - Math.floor(px), fy = py - Math.floor(py)
      const edge = Math.min(fx, 1 - fx, fy, 1 - fy)
      const seam = smooth(0.0, 0.035, edge)
      // rivets sit on a line just inside each seam
      const rx = fx * 8 - Math.floor(fx * 8) - 0.5, ry = fy * 8 - Math.floor(fy * 8) - 0.5
      const nearSeam = edge > 0.05 && edge < 0.12 ? 1 : 0
      const rivet = nearSeam * smooth(0.3, 0.12, Math.hypot(rx, ry)) * 0.5
      const dent = fbm(u * 5, v * 5, 3, 31, 5) * 0.08
      const scratch = smooth(0.92, 1, ridged(u * 3 + fbm(u * 9, v * 2, 2, 5, 9) * 0.2, v * 39, 2, 77, 3)) * -0.12
      return 0.5 * seam + 0.25 + rivet + dent + scratch
    },
    color: (h, c, u, v) => {
      const wear = smooth(0.42, 0.75, fbm(u * 9, v * 9, 4, 90, 9) * 0.5 + 0.5 + (0.5 - c) * 0.7)
      const fade = fbm(u * 2, v * 2, 3, 12, 2) * 0.5 + 0.5
      let k = mix(hex(0xf2a516), hex(0xd97a0c), fade * 0.6)
      k = mix(k, hex(0x6b3a12), smooth(0.35, 0.1, h) * 0.8) // grime in the seams
      k = mix(k, hex(0x9aa3a8), wear * 0.75) // bare metal
      const rust = smooth(0.6, 0.9, fbm(u * 14, v * 14, 3, 51, 14) * 0.5 + 0.5) * wear
      return mix(k, hex(0x7a3b1c), rust * 0.6)
    },
    rough: (h, c, u, v) => 0.42 + 0.3 * (fbm(u * 20, v * 20, 2, 3, 20) * 0.5 + 0.5),
    metal: (h, c, u, v) => 0.25 + 0.6 * smooth(0.42, 0.75, fbm(u * 9, v * 9, 4, 90, 9) * 0.5 + 0.5 + (0.5 - c) * 0.7),
  })

  // Dark machined steel for frames, thrusters and beacons.
  const steel = bake({
    size: 256, bump: 2.5,
    height: (u, v) => 0.5 + noise2(u * 3, v * 120, 3, 3) * 0.1 + fbm(u * 12, v * 12, 3, 4, 12) * 0.15 - smooth(0.2, 0.0, worley(u * 9, v * 9, 3, 9)[0]) * 0.2,
    color: (h, c, u, v) => mix(mix(hex(0x30373d), hex(0x59636b), h), hex(0x6a4630), smooth(0.6, 0.9, fbm(u * 8, v * 8, 3, 9, 8) * 0.5 + 0.5) * 0.5),
    rough: (h, c, u, v) => 0.35 + 0.35 * (fbm(u * 16, v * 16, 2, 6, 16) * 0.5 + 0.5),
    metal: () => 0.85,
  })

  // Coral: a skin of polyps (small raised cells with a dark mouth).
  const coral = bake({
    size: 256, bump: 5,
    height: (u, v) => {
      const [a, b] = worley(u * 14, v * 14, 4, 14)
      return clamp(smooth(0.0, 0.45, b - a) * 0.7 - smooth(0.16, 0.0, a) * 0.5 + fbm(u * 6, v * 6, 3, 2, 6) * 0.2 + 0.25)
    },
    color: (h, c) => mix(hex(0x5c5650), hex(0xffffff), smooth(0.1, 0.85, h * 0.6 + c * 0.4)),
    rough: (h) => 0.75 - 0.2 * h,
  })

  // Living skin: fine scales under soft mottling. Tinted per creature.
  const skin = bake({
    size: 256, bump: 2.6,
    height: (u, v) => {
      const [a, b] = worley(u * 26, v * 13, 8, 13)
      return clamp(smooth(0, 0.3, b - a) * 0.5 + fbm(u * 5, v * 5, 4, 9, 5) * 0.35 + 0.35 - a * 0.2)
    },
    color: (h, c, u, v) => {
      const spot = smooth(0.25, 0.0, worley(u * 6, v * 6, 13, 6)[0])
      return mix(mix(hex(0x8a8a8a), hex(0xffffff), smooth(0.2, 0.8, h)), hex(0x4c4c4c), spot * 0.6)
    },
    rough: (h) => 0.45 + 0.25 * (1 - h),
  })

  // Kelp blade: a midrib, side veins and ruffled margins. Alpha is not used; the blade mesh is the outline.
  const leaf = bake({
    size: 256, bump: 3,
    height: (u, v) => {
      const mid = smooth(0.06, 0.0, Math.abs(u - 0.5))
      const side = smooth(0.75, 1, Math.sin((v * 22 + Math.abs(u - 0.5) * 9) * Math.PI * 2) * 0.5 + 0.5) * 0.4
      return clamp(0.4 + mid * 0.5 + side * (1 - mid) + fbm(u * 8, v * 8, 3, 5, 8) * 0.2)
    },
    color: (h, c, u, v) => mix(mix(hex(0x29401a), hex(0x8a9a2c), smooth(0.2, 0.9, h)), hex(0xc4a43a), smooth(0.3, 0.5, Math.abs(u - 0.5)) * 0.35 + fbm(u * 3, v * 6, 3, 1, 3) * 0.15),
    rough: () => 0.5,
  })

  // Old bone, for what lies at the bottom.
  const bone = bake({
    size: 256, bump: 3.5,
    height: (u, v) => clamp(0.55 + fbm(u * 6, v * 18, 4, 3, 6) * 0.3 - smooth(0.25, 0.0, worley(u * 22, v * 22, 6, 22)[0]) * 0.35),
    color: (h, c, u, v) => mix(mix(hex(0x6f6a58), hex(0xe9e2c9), smooth(0.2, 0.8, h)), hex(0x4e6a5a), smooth(0.55, 0.85, fbm(u * 5, v * 5, 3, 70, 5) * 0.5 + 0.5) * 0.5),
    rough: (h) => 0.7 + 0.2 * (1 - h),
  })

  // A soft round sprite for particles and glows.
  const dot = (() => {
    const n = 64, d = new Uint8Array(n * n * 4)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const r = Math.hypot(x - 31.5, y - 31.5) / 31.5, a = Math.pow(clamp(1 - r), 2.2)
      d.set([255, 255, 255, a * 255], (y * n + x) * 4)
    }
    const t = tex(d, n, false)
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    return t
  })()

  return { rock, sand, hull, steel, coral, skin, leaf, bone, dot }
}

// A standard material wired to one of the painted surfaces.
export function surfaceMaterial(s: Surface, rest: THREE.MeshStandardMaterialParameters = {}) {
  const m = new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.ormMap, metalnessMap: s.ormMap, aoMap: s.ormMap, metalness: 1, roughness: 1, ...rest })
  return m
}
