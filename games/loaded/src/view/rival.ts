// The person across the table. A box with two eyes until the drawings come.
import * as THREE from 'three'
import type { Duel } from '../sim/duel.ts'
import { spot } from './tabledice.ts'
import { onPage, scene } from './stage.ts'
const grey = new THREE.MeshStandardMaterial({ color: '#8a7c80', roughness: 0.9 }), white = new THREE.MeshStandardMaterial({ color: '#f4ecdc', roughness: 0.4, emissive: '#5a4a40' }), black = new THREE.MeshBasicMaterial({ color: '#120c14' })
export class RivalView {
  root = new THREE.Group(); head = new THREE.Group(); eyes: THREE.Group[] = []; brow: THREE.Mesh; gaze: THREE.Mesh; side = 1; aim = new THREE.Vector2(); jump = 0
  constructor() {
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.6, 1.4), grey); body.position.set(0, 0.9, -5.4)
    const skull = new THREE.Mesh(new THREE.BoxGeometry(2, 2.2, 1.6), grey); this.head.add(skull); this.head.position.set(0, 3.3, -5.1)
    for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.48, 0.25, 0.82); e.add(new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), white)); const p = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), black); p.position.z = 0.26; e.add(p); this.head.add(e); this.eyes.push(e) }
    this.brow = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.2), black); this.brow.position.set(0, 0.8, 0.9); this.head.add(this.brow)
    this.root.add(body, this.head); this.root.scale.setScalar(1.45); this.root.position.set(0, -0.3, 1.9); scene.add(this.root)
    // Where they are looking falls on the table as a pool of light: the danger is seen without leaving the dice.
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(224,69,47,.85)'); r.addColorStop(0.65, 'rgba(224,69,47,.45)'); r.addColorStop(1, 'rgba(224,69,47,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128)
    this.gaze = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.6, blending: THREE.AdditiveBlending })); this.gaze.rotation.x = -Math.PI / 2; this.gaze.position.y = 0.012; scene.add(this.gaze)
  }
  /** Where the head is on the page, hat and all: it must never leave the picture. */
  box() { const p = new THREE.Vector3(); this.head.getWorldPosition(p); return { top: onPage(p.x, p.y + 2, p.z), eyes: onPage(p.x, p.y + 0.4, p.z + 1.2) } }
  away() { this.side = Math.random() < 0.5 ? -1 : 1 }
  update(d: Duel, dt: number, t: number) {
    const e = d.eyes, on = e.on, peek = !on && e.warned, k = 1 - Math.exp(-dt * 16), mine = d.phase === 'mine' || d.phase === 'roll'
    const place = (e.at - 2) / 2; if (!on && !peek) this.side = this.side || 1
    this.aim.x += ((on || peek ? place * 0.62 : this.side * 1.15) - this.aim.x) * k; this.aim.y += ((on ? 1 : peek ? 0.4 : -0.5) - this.aim.y) * k
    for (const x of this.eyes) x.rotation.set(this.aim.y * 0.62, this.aim.x * 0.8 + (peek ? Math.sin(t * 50) * 0.08 : 0), 0)
    this.head.rotation.set(on ? 0.16 : 0, this.aim.x * 0.42, this.aim.x * -0.08); this.brow.rotation.z = -d.suspicion / 100 * 0.35; this.brow.position.y = 0.8 + d.suspicion / 100 * 0.3
    this.jump = Math.max(0, this.jump - dt * 3); this.head.position.y = 3.3 + Math.sin(t * 1.7) * 0.03 + Math.sin(this.jump * Math.PI) * 0.35
    const m = this.gaze.material as THREE.MeshBasicMaterial; m.opacity += ((mine ? (on ? 0.62 : peek ? 0.3 : 0) : 0) - m.opacity) * k
    this.gaze.position.x = spot(0).x + e.at * 1.3; this.gaze.position.z = 2.35; this.gaze.scale.set(3.7, 3.4, 1)
  }
}
