// The person across the table: a painted body, one of six painted heads, and pupils made here, so that they can look at any die.
import * as THREE from 'three'
import type { Ev } from '../events.ts'
import type { Duel } from '../sim/duel.ts'
import type { RivalId } from '../sim/rivals.ts'
import { settings } from '../settings.ts'
import art from '../assets/rivals/rivals.json' with { type: 'json' }
import { camera, onPage, scene } from './stage.ts'
import { spot } from './tabledice.ts'

const files = import.meta.glob<string>('../assets/rivals/*.webp', { eager: true, query: '?url', import: 'default' })
export type Face = 'watching' | 'away' | 'suspicious' | 'laughing' | 'sly' | 'shocked'
const FACES: Face[] = ['watching', 'away', 'suspicious', 'laughing', 'sly', 'shocked']
// neck: where the head sits on the body, as a share of its picture. eyes: for each head two ellipses [x, y, rx, ry] as a share of the cell.
type Entry = { size: number; neck: [number, number]; head: number; eyes: ([number, number, number, number] | null)[][]; iris: string }
const ART = art as unknown as Record<string, Entry>
const loader = new THREE.TextureLoader(), cache = new Map<string, THREE.Texture>()
const texture = (name: string) => { let x = cache.get(name); if (!x) { x = loader.load(files[`../assets/rivals/${name}.webp`]); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; cache.set(name, x) } return x }

const VERT = 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'
// The white of the eye is painted; the pupil is only drawn where the paint is white, so eyelids and lashes stay in front of it.
const FRAG = `uniform sampler2D map; uniform vec2 cell; uniform vec4 eyeA, eyeB; uniform vec2 gaze; uniform vec3 iris; uniform float lamp, wide, blink, dusk, fade; varying vec2 u; float lit = 0.;
vec4 eye(vec4 c, vec2 p, vec4 e) { if (e.z <= 0.) return c; vec2 q = (p - e.xy) / e.zw; if (abs(q.x) > 1.3 || abs(q.y) > 1.35) return c;
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), white = smoothstep(.1, .19, lo) * smoothstep(.8, .66, (hi - lo) / max(hi, .01)) * smoothstep(1.3, 1.1, length(q));
  float r = min(e.z, e.w * 1.25) * wide; vec2 at = e.xy + gaze * vec2(max(.0, e.z - r * .55), max(.0, e.w - r * .5)); float d = length(p - at) / r;
  vec3 k = mix(iris, iris * .35, smoothstep(.55, .95, d)); k = mix(vec3(.012, .008, .014), k, smoothstep(.46, .54, d)); k += vec3(1., .86, .62) * smoothstep(.2, .1, length(p - at + r * vec2(.32, -.34)) / r) * .9;
  c.rgb = mix(c.rgb, k * (.55 + .5 * hi), white * smoothstep(1.02, .93, d)); lit = max(lit, white); return c; }
void main() { vec2 p = vec2(u.x, 1. - u.y); vec4 c = texture2D(map, vec2((cell.x + u.x) / 3., (1. - cell.y + u.y) / 2.)); c = eye(c, p, eyeA); c = eye(c, p, eyeB); if (c.a < .02) discard; gl_FragColor = vec4(c.rgb * mix(lamp, 1., lit * dusk), c.a * fade);
  #include <colorspace_fragment>
}`

export class RivalView {
  root = new THREE.Group(); private body: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; private head: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private pivot = new THREE.Group(); private gaze: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private id: RivalId | null = null; private entry: Entry | null = null; private mood: Face | null = null; private hold = 0; private side = -1; private aim = new THREE.Vector2(); private jump = 0; private lunge = 0; private grow = 1; private face: Face = 'watching'; private pop = 0
  constructor() {
    this.body = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, fog: false, depthWrite: false }))
    this.head = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false, uniforms: { map: { value: null }, cell: { value: new THREE.Vector2() }, eyeA: { value: new THREE.Vector4() }, eyeB: { value: new THREE.Vector4() }, gaze: { value: new THREE.Vector2() }, iris: { value: new THREE.Color('#5a3b1e') }, lamp: { value: 1 }, wide: { value: 0.78 }, blink: { value: 0 }, dusk: { value: 0 }, fade: { value: 1 } } }))
    this.body.renderOrder = 1; this.head.renderOrder = 2; this.pivot.add(this.head); this.root.add(this.body, this.pivot); this.root.position.set(0, 0, -3.75); this.root.visible = false; scene.add(this.root)
    // Where they look falls on the table as a pool of light: the danger is seen without leaving the dice.
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 6, 64, 64, 63); r.addColorStop(0, 'rgba(255,196,150,.75)'); r.addColorStop(0.72, 'rgba(238,96,58,.75)'); r.addColorStop(0.86, 'rgba(255,120,70,.95)'); r.addColorStop(1, 'rgba(224,69,47,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128)
    this.gaze = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 3), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, fog: false })); this.gaze.rotation.x = -Math.PI / 2; this.gaze.position.set(0, 0.015, 2.35); scene.add(this.gaze)
  }
  show(id: RivalId | null) {
    this.root.visible = !!id; this.id = id; if (!id) { this.gaze.material.opacity = 0; return }
    const a = (this.entry = ART[id] ?? ART.dolores), name = ART[id] ? id : 'dolores'; this.body.material.map = texture(name); this.body.material.needsUpdate = true; this.head.material.uniforms.map.value = texture(name + '-heads'); this.head.material.uniforms.iris.value.set(a.iris)
    const h = a.size / 1.5; this.body.scale.set(a.size, h, 1); this.body.position.set(0, h / 2, 0); this.pivot.position.set((a.neck[0] - 0.5) * a.size, (1 - a.neck[1]) * h, 0.02); this.head.scale.set(a.head, a.head, 1); this.head.position.set(0, a.head * 0.5, 0); this.mood = null; this.jump = this.lunge = 0
  }
  /** Where the hat and the eyes are on the page: they must never leave the picture. */
  box() { const a = this.entry, p = new THREE.Vector3(), h = a ? a.head : 3; const at = (y: number) => { p.set(0, y, 0); this.pivot.localToWorld(p); return onPage(p.x, p.y, p.z) }; this.root.updateWorldMatrix(true, true); const top = at(h * 0.9), chin = at(h * 0.1); return { top, eyes: at(h * 0.5), chin: { ...chin, w: chin.y - top.y } } }
  private feel(f: Face, seconds: number) { this.mood = f; this.hold = seconds; this.pop = 1 }
  event(e: Ev, d: Duel) {
    if (e.type === 'away') this.side = -1 // always the way they are painted: turned round, the lamp would light the wrong cheek
    if (e.type === 'seen' || e.type === 'caught') { this.feel(e.type === 'seen' ? 'shocked' : 'laughing', 1.8); this.jump = 1 }
    if (e.type === 'nearly' || e.type === 'turn' || e.type === 'wrong') this.feel('suspicious', 1.4)
    if (e.type === 'handsUp') { this.feel('suspicious', 9); this.lunge = 1 } if (e.type === 'sorry') this.lunge = 0; if (e.type === 'swallow' || e.type === 'right' || e.type === 'sorry') this.feel('shocked', 2.2)
    if (e.type === 'cheat') { this.feel('sly', 2); if (e.kind === 'thump') this.lunge = 1 }
    if (e.type === 'loseHand' || e.type === 'lose' || e.type === 'pleased') this.feel('laughing', 1.8); if (e.type === 'winHand') this.feel((e.n ?? 0) >= 100 ? 'shocked' : 'suspicious', 1.6); if (e.type === 'win') this.feel('shocked', 4)
    if (e.type === 'offended' || (e.type === 'bust' && e.who === 'him')) this.feel('suspicious', 1.6); if (e.type === 'bust' && e.who === 'me') this.feel('laughing', 1.8); if (e.type === 'hand') { this.lunge = 0; if (d.hand === 0) this.feel('sly', 1.6) }
  }
  /** On the title: somebody in the dark, of whom only the eyes are clear. `seen` 0 to 1 comes and goes with them. */
  idle(dt: number, t: number, seen: number, x: number, y: number) {
    if (!this.id) return; const k = 1 - Math.exp(-dt * 9); this.aim.x += (x - this.aim.x) * k; this.aim.y += (y - this.aim.y) * k; this.gaze.material.opacity = 0; this.pose(dt, t, 0.05 + 0.13 * seen, 0)
    this.head.material.uniforms.dusk.value = seen * 0.85; this.body.material.opacity = this.head.material.uniforms.fade.value = Math.min(1, seen * 1.6)
  }
  update(d: Duel, dt: number, t: number) {
    this.head.material.uniforms.dusk.value = 0; this.body.material.opacity = this.head.material.uniforms.fade.value = 1
    const e = d.eyes, mine = d.phase === 'mine' || d.phase === 'roll', off = !e.on && !e.warned, k = 1 - Math.exp(-dt * 16), m = this.gaze.material
    const x = off ? this.side : (e.at - 2) / 2, y = off ? -0.35 : e.warned && !e.on ? 0.3 : 0.95; this.aim.x += (x - this.aim.x) * k; this.aim.y += (y - this.aim.y) * k
    m.opacity += ((mine ? (e.on ? 0.85 : e.warned ? 0.3 + Math.sin(t * 30) * 0.12 : 0) : 0) - m.opacity) * k; this.gaze.position.x = spot(0).x + e.at * 1.3
    this.pose(dt, t, 1 - d.suspicion / 100 * 0.25, d.suspicion, off, mine)
  }
  private pose(dt: number, t: number, lamp: number, suspicion: number, off = false, mine = false) {
    const a = this.entry; if (!a) return
    if ((this.hold -= dt) <= 0) this.mood = null
    let f: Face = this.mood ?? (off ? 'away' : suspicion > 55 ? 'suspicious' : 'watching'); if (mine && off) f = 'away'; if (mine && !off && (f === 'laughing' || f === 'away')) f = 'watching' // in your turn the face always tells the truth about the eyes
    if (f !== this.face) { this.face = f; this.pop = 1 }
    const calm = settings.reduced ? 0 : 1, i = FACES.indexOf(f), u = this.head.material.uniforms, eyes = a.eyes[i] ?? [], flip = f === 'away' && this.side > 0 ? -1 : 1
    u.cell.value.set(i % 3, Math.floor(i / 3)); for (const [n, s] of [['eyeA', 0], ['eyeB', 1]] as const) { const q = eyes[s]; u[n].value.set(...(q ?? [0, 0, 0, 0])) }
    u.gaze.value.set(f === 'away' ? -0.8 : Math.max(-1, Math.min(1, this.aim.x)), Math.max(-1, Math.min(1, this.aim.y))); u.lamp.value = lamp * (1 + Math.sin(t * 11) * 0.015 * calm); this.body.material.color.setScalar(u.lamp.value)
    this.pop = Math.max(0, this.pop - dt * 5); this.jump = Math.max(0, this.jump - dt * 2.5); const j = Math.sin(this.jump * Math.PI) * calm, z = this.lunge
    const laugh = f === 'laughing' ? Math.abs(Math.sin(t * 13)) * 0.09 * calm : 0
    this.head.scale.set(a.head * flip * (1 + this.pop * 0.05), a.head * (1 - this.pop * 0.05), 1); this.pivot.rotation.z = (f === 'away' ? -flip * 0.05 : -this.aim.x * 0.09) + Math.sin(t * 0.9) * 0.012 * calm
    this.pivot.position.x = (a.neck[0] - 0.5) * a.size + this.aim.x * 0.07; this.pivot.position.y = (1 - a.neck[1]) * a.size / 1.5 + Math.sin(t * 1.6) * 0.02 * calm + laugh + j * 0.25
    this.body.scale.y = a.size / 1.5 * (1 + Math.sin(t * 1.6) * 0.004 * calm + j * 0.02); this.root.quaternion.copy(camera.quaternion)
    if (!z) this.grow += (1 - this.grow) * Math.min(1, dt * 6); else if (this.grow < 1.2 && this.box().top.y > 16) this.grow = Math.min(1.2, this.grow + dt * 0.6) // they come at you as far as their hat fits
    this.root.scale.setScalar(this.grow); this.root.position.z += ((-3.75 + z * 0.7) - this.root.position.z) * Math.min(1, dt * 7)
  }
}
