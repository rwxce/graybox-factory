// Whoever stands in front of the fire: big, close, and acting. Moods arrive as springs, so a face falls instead of switching.
import type { HeadId, Mood } from '../types.ts'
import { MOODS, drawFace, mixFace, type Face } from './face.ts'
import { measure, type Skin } from './sweat.ts'
import { HEADS, head, skullOf } from './heads.ts'
import { cutOut } from '../art/sprites.ts'
import { settings } from '../settings.ts'

interface Guest { id: HeadId; whole: CanvasImageSource; skull: HTMLCanvasElement; edge: HTMLCanvasElement; halo: HTMLCanvasElement; face: Face; mood: Mood; marks: string | null; talk: number; talking: boolean; x: number; up: number; goal: number; blink: number; nextBlink: number; kick: number; skin: Skin; wet: number }
/** The drawing's own shape a little bigger, in cream: the card it was cut from. */
const rim = (d: CanvasImageSource) => { const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d')!.drawImage(d, 0, 0, 1024, 1024); return cutOut(c, 1024, 1024, 11) }
export class Hearth {
  guests: Guest[] = []; peek: Guest | null = null; heat = 0; look = { x: 0, y: 0 }; coal = 0; t = 0
  canvas: HTMLCanvasElement
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas }
  private async guest(id: HeadId): Promise<Guest> { const d = await head(id), k = skullOf(d, HEADS[id]); return { id, whole: d, skull: k, edge: rim(d), halo: rim(k), face: { ...MOODS.calm }, mood: 'calm', marks: null, talk: 0, talking: false, x: 0.5, up: 0, goal: 1, blink: 0, nextBlink: 2, kick: 0, skin: measure(k, HEADS[id]), wet: 0.3 } }
  async seat(ids: readonly HeadId[]) { const g = await Promise.all(ids.map((i) => this.guest(i))); g.forEach((q, i) => { q.x = (i + 0.5) / g.length }); this.guests = g }
  async peekIn(id: HeadId | null) { if (!id) { if (this.peek) this.peek.goal = 0; return } if (this.peek?.id !== id) this.peek = await this.guest(id); this.peek.goal = 1 }
  leave() { for (const g of this.guests) g.goal = 0; if (this.peek) this.peek.goal = 0 }
  who(id: HeadId | 'off') { return this.guests.find((g) => g.id === id) ?? (this.peek?.id === id ? this.peek : null) }
  speak(id: HeadId | 'off', mood?: Mood, marks?: string | null, up?: number) { for (const g of [...this.guests, this.peek]) if (g) g.talking = false; const g = this.who(id); if (!g) return; g.talking = true; if (mood) this.mood(id, mood); if (marks !== undefined) g.marks = marks; if (up !== undefined) g.goal = up }
  hush() { for (const g of [...this.guests, this.peek]) if (g) g.talking = false }
  mood(id: HeadId | 'off', mood: Mood) { const g = this.who(id); if (!g || g.mood === mood) return; g.mood = mood; if (mood === 'shock' || mood === 'collapse' || mood === 'shout') g.kick = 1 }
  /** Straight to the end of every movement, for pictures. */
  settle() { for (const g of [...this.guests, this.peek]) if (g) { g.up = g.goal; g.face = { ...this.target(g) }; g.kick = 0; g.blink = 0 } }
  private target(g: Guest): Face {
    let f = MOODS[g.mood]
    if (!g.talking && this.heat > 0.02 && this.guests.includes(g)) f = mixFace(f, { ...MOODS.nervous, tilt: f.tilt, lx: f.lx, ly: f.ly }, Math.min(1, this.heat))
    if (!g.talking && (this.look.x || this.look.y)) f = { ...f, lx: this.look.x, ly: this.look.y }
    return f
  }
  update(dt: number) {
    this.t += dt
    for (const g of [...this.guests, this.peek]) {
      if (!g) continue
      const slow = g.mood === 'collapse' ? 3.2 : g.mood === 'shock' ? 16 : 9
      g.face = mixFace(g.face, this.target(g), 1 - Math.exp(-dt * slow)); g.up += (g.goal - g.up) * (1 - Math.exp(-dt * 7)); g.kick = Math.max(0, g.kick - dt * 2.4); g.wet += dt * (0.2 + g.face.sweat * 0.42)
      const h = HEADS[g.id]; g.talk += ((g.talking ? Math.max(0, Math.sin(this.t * 17 * h.pace) * 0.6 + Math.sin(this.t * 29 * h.pace) * 0.5) : 0) - g.talk) * (1 - Math.exp(-dt * 26))
      if (this.t > g.nextBlink) { g.blink = 1; if (this.t > g.nextBlink + 0.11) { g.blink = 0; g.nextBlink = this.t + 1.2 + ((this.t * 977) % 1) * 3 / (1 + this.heat * 3) } }
    }
    if (this.peek && !this.peek.goal && this.peek.up < 0.02) this.peek = null
  }
  draw() {
    const c = this.canvas, w = c.width, h = c.height, g = c.getContext('2d')!; g.clearRect(0, 0, w, h)
    const n = Math.max(1, this.guests.length), slim = this.guests.every((q) => HEADS[q.id].hr < 0.2), size = Math.min(h * 1.0, (w / n) * (n > 1 ? slim ? 2.35 : 1.5 : 1.16)) // narrow old men may stand closer
    // Whoever talks stands in front.
    for (const q of [...this.guests].sort((a, b) => +a.talking - +b.talking)) this.one(g, q, q.x * w, h, size * (HEADS[q.id].small ?? 1) * (n > 1 && q.talking ? 1.04 : 1), 0)
    if (this.peek) { const s = Math.min(size, h) * 0.82; this.one(g, this.peek, w + s * (0.62 - this.peek.up * 0.78), h * 0.86, s, -12) }
  }
  private one(g: CanvasRenderingContext2D, q: Guest, x: number, floor: number, s: number, lean: number) {
    const f = q.face, spec = HEADS[q.id], still = settings.reduced ? 0 : 1, kick = q.kick * still, shake = (Math.sin(this.t * 61) * kick * 0.016 + Math.sin(this.t * 43) * this.heat * 0.0035 * still) * s
    const breath = Math.sin(this.t * 2.1 + spec.pitch) * 0.004 * s, rise = lean ? 0 : (1 - q.up) * s * 1.05
    g.save(); g.translate(x + shake, floor - s + rise); g.rotate((lean * Math.PI) / 180); g.translate(-s / 2, 0)
    const top = spec.cut ?? spec.chin + (spec.plaits ? -0.06 : 0.035), turn = (spec.plaits ? 0.45 : 1) * ((f.tilt + Math.sin(this.t * 0.9 + spec.pitch) * 1.2 * still + (q.talking ? Math.sin(this.t * 9 * spec.pace) * 1.3 * still : 0)) * Math.PI) / 180
    const nod = () => { g.translate(spec.hx * s, spec.chin * s); g.rotate(turn); g.scale(1 + f.squash * 0.6, 1 - f.squash - kick * 0.05); g.translate(-spec.hx * s, -spec.chin * s + f.dy * s + breath * 1.6) }
    // From the back: the cream rim of the head, the body with its own rim and the neck, the head. Any other order draws a cream line across the neck.
    const neck = () => { g.beginPath(); g.rect(-s, top * s, s * 3, s * 2); g.rect((spec.hx - 0.1) * s, (spec.chin - 0.07) * s, s * 0.2, Math.max(0.08, top - spec.chin + 0.08) * s); g.clip() }
    g.save(); nod(); g.drawImage(q.halo, 0, 0, s, s); g.restore()
    g.save(); g.beginPath(); g.rect(-s, top * s, s * 3, s * 2); g.clip(); g.drawImage(q.edge, 0, breath, s, s); g.restore()
    g.save(); neck(); g.drawImage(q.whole, 0, breath, s, s); g.restore()
    g.save(); nod()
    g.drawImage(q.skull, 0, 0, s, s); drawFace(g, spec, f, s, this.t, q.blink, q.talk, q.marks, q.skin, q.wet); g.restore(); g.restore()
  }
}
