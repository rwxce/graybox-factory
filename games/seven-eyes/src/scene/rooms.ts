// The painted sets. Each room is a box of card: back wall, floor, two sides, and its scenery.
import * as THREE from 'three'
import type { Room, SetId } from '../types.ts'
import { step } from '../track.ts'
import { addPaint } from '../art/sprites.ts'
import { flatCard } from './stage.ts'

export interface RoomView { root: THREE.Group; update: (t: number, seconds: number) => void }
const WALL: Record<SetId, string> = { living: '#a5745a', kitchen: '#5b8a72', bedroom: '#56719a', pantry: '#8d6f4e', corridor: '#9c8a68', balcony: '#33436b', street: '#2b3558', shed: '#6d533b', bath: '#7f9f9a', hearth: '#3a3038' }
const FLOOR: Record<SetId, string> = { living: '#8a5f3a', kitchen: '#b3714e', bedroom: '#7a5538', pantry: '#6f5a48', corridor: '#7d5a3c', balcony: '#7f7a78', street: '#8f94a8', shed: '#5d4a38', bath: '#a39a88', hearth: '#4a3a34' }
/** Scenery: sprite, x, y, z, state. Never something to point at. */
const SCENERY: Partial<Record<SetId, readonly (readonly [string, number, number, number, string?])[]>> = {}
export const dress = (set: SetId, list: readonly (readonly [string, number, number, number, string?])[]) => { SCENERY[set] = list }
const painters: Partial<Record<SetId, (g: CanvasRenderingContext2D, w: number, h: number, wall: string) => void>> = {}
export const wallpaper = (set: SetId, f: (g: CanvasRenderingContext2D, w: number, h: number, wall: string) => void) => { painters[set] = f }

const sheet = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; draw(g); addPaint(g, w, h, 1); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
const plane = (w: number, h: number, map: THREE.Texture) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 1 })); m.receiveShadow = true; return m }
export async function buildRoom(r: Room): Promise<RoomView> {
  const root = new THREE.Group(), wall = r.wall ?? WALL[r.set], floor = FLOOR[r.set]
  const back = plane(22, 12, sheet(1408, 768, (g) => { g.fillStyle = wall; g.fillRect(0, 0, 1408, 768); painters[r.set]?.(g, 1408, 768, wall) })); back.position.set(8, 6, 0)
  const ground = plane(22, 9, sheet(1408, 576, (g) => { g.fillStyle = floor; g.fillRect(0, 0, 1408, 576); g.strokeStyle = 'rgba(30,15,15,.28)'; g.lineWidth = 3; for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 88, 0); g.lineTo(i * 88, 576); g.stroke() } if (r.set === 'kitchen' || r.set === 'bath' || r.set === 'balcony') for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(0, i * 88); g.lineTo(1408, i * 88); g.stroke() } })); ground.rotation.x = -Math.PI / 2; ground.position.set(8, 0, 4.5)
  root.add(back, ground)
  for (const [name, x, y, z, state] of SCENERY[r.set] ?? []) { const m = await flatCard(name, state ?? ''); m.position.set(x, y, z); root.add(m) }
  let clock: ((m: number) => void) | null = null
  if (r.clock) { const c = await flatCard('clock', ''), hand = (l: number, w: number) => { const h = new THREE.Mesh(new THREE.PlaneGeometry(w, l).translate(0, l / 2, 0), new THREE.MeshStandardMaterial({ color: '#1d1a22' })); c.add(h); h.position.set(0, 0.9, 0.05); return h }; c.position.set(8, 6.6, 0.12); const min = hand(0.62, 0.07), hour = hand(0.42, 0.1); root.add(c); clock = (m) => { min.rotation.z = -(m % 60) / 60 * Math.PI * 2; hour.rotation.z = -(m % 720) / 720 * Math.PI * 2 } }
  return { root, update: (t, s) => { void step; if (clock && r.clock) clock(r.clock.from + (r.clock.to - r.clock.from) * (t / s)) } }
}
