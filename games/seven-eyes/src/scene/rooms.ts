// The painted sets. Each room is a back wall, a floor and a few cards of scenery with real depth between them. The paintings are in art/sets.ts.
import * as THREE from 'three'
import type { Room } from '../types.ts'
import { step } from '../track.ts'
import { SETS, finish, reseed, type Piece } from '../art/sets.ts'
import { flatCard, paper } from './stage.ts'

export interface RoomView { root: THREE.Group; update: (t: number, seconds: number) => void }
type Light = 'day' | 'evening' | 'dim' | 'night'
const SHARP = 72 // fixed: pixels per unit of walls and scenery; a phone at 3x shows about 70
const COOL = '#8fa8ff' // the lamp is so warm that blues and greens would turn to mud without a little cold light of their own
const SELF: Record<Light, number> = { day: 0.16, evening: 0.17, dim: 0.2, night: 0.2 }
/** The outside and the blue rooms shine more, but never more than the people in them. */
const OWN: Record<Light, number> = { day: 1, evening: 1, dim: 0.8, night: 0.48 }
const kept = new Map<string, HTMLCanvasElement>()
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 7)
const texture = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
/** A canvas in drawing units, 100 to one unit of the theatre, with its origin at (x, y). */
function painting(name: string, w: number, h: number, x: number, y: number, draw: (g: CanvasRenderingContext2D) => void, plain = false, fine = 1) {
  const c = document.createElement('canvas'), k = SHARP / 100 * fine; c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext('2d')!
  reseed(hash(name)); g.scale(k, k); g.translate(x, y); draw(g); if (!plain) finish(g, c.width, c.height, 1 + (fine - 1) * 0.6); return c
}
const flat = (w: number, h: number, map: THREE.Texture, self = SELF.evening) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 1, emissive: new THREE.Color(COOL), emissiveMap: map, emissiveIntensity: self })); m.receiveShadow = true; return m }

/** The card it was cut from, showing all round. */
function onCard(src: HTMLCanvasElement, edge: number, colour: string) {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d')!
  for (let i = 0; i < 16; i++) { const a = i / 8 * Math.PI, e = edge * (0.85 + 0.3 * Math.sin(i * 2.3)); g.drawImage(src, Math.cos(a) * e, Math.sin(a) * e) }
  g.globalCompositeOperation = 'source-in'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; g.drawImage(src, 0, 0); return c
}
/** One tile of falling snow. */
function flakes() {
  const was = kept.get('snow'); if (was) return was; reseed(77)
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!
  for (let i = 0; i < 46; i++) { const s = 2 + (i * 7 % 10) / 3, x = 8 + (i * 193) % 496, y = 8 + (i * 317) % 496; g.fillStyle = `rgba(236,242,255,${0.45 + (i % 5) / 10})`; g.beginPath(); g.ellipse(x, y, s, s * 0.8, i, 0, 7); g.fill() }
  kept.set('snow', c); return c
}
function canvasOf(p: Piece, light: Light, fine = 1) {
  const key = p.as === 'glow' ? p.k : `${p.k}|${p.w}x${p.h}|${p.as === 'view' ? light : ''}`, was = fine === 1 && kept.get(key); if (was) return was
  const edge = p.as ? 0 : Math.max(1.6, (p.edge ?? 0.03) * SHARP) * fine, size = p.as === 'glow' ? [400, 400] : [p.w * 100, p.h * 100]
  let c = painting(key, size[0], size[1], 0, 0, (g) => p.draw(g, light), p.as === 'glow', fine)
  if (edge) c = onCard(c, edge, p.rim ?? '#bda985')
  if (fine === 1) kept.set(key, c); return c
}
const FINE = 2, FINE_WALL = 1.6 // fixed: how much sharper things are painted under the magnifying glass; the wall is big
export async function buildRoom(r: Room): Promise<RoomView> {
  const root = new THREE.Group(), look = SETS[r.set], wall = r.wall ?? look.wall
  const wallAt = (f: number) => painting(r.set + wall, 2200, 1100, 300, 1100, (g) => look.back(g, wall), false, f), floorAt = (f: number) => painting(r.set + 'floor', 2200, 650, 300, 0, (g) => look.ground(g, wall), false, f)
  const back = flat(22, 11, texture(wallAt(1)), look.self); back.position.set(8, 5.5, 0)
  const ground = flat(22, 6.5, texture(floorAt(1))); ground.rotation.x = -Math.PI / 2; ground.position.set(8, 0, 3.25)
  // More floor towards us, the same one mirrored, for when the eye leans over something low.
  const near = new THREE.Mesh(ground.geometry.clone(), ground.material); near.receiveShadow = true; near.rotation.x = -Math.PI / 2; near.position.set(8, 0, 9.75); const uv = near.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i))
  root.add(back, ground, near); back.userData.fine = () => wallAt(FINE_WALL); ground.userData.fine = () => floorAt(FINE_WALL)
  const lights = [...new Set(typeof r.light === 'object' ? r.light.map((k) => k[1]) : [r.light ?? 'evening'])] as Light[], shining: ((l: Light) => void)[] = [(l) => { for (const m of [back, ground]) (m.material as THREE.MeshStandardMaterial).emissiveIntensity = m === back && look.self ? look.self * OWN[l] : SELF[l] }]
  for (const p of look.pieces(wall)) {
    const geo = new THREE.PlaneGeometry(p.w, p.h).translate(0, p.h / 2, 0); let m: THREE.Mesh
    if (p.as) {
      const views = p.as === 'view' ? { sun: lights.includes('day') ? texture(canvasOf(p, 'day')) : null, moon: lights.some((l) => l !== 'day') ? texture(canvasOf(p, 'evening')) : null } : null
      const mat = new THREE.MeshBasicMaterial({ map: views ? views.moon ?? views.sun : texture(canvasOf(p, 'evening')), ...(p.as === 'glow' ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } : {}) })
      m = new THREE.Mesh(geo, mat); if (views) m.userData.fine = () => { const now = mat.map === views.sun ? 'sun' : 'moon'; for (const n of ['sun', 'moon'] as const) if (views[n]) { views[n].dispose(); views[n] = texture(canvasOf(p, n === 'sun' ? 'day' : 'evening', FINE)) } mat.map = views[now]; return null }
      shining.push((l) => { if (views) { mat.map = (l === 'day' ? views.sun : views.moon) ?? mat.map; mat.color.setScalar(p.by![l]) } else { mat.opacity = p.by![l]; m.visible = mat.opacity > 0 } })
    } else { m = new THREE.Mesh(geo, paper(texture(canvasOf(p, 'evening')))); m.castShadow = m.receiveShadow = true; m.userData.fine = () => canvasOf(p, 'evening', FINE) }
    m.position.set(p.x, p.y, p.z); if (p.flip) m.scale.x = -1; root.add(m)
  }
  let fall: ((t: number) => void) | null = null
  if (look.snow) { const map = texture(flakes()); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 1.8); const m = new THREE.Mesh(new THREE.PlaneGeometry(20, 12), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.8 })); m.position.set(8, 5, 0.9); root.add(m); fall = (t) => map.offset.set(Math.sin(t * 0.5) * 0.03 - t * 0.01, t * 0.07) }
  let clock: ((m: number) => void) | null = null
  if (r.clock && !r.clock.own) { const c = await flatCard('clock', ''), hand = (l: number, w: number) => { const h = new THREE.Mesh(new THREE.PlaneGeometry(w, l).translate(0, l / 2, 0), new THREE.MeshStandardMaterial({ color: '#1d1a22' })); c.add(h); h.position.set(0, 0.9, 0.05); return h }; c.position.set(8, 5.7, 0.2); const min = hand(0.62, 0.07), hour = hand(0.42, 0.1); root.add(c); clock = (m) => { min.rotation.z = -(m % 60) / 60 * Math.PI * 2; hour.rotation.z = -(m % 720) / 720 * Math.PI * 2 } }
  return { root, update: (t, s) => { const l = step(r.light, t, 'evening') as Light; for (const f of shining) f(l); fall?.(t); if (clock && r.clock) clock(r.clock.from + (r.clock.to - r.clock.from) * (t / s)) } }
}
