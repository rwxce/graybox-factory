// The still figure and the intruder: a tall, thin someone in a long coat, too long in the arms, head bent to one
// side. It is drawn so that it is never seen well: a dark mottled skin, a coat that frays into nothing, an outline
// that crawls like smoke, legs that dissolve into the snow, and two small eyes that catch the torch.
// Each time it is out of view it may take a slightly different pose, so no two glimpses are the same.
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { finish } from './surfaces'

export const creatureTime = { value: 0 }

// ---- geometry helpers ----
function noise3(x: number, y: number, z: number) {
  return Math.sin(x * 1.7 + Math.sin(y * 2.3) * 1.3) * Math.sin(y * 1.9 + Math.sin(z * 2.9)) * Math.sin(z * 2.1 + Math.sin(x * 3.1) * 1.1)
}
// A tube whose radius follows r(t) along the path.
function limb(pts: THREE.Vector3[], r: (t: number) => number, segs = 16, radial = 8) {
  const path = new THREE.CatmullRomCurve3(pts)
  const g = new THREE.TubeGeometry(path, segs, 1, radial, false)
  const pos = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3()
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; path.getPointAt(t, c)
    for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r(t)).add(c); pos.setXYZ(k, v.x, v.y, v.z) }
  }
  // close the ends with small caps so the dark inside never shows
  const a = new THREE.SphereGeometry(r(0), 8, 6); a.translate(pts[0].x, pts[0].y, pts[0].z)
  const b = new THREE.SphereGeometry(Math.max(0.004, r(1)), 8, 6); const e = pts[pts.length - 1]; b.translate(e.x, e.y, e.z)
  return mergeGeometries([g, a, b])
}
// Lumpy, organic surface: push every vertex along its normal by a little noise.
function lumps(g0: THREE.BufferGeometry, amount: number, freq: number) {
  // weld the seams first, so it is shaded smooth rather than in facets
  g0.deleteAttribute('normal'); const g = mergeVertices(g0, 1e-4)
  g.computeVertexNormals()
  const p = g.attributes.position, n = g.attributes.normal
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = (noise3(x * freq, y * freq, z * freq) + 0.5 * noise3(x * freq * 2.7, y * freq * 2.7, z * freq * 2.7)) * amount
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d)
  }
  g.computeVertexNormals()
  return g
}
// The back is bent: the higher up, the further forward and down.
function hunch(g: THREE.BufferGeometry, from = 1.15, k = 0.45) {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > from) p.setZ(i, p.getZ(i) + (y - from) ** 2 * k) }
  return g
}

// ---- textures painted in code ----
function mottle(seed: number, base: [number, number, number], spread: number) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!
  g.fillStyle = `rgb(${base.join(',')})`; g.fillRect(0, 0, 256, 256)
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * 256, y = rnd() * 256, r = 2 + rnd() ** 3 * 26, l = (rnd() - 0.55) * spread
    const rg = g.createRadialGradient(x, y, 0, x, y, r)
    rg.addColorStop(0, l > 0 ? `rgba(120,110,95,${l})` : `rgba(0,0,0,${-l})`); rg.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  // veins and long tears
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1
  for (let i = 0; i < 40; i++) { let x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 8; j++) { x += (rnd() - 0.5) * 22; y += rnd() * 18; g.lineTo(x, y) } g.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

// ---- the shadow material ----
// Standard lighting, so the torch finds a shape, then three things that keep it from ever being seen clearly:
// the outline breaks up and crawls, the lower legs dissolve into the ground, and the coat hem frays away.
const GLSL_NOISE = `
float cH(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cH(i), cH(i + vec3(1,0,0)), f.x), mix(cH(i + vec3(0,1,0)), cH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(cH(i + vec3(0,0,1)), cH(i + vec3(1,0,1)), f.x), mix(cH(i + vec3(0,1,1)), cH(i + vec3(1,1,1)), f.x), f.y), f.z); }
`
function shadowy(mat: THREE.MeshStandardMaterial, fray: number, root: { value: THREE.Vector3 }) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.cTime = creatureTime; sh.uniforms.cRoot = root
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;\nuniform vec3 cRoot;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = (modelMatrix * vec4(position, 1.0)).xyz - cRoot;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLocal;\nuniform float cTime;\n${GLSL_NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  float smoke = cN(vLocal * 9.0 + vec3(0.0, -cTime * 0.6, cTime * 0.2)) * 0.65 + cN(vLocal * 23.0 + cTime * 0.9) * 0.35;
  // the feet are not there: it stands in the snow like something poured into it
  if (smoke > smoothstep(0.05, 0.55, vLocal.y)) discard;
  // ragged hem
  if (${fray.toFixed(2)} > 0.0 && smoke * ${fray.toFixed(2)} > (vLocal.y - 0.55) * 3.0) discard;
  // the outline crawls
  vec3 vdir = normalize(vViewPosition);
  float rim = 1.0 - abs(dot(normalize(vNormal), vdir));
  if (smoke < pow(rim, 3.0) * 0.85) discard;`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
  // light only reaches the middle of it; the edges stay black
  gl_FragColor.rgb *= mix(0.55, 0.05, pow(rim, 1.2));`)
  }
  mat.customProgramCacheKey = () => 'creature' + fray
  return mat
}

const texCache: Record<string, THREE.Texture> = {}
function materials(root: { value: THREE.Vector3 }) {
  const leather = finish('brown_leather', 3, 3, 1.4, 0x2a2420)
  const skin = shadowy(new THREE.MeshStandardMaterial({ map: (texCache.skin ??= mottle(7, [52, 46, 42], 0.8)), normalMap: leather.normalMap, normalScale: new THREE.Vector2(1.6, 1.6), color: 0x8a7c70, roughness: 0.6, metalness: 0 }), 0, root)
  const cloth = finish('denim_fabric_03', 3, 5, 1.3, 0x1c1a18)
  const coat = shadowy(new THREE.MeshStandardMaterial({ map: (texCache.coat ??= mottle(31, [38, 36, 34], 0.9)), normalMap: cloth.normalMap, normalScale: new THREE.Vector2(1.3, 1.3), color: 0x3a3632, roughness: 0.95, side: THREE.DoubleSide }), 1, root)
  return { skin, coat }
}

export type Creature = THREE.Group & { userData: { head: THREE.Object3D; arms: THREE.Object3D[]; eyes: THREE.Sprite[]; blink: number } }

let eyeTex: THREE.Texture | null = null
export function creature(): Creature {
  const root = { value: new THREE.Vector3() }
  const M = materials(root)
  const g = new THREE.Group() as Creature

  // legs, thin and long, slightly knock-kneed
  const legs = [-1, 1].map((s) => limb([new THREE.Vector3(s * 0.1, 1.02, 0), new THREE.Vector3(s * 0.08, 0.56, 0.05), new THREE.Vector3(s * 0.11, 0.08, -0.02), new THREE.Vector3(s * 0.12, 0.0, 0.1)], (t) => 0.075 - t * 0.04))
  // body under the coat, chest and shoulders
  const torso = new THREE.LatheGeometry([[0.0, 0.95], [0.15, 0.97], [0.12, 1.15], [0.17, 1.35], [0.2, 1.52], [0.13, 1.62], [0.0, 1.64]].map(([x, y]) => new THREE.Vector2(x, y)), 28)
  torso.scale(1, 1, 0.62)
  const shoulders = [-1, 1].map((s) => { const b = new THREE.SphereGeometry(0.06, 10, 8); b.translate(s * 0.19, 1.53, 0); return b })
  const neck = limb([new THREE.Vector3(0, 1.56, -0.02), new THREE.Vector3(0, 1.66, 0.01), new THREE.Vector3(0, 1.74, 0.04)], () => 0.045, 6, 8)
  const body = lumps(hunch(mergeGeometries([...legs, ...shoulders, neck].map((x) => x.index ? x.toNonIndexed() : x).concat([torso.toNonIndexed()]))), 0.008, 9)
  g.add(new THREE.Mesh(body, M.skin))

  // long coat, open at the front, frayed at the hem
  const coatG = new THREE.LatheGeometry([[0.08, 1.64], [0.24, 1.56], [0.25, 1.4], [0.24, 1.15], [0.27, 0.9], [0.31, 0.62], [0.34, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 28, Math.PI * 0.07, Math.PI * 1.86)
  coatG.scale(1, 1, 0.68)
  g.add(new THREE.Mesh(lumps(hunch(coatG), 0.018, 6), M.coat))

  // head on a pivot so it can hang to one side; dents where the eyes are
  const head = new THREE.Group(); head.position.set(0, 1.82, 0.1 + (1.82 - 1.15) ** 2 * 0.45); g.add(head) // on the bent neck
  // a long, gaunt skull: deep sockets, a jaw that hangs open, thin wet hair down the back and sides
  const skull = new THREE.SphereGeometry(0.115, 34, 28); skull.scale(0.82, 1.32, 0.96)
  {
    const p = skull.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      let dz = 0
      for (const s of [-1, 1]) { const d = Math.hypot((x - s * 0.038) * 1.1, (y - 0.015) * 0.9); if (z > 0.03 && d < 0.042) dz = Math.max(dz, (0.042 - d) * 1.9) }
      const m = Math.hypot(x * 1.6, (y + 0.085) * 0.75); if (z > 0.03 && m < 0.045) dz = Math.max(dz, (0.045 - m) * 2.2) // the mouth
      if (y < -0.02 && z > 0.05) dz += 0.012 * Math.min(1, Math.abs(x) / 0.05) // hollow cheeks
      p.setZ(i, z - dz)
    }
  }
  head.add(new THREE.Mesh(lumps(skull, 0.005, 26), M.skin))
  const strands: THREE.BufferGeometry[] = []
  for (let i = 0; i < 26; i++) {
    const a = Math.PI * (0.35 + (i / 25) * 1.3) + Math.sin(i * 7.3) * 0.08, r = 0.1, len = 0.22 + ((i * 37) % 11) / 11 * 0.26
    const x0 = Math.cos(a) * r * 0.82, z0 = -Math.abs(Math.sin(a)) * r * 0.9 + (Math.abs(Math.cos(a)) > 0.7 ? 0.04 : 0)
    strands.push(limb([new THREE.Vector3(x0 * 0.6, 0.14, z0 * 0.6), new THREE.Vector3(x0 * 1.05, 0.05, z0 * 1.05), new THREE.Vector3(x0 * 1.1, 0.14 - len * 0.6, z0 * 1.1 - 0.01), new THREE.Vector3(x0 * 1.05 + Math.sin(i) * 0.01, 0.14 - len, z0 * 1.05)], (t) => 0.012 - t * 0.007, 8, 4))
  }
  head.add(new THREE.Mesh(mergeGeometries(strands.map((x) => x.toNonIndexed())), M.coat))
  // eyes: two small points that catch the torch
  eyeTex ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d')!; const r = x.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,250,220,1)'); r.addColorStop(0.3, 'rgba(220,210,160,0.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c) })()
  const eyes = [-1, 1].map((s) => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: eyeTex!, color: 0xcfd4b0, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })); e.scale.setScalar(0.04); e.position.set(s * 0.038, 0.015, 0.085); head.add(e); return e })

  // arms far too long: the hands hang past the knees; fingers like twigs
  const arms = [-1, 1].map((s) => {
    const arm = new THREE.Group(); arm.position.set(s * 0.24, 1.52, 0.1); g.add(arm)
    const parts = [limb([new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.05, -0.4, 0.02), new THREE.Vector3(s * 0.03, -0.82, 0.06), new THREE.Vector3(s * 0.02, -0.98, 0.07)], (t) => 0.052 - t * 0.024)]
    for (let f = 0; f < 4; f++) {
      const a = (f - 1.5) * 0.35, ox = Math.sin(a) * 0.025 * s, oz = Math.cos(a) * 0.02
      parts.push(limb([new THREE.Vector3(s * 0.02 + ox, -0.98, 0.07 + oz), new THREE.Vector3(s * 0.025 + ox * 1.6, -1.1, 0.08 + oz * 1.8), new THREE.Vector3(s * 0.02 + ox * 1.9, -1.2 - f % 2 * 0.03, 0.05 + oz * 2.4)], (t) => 0.012 - t * 0.008, 6, 5))
    }
    arm.add(new THREE.Mesh(lumps(mergeGeometries(parts.map((x) => x.toNonIndexed())), 0.005, 18), M.skin))
    return arm
  })
  // a little dark mist around it, so the outline is never sharp
  const mistTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; const r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,0.7)'); r.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })()
  for (const [y, s] of [[0.25, 1.1], [0.9, 1.3], [1.6, 0.9]]) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.55, depthWrite: false })); m.position.y = y; m.scale.set(s, s * 1.2, 1); g.add(m) }

  g.traverse((o) => { o.castShadow = false; o.receiveShadow = false; if ((o as THREE.Mesh).isMesh) o.onBeforeRender = () => { g.getWorldPosition(root.value) } })
  g.scale.set(0.96, 1.08, 0.96) // a little too tall, a little too thin
  g.userData = { head, arms, eyes, blink: 0 }
  pose(g)
  return g
}

// A new pose, only ever taken while nobody is looking.
export function pose(c: Creature, wild = Math.random()) {
  const { head, arms } = c.userData
  const side = Math.random() < 0.5 ? -1 : 1
  head.rotation.set(0.15 + Math.random() * 0.25, (Math.random() - 0.5) * 0.4, side * (wild > 0.7 ? 0.9 + Math.random() * 0.5 : 0.2 + Math.random() * 0.35))
  arms.forEach((a, i) => { a.rotation.set((Math.random() - 0.3) * 0.25, 0, (i ? -1 : 1) * Math.random() * 0.08) })
}

// Eyes: the closer it is, the more they shine; once in a while, while you look, it blinks.
export function tickCreature(c: Creature, dt: number, distance: number, watched: boolean) {
  const u = c.userData
  u.blink = Math.max(0, u.blink - dt)
  if (watched && distance < 8 && u.blink === 0 && Math.random() < dt * 0.4) u.blink = 0.14
  const glow = THREE.MathUtils.clamp(1.25 - distance / 22, 0.15, 1)
  for (const e of u.eyes) e.material.opacity = u.blink > 0 ? 0 : glow * (0.85 + Math.random() * 0.15)
}
