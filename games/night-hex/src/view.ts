// The 3D view of a World. The rules never read anything from here.
// Every light is made once and only dimmed, so the number of lights never changes (no shader recompiles).
// Without art (?grey, or before it loads) everything is a grey box; that view doubles as a debug view.
import * as THREE from 'three'
import { MAP, TILE } from './levels.ts'
import { centre, hideYaw, type World } from './sim.ts'
import { tune } from './tuning.ts'
import { buildRooms, painting, statue, sarcophagus, makeGuard, makeCat, makeHand, WALL_H, type Art } from './art.ts'

const EYE = 1.62 // fixed: eye height standing
const EYE_HIDDEN = 1.15 // fixed: eye height crouched in a hiding place
const HIDE_BACK = 0.45 // fixed: how far behind the curtain line you crouch, towards the wall
const HIDE_ZOOM = 0.78 // fixed: the view narrows to the gap in the curtain
const DROPPED = 4 // fixed: lights kept for torches dropped on the floor
const SPOTS = 3 // fixed: display lights, one per target (three at most)
const INTRO = 3.2 // fixed: seconds the camera takes to fly down into the museum at the start of a night
const DEG = Math.PI / 180 // fixed: degrees to radians

const postFrag = `
precision highp float; varying vec2 vUv; uniform sampler2D tScene; uniform vec2 res; uniform float time, hurt, fade;
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 uv = vUv; float ab = 0.0012 + hurt * 0.006;
  vec3 col = vec3(texture2D(tScene, uv + vec2(ab, 0.0)).r, texture2D(tScene, uv).g, texture2D(tScene, uv - vec2(ab, 0.0)).b);
  col += (rnd(uv * res + fract(time) * 100.0) - 0.5) * 0.045;
  vec2 v = uv - 0.5; col *= 1.0 - dot(v, v) * 0.9;
  col = mix(col, col * vec3(1.4, 0.4, 0.4), hurt * 0.5);
  col *= 1.0 - fade;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// the torch beam in dusty air: strongest at the lens, gone by the far end, softer at the edges
const BEAM = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ float along = pow(vUv.y, 2.2); float edge = pow(abs(dot(vN, vV)), 1.5); gl_FragColor = vec4(vec3(1.0, 0.93, 0.8) * along * edge * 0.09, 1.0); }',
})
type GuardView = { g: THREE.Group; torch: THREE.SpotLight; spill: THREE.PointLight; beam: THREE.Mesh; pose?: (s: string, m: boolean, sp: number, dt: number, t: number) => void; head?: THREE.Object3D; last: [number, number]; mark: THREE.Mesh }
export class View {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(70, 1, 0.03, 90)
  finger = new THREE.PointLight(0xd9c2ff, 0, 9, 2)
  hand: THREE.Group; tip: THREE.Mesh; halo: THREE.Mesh
  lights: { light: THREE.PointLight; lamp: THREE.Mesh }[] = []
  guards: GuardView[] = []
  pieces = new Map<string, { g: THREE.Group; glow: THREE.MeshStandardMaterial[] }>()
  books: THREE.Object3D[] = []; dropped: THREE.PointLight[] = []; display: THREE.SpotLight[] = []
  cat = new THREE.Group(); catPose: ((m: boolean, dt: number, a: boolean) => void) | null = null; catEyes: THREE.MeshBasicMaterial
  grey = new THREE.Group(); art: Art | null = null; ceil: THREE.Object3D | null = null
  curtains: THREE.Object3D[] = []; markers: THREE.Mesh[] = []; dock!: { sign: THREE.MeshBasicMaterial; light: THREE.PointLight; pool: THREE.PointLight; beacon: THREE.Mesh; door: THREE.MeshBasicMaterial }; fov = 72; zoom = 1
  bob = 0; shake = 0; shakeSize = 1; hurt = 0; built = ''; intro = 0; hemi!: THREE.HemisphereLight
  rt: THREE.WebGLRenderTarget; post: THREE.ShaderMaterial; postScene = new THREE.Scene(); postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.75
    this.scene.background = new THREE.Color(0x05060c); this.scene.fog = new THREE.Fog(0x05060c, 10, 46)
    // moonlight from the skylights, a little blue, and a warm bounce from the floor
    this.hemi = new THREE.HemisphereLight(0x6a7aa0, 0x2a1d14, 3.0); this.scene.add(this.hemi)
    this.scene.add(this.camera); this.camera.add(this.finger); this.finger.position.set(0.05, 0.05, -1.1)
    const hand = makeHand(); this.hand = hand.g; this.tip = hand.tip; this.halo = hand.halo
    this.hand.position.set(0.2, -0.24, -0.42); this.camera.add(this.hand)
    this.rt = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType })
    this.post = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: postFrag, uniforms: { tScene: { value: this.rt.texture }, res: { value: new THREE.Vector2() }, time: { value: 0 }, hurt: { value: 0 }, fade: { value: 0 } } })
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post))
    this.catEyes = new THREE.MeshBasicMaterial({ color: 0x9dff6a })
    this.buildStatic()
    addEventListener('resize', () => this.resize()); this.resize()
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false)
    const pr = this.renderer.getPixelRatio(); this.rt.setSize(w * pr, h * pr); (this.post.uniforms.res.value as THREE.Vector2).set(w * pr, h * pr)
    this.camera.aspect = w / h; this.fov = w / h < 0.8 ? 84 : 72; this.camera.fov = this.fov * this.zoom; this.camera.updateProjectionMatrix()
  }

  buildStatic() {
    const s = this.scene, g = this.grey
    const W = MAP[0].length, H = MAP.length
    const tiles: [number, number][] = []
    MAP.forEach((row, z) => [...row].forEach((c, x) => { if (c === '#') tiles.push([x, z]) }))
    const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(TILE, WALL_H, TILE), new THREE.MeshStandardMaterial({ color: 0x5d5866, roughness: 0.92 }), tiles.length)
    const m = new THREE.Matrix4()
    tiles.forEach(([x, z], i) => { const [cx, cz] = centre(x, z); m.makeTranslation(cx, WALL_H / 2, cz); walls.setMatrixAt(i, m) })
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * TILE, H * TILE), new THREE.MeshStandardMaterial({ color: 0x45414b, roughness: 0.35, metalness: 0.1 }))
    floor.rotation.x = -Math.PI / 2; floor.position.set(W * TILE / 2, 0, H * TILE / 2)
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W * TILE, H * TILE), new THREE.MeshStandardMaterial({ color: 0x1a181e, roughness: 1 }))
    ceil.rotation.x = Math.PI / 2; ceil.position.set(W * TILE / 2, WALL_H, H * TILE / 2)
    g.add(walls, floor, ceil); s.add(g)
    MAP.forEach((row, z) => [...row].forEach((c, x) => {
      const [cx, cz] = centre(x, z)
      if (c === 'g') {
        const light = new THREE.PointLight(0xa6f2c8, 7, 11, 1.6); light.position.set(cx, WALL_H - 0.5, cz); s.add(light)
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.25), new THREE.MeshBasicMaterial({ color: 0x6dffa8 })); lamp.position.set(cx, WALL_H - 0.08, cz); s.add(lamp)
        this.lights.push({ light, lamp })
      }
      if (c === 'h') {
        const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.95, 3.4, 18, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x3a0f18, roughness: 1, side: THREE.DoubleSide }))
        curtain.scale.z = 0.35; curtain.position.set(cx, 1.7, cz + (z < 7 ? -0.55 : 0.55)); curtain.rotation.y = z < 7 ? Math.PI : 0
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2), new THREE.MeshStandardMaterial({ color: 0x8a6a35, metalness: 0.8, roughness: 0.3 })); rod.rotation.z = Math.PI / 2; rod.position.set(cx, 3.42, curtain.position.z)
        s.add(curtain, rod); this.curtains.push(curtain)
      }
    }))
    const [dx, dz] = centre(23, 7)
    const signMat = new THREE.MeshBasicMaterial({ color: 0x2bff70 })
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.8), signMat); sign.position.set(dx - 1.05, 3.1, dz); s.add(sign)
    const exitLight = new THREE.PointLight(0x2bff70, 3, 6, 2); exitLight.position.set(dx - 1.4, 3, dz); s.add(exitLight)
    const doorMat = new THREE.MeshBasicMaterial({ color: 0x0b1428 })
    const night = new THREE.Mesh(new THREE.PlaneGeometry(TILE, 3.4), doorMat); night.position.set(dx + 0.95, 1.7, dz); night.rotation.y = -Math.PI / 2; s.add(night)
    // with a piece in your arms the dock calls you: the exit sign breathes, the street light spills in through
    // the open door, and a pale green diamond hangs over it, seen through walls like the ones over the targets
    const pool = new THREE.PointLight(0x9fe8ff, 0, 9, 1.6); pool.position.set(dx + 0.2, 0.6, dz); s.add(pool)
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.9, depthTest: false, fog: false }))
    beacon.scale.y = 1.6; beacon.renderOrder = 10; beacon.visible = false; beacon.position.set(dx - 0.4, 2.6, dz); s.add(beacon)
    this.dock = { sign: signMat, light: exitLight, pool, beacon, door: doorMat }
    for (let i = 0; i < DROPPED; i++) { const l = new THREE.PointLight(0xffd28a, 0, 4, 2); s.add(l); this.dropped.push(l) }
    for (let i = 0; i < SPOTS; i++) { const l = new THREE.SpotLight(0xffd7a0, 0, 7, 28 * DEG, 0.5, 1.3); s.add(l, l.target); this.display.push(l) }
    // a gold diamond over each piece to steal, seen through walls so you always know where they are
    for (let i = 0; i < SPOTS; i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: 0.85, depthTest: false, fog: false }))
      m.scale.y = 1.6; m.renderOrder = 10; m.visible = false; s.add(m); this.markers.push(m)
    }
    // grey cat until the art arrives
    const black = new THREE.MeshStandardMaterial({ color: 0x0b0a0d, roughness: 0.7 })
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.32, 4, 8), black); body.rotation.x = Math.PI / 2; body.position.y = 0.22
    this.cat.add(body); s.add(this.cat)
  }

  useArt(art: Art) {
    this.art = art
    this.scene.remove(this.grey)
    this.ceil = buildRooms(this.scene).ceil
    this.scene.remove(this.cat); const c = makeCat(); this.cat = c.g; this.catPose = c.pose; this.catEyes = c.eyes; this.scene.add(this.cat)
    this.built = ''
  }

  // pieces, guards and books change every night
  buildNight(w: World) {
    for (const [, p] of this.pieces) this.scene.remove(p.g)
    for (const g of this.guards) this.scene.remove(g.g)
    for (const b of this.books) this.scene.remove(b)
    this.pieces.clear(); this.guards = []; this.books = []
    const art = this.art
    w.pieces.forEach((pc, i) => {
      let g: THREE.Group, glow: THREE.MeshStandardMaterial[]
      if (art && pc.kind === 'painting') { const p = painting(art, i * 7 + w.night); g = p.g; glow = [p.canvas]; g.position.y = 2.05 }
      else if (art && (pc.kind === 'statue' || pc.kind === 'armour')) { const s = statue(art, pc.kind === 'armour' ? 'gothic' : pc.id === 'p7' ? 'horse' : 'bust'); g = s.g; glow = s.mats }
      else if (art && pc.kind === 'sarcophagus') { const s = sarcophagus(art); g = s.g; glow = s.mats }
      else {
        g = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ color: 0x30283a, emissive: 0x9a5cff, emissiveIntensity: 0 }); glow = [mat]
        const m = new THREE.Mesh(pc.kind === 'painting' ? new THREE.BoxGeometry(1.4, 1.1, 0.08) : new THREE.CapsuleGeometry(0.3, 1, 4, 8), mat)
        m.position.y = pc.kind === 'painting' ? 2 : 0.9; g.add(m)
      }
      g.position.x = pc.wx; g.position.z = pc.wz
      if (pc.side !== 'floor') g.rotation.y = Math.atan2(pc.nx, pc.nz)
      if (pc.kind !== 'painting' && pc.side !== 'floor') { g.position.x += pc.nx * 0.35; g.position.z += pc.nz * 0.35 }
      this.scene.add(g); this.pieces.set(pc.id, { g, glow })
    })
    // display lights on the targets
    const targets = w.pieces.filter((p) => p.target)
    this.display.forEach((l, i) => {
      const t = targets[i]; l.intensity = t ? 26 : 0
      if (t) { l.position.set(t.wx + t.nx * 2.2, WALL_H - 0.2, t.wz + t.nz * 2.2); l.target.position.set(t.wx, t.kind === 'painting' ? 2 : 1, t.wz) }
    })
    for (const _ of w.guards) {
      let gv: GuardView
      const torch = new THREE.SpotLight(0xfff1d0, 70, tune.torchRange + 3, tune.torchAngle * DEG, 0.45, 1.4)
      const beam = new THREE.Mesh(new THREE.ConeGeometry(Math.tan(tune.torchAngle * DEG) * 7, 7, 24, 1, true), BEAM)
      beam.rotation.x = -Math.PI / 2 - 0.12; beam.position.set(0.22, 1.0, 3.7)
      torch.position.set(0.22, 1.32, 0.25); torch.target.position.set(0.22, 0.4, 6)
      // the torch's light bouncing back off the floor and walls in front of him: you see the man, not only the beam
      const spill = new THREE.PointLight(0xffdcb0, 3.2, 4.5, 1.6); spill.position.set(0.1, 1.3, 1.1)
      const mark = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0 })); mark.position.y = 2.25
      if (art) { const m = makeGuard(art); gv = { g: m.g, torch, beam, spill, pose: m.pose, head: m.head, last: [0, 0], mark } }
      else {
        const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0x3a4150, roughness: 0.8 })
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.05, 4, 10), mat); body.position.y = 0.85; g.add(body)
        gv = { g, torch, beam, spill, last: [0, 0], mark }
      }
      gv.g.add(torch, torch.target, beam, mark, gv.spill)
      this.scene.add(gv.g); this.guards.push(gv)
    }
    for (const b of w.books) {
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.26), new THREE.MeshStandardMaterial({ color: 0x2a1840, emissive: 0x9a5cff, emissiveIntensity: 0.15, roughness: 0.6 }))
      book.position.set(b.x, 1.0, b.z); book.rotation.z = -0.25
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.14, 0.95, 10), new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.6 })); stand.position.set(b.x, 0.48, b.z)
      this.scene.add(book, stand); this.books.push(book, stand)
    }
    this.built = w.seed + '/' + w.night + '/' + (art ? 1 : 0)
    this.intro = INTRO
  }

  update(w: World, dt: number, playing: boolean) {
    if (this.built !== w.seed + '/' + w.night + '/' + (this.art ? 1 : 0)) this.buildNight(w)
    const p = w.player, time = w.time
    // camera: at the start of a night it flies down through the open museum to the witch's eyes
    this.bob += dt * (p.moving && p.hidden < 0 && !w.cast ? (p.carrying ? 5 : 8) : 0)
    this.shake = Math.max(0, this.shake - dt * 2); this.hurt = Math.max(0, this.hurt - dt * 1.5)
    const hid = p.hidden >= 0
    const eyeY = (hid ? EYE_HIDDEN : EYE) + Math.sin(this.bob) * 0.035
    // in a hiding place you crouch behind the curtain, and the view narrows to the gap you peek through
    const zoom = this.zoom + ((hid ? HIDE_ZOOM : 1) - this.zoom) * Math.min(1, dt * 6)
    if (Math.abs(zoom - this.zoom) > 1e-4) { this.zoom = zoom; this.camera.fov = this.fov * zoom; this.camera.updateProjectionMatrix() }
    const back = hid ? -HIDE_BACK : 0, out = hid ? hideYaw(p.z) : 0
    const hx = p.x - Math.sin(out) * back, hz = p.z - Math.cos(out) * back
    this.curtains.forEach((c, i) => { c.visible = i !== p.hidden })
    this.camera.rotation.order = 'YXZ'
    const jolt = this.shake * this.shakeSize // shakeSize: what the player chose in the pause menu
    const yaw = p.yaw + (Math.random() - 0.5) * jolt * 0.04, pitch = -p.pitch + (Math.random() - 0.5) * jolt * 0.03
    if (this.intro > 0 && playing) this.intro -= dt
    const k = Math.max(0, this.intro / INTRO), e = k * k * (3 - 2 * k)
    const fw = MAP[0].length * TILE, fh = MAP.length * TILE
    this.camera.position.set(hx + (fw / 2 - hx) * e, eyeY + 40 * e, hz + (fh / 2 + 14 - hz) * e)
    this.camera.rotation.set(pitch + (-1.25 - pitch) * e, yaw * (1 - e), 0)
    this.hand.visible = e < 0.05 && !hid
    this.hemi.intensity = 3.0 + e * 4 // the plan seen from above is lit like a drawing
    ;(this.scene.fog as THREE.Fog).far = 46 + e * 70; (this.scene.fog as THREE.Fog).near = 10 + e * 57
    this.post.uniforms.fade.value = 0
    // the hand: raised and glowing while casting, fingertip lit with the light on
    const raise = w.cast ? 1 : p.finger ? 0.5 : 0
    this.hand.position.set(0.2 - raise * 0.06, -0.26 + raise * 0.1 + Math.sin(this.bob) * 0.008, -0.42 + raise * 0.06)
    this.finger.intensity = p.finger ? 7 : w.cast ? 3 + Math.sin(time * 20) * 0.8 : 0
    ;(this.tip.material as THREE.MeshBasicMaterial).opacity = p.finger || w.cast ? 1 : 0.15
    this.halo.visible = p.finger || !!w.cast; this.halo.scale.setScalar(w.cast ? 1.6 + Math.sin(time * 14) * 0.3 : 1)
    // lights
    w.lights.forEach((l, i) => { const on = l.on && !w.lightsOut, flick = on && Math.sin(time * 37 + i * 11) > 0.985 ? 0.3 : 1; this.lights[i].light.intensity = on ? 7 * flick : 0; (this.lights[i].lamp.material as THREE.MeshBasicMaterial).color.setHex(on ? 0x6dffa8 : 0x0d1a12) })
    this.dropped.forEach((l, i) => { const t = w.torches[i]; l.intensity = t ? 2.2 : 0; if (t) l.position.set(t.x, 0.25, t.z) })
    const targets = w.pieces.filter((x) => x.target)
    this.display.forEach((l, i) => { const t = targets[i]; l.intensity = t && !t.stolen && !w.lightsOut ? 26 : 0 })
    this.markers.forEach((m, i) => {
      const t = targets[i]; m.visible = !!t && !t.stolen && e < 0.5
      if (!t) return
      const free = w.guards.some((g) => g.piece === t.id && (g.state === 'flee' || g.state === 'away'))
      ;(m.material as THREE.MeshBasicMaterial).color.setHex(free ? 0x5dff9a : 0xffc94a)
      m.position.set(t.wx + t.nx * 0.3, (t.kind === 'painting' ? 3.15 : 2.4) + Math.sin(time * 2 + i) * 0.08, t.wz + t.nz * 0.3); m.rotation.y = time * 1.5
    })
    // the dock while you carry
    const carryOut = !!p.carrying && e < 0.5, beat = 0.5 + 0.5 * Math.sin(time * 3)
    const d = this.dock
    d.beacon.visible = carryOut; d.beacon.rotation.y = time * 1.5; d.beacon.position.y = 2.6 + Math.sin(time * 2) * 0.1
    d.beacon.scale.setScalar(Math.max(1, Math.hypot(d.beacon.position.x - p.x, d.beacon.position.z - p.z) / 9)); d.beacon.scale.y *= 1.6 // stays readable from the far end of the corridor
    d.light.intensity = carryOut ? 4 + beat * 6 : 3; d.sign.color.setHex(carryOut && beat > 0.5 ? 0x8dffb4 : 0x2bff70)
    d.pool.intensity = carryOut ? 5 + beat * 2 : 0; d.door.color.setHex(carryOut ? 0x1d3352 : 0x0b1428)
    // guards
    w.guards.forEach((g, i) => {
      const v = this.guards[i]; if (!v) return
      v.g.visible = g.state !== 'away'
      const moved = Math.hypot(g.x - v.last[0], g.z - v.last[1]); v.last = [g.x, g.z]
      v.g.position.set(g.x, 0, g.z); v.g.rotation.y = g.face
      v.pose?.(g.state, moved > 0.001, dt > 0 ? moved / dt : 0, dt, time)
      if (!v.pose && g.state === 'flee') v.g.position.y = Math.abs(Math.sin(time * 14)) * 0.15
      v.torch.intensity = g.torch ? 70 : 0; v.beam.visible = g.torch; v.spill.intensity = g.torch && v.g.visible ? 3.2 : 0
      const mm = v.mark.material as THREE.MeshBasicMaterial
      mm.opacity = g.state === 'chase' ? 0.9 : Math.min(0.8, g.notice); mm.color.setHex(g.state === 'chase' ? 0xff2020 : 0xffa030)
    })
    // pieces
    for (const pc of w.pieces) {
      const v = this.pieces.get(pc.id); if (!v) continue
      v.g.visible = !pc.stolen
      const glow = pc.hex ? 0.5 + Math.sin(time * 3 + pc.x) * 0.3 : w.aim === pc.id ? 0.06 : 0
      for (const m of v.glow) m.emissiveIntensity = glow
    }
    w.books.forEach((b, i) => { const m = this.books[i * 2]; if (!m) return; m.visible = !b.taken; this.books[i * 2 + 1].visible = !b.taken; ((m as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = b.revealed ? 1.4 + Math.sin(time * 4) * 0.4 : 0.15 })
    // cat
    const c = w.cat
    const dx = c.x - this.cat.position.x, dz = c.z - this.cat.position.z, moving = Math.hypot(dx, dz) > 0.002
    if (moving) this.cat.rotation.y = Math.atan2(-dx, -dz)
    this.cat.position.set(c.x, 0, c.z)
    this.catPose?.(moving, dt, c.state === 'wait')
    this.catEyes.color.setHex(c.state === 'wait' ? 0xd6ff8a : 0x7ad957)
    // draw, then grain and vignette
    this.post.uniforms.time.value = performance.now() / 1000; this.post.uniforms.hurt.value = this.hurt
    this.renderer.setRenderTarget(this.rt); this.renderer.render(this.scene, this.camera)
    this.renderer.setRenderTarget(null); this.renderer.render(this.postScene, this.postCam)
  }
}
