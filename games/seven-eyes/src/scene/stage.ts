// The paper theatre inside the eye: cards and jointed people in real depth, lit by a lamp. It draws any second of any room, forwards or back.
import * as THREE from 'three'
import type { Case, Clothes, HeadId, Mood, Pose, Room, Step, Thing } from '../types.ts'
import { num, since, step, stepValues } from '../track.ts'
import { tune } from '../tuning.ts'
import { card, cutOut, get, margin } from '../art/sprites.ts'
import { MOODS, drawFace } from './face.ts'
import { HEADS, head, skullOf } from './heads.ts'
import { POSES, mix, walk } from './pose.ts'
import { limbs, LIMB } from '../art/clothes.ts'
import type { Zoom } from './zoom.ts'
import { buildRoom, type RoomView } from './rooms.ts'

export const ASPECT = 1.6 // fixed: the rooms are painted for it
const rad = Math.PI / 180
const FINE = 2.3 // fixed: how much sharper people and things are drawn under the magnifying glass
const texture = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
export const paper = (map: THREE.Texture | null) => new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, roughness: 1, metalness: 0, side: THREE.DoubleSide })

interface Actor { thing: Thing; root: THREE.Group; update: (t: number, room: string) => void; centre: () => THREE.Vector3; half: () => [number, number]; parts?: () => { id: string; sprite: string; at: THREE.Vector3; w: number; h: number }[] }

/** A card that hangs from a point: x to the right, y down from the joint. */
function limb(map: THREE.Texture, w: number, h: number, top: number) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, top - h / 2, 0), paper(map)); m.castShadow = m.receiveShadow = true; return m }

async function puppet(thing: Thing): Promise<Actor> {
  const id = thing.look as HeadId, spec = HEADS[id], clothes: Clothes = thing.clothes ?? { top: '#8b8790', bottom: '#5c5963', kind: 'jumper' }
  const adult = ADULTS.has(id), k = (id === 'remei' ? 1.18 : adult ? 1.36 : id === 'nil' ? 0.84 : id === 'pol' || id === 'queralt' ? 0.92 : 1) * 1.12
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body)
  const parts = await limbs(clothes, spec.skin, adult), tex = Object.fromEntries(Object.entries(parts).map(([n, c]) => [n, texture(c)])) as unknown as Record<keyof typeof parts, THREE.Texture>
  let sharp: ReturnType<typeof limbs> | null = null; const fine = (m: THREE.Mesh, part: keyof typeof parts) => { m.userData.fine = async () => (await (sharp ??= limbs(clothes, spec.skin, adult, FINE)))[part]; return m }
  const joint = (parent: THREE.Object3D, x: number, y: number, z: number, part: keyof typeof LIMB) => { const p = new THREE.Group(); p.position.set(x, y, z); const L = LIMB[part]; p.add(fine(limb(tex[part], L.w, L.h, L.top), part)); parent.add(p); return p }
  const legLen = LIMB.thigh.len + LIMB.shin.len, hips = new THREE.Group(); hips.position.y = legLen; body.add(hips)
  const legB = joint(hips, -0.2, 0, -0.06, 'thigh'), shinB = joint(legB, 0, -LIMB.thigh.len, -0.01, 'shin'), legF = joint(hips, 0.2, 0, -0.02, 'thigh'), shinF = joint(legF, 0, -LIMB.thigh.len, 0.01, 'shin')
  const torso = new THREE.Group(); hips.add(torso); const chest = fine(limb(tex.torso, LIMB.torso.w, LIMB.torso.h, LIMB.torso.top), 'torso'); chest.position.z = 0.014; torso.add(chest)
  const armB = joint(torso, -0.5, 1.05, -0.09, 'arm'), foreB = joint(armB, 0, -LIMB.arm.len, 0.01, 'fore'), armF = joint(torso, 0.42, 1.05, 0.1, 'arm'), foreF = joint(armF, 0, -LIMB.arm.len, 0.02, 'fore')
  if (clothes.kind === 'nightdress' || clothes.kind === 'dress' || clothes.kind === 'robe') { const s = limb(tex.skirt, LIMB.skirt.w, clothes.kind === 'dress' ? LIMB.skirt.h * 0.62 : LIMB.skirt.h, LIMB.skirt.top); s.position.z = 0.006; hips.add(fine(s, 'skirt')) }
  // A closed hand in front of what it holds, and a sleeve behind it without the open one.
  const sleeve = fine(limb(tex.sleeve, LIMB.sleeve.w, LIMB.sleeve.h, LIMB.sleeve.top), 'sleeve'), fist = fine(limb(tex.fist, LIMB.fist.w, LIMB.fist.h, LIMB.fist.top), 'fist'), open = foreF.children[0]; fist.position.z = 0.062; foreF.add(sleeve, fist)
  // The other hand closes only round a rope, and then it is in front of it too.
  const openB = foreB.children[0], sleeveB = sleeve.clone(), fistB = fist.clone(); fistB.position.z = 0.26; sleeveB.visible = fistB.visible = false; if (thing.rope) foreB.add(sleeveB, fistB)
  const grab = (arm: THREE.Group, fore: THREE.Group, x: number) => {
    const p = torso.worldToLocal(new THREE.Vector3(x, thing.rope!(x), root.position.z)), a = LIMB.arm.len, f = LIMB.fore.len, dx = p.x - arm.position.x, dy = p.y - arm.position.y, d = Math.min(a + f - 0.01, Math.max(0.2, Math.hypot(dx, dy)))
    const A = Math.acos(Math.min(1, (a * a + d * d - f * f) / (2 * a * d))), B = Math.acos(Math.max(-1, Math.min(1, (f * f + d * d - a * a) / (2 * f * d)))); arm.rotation.z = Math.atan2(dx, -dy) - A; fore.rotation.z = A + B
  }
  // The same head as at the hearth, small. The face is drawn again whenever it changes.
  const drawing = await head(id), neck = new THREE.Group(); neck.position.set(0, 1.35, 0.05); torso.add(neck)
  if (!spec.beard) { const n = fine(limb(tex.neck, LIMB.neck.w, LIMB.neck.h, LIMB.neck.top), 'neck'); n.position.set(0, clothes.kind === 'coat' || clothes.kind === 'suit' ? 0.16 : 0.27, -0.012); neck.add(n) }
  let px = 320 // fixed: enough for the whole room; the glass asks for more
  const face = document.createElement('canvas'); face.width = face.height = px; const g = face.getContext('2d')!, faceTex = texture(face), size = adult ? 2.1 : 2.5
  const cut = cutOut(skullOf(drawing, spec, true), 1024, 1024, 16)
  const skull = new THREE.Mesh(new THREE.PlaneGeometry(size, size).translate((0.5 - spec.hx) * size, (spec.chin - 0.5) * size + LIFT, 0), paper(faceTex)); skull.castShadow = skull.receiveShadow = true; neck.add(skull); skull.name = 'head'
  let drawn = ''; skull.userData.fine = () => { px = 840; faceTex.dispose(); face.width = face.height = px; drawn = ''; return null }
  const drawHead = (mood: Mood, eating: boolean, t: number, marks: string | null) => {
    const chew = eating ? Math.max(0, Math.sin(t * 14)) : 0, blink = (t * 0.31 + size) % 1 > 0.965 ? 1 : 0, key = `${mood}${Math.round(chew * 3)}${blink}${marks}`
    if (key === drawn) return
    drawn = key; g.clearRect(0, 0, px, px); g.drawImage(cut, 0, 0, px, px)
    drawFace(g, { ...spec, er: spec.er * 1.14, browW: spec.browW * 1.25 }, { ...MOODS[mood], sweat: 0 }, px, t, blink, chew, marks); faceTex.needsUpdate = true
  }
  const held = await holder(thing.hand, foreF, [0, -LIMB.fore.len - 0.05, 0.05], true), hat = await holder(thing.hat, neck, [0, size * (spec.chin - 0.14) + LIFT, 0.05]), back = await holder(thing.back, torso, [0, 0.7, 0.16])
  root.scale.setScalar(k)
  let flat = false
  return {
    thing, root,
    update(t) {
      const x = num(thing.x, t), pose = step<Pose>(thing.pose, t, 'stand'), was = step<Pose>(thing.pose, Math.max(0, t - since(thing.pose, t) - 0.01), pose), b = Math.min(1, since(thing.pose, t) / 0.28)
      let j = POSES[pose](t); if (b < 1 && was !== pose) j = mix(POSES[was](t), j, b * b * (3 - 2 * b))
      const speed = (num(thing.x, t + 0.05) - num(thing.x, t - 0.05)) / 0.1; if (pose !== 'lie') j = walk(j, x, pose === 'run' ? speed * 2 : speed)
      const flip = step(thing.flip, t, speed < -0.2 ? true : false)
      root.position.set(x, num(thing.y, t), num(thing.z, t, 2.5)); body.position.y = j.lift; body.rotation.z = -j.turn * rad; flat = j.turn > 45; body.scale.x = flip ? -1 : 1; root.rotation.z = num(thing.rot, t) * rad
      root.scale.setScalar(k * num(thing.size, t, 1))
      torso.rotation.z = -j.lean * rad; neck.rotation.z = -j.head * rad
      armF.rotation.z = j.armF * rad; foreF.rotation.z = j.foreF * rad; armB.rotation.z = j.armB * rad; foreB.rotation.z = j.foreB * rad
      legF.rotation.z = j.legF * rad; shinF.rotation.z = j.shinF * rad; legB.rotation.z = j.legB * rad; shinB.rotation.z = j.shinB * rad
      drawHead(step<Mood>(thing.mood, t, 'calm'), pose === 'eat', t, step<string | null>(thing.marks, t, null)); held(t); hat(t); back(t)
      const grip = !!held.now(); open.visible = !grip || broad(held.now()!.name); sleeve.visible = fist.visible = !open.visible
      const rope = pose === 'haul' && !!thing.rope; openB.visible = !rope; sleeveB.visible = fistB.visible = rope
      if (rope) { open.visible = false; sleeve.visible = fist.visible = true; root.updateWorldMatrix(true, true); const s = root.scale.x, m = Math.sin(t * 6) * 0.1; grab(armF, foreF, x + (0.72 + m) * s); grab(armB, foreB, x + (0.22 - m) * s) }
    },
    centre: () => { const v = new THREE.Vector3(); neck.getWorldPosition(v); if (flat) v.lerp(chest.getWorldPosition(new THREE.Vector3()), 0.2); return v.add(new THREE.Vector3(0, flat ? 0 : 0.1, 0)) },
    parts: () => ([['hand', held], ['hat', hat], ['back', back]] as const).flatMap(([n, f]) => { const m = f.now(); if (!m) return []; const s = get(m.name.split(':')[0]), z = root.scale.x; return [{ id: `${thing.id}:${n}`, sprite: m.name, at: m.localToWorld(new THREE.Vector3(0, s.h / 2, 0)), w: s.w * z, h: s.h * z }] }),
    half: () => flat ? [2.5 * k, 0.95 * k] : [1.05 * k, 2.2 * k],
  }
}
const LIFT = 0.13 // fixed: how far the chin is above the pin of the neck
/** Too big for a fist: it goes behind the open hand. */
const broad = (name: string) => { const s = get(name.split(':')[0]); return s.w > 0.95 && s.h > 0.9 }
/** Long things are held by one end: how far along, and how much they tip. */
const END: Record<string, [number, number]> = { canelo: [0.34, -0.75] }
const ADULTS = new Set<HeadId>(['remei', 'page', 'melcior', 'gaspar', 'baltasar', 'dad', 'mum', 'nassos', 'fumera'])

async function holder(track: Step<string | null> | undefined, parent: THREE.Object3D, at: [number, number, number], behind = false) {
  const names = [...new Set(stepValues(track))].filter((n): n is string => !!n), cards: Record<string, THREE.Object3D> = {}
  for (const n of names) { const [name, state] = n.split(':'), m = await flatCard(name, state ?? ''); m.position.set(...at); m.position.y -= get(name).h / 2; if (behind && broad(n)) m.position.z = -0.03; const e = behind ? END[name] : undefined; if (e) { const [side, r] = e, h = get(name).h / 2; m.rotation.z = r; m.position.x = at[0] + side * Math.cos(r) + h * Math.sin(r); m.position.y = at[1] + side * Math.sin(r) - h * Math.cos(r) } m.visible = false; m.name = n; parent.add(m); cards[n] = m }
  let now: string | null = null
  return Object.assign((t: number) => { now = step<string | null>(track, t, null); for (const n in cards) cards[n].visible = n === now }, { now: () => (now ? cards[now] ?? null : null) })
}
export async function flatCard(name: string, state: string) {
  const c = await card(name, state), s = get(name), m = margin(name) * 2, mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.w + m, s.h + m).translate(0, s.h / 2, 0), paper(texture(c)))
  mesh.userData.fine = () => card(name, state, FINE); mesh.castShadow = mesh.receiveShadow = true; return mesh
}

async function prop(thing: Thing): Promise<Actor> {
  const root = new THREE.Group(), s = get(thing.look), states = [...new Set(stepValues(thing.state))], cards: Record<string, THREE.Mesh> = {}
  for (const st of states.length ? states : ['']) { const m = await flatCard(thing.look, st); root.add(m); cards[st] = m }
  return {
    thing, root,
    update(t) {
      root.position.set(num(thing.x, t), num(thing.y, t), num(thing.z, t, 1.5)); root.rotation.z = -num(thing.rot, t) * rad; const z = num(thing.size, t, 1); root.scale.set(step(thing.flip, t, false) ? -z : z, z, z)
      const now = step(thing.state, t, ''); for (const n in cards) cards[n].visible = n === now
    },
    centre: () => root.localToWorld(new THREE.Vector3(0, s.h / 2, 0)), half: () => [(s.w / 2) * root.scale.y, (s.h / 2) * root.scale.y],
  }
}

export class Stage {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(27, ASPECT, 0.5, 80)
  actors: Actor[] = []; rooms = new Map<string, RoomView>(); def: Case | null = null
  lamp = new THREE.SpotLight('#ffd9a0', 0, 60, 0.75, 0.6, 1); fill = new THREE.HemisphereLight('#ffe9c8', '#5a4a58', 1); own = new THREE.PointLight('#ffd27a', 0, 14, 1.4)
  look = new THREE.Vector3(8, 3.9, 0); from = new THREE.Vector3(8, 5, 22); zoom = 1; hover = { x: 0, y: 0 }
  canvas: HTMLCanvasElement
  private wanted = 0
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.NoToneMapping; this.scene.background = new THREE.Color('#1d1a22')
    this.lamp.position.set(5, 13, 17); this.lamp.target.position.set(8, 3.4, 1); this.lamp.castShadow = true; this.lamp.shadow.mapSize.set(1536, 1536); this.lamp.shadow.bias = -0.0008; this.lamp.shadow.radius = 5; this.lamp.shadow.camera.near = 6; this.lamp.shadow.camera.far = 34
    this.scene.add(this.lamp, this.lamp.target, this.fill, this.own)
  }
  async load(def: Case) {
    const ticket = ++this.wanted, rooms = new Map<string, RoomView>()
    const [actors] = await Promise.all([Promise.all(def.things.map((th) => th.kind === 'puppet' ? puppet(th) : prop(th))), ...def.rooms.map(async (r) => { rooms.set(r.id, await buildRoom(r)) })])
    if (ticket !== this.wanted) return false
    this.clear(); this.def = def; this.actors = actors; this.rooms = rooms
    for (const a of actors) this.scene.add(a.root); for (const r of rooms.values()) this.scene.add(r.root)
    return true
  }
  clear() {
    for (const o of [...this.actors.map((a) => a.root), ...[...this.rooms.values()].map((r) => r.root)]) { this.scene.remove(o); o.traverse((m) => { if (m instanceof THREE.Mesh) { m.geometry.dispose(); const mat = m.material as THREE.MeshStandardMaterial; mat.map?.dispose(); (m.userData.plain as THREE.Texture | undefined)?.dispose(); mat.dispose() } }) }
    this.actors = []; this.rooms.clear()
  }
  /** Puts everything where it was at that second of that room. */
  private lift = 0
  pose(room: string, t: number) {
    const def = this.def!, r = def.rooms.find((x) => x.id === room)!; this.lift = r.lift ?? 0
    for (const [id, v] of this.rooms) { v.root.visible = id === room; if (id === room) v.update(t, def.seconds) }
    let glow = 0
    for (const a of this.actors) { a.root.visible = step(a.thing.room, t, null) === room; if (!a.root.visible) continue; a.update(t, room); const g = step(a.thing.glow, t, 0); if (g > glow) { glow = g; this.own.color.set(a.thing.glowColour ?? '#ffd27a'); this.own.position.copy(a.root.position).add(new THREE.Vector3(0, 3.2, 2.4)) } }
    const light = step(r.light, t, 'evening'), [l, f] = { day: [1.15, 1.35], evening: [1, 1], dim: [0.6, 0.95], night: [0.24, 0.95] }[light]
    this.lamp.intensity = tune.lamp * 22 * l; this.fill.intensity = tune.fill * f; this.fill.color.set(light === 'night' || light === 'dim' ? '#8fa6d8' : '#ffe9c8'); this.own.intensity = glow * 26
  }
  /** Under the glass, whatever is in view is drawn again, sharper: people and things first, then the room. One at a time, so no frame waits long. */
  refine(room: string) {
    if (this.busy) return
    // Only one room is kept sharp: a phone has little memory.
    for (const [id, v] of this.rooms) if (id !== room) v.root.traverse((o) => { const m = o as THREE.Mesh, plain = m.userData.plain as THREE.Texture | undefined; if (plain) { const mat = m.material as THREE.MeshStandardMaterial; mat.map?.dispose(); if (mat.emissiveMap) mat.emissiveMap = plain; mat.map = plain; m.userData.plain = undefined; m.userData.done = false } })
    const seen = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)), own = this.rooms.get(room)?.root, found: [THREE.Mesh | null, THREE.Mesh | null] = [null, null]
    for (const [i, top] of [[0, this.actors.map((a) => a.root)], [1, own ? [own] : []]] as const) for (const r of top) if (!found[i] && r.visible) r.traverseVisible((o) => { if (!found[i] && o.userData.fine && !o.userData.done && seen.intersectsObject(o)) found[i] = o as THREE.Mesh })
    const m = found[0] ?? found[1], inRoom = !found[0]; if (!m) return
    this.busy = true; m.userData.done = true; const born = this.def
    void Promise.resolve(m.userData.fine() as HTMLCanvasElement | null).then((c) => { if (!c || this.def !== born) return; const mat = m.material as THREE.MeshStandardMaterial, was = mat.map; mat.map = texture(c); if (mat.emissiveMap) mat.emissiveMap = mat.map; if (inRoom) m.userData.plain = was; else was?.dispose() }).finally(() => setTimeout(() => { this.busy = false }, 24))
  }
  private busy = false
  aim(focus: Actor | null, k: number, width: number, height: number, glass: Zoom | null = null) {
    const cam = this.camera, want = new THREE.Vector3(8, 3.9 + this.lift, 0), near = glass ? 1 / glass.k : 1, eye = new THREE.Vector3(8 + this.hover.x * tune.depth * near, 5 + this.lift + this.hover.y * tune.depth * 0.4 * near, 22)
    // Pointing leans in by itself, unless the player already did with the glass: the more glass, the less lean.
    if (focus) { const c = focus.centre(); c.x = Math.min(11.6, Math.max(4.4, c.x)); const lean = Math.max(0, 1 - ((glass?.k ?? 1) - 1) / 0.8); want.lerp(c, 0.85 * lean); eye.lerp(new THREE.Vector3(c.x, c.y + 0.6, c.z + 14), tune.pushIn * lean) }
    this.look.lerp(want, k); this.from.lerp(eye, k); cam.position.copy(this.from); cam.aspect = width / height; cam.lookAt(this.look); if (glass && glass.k > 1.0005) cam.setViewOffset(width, height, glass.x * width, glass.y * height, width / glass.k, height / glass.k); else cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  }
  /** Cut paper has hard edges: an ordinary screen gets twice the pixels, as long as there are not too many. */
  size(w: number, h: number, dpr: number) { this.renderer.setPixelRatio(Math.max(dpr, Math.min(2, Math.sqrt(3e6 / (w * h))))); this.renderer.setSize(w, h, false) }
  draw() { this.renderer.render(this.scene, this.camera) }
  /** Boxes on screen, 0-1, nearest to the player first. The finger and the fairness test read the same ones. */
  boxes(all = false) {
    const out: { id: string; x: number; y: number; w: number; h: number; z: number; sprite?: string }[] = []
    for (const a of this.actors) {
      if (!a.root.visible || (a.thing.tap === false && !all)) continue
      a.root.updateWorldMatrix(true, true); const c = a.centre(), [hw, hh] = a.half(), at = (x: number, y: number) => new THREE.Vector3(x, y, c.z).project(this.camera)
      const cy = a.thing.kind === 'puppet' && hh > 1.5 ? c.y - hh * 0.45 : c.y, lo = at(c.x - hw, cy - hh), hi = at(c.x + hw, cy + hh)
      for (const p of a.parts?.() ?? []) { const l = new THREE.Vector3(p.at.x - p.w / 2, p.at.y - p.h / 2, p.at.z).project(this.camera), u = new THREE.Vector3(p.at.x + p.w / 2, p.at.y + p.h / 2, p.at.z).project(this.camera); out.push({ id: p.id, sprite: p.sprite, x: (l.x + 1) / 2, y: (1 - u.y) / 2, w: (u.x - l.x) / 2, h: (u.y - l.y) / 2, z: p.at.z }) }
      out.push({ id: a.thing.id, x: (lo.x + 1) / 2, y: (1 - hi.y) / 2, w: (hi.x - lo.x) / 2, h: (hi.y - lo.y) / 2, z: c.z })
    }
    return out.sort((p, q) => q.z - p.z)
  }
  /** What the finger is on: inside a box, the smallest wins; otherwise the nearest within reach. */
  pick(x: number, y: number, reachX: number, reachY: number): string | null {
    let best: string | null = null, score = Infinity
    // A face hides what is behind it: a tap on it is never for a small thing at the back.
    const front = this.actors.filter((a) => a.root.visible && a.thing.kind === 'puppet' && a.thing.tap !== false).map((a) => {
      let skull: THREE.Mesh | null = null; a.root.traverse((o) => { if (o.name === 'head') skull = o as THREE.Mesh }); if (!skull) return null
      const q = skull as THREE.Mesh; q.geometry.computeBoundingBox(); const b = q.geometry.boundingBox!, m = b.getCenter(new THREE.Vector3()), r = (b.max.x - b.min.x) * 0.25, p = q.localToWorld(m.clone()), z = p.z, e = q.localToWorld(m.clone().add(new THREE.Vector3(r, 0, 0))).project(this.camera), u = q.localToWorld(m.clone().add(new THREE.Vector3(0, r, 0))).project(this.camera); p.project(this.camera)
      const d = Math.hypot((x - (p.x + 1) / 2) / Math.max(1e-4, Math.hypot(e.x - p.x, (e.y - p.y)) / 2), (y - (1 - p.y) / 2) / Math.max(1e-4, Math.hypot(u.x - p.x, u.y - p.y) / 2)); return d < 1 ? { id: a.thing.id, z } : null
    }).filter((f) => f !== null)
    for (const b of this.boxes()) {
      const dx = Math.max(b.x - x, 0, x - b.x - b.w), dy = Math.max(b.y - y, 0, y - b.y - b.h)
      if (dx > reachX || dy > reachY) continue
      if (front.some((f) => f.id !== b.id.split(':')[0] && f.z > b.z + 0.3)) continue
      const s = (dx / reachX + dy / reachY) * 4 + Math.sqrt(b.w * b.h) - b.z * 0.01
      if (s < score) { score = s; best = b.id }
    }
    return best
  }
  actor(id: string | null) { return this.actors.find((a) => a.thing.id === id?.split(':')[0]) ?? null }
}
export type { Room }
