// The 3D view of a World. Grey boxes for now; the rules never read anything from here.
// Every light is made once and only dimmed, so the number of lights never changes (no shader recompiles).
import * as THREE from 'three'
import { MAP, TILE } from './levels.ts'
import { centre, type World } from './sim.ts'
import { tune } from './tuning.ts'

const WALL_H = 4.4 // fixed: museum ceiling height
const EYE = 1.62 // fixed: eye height standing
const EYE_HIDDEN = 1.15 // fixed: eye height crouched in a hiding place
const DROPPED = 4 // fixed: lights kept for torches dropped on the floor
const DEG = Math.PI / 180 // fixed: degrees to radians

export class View {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(70, 1, 0.05, 80)
  finger = new THREE.PointLight(0xd9c2ff, 0, 9, 2); hand: THREE.Mesh
  lights: { light: THREE.PointLight; lamp: THREE.Mesh }[] = []
  guards: { g: THREE.Group; head: THREE.Mesh; torch: THREE.SpotLight; beam: THREE.Mesh }[] = []
  pieces = new Map<string, { g: THREE.Group; glow: THREE.MeshStandardMaterial; rim: THREE.MeshStandardMaterial }>()
  books: THREE.Mesh[] = []; dropped: THREE.PointLight[] = []; cat: THREE.Group; catEyes: THREE.MeshBasicMaterial
  bob = 0; shake = 0; built = -1
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.15
    this.scene.background = new THREE.Color(0x030205); this.scene.fog = new THREE.Fog(0x030205, 6, 34)
    this.scene.add(new THREE.HemisphereLight(0x2a2140, 0x0a0805, 0.5))
    this.scene.add(this.camera); this.camera.add(this.finger); this.finger.position.set(0.25, -0.2, -0.45)
    this.hand = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), new THREE.MeshBasicMaterial({ color: 0xe8dcff }))
    this.hand.position.set(0.22, -0.2, -0.45); this.camera.add(this.hand)
    this.cat = new THREE.Group(); this.catEyes = new THREE.MeshBasicMaterial({ color: 0x9dff6a })
    this.buildStatic()
    addEventListener('resize', () => this.resize()); this.resize()
  }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = w / h < 0.8 ? 82 : 70; this.camera.updateProjectionMatrix() }

  buildStatic() {
    const s = this.scene
    const W = MAP[0].length, H = MAP.length
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x5d5866, roughness: 0.92 })
    const tiles: [number, number][] = []
    MAP.forEach((row, z) => [...row].forEach((c, x) => { if (c === '#') tiles.push([x, z]) }))
    const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(TILE, WALL_H, TILE), wallMat, tiles.length)
    const m = new THREE.Matrix4()
    tiles.forEach(([x, z], i) => { const [cx, cz] = centre(x, z); m.makeTranslation(cx, WALL_H / 2, cz); walls.setMatrixAt(i, m) })
    s.add(walls)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * TILE, H * TILE), new THREE.MeshStandardMaterial({ color: 0x45414b, roughness: 0.35, metalness: 0.1 }))
    floor.rotation.x = -Math.PI / 2; floor.position.set(W * TILE / 2, 0, H * TILE / 2); s.add(floor)
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W * TILE, H * TILE), new THREE.MeshStandardMaterial({ color: 0x1a181e, roughness: 1 }))
    ceil.rotation.x = Math.PI / 2; ceil.position.set(W * TILE / 2, WALL_H, H * TILE / 2); s.add(ceil)
    // emergency lights: a green box on the ceiling and its light
    MAP.forEach((row, z) => [...row].forEach((c, x) => {
      if (c === 'g') {
        const [cx, cz] = centre(x, z)
        const light = new THREE.PointLight(0x37ff86, 9, 9, 1.6); light.position.set(cx, WALL_H - 0.5, cz); s.add(light)
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.25), new THREE.MeshBasicMaterial({ color: 0x6dffa8 })); lamp.position.set(cx, WALL_H - 0.08, cz); s.add(lamp)
        this.lights.push({ light, lamp })
      }
      if (c === 'h') {
        const [cx, cz] = centre(x, z)
        const curtain = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.2, 0.25), new THREE.MeshStandardMaterial({ color: 0x3a0f18, roughness: 1 }))
        curtain.position.set(cx, 1.6, cz + (z < 7 ? -0.8 : 0.8)); s.add(curtain)
      }
    }))
    // the dock: an open door and an EXIT sign
    const [dx, dz] = centre(23, 7)
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.8), new THREE.MeshBasicMaterial({ color: 0x2bff70 })); sign.position.set(dx - 1.05, 3.1, dz); s.add(sign)
    const exitLight = new THREE.PointLight(0x2bff70, 3, 6, 2); exitLight.position.set(dx - 1.4, 3, dz); s.add(exitLight)
    const night = new THREE.Mesh(new THREE.PlaneGeometry(TILE, 3.4), new THREE.MeshBasicMaterial({ color: 0x0b1428 })); night.position.set(dx + 0.9, 1.7, dz); night.rotation.y = -Math.PI / 2; s.add(night)
    for (let i = 0; i < DROPPED; i++) { const l = new THREE.PointLight(0xffd28a, 0, 4, 2); s.add(l); this.dropped.push(l) }
    // the cat
    const black = new THREE.MeshStandardMaterial({ color: 0x0b0a0d, roughness: 0.7 })
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.32, 4, 8), black); body.rotation.x = Math.PI / 2; body.position.y = 0.22
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), black); head.position.set(0, 0.34, -0.25)
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.4), black); tail.position.set(0, 0.36, 0.28); tail.rotation.x = -0.6
    const eyeGeo = new THREE.SphereGeometry(0.016, 6, 4)
    const e1 = new THREE.Mesh(eyeGeo, this.catEyes); e1.position.set(-0.04, 0.36, -0.34)
    const e2 = new THREE.Mesh(eyeGeo, this.catEyes); e2.position.set(0.04, 0.36, -0.34)
    this.cat.add(body, head, tail, e1, e2); s.add(this.cat)
  }

  // pieces, guards and books change every night
  buildNight(w: World) {
    for (const [, p] of this.pieces) this.scene.remove(p.g)
    for (const g of this.guards) this.scene.remove(g.g)
    for (const b of this.books) this.scene.remove(b)
    this.pieces.clear(); this.guards = []; this.books = []
    for (const pc of w.pieces) {
      const g = new THREE.Group()
      const glow = new THREE.MeshStandardMaterial({ color: 0x18121f, emissive: 0x9a5cff, emissiveIntensity: 0, roughness: 0.6 })
      const rim = new THREE.MeshStandardMaterial({ color: 0x6b5a3a, emissive: 0xd9a84a, emissiveIntensity: pc.target ? 0.25 : 0, roughness: 0.4, metalness: 0.6 })
      if (pc.kind === 'painting') {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 0.08), rim)
        const canvas = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), glow); canvas.position.z = 0.045
        g.add(frame, canvas); g.position.y = 2
      } else if (pc.kind === 'statue') {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1, 0.9), new THREE.MeshStandardMaterial({ color: 0x6a6670, roughness: 0.8 })); plinth.position.y = 0.5
        const fig = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.9, 4, 10), glow); fig.position.y = 1.7
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 20), rim); band.rotation.x = Math.PI / 2; band.position.y = 1.02
        g.add(plinth, fig, band)
      } else if (pc.kind === 'armour') {
        const fig = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.1, 4, 10), glow); fig.position.y = 0.95
        const helm = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), rim); helm.position.y = 1.95
        g.add(fig, helm)
      } else {
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 0.8), glow); box.position.y = 0.4
        const lid = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.9), rim); lid.position.y = 0.86
        g.add(box, lid)
      }
      g.position.x = pc.wx; g.position.z = pc.wz
      if (pc.side !== 'floor') g.rotation.y = Math.atan2(pc.nx, pc.nz)
      if (pc.kind === 'sarcophagus') { g.position.x = pc.wx + pc.nx * 0.2; g.position.z = pc.wz + pc.nz * 0.2 }
      this.scene.add(g); this.pieces.set(pc.id, { g, glow, rim })
    }
    const guardMat = new THREE.MeshStandardMaterial({ color: 0x3a4150, roughness: 0.8 })
    for (const _ of w.guards) {
      const g = new THREE.Group()
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.05, 4, 10), guardMat); body.position.y = 0.85
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshStandardMaterial({ color: 0x8d7d70, roughness: 0.7 })); head.position.y = 1.72
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0x14161c })); cap.position.y = 1.85
      const torch = new THREE.SpotLight(0xfff1d0, 60, tune.torchRange + 3, tune.torchAngle * DEG, 0.45, 1.4)
      torch.position.set(0.25, 1.35, 0.2); torch.target.position.set(0.25, 0.6, 5)
      const beam = new THREE.Mesh(new THREE.ConeGeometry(Math.tan(tune.torchAngle * DEG) * 6, 6, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1d0, transparent: true, opacity: 0.035, depthWrite: false, side: THREE.DoubleSide }))
      beam.rotation.x = -Math.PI / 2 - 0.13; beam.position.set(0.25, 1.0, 3.2)
      g.add(body, head, cap, torch, torch.target, beam)
      this.scene.add(g); this.guards.push({ g, head, torch, beam })
    }
    for (const b of w.books) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.24), new THREE.MeshStandardMaterial({ color: 0x2a1840, emissive: 0x9a5cff, emissiveIntensity: 0.15 }))
      m.position.set(b.x, 0.9, b.z); this.scene.add(m); this.books.push(m)
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.85), new THREE.MeshStandardMaterial({ color: 0x302a26 })); stand.position.set(b.x, 0.42, b.z); this.scene.add(stand); this.books.push(stand)
    }
    this.built = w.seed * 10 + w.night
  }

  update(w: World, dt: number) {
    if (this.built !== w.seed * 10 + w.night) this.buildNight(w)
    const p = w.player, time = w.time
    // camera
    this.bob += dt * (p.moving && p.hidden < 0 && !w.cast ? (p.carrying ? 5 : 8) : 0)
    const eye = p.hidden >= 0 ? EYE_HIDDEN : EYE
    this.shake = Math.max(0, this.shake - dt * 2)
    this.camera.position.set(p.x, eye + Math.sin(this.bob) * 0.035, p.z)
    this.camera.rotation.set(0, 0, 0); this.camera.rotation.order = 'YXZ'
    this.camera.rotation.y = p.yaw + (Math.random() - 0.5) * this.shake * 0.04; this.camera.rotation.x = -p.pitch + (Math.random() - 0.5) * this.shake * 0.03
    this.finger.intensity = p.finger ? 7 : w.cast ? 3 + Math.sin(time * 20) * 0.8 : 0
    this.hand.visible = p.finger || !!w.cast
    // lights
    w.lights.forEach((l, i) => { const on = l.on && !w.lightsOut, flick = on && Math.sin(time * 37 + i * 11) > 0.985 ? 0.3 : 1; this.lights[i].light.intensity = on ? 9 * flick : 0; (this.lights[i].lamp.material as THREE.MeshBasicMaterial).color.setHex(on ? 0x6dffa8 : 0x0d1a12) })
    this.dropped.forEach((l, i) => { const t = w.torches[i]; l.intensity = t ? 2.2 : 0; if (t) l.position.set(t.x, 0.25, t.z) })
    // guards
    w.guards.forEach((g, i) => {
      const v = this.guards[i]; if (!v) return
      v.g.visible = g.state !== 'away'
      v.g.position.set(g.x, 0, g.z); v.g.rotation.y = g.face
      if (g.state === 'flee') { v.g.position.y = Math.abs(Math.sin(time * 14)) * 0.15; v.g.rotation.z = Math.sin(time * 9) * 0.12 } else v.g.rotation.z = 0
      v.torch.intensity = g.torch ? 60 : 0; v.beam.visible = g.torch
      const hm = v.head.material as THREE.MeshStandardMaterial
      hm.emissive.setHex(g.state === 'chase' ? 0xff1a1a : g.notice > 0.05 ? 0xff9a2a : 0x000000); hm.emissiveIntensity = g.state === 'chase' ? 0.8 : g.notice
    })
    // pieces
    for (const pc of w.pieces) {
      const v = this.pieces.get(pc.id); if (!v) continue
      v.g.visible = !pc.stolen
      v.glow.emissiveIntensity = pc.hex ? 0.6 + Math.sin(time * 3 + pc.x) * 0.35 : w.aim === pc.id ? 0.08 : 0
      v.rim.emissiveIntensity = pc.target ? 0.22 + (w.aim === pc.id ? 0.3 : 0) : 0
    }
    w.books.forEach((b, i) => { const m = this.books[i * 2]; if (!m) return; m.visible = !b.taken; this.books[i * 2 + 1].visible = !b.taken; (m.material as THREE.MeshStandardMaterial).emissiveIntensity = b.revealed ? 1.4 + Math.sin(time * 4) * 0.4 : 0.15 })
    // cat
    const c = w.cat
    const dx = c.x - this.cat.position.x, dz = c.z - this.cat.position.z
    if (Math.hypot(dx, dz) > 0.01) this.cat.rotation.y = Math.atan2(-dx, -dz)
    this.cat.position.set(c.x, 0, c.z)
    this.catEyes.color.setHex(c.state === 'wait' ? 0xd6ff8a : 0x6dc94a)
    this.renderer.render(this.scene, this.camera)
  }
}
