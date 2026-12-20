// The museum's look: walls, floor, frames and paintings, statues, the guards, the cat and the witch's hand.
// Models and textures are CC0 from Poly Haven (tools/fetch-art.mjs); the paintings, the damask and the coffin
// lid were made for this game with GPT 6.3 Astra. Everything is inlined so the game is one file.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { MAP, TILE } from './levels.ts'
import { centre } from './sim.ts'

import frameUrl from './assets/models/frame.glb?inline'
import bustUrl from './assets/models/bust.glb?inline'
import gothicUrl from './assets/models/gothic.glb?inline'
import horseUrl from './assets/models/horse.glb?inline'
import torchUrl from './assets/models/torch.glb?inline'
import floorCol from './assets/tex/floor_col.webp?inline'
import floorNor from './assets/tex/floor_nor.webp?inline'
import floorRough from './assets/tex/floor_rough.webp?inline'
import wallCol from './assets/tex/wall_col.webp?inline'
import wallNor from './assets/tex/wall_nor.webp?inline'
import ceilCol from './assets/tex/ceiling_col.webp?inline'
import uniformCol from './assets/tex/uniform_col.webp?inline'
import uniformNor from './assets/tex/uniform_nor.webp?inline'
import leatherCol from './assets/tex/leather_col.webp?inline'
import leatherNor from './assets/tex/leather_nor.webp?inline'
import damaskUrl from './assets/art/damask-wall.webp?inline'
import lidUrl from './assets/art/sarcophagus-lid.webp?inline'

const PAINTINGS = import.meta.glob('./assets/art/paint-*.webp', { query: '?inline', import: 'default', eager: true }) as Record<string, string>
export const WALL_H = 4.4 // fixed: museum ceiling height
const DADO = 3.0 // fixed: where the damask ends and the plaster begins
const SKIRT = 0.2 // fixed: skirting board height

const loader = new THREE.TextureLoader()
function tex(url: string, repeat = 1, color = false) {
  const t = loader.load(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8
  if (color) t.colorSpace = THREE.SRGBColorSpace
  return t
}
const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
async function model(url: string) { const g = await gltfLoader.loadAsync(url); g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).castShadow = false } }); return g.scene }

export interface Art { frame: THREE.Object3D; bust: THREE.Object3D; gothic: THREE.Object3D; horse: THREE.Object3D; torch: THREE.Object3D; paintings: THREE.Texture[]; lid: THREE.Texture }
export async function loadArt(): Promise<Art> {
  const [frame, bust, gothic, horse, torch] = await Promise.all([model(frameUrl), model(bustUrl), model(gothicUrl), model(horseUrl), model(torchUrl)])
  const paintings = Object.keys(PAINTINGS).sort().map((k) => tex(PAINTINGS[k], 1, true))
  for (const p of paintings) { p.wrapS = p.wrapT = THREE.ClampToEdgeWrapping }
  return { frame, bust, gothic, horse, torch, paintings, lid: tex(lidUrl, 1, true) }
}

// ---------- the building ----------
export function buildRooms(scene: THREE.Scene) {
  const W = MAP[0].length, H = MAP.length
  const wall = (x: number, z: number) => { const c = x < 0 || z < 0 || x >= W || z >= H ? '#' : MAP[z][x]; return c === '#' }
  const bands = { damask: [] as THREE.BufferGeometry[], plaster: [] as THREE.BufferGeometry[], moulding: [] as THREE.BufferGeometry[], skirt: [] as THREE.BufferGeometry[] }
  const quad = (list: THREE.BufferGeometry[], ax: number, az: number, bx: number, bz: number, y0: number, y1: number, off: number, nx: number, nz: number, scale: number) => {
    const g = new THREE.PlaneGeometry(1, 1)
    const len = Math.hypot(bx - ax, bz - az)
    g.scale(len, y1 - y0, 1)
    g.rotateY(Math.atan2(nx, nz))
    g.translate((ax + bx) / 2 + nx * off, (y0 + y1) / 2, (az + bz) / 2 + nz * off)
    // UVs in metres along the wall, so patterns line up from tile to tile
    const uv = g.attributes.uv, along = Math.abs(nz) > 0.5 ? Math.min(ax, bx) : Math.min(az, bz)
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (along + uv.getX(i) * len) / scale, (y0 + uv.getY(i) * (y1 - y0)) / scale)
    list.push(g)
  }
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (wall(x, z)) continue
    const c = MAP[z][x]
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!wall(x + dx, z + dz)) continue
      if (c === 'd' && dx === 1) continue // the loading dock door is open
      const [cx, cz] = centre(x, z), half = TILE / 2
      // the face sits on the boundary, looking back into this tile
      const fx = cx + dx * half, fz = cz + dz * half
      const ax = fx - Math.abs(dz) * half, az = fz - Math.abs(dx) * half, bx = fx + Math.abs(dz) * half, bz = fz + Math.abs(dx) * half
      const nx = -dx, nz = -dz
      quad(bands.skirt, ax, az, bx, bz, 0, SKIRT, 0.03, nx, nz, 1)
      quad(bands.damask, ax, az, bx, bz, SKIRT, DADO, 0, nx, nz, 1.3)
      quad(bands.moulding, ax, az, bx, bz, DADO, DADO + 0.14, 0.04, nx, nz, 1)
      quad(bands.plaster, ax, az, bx, bz, DADO + 0.14, WALL_H, 0, nx, nz, 2)
    }
    // lintels over the doorways, so the openings read as doors
    if (c === '+') {
      const horiz = wall(x - 1, z) && wall(x + 1, z)
      const [cx, cz] = centre(x, z)
      const g = new THREE.BoxGeometry(horiz ? TILE : 0.5, WALL_H - 3.3, horiz ? 0.5 : TILE); g.translate(cx, (WALL_H + 3.3) / 2, cz)
      bands.plaster.push(g)
    }
  }
  // corridor door lintels: the doorways in rows 6 and 9 are plain floor between walls
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (wall(x, z) || MAP[z][x] === '+') continue
    if (wall(x - 1, z) && wall(x + 1, z) && !wall(x, z - 1) && !wall(x, z + 1)) {
      const [cx, cz] = centre(x, z), g = new THREE.BoxGeometry(TILE, WALL_H - 3.3, 0.6); g.translate(cx, (WALL_H + 3.3) / 2, cz); bands.plaster.push(g)
    }
  }
  const damask = new THREE.MeshStandardMaterial({ map: tex(damaskUrl, 1, true), roughness: 0.78, normalMap: tex(wallNor, 1), normalScale: new THREE.Vector2(0.4, 0.4) })
  const plaster = new THREE.MeshStandardMaterial({ map: tex(wallCol, 1, true), color: 0xb9b2a6, roughness: 0.95, normalMap: tex(wallNor, 1) })
  const moulding = new THREE.MeshStandardMaterial({ color: 0x8a6a35, roughness: 0.35, metalness: 0.75 })
  const skirt = new THREE.MeshStandardMaterial({ color: 0x1d1410, roughness: 0.5 })
  for (const [k, m] of [['damask', damask], ['plaster', plaster], ['moulding', moulding], ['skirt', skirt]] as const) scene.add(new THREE.Mesh(mergeGeometries(bands[k].map((g) => g.index ? g.toNonIndexed() : g)), m))
  // the floor: polished marble; the ceiling: plaster
  const fw = W * TILE, fh = H * TILE
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshStandardMaterial({ map: tex(floorCol, fw / 3, true), normalMap: tex(floorNor, fw / 3), roughnessMap: tex(floorRough, fw / 3), roughness: 0.55, metalness: 0.05 }))
  for (const t of [floor.material.map!, floor.material.normalMap!, floor.material.roughnessMap!]) t.repeat.set(fw / 3, fh / 3)
  floor.rotation.x = -Math.PI / 2; floor.position.set(fw / 2, 0, fh / 2); scene.add(floor)
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshStandardMaterial({ map: tex(ceilCol, 1, true), color: 0x6e6a66, roughness: 1 }))
  ceil.material.map!.repeat.set(fw / 4, fh / 4)
  ceil.rotation.x = Math.PI / 2; ceil.position.set(fw / 2, WALL_H, fh / 2); scene.add(ceil)
  return { ceil }
}

// ---------- the pieces ----------
const fitHeight = (o: THREE.Object3D, h: number) => { const b = new THREE.Box3().setFromObject(o), s = h / (b.max.y - b.min.y); o.scale.multiplyScalar(s); const c = new THREE.Box3().setFromObject(o); o.position.y -= c.min.y; const m = c.getCenter(new THREE.Vector3()); o.position.x -= m.x; o.position.z -= m.z; return o }
const fitWidth = (o: THREE.Object3D, w: number) => { const b = new THREE.Box3().setFromObject(o), s = w / (b.max.x - b.min.x); o.scale.multiplyScalar(s); const c = new THREE.Box3().setFromObject(o), m = c.getCenter(new THREE.Vector3()); o.position.sub(m); return o }

// A painting in the gilded frame. Returns the group and the canvas material (its glow shows a hex).
export function painting(art: Art, index: number) {
  const img = art.paintings[index % art.paintings.length]
  const g = new THREE.Group(), frame = art.frame.clone(true)
  const wrap = new THREE.Group(); wrap.add(frame); fitWidth(frame, 1.55)
  let canvasMat: THREE.MeshStandardMaterial | null = null
  frame.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const mat = m.material as THREE.MeshStandardMaterial
    if (mat.name.endsWith('canvas')) {
      canvasMat = new THREE.MeshStandardMaterial({ map: img, roughness: 0.55, emissive: 0x9a5cff, emissiveIntensity: 0, emissiveMap: img, side: THREE.DoubleSide })
      m.material = canvasMat
    } else { m.material = mat.clone(); (m.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(0xd9a84a); (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0 }
  })
  const watchImage = () => {
    // portraits hang the frame on its side and turn the picture back upright
    if (!img.image) return setTimeout(watchImage, 50)
    const im = img.image as HTMLImageElement, isPortrait = im.height > im.width
    if (isPortrait) { wrap.rotation.z = Math.PI / 2; img.center.set(0.5, 0.5); img.rotation = -Math.PI / 2 }
  }
  watchImage()
  g.add(wrap)
  return { g, canvas: canvasMat as unknown as THREE.MeshStandardMaterial, rims: [] as THREE.MeshStandardMaterial[], frame }
}

export function plinth(h = 1, w = 0.9) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: 0x2b2a2e, roughness: 0.4, metalness: 0.1 }))
  m.position.y = h / 2
  const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.06, w + 0.08), new THREE.MeshStandardMaterial({ color: 0x8a6a35, roughness: 0.35, metalness: 0.7 })); cap.position.y = h + 0.03
  const g = new THREE.Group(); g.add(m, cap); return g
}
export function statue(art: Art, which: 'bust' | 'gothic' | 'horse') {
  const g = new THREE.Group(), src = art[which].clone(true)
  const ph = which === 'gothic' ? 0.35 : 1.05
  const mats: THREE.MeshStandardMaterial[] = []
  src.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const mat = (m.material as THREE.MeshStandardMaterial).clone(); mat.emissive = new THREE.Color(0x9a5cff); mat.emissiveIntensity = 0; m.material = mat; mats.push(mat) } })
  fitHeight(src, which === 'bust' ? 0.75 : which === 'gothic' ? 1.9 : 1.1)
  if (which === 'horse') { src.rotation.y = Math.PI / 2 }
  src.position.y += ph + 0.06
  g.add(plinth(ph, which === 'horse' ? 1.2 : 0.8), src)
  return { g, mats }
}
export function sarcophagus(art: Art) {
  const g = new THREE.Group()
  const wood = new THREE.MeshStandardMaterial({ color: 0x3b2616, roughness: 0.8, emissive: 0x9a5cff, emissiveIntensity: 0 })
  const lid = new THREE.MeshStandardMaterial({ map: art.lid, roughness: 0.7, emissive: 0x9a5cff, emissiveIntensity: 0 })
  // a coffin shape: wide at the shoulders, narrow at the feet
  const shape = new THREE.Shape(); shape.moveTo(-0.32, -1); shape.lineTo(0.32, -1); shape.lineTo(0.42, 0.45); shape.quadraticCurveTo(0.36, 1, 0, 1.02); shape.quadraticCurveTo(-0.36, 1, -0.42, 0.45); shape.closePath()
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.55, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }), wood)
  body.rotation.x = -Math.PI / 2; body.position.y = 0.08
  const top = new THREE.Mesh(new THREE.ShapeGeometry(shape), lid)
  const uv = top.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 0.45) / 0.9, (uv.getY(i) + 1.02) / 2.04)
  top.rotation.x = -Math.PI / 2; top.position.y = 0.67
  const base = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 2.2), new THREE.MeshStandardMaterial({ color: 0x161417, roughness: 0.6 })); base.position.y = 0.05
  const inner = new THREE.Group(); inner.add(base, body, top); inner.rotation.y = Math.PI / 2
  g.add(inner)
  return { g, mats: [wood, lid] }
}

// ---------- people and animals ----------
const uniform = () => new THREE.MeshStandardMaterial({ map: tex(uniformCol, 2, true), normalMap: tex(uniformNor, 2), color: 0x2c3444, roughness: 0.92 })
const leather = () => new THREE.MeshStandardMaterial({ map: tex(leatherCol, 1, true), normalMap: tex(leatherNor, 1), color: 0x3a2a22, roughness: 0.55 })
function capsule(r: number, len: number, mat: THREE.Material, seg = 10) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, seg), mat); m.position.y = -len / 2 - r * 0.6; return m }
function limb(parent: THREE.Object3D, x: number, y: number, z: number) { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j }

// A museum night guard: a person, not a block. Built from shaped parts so his walk, his search and his panic
// can be animated by hand. Faces into +z.
export function makeGuard(art: Art, skin = 0x9b7b66) {
  const g = new THREE.Group(), cloth = uniform(), dark = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.7 })
  const skinM = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.62 }), boots = leather()
  const hips = limb(g, 0, 0.98, 0)
  // torso: a lathe from waist to shoulders, slightly barrel-chested, and a belt
  const prof = [[0.0, 0], [0.17, 0], [0.19, 0.12], [0.205, 0.3], [0.22, 0.45], [0.2, 0.55], [0.12, 0.6], [0.07, 0.62]].map(([r, y]) => new THREE.Vector2(r, y))
  const torso = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), cloth); torso.scale.set(1, 1, 0.72)
  const chest = limb(hips, 0, 0.02, 0); chest.add(torso)
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.178, 0.06, 18), boots); belt.scale.z = 0.74; belt.position.y = 0.03; chest.add(belt)
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.014, 8), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.9, roughness: 0.3 })); badge.position.set(0.09, 0.42, 0.15); chest.add(badge)
  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.04), dark); radio.position.set(-0.11, 0.43, 0.14); chest.add(radio)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 10), skinM); neck.position.y = 0.66; chest.add(neck)
  const headJ = limb(chest, 0, 0.7, 0)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), skinM); head.scale.set(0.92, 1.12, 1); head.position.y = 0.1; headJ.add(head)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 6), skinM); nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.09, 0.105); headJ.add(nose)
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), skinM); ear.scale.set(0.5, 1, 0.8); ear.position.set(s * 0.098, 0.1, 0); headJ.add(ear) }
  const eyes = new THREE.MeshBasicMaterial({ color: 0x0a0a0a })
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), eyes); e.position.set(s * 0.036, 0.12, 0.093); headJ.add(e) }
  const capM = new THREE.MeshStandardMaterial({ color: 0x1a1f2b, roughness: 0.6 })
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.11, 0.07, 18), capM); cap.position.y = 0.2; headJ.add(cap)
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.115, 0.04, 18), capM); crown.position.y = 0.245; headJ.add(crown)
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 18, 1, false, -Math.PI / 2, Math.PI), dark); visor.position.set(0, 0.17, 0.05); visor.scale.z = 0.9; headJ.add(visor)
  const legs: THREE.Group[] = [], knees: THREE.Group[] = [], arms: THREE.Group[] = [], elbows: THREE.Group[] = []
  for (const s of [-1, 1]) {
    const leg = limb(hips, s * 0.095, 0, 0); leg.add(capsule(0.075, 0.36, cloth)); legs.push(leg)
    const knee = limb(leg, 0, -0.47, 0); knee.add(capsule(0.06, 0.36, cloth)); knees.push(knee)
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.26), boots); boot.position.set(0, -0.45, 0.05); knee.add(boot)
    const arm = limb(chest, s * 0.25, 0.54, 0); arm.add(capsule(0.055, 0.25, cloth)); arms.push(arm)
    const elbow = limb(arm, 0, -0.32, 0); elbow.add(capsule(0.045, 0.22, cloth)); elbows.push(elbow)
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), skinM); hand.scale.set(0.8, 1.1, 0.6); hand.position.y = -0.32; elbow.add(hand)
  }
  // the torch in the right hand, pointing forward
  const torch = art.torch.clone(true); fitHeight(torch, 0.07)
  const tw = new THREE.Group(); tw.add(torch); { const b = new THREE.Box3().setFromObject(torch), s = 0.26 / (b.max.z - b.min.z); torch.scale.multiplyScalar(s) }
  tw.position.set(0, -0.33, 0.06); elbows[1].add(tw)
  let phase = 0
  const pose = (state: string, moving: boolean, speed: number, dt: number, time: number) => {
    phase += dt * (moving ? speed * 3.1 : 0)
    const sw = moving ? Math.sin(phase) : 0, run = state === 'flee' || state === 'chase'
    const amp = run ? 0.85 : 0.45
    legs[0].rotation.x = sw * amp; legs[1].rotation.x = -sw * amp
    knees[0].rotation.x = Math.max(0, -Math.cos(phase)) * (run ? 1.3 : 0.6) * (moving ? 1 : 0); knees[1].rotation.x = Math.max(0, Math.cos(phase)) * (run ? 1.3 : 0.6) * (moving ? 1 : 0)
    hips.position.y = 0.98 + (moving ? Math.abs(Math.cos(phase)) * (run ? 0.06 : 0.025) : 0)
    chest.rotation.x = run ? 0.28 : 0.04
    if (state === 'flee') {
      // panic: arms thrown up, head back
      arms[0].rotation.set(-2.6 + Math.sin(time * 18) * 0.4, 0, -0.3); arms[1].rotation.set(-2.5 + Math.cos(time * 17) * 0.4, 0, 0.3)
      elbows[0].rotation.x = -0.6; elbows[1].rotation.x = -0.6; headJ.rotation.x = -0.4
    } else {
      arms[0].rotation.set(-sw * amp * 0.8, 0, 0.08); elbows[0].rotation.x = -0.25 - (run ? 0.9 : 0)
      // the torch arm stays raised, pointing where he looks
      arms[1].rotation.set(-1.1 + (run ? 0.2 : 0), 0, -0.05); elbows[1].rotation.x = -0.45
      headJ.rotation.x = state === 'investigate' || state === 'search' ? 0.15 : 0
      headJ.rotation.y = state === 'investigate' || state === 'search' ? Math.sin(time * 2.2) * 0.7 : 0
    }
  }
  return { g, pose, torchHolder: tw, head: headJ }
}

// The witch's cat: black, low, with a tail that moves and eyes that catch the light.
export function makeCat() {
  const g = new THREE.Group(), fur = new THREE.MeshPhysicalMaterial({ color: 0x08070a, roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0x3a3350), sheenRoughness: 0.6 })
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 6, 12), fur); body.rotation.x = Math.PI / 2; body.scale.set(1, 1, 0.9); body.position.y = 0.25
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), fur); chest.position.set(0, 0.27, -0.17)
  const head = new THREE.Group(); head.position.set(0, 0.38, -0.27)
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), fur); skull.scale.set(1.1, 0.9, 0.95); head.add(skull)
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), fur); muzzle.position.set(0, -0.025, -0.07); head.add(muzzle)
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 4), fur); ear.position.set(s * 0.055, 0.075, 0); ear.rotation.z = -s * 0.25; head.add(ear) }
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x9dff6a })
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), eyeM); e.scale.set(1, 0.7, 0.5); e.position.set(s * 0.035, 0.012, -0.072); head.add(e) }
  const legs: THREE.Mesh[] = []
  for (const [x, z] of [[-0.06, -0.16], [0.06, -0.16], [-0.06, 0.14], [0.06, 0.14]]) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.17, 4, 6), fur); l.position.set(x, 0.1, z); g.add(l); legs.push(l) }
  const tailPts = (t: number) => [0, 1, 2, 3, 4].map((i) => new THREE.Vector3(Math.sin(t + i * 0.7) * 0.03 * i, 0.27 + i * 0.07, 0.2 + i * 0.05 - i * i * 0.012))
  let tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tailPts(0)), 12, 0.022, 6), fur)
  g.add(body, chest, head, tail)
  let phase = 0, tailT = 0
  const pose = (moving: boolean, dt: number, alert: boolean) => {
    phase += dt * (moving ? 12 : 0); tailT += dt * (alert ? 6 : 1.5)
    legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.5 : 0 })
    head.rotation.x = alert ? -0.2 : 0
    if (Math.floor(tailT * 10) % 2 === 0) { g.remove(tail); tail.geometry.dispose(); tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tailPts(tailT)), 12, 0.022, 6), fur); g.add(tail) }
  }
  return { g, pose, eyes: eyeM }
}

// The witch's right hand in a black leather glove, index finger out. Lives in camera space.
export function makeHand() {
  const g = new THREE.Group(), glove = new THREE.MeshStandardMaterial({ map: tex(leatherCol, 1, true), normalMap: tex(leatherNor, 1), color: 0x231a26, roughness: 0.5 })
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.03), glove); palm.geometry.translate(0, 0.0425, 0)
  g.add(palm)
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0x2a1a3a, roughness: 0.9 })); cuff.position.y = -0.04; cuff.scale.z = 0.7; g.add(cuff)
  const fingers: THREE.Group[] = []
  const xs = [-0.027, -0.009, 0.009, 0.027]
  xs.forEach((x, i) => {
    const f = limb(g, x, 0.085, 0)
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, i === 1 ? 0.03 : 0.028, 4, 6), glove); a.position.y = 0.02; f.add(a)
    const b = limb(f, 0, 0.042, 0); const bm = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.024, 4, 6), glove); bm.position.y = 0.016; b.add(bm)
    // the pointing finger (index, i = 3 on this right hand seen from behind) stays straight; the rest curl in
    if (i !== 3) { f.rotation.x = 1.5; b.rotation.x = 1.3 }
    fingers.push(f)
  })
  const thumb = limb(g, -0.04, 0.03, 0.01); const tm = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.03, 4, 6), glove); tm.position.y = 0.02; thumb.add(tm); thumb.rotation.set(0.6, 0, 0.9)
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf2e6ff, transparent: true }))
  tip.position.set(0.027, 0.085 + 0.065, 0); g.add(tip)
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), new THREE.MeshBasicMaterial({ color: 0xb48cff, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }))
  halo.position.copy(tip.position); g.add(halo)
  g.rotation.set(-0.35, 0.25, 0.25)
  return { g, tip, halo }
}
