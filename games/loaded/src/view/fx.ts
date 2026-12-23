// What an event looks like on the table: dust, sparks, chips of bone, smoke. One pool, one draw call.
import * as THREE from 'three'
import type { Ev, EventName } from '../events.ts'
import type { Duel } from '../sim/duel.ts'
import { settings } from '../settings.ts'
import { LAMP, scene } from './stage.ts'
import { spot } from './tabledice.ts'
const MAX = 420, DUST = 70 // fixed: size of the pool, and the motes that always float in the lamp
type Burst = { color: string; n: number; speed: number; size: number; up?: number; life?: number; fall?: number }
const BONE = '#efe3c8', GREEN = '#9cc53b', RED = '#e0452f', AMBER = '#ffb648', GREY = '#8d7f8c'
// Every event answers with something to see. A number is a place on your row, 'him' and 'me' are the two ends of the table; null: another part of the view shows it, and says which.
const LOOK: Record<EventName, [Burst, 'die' | 'dice' | 'him' | 'me' | 'mid'] | string> = {
  hand: 'dice go back to their places', throw: 'the dice fly', land: 'dust on every knock', rat: [{ color: RED, n: 10, speed: 1.6, size: 0.1 }, 'die'], bust: [{ color: RED, n: 40, speed: 3, size: 0.13 }, 'mid'],
  keep: [{ color: AMBER, n: 5, speed: 0.9, size: 0.07 }, 'die'], free: [{ color: GREY, n: 4, speed: 0.7, size: 0.07 }, 'die'], stop: [{ color: AMBER, n: 8, speed: 1.2, size: 0.08 }, 'me'], push: 'the die leans', tip: [{ color: GREEN, n: 26, speed: 2.4, size: 0.12 }, 'die'], letgo: 'the die falls back',
  sleeve: [{ color: GREEN, n: 26, speed: 2.4, size: 0.12 }, 'die'], nearly: [{ color: RED, n: 10, speed: 1.4, size: 0.09 }, 'me'], seen: [{ color: RED, n: 44, speed: 3.4, size: 0.14 }, 'me'], look: 'the pool of light', away: 'the pool goes out', flick: 'the pool flickers', turn: 'the pool turns',
  hisThrow: 'his dice fly', hisLand: 'his dice rest', hisStop: 'his sum', count: 'the sums face each other', winHand: [{ color: AMBER, n: 60, speed: 3.6, size: 0.14, up: 3 }, 'mid'], loseHand: [{ color: GREY, n: 22, speed: 1.6, size: 0.16 }, 'mid'], tie: [{ color: BONE, n: 12, speed: 1.4, size: 0.1 }, 'mid'],
  match: [{ color: AMBER, n: 18, speed: 2, size: 0.1, up: 2.4 }, 'him'], smell: [{ color: GREEN, n: 12, speed: 0.7, size: 0.2, up: 0.9, fall: -0.4, life: 1.6 }, 'dice'], calm: 'the meter falls', handsUp: 'the camera leans in', swallow: [{ color: GREEN, n: 20, speed: 2, size: 0.1, up: 3 }, 'die'], sorry: [{ color: AMBER, n: 30, speed: 2.4, size: 0.12 }, 'him'], caught: [{ color: RED, n: 80, speed: 4, size: 0.16 }, 'mid'],
  talk: 'the panel', pleased: [{ color: AMBER, n: 16, speed: 1.4, size: 0.1 }, 'him'], offended: [{ color: RED, n: 12, speed: 1.4, size: 0.1 }, 'him'], distract: [{ color: GREEN, n: 18, speed: 2.6, size: 0.1 }, 'him'], cheat: [{ color: GREY, n: 14, speed: 1.6, size: 0.12 }, 'him'], accuse: 'the marks', right: [{ color: AMBER, n: 50, speed: 3.4, size: 0.14 }, 'him'], wrong: [{ color: RED, n: 20, speed: 2, size: 0.12 }, 'me'],
  double: [{ color: AMBER, n: 26, speed: 2.6, size: 0.12 }, 'mid'], fold: [{ color: GREY, n: 12, speed: 1.2, size: 0.12 }, 'mid'], gift: 'the scene', egg: [{ color: BONE, n: 12, speed: 1.6, size: 0.09 }, 'die'], hop: [{ color: BONE, n: 12, speed: 1.8, size: 0.09 }, 'die'], melt: [{ color: '#bfe6f2', n: 26, speed: 1.4, size: 0.12 }, 'die'], win: [{ color: AMBER, n: 120, speed: 5, size: 0.16, up: 4, life: 1.8 }, 'mid'], lose: [{ color: GREY, n: 40, speed: 1.4, size: 0.24, up: 1, life: 1.6 }, 'mid'],
}
export class Fx {
  private pos = new Float32Array(MAX * 3); private col = new Float32Array(MAX * 4); private size = new Float32Array(MAX); private p = Array.from({ length: MAX }, () => ({ v: new THREE.Vector3(), life: 0, max: 1, fall: 4, size: 0 })); private next = DUST; private geo = new THREE.BufferGeometry(); private flash = new THREE.PointLight('#ffb648', 0, 12, 1.6)
  constructor() {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1))
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { h: { value: innerHeight } }, vertexShader: 'attribute float size; attribute vec4 color; uniform float h; varying vec4 c; void main() { c = color; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = size * h * 2.6 / -p.z; }', fragmentShader: 'varying vec4 c; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c.rgb, c.a * smoothstep(1., .15, d)); }' })
    m.onBeforeRender = (r) => { m.uniforms.h.value = r.domElement.height / 2 }; const x = new THREE.Points(this.geo, m); x.frustumCulled = false; x.renderOrder = 5; scene.add(x, this.flash)
    for (let i = 0; i < DUST; i++) { this.pos[i * 3] = LAMP.x + (Math.random() - 0.3) * 8; this.pos[i * 3 + 1] = 0.4 + Math.random() * 5; this.pos[i * 3 + 2] = -3 + Math.random() * 6; this.size[i] = 0.025 + Math.random() * 0.03 }
  }
  private burst(b: Burst, x: number, y: number, z: number) {
    const c = new THREE.Color(b.color), n = Math.round(b.n * (settings.reduced ? 0.4 : 1))
    for (let k = 0; k < n; k++) { const i = this.next; this.next = this.next + 1 >= MAX ? DUST : this.next + 1; const p = this.p[i], a = Math.random() * 7, s = b.speed * (0.4 + Math.random() * 0.8); p.v.set(Math.cos(a) * s, (b.up ?? 1.6) * (0.5 + Math.random()), Math.sin(a) * s * 0.8); p.life = p.max = (b.life ?? 0.75) * (0.7 + Math.random() * 0.6); p.fall = b.fall ?? 5; p.size = b.size * (0.6 + Math.random() * 0.8); this.pos.set([x + Math.cos(a) * 0.2, y, z + Math.sin(a) * 0.2], i * 3); this.col.set([c.r, c.g, c.b, 1], i * 4) }
  }
  dust(x: number, z: number, force: number) { this.burst({ color: '#8c6a54', n: 2 + force * 6, speed: 0.5 + force, size: 0.1 + force * 0.08, up: 0.5, fall: 0.6, life: 0.55 }, x, 0.05, z) }
  /** Answers whether the event was shown. */
  event(e: Ev, d: Duel): boolean {
    const l = LOOK[e.type]; if (typeof l === 'string') return true
    const [plainly, at] = l, great = e.type === 'winHand' && (e.n ?? 0) >= 90, b = great ? { ...plainly, n: 150, speed: 5.4, up: 5, size: 0.17, life: 1.7 } : plainly, z = at === 'him' || (e.type === 'match' && e.who === 'him') ? -2.4 : at === 'mid' ? 0.4 : 2.3
    if (at === 'die' && e.i !== undefined && e.i >= 0) { const s = spot(e.i); this.burst(b, s.x, 0.9, s.z + (d.me.kept[e.i] ? 0.4 : 0)) } else if (at === 'dice') for (let i = 0; i < 5; i++) { const s = spot(i); this.burst({ ...b, n: Math.ceil(b.n / 5) }, s.x, 1, s.z) } else this.burst(b, 0, 0.5, e.type === 'match' && e.who === 'me' ? 2.8 : z)
    if (b.n >= 26 && !settings.reduced) { this.flash.color.set(b.color); this.flash.position.set(0, 2, z); this.flash.intensity = b.n * 1.3 }
    return true
  }
  update(dt: number, t: number) {
    this.flash.intensity *= Math.exp(-dt * 6)
    for (let i = 0; i < DUST; i++) { const k = i * 3; this.pos[k] += Math.sin(t * 0.3 + i) * dt * 0.12; this.pos[k + 1] += Math.cos(t * 0.23 + i * 1.7) * dt * 0.1; const near = Math.max(0, 1 - Math.hypot(this.pos[k] - LAMP.x, this.pos[k + 1] - 2.6, this.pos[k + 2] - LAMP.z) / 6); this.col.set([1, 0.75, 0.42, near * (0.35 + 0.3 * Math.sin(t * 0.9 + i * 2.1))], i * 4) }
    for (let i = DUST; i < MAX; i++) { const p = this.p[i]; if (p.life <= 0) { this.size[i] = 0; continue } p.life -= dt; p.v.y -= p.fall * dt; p.v.multiplyScalar(1 - dt * 1.6); const k = i * 3; this.pos[k] += p.v.x * dt; this.pos[k + 1] = Math.max(0.03, this.pos[k + 1] + p.v.y * dt); this.pos[k + 2] += p.v.z * dt; const f = Math.max(0, p.life / p.max); this.size[i] = p.size; this.col[i * 4 + 3] = f }
    for (const n of ['position', 'color', 'size']) this.geo.getAttribute(n).needsUpdate = true
  }
}
