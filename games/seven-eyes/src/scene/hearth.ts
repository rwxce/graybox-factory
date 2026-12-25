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
  /** The part of the canvas that belongs to them, 0-1; the rest is only for hair and shoulders that stick out. */
  from = 0; to = 1
  canvas: HTMLCanvasElement
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas }
  private async guest(id: HeadId): Promise<Guest> { const d = await head(id), k = skullOf(d, HEADS[id]); return { id, whole: d, skull: k, edge: rim(d), halo: rim(k), face: { ...MOODS.calm }, mood: 'calm', marks: null, talk: 0, talking: false, x: 0.5, up: 0, goal: 1, blink: 0, nextBlink: 2, kick: 0, skin: measure(k, HEADS[id]), wet: 0.3 } }
  async seat(ids: readonly HeadId[]) { const g = await Promise.all(ids.map((i) => this.guest(i))); g.forEach((q, i) => { q.x = 0.5 + ((i + 0.5) / g.length - 0.5) * 0.93 }); this.guests = g }
  async peekIn(id: HeadId | null) { if (!id) { if (this.peek) this.peek.goal = 0; return } if (this.peek?.id !== id) this.peek = await this.guest(id); this.peek.goal = 1 }
  leave() { for (const g of this.guests) g.goal = 0; if (this.peek) this.peek.goal = 0 }
  who(id: HeadId | 'off') { return this.guests.find((g) => g.id === id) ?? (this.peek?.id === id ? this.peek : null) }
  speak(id: HeadId | 'off', mood?: Mood, marks?: string | null, up?: number) { for (const g of [...this.guests, this.peek]) if (g) g.talking = false; const g = this.who(id); if (!g) return; g.talking = true; if (mood) this.mood(id, mood); if (marks !== undefined) g.marks = marks; if (up !== undefined) g.goal = up }
  hush() { for (const g of [...this.guests, this.peek]) if (g) g.talking = false }
  mood(id: HeadId | 'off', mood: Mood) { const g = this.who(id); if (!g || g.mood === mood) return; g.mood = mood; if (mood === 'shock' || mood === 'collapse' || mood === 'shout') g.kick = 1 }
  /** Straight to the end of every movement, for pictures. */
  settle() { for (const g of [...this.guests, this.peek]) if (g) { g.up = g.goal; g.face = { ...this.target(g) }; g.kick = 0; g.blink = 0; g.nextBlink = this.t + 5 } }
  private target(g: Guest): Face {
    let f = MOODS[g.mood]
    if (!g.talking && this.heat > 0.02 && this.guests.includes(g)) f = mixFace(f, { ...MOODS.nervous, tilt: f.tilt, lx: f.lx || MOODS.nervous.lx, ly: f.ly }, Math.min(1, this.heat))
    if (!g.talking && (this.look.x || this.look.y)) f = { ...f, lx: this.look.x, ly: this.look.y }
    // Two or three who lie together keep an eye on each other.
    else if (this.guests.length > 1 && !g.talking) { const n = this.guests.indexOf(g), beat = Math.sin(this.t * 0.8 + n * 2.1); if (n >= 0 && beat > 0.1) f = { ...f, lx: (n < (this.guests.length - 1) / 2 || (n === 1 && this.guests.length === 3 && beat > 0.6) ? 1 : -1) * 0.75, bLy: f.bLy + 0.25 } }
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
    const c = this.canvas, w = c.width * (this.to - this.from), left = c.width * this.from, h = c.height, g = c.getContext('2d')!; g.clearRect(0, 0, c.width, h)
    const n = Math.max(1, this.guests.length), slim = this.guests.every((q) => HEADS[q.id].hr < 0.2), size = Math.min(h * 0.93, /* room above for a hat that nods */ (w / n) * (n > 1 ? slim ? 2.2 : 1.42 : 1)) // narrow old men may stand closer
    // Whoever talks stands in front.
    for (const q of [...this.guests].sort((a, b) => +a.talking - +b.talking)) this.one(g, q, left + q.x * w, h, size * (HEADS[q.id].small ?? 1) * (n > 1 && q.talking ? 1.04 : 1), 0)
    if (this.peek && this.peek.up > 0.01) { const s = Math.min(size, h) * 0.82; this.one(g, this.peek, (c.width + s * 0.62) * (1 - this.peek.up) + Math.min(left + w - s * 0.16, c.width - s * 0.44) * this.peek.up, h * 0.97, s, -12)
      // They lean in over the edge of the picture: the shoulder fades instead of being sliced.
      if (c.clientWidth < innerWidth * 0.9) { const f = g.createLinearGradient(c.width - s * 0.2, 0, c.width, 0); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = f; g.fillRect(c.width - s * 0.2, 0, s * 0.2, h); g.restore() } }
    this.fire(g, c.width, h)
  }
  /** They stand at a fire: warm from below, cool above, and it moves. */
  private fire(g: CanvasRenderingContext2D, w: number, h: number) {
    const live = settings.reduced ? 1 : 0.88 + Math.sin(this.t * 7.3) * 0.05 + Math.sin(this.t * 12.7 + 1) * 0.05 + Math.sin(this.t * 3.1) * 0.04, x = w * (0.5 + Math.sin(this.t * 2.3) * 0.015)
    g.save(); g.globalCompositeOperation = 'source-atop'
    const cool = g.createLinearGradient(0, 0, 0, h * 0.7); cool.addColorStop(0, 'rgba(38,34,78,.26)'); cool.addColorStop(1, 'rgba(38,34,78,0)'); g.fillStyle = cool; g.fillRect(0, 0, w, h)
    g.globalAlpha = live; const warm = g.createRadialGradient(x, h * 1.12, h * 0.1, x, h * 1.12, h * 0.95); warm.addColorStop(0, 'rgba(255,128,36,.34)'); warm.addColorStop(0.55, 'rgba(255,138,48,.1)'); warm.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = warm; g.fillRect(0, 0, w, h)
    g.globalCompositeOperation = 'destination-over'; const back = g.createRadialGradient(x, h * 0.98, 0, x, h * 0.98, Math.min(w * 0.5, h * 0.9)); back.addColorStop(0, 'rgba(236,112,34,.5)'); back.addColorStop(0.5, 'rgba(190,74,30,.2)'); back.addColorStop(1, 'rgba(120,40,30,0)'); g.fillStyle = back; g.fillRect(0, 0, w, h); g.restore()
  }
  private one(g: CanvasRenderingContext2D, q: Guest, x: number, floor: number, s: number, lean: number) {
    const f = q.face, spec = HEADS[q.id], still = settings.reduced ? 0 : 1, kick = q.kick * still, shake = (Math.sin(this.t * 61) * kick * 0.016 + Math.sin(this.t * 43) * this.heat * 0.0035 * still) * s
    const breath = Math.sin(this.t * 2.1 + spec.pitch) * 0.004 * s, rise = lean ? 0 : (1 - q.up) * s * 1.05
    g.save(); g.translate(x + shake, floor - s + rise); g.rotate((lean * Math.PI) / 180); g.translate(-s / 2, 0)
    const slim = spec.neck ?? 0.1, top = spec.cut ?? spec.chin + (spec.plaits ? -0.06 : 0.035), turn = (spec.plaits?.length ? 0.2 : spec.plaits ? 0.45 : 1) * ((f.tilt + Math.sin(this.t * 0.9 + spec.pitch) * 1.2 * still + (q.talking ? Math.sin(this.t * 9 * spec.pace) * 1.3 * still : 0)) * Math.PI) / 180
    const tied = spec.plaits?.length ? 0.35 : 1, nod = () => { g.translate(spec.hx * s, spec.chin * s); g.rotate(turn); g.scale(1 + f.squash * 0.6 * tied, 1 - (f.squash + kick * 0.05) * tied); g.translate(-spec.hx * s, -spec.chin * s + f.dy * s * tied + breath * (tied < 1 ? 1 : 1.6)) }
    // From the back: the cream rim of the head, the body with its own rim and the neck, the head. Any other order draws a cream line across the neck.
    const neck = () => { g.beginPath(); g.rect(-s, top * s, s * 3, s * 2); if (top > spec.chin) g.rect((spec.hx - slim) * s, (spec.chin + 0.02) * s, s * slim * 2, Math.max(0.02, top - spec.chin) * s); else g.rect((spec.hx - slim) * s, (spec.chin - 0.07) * s, s * slim * 2, 0.08 * s); g.clip() }
    g.save(); nod(); g.drawImage(q.halo, 0, 0, s, s); g.restore()
    g.save(); g.beginPath(); g.rect(-s, top * s, s * 3, s * 2); g.clip(); g.drawImage(q.edge, 0, breath, s, s); g.restore()
    // Under a lifted chin there is neck, not a second chin: the row just below the jaw, pulled up.
    if (top > spec.chin) { const px = (q.whole as HTMLImageElement).width; g.drawImage(q.whole, (spec.hx - slim) * px, (spec.chin + 0.022) * px, slim * 2 * px, 3, (spec.hx - slim) * s, (spec.chin - 0.06) * s + breath, slim * 2 * s, 0.11 * s) }
    g.save(); neck(); g.drawImage(q.whole, 0, breath, s, s); g.restore()
    g.save(); nod()
    g.drawImage(q.skull, 0, 0, s, s); drawFace(g, spec, f, s, this.t, q.blink, q.talk, q.marks, q.skin, q.wet); g.restore(); g.restore()
  }
}
