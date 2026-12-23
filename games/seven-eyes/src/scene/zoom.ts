// The magnifying glass over the scene: which part of the picture fills the eye. Everything in 0-1 of the picture. No screen, no three.js.
export const MOST = 3.5 // fixed: closer than this there is only paint
const OUT = 0.07 // fixed: how far past the edge it may look, because the eye is round and hides the corners
export class Zoom {
  k = 1; x = 0; y = 0
  private to = { k: 1, x: 0, y: 0 }
  get on() { return this.to.k > 1.02 }
  private set(k: number, x: number, y: number) { k = Math.min(MOST, Math.max(1, k)); if (k < 1.03) k = 1; const o = OUT * (1 - 1 / k), far = 1 - 1 / k + o; this.to = { k, x: Math.min(far, Math.max(-o, x)), y: Math.min(far, Math.max(-o, y)) } }
  /** Closer or further by f, and what is under (px, py) of the screen stays under it. */
  by(f: number, px: number, py: number) { const q = this.to, k = Math.min(MOST, Math.max(1, q.k * f)); this.set(k, q.x + px / q.k - px / k, q.y + py / q.k - py / k) }
  /** The picture follows the hand. */
  pan(dx: number, dy: number) { const q = this.to; this.set(q.k, q.x - dx / q.k, q.y - dy / q.k) }
  /** Brings a place of the picture to the middle. */
  onto(k: number, bx: number, by: number) { this.set(k, bx - 0.5 / k, by - 0.5 / k) }
  /** From the screen to the whole picture. */
  base(px: number, py: number) { return { x: this.x + px / this.k, y: this.y + py / this.k } }
  /** A hand on the glass does not wait for the glass. */
  snap() { this.k = this.to.k; this.x = this.to.x; this.y = this.to.y }
  off(now = false) { this.to = { k: 1, x: 0, y: 0 }; if (now) this.snap() }
  /** 1/k moves evenly, not k: only so does the point under the cursor stay where it is. */
  update(dt: number) { const s = 1 - Math.exp(-dt * 15), i = 1 / this.k + (1 / this.to.k - 1 / this.k) * s; this.k = 1 / i; this.x += (this.to.x - this.x) * s; this.y += (this.to.y - this.y) * s; if (Math.abs(this.k - this.to.k) < 0.002) this.snap() }
  get still() { return this.k === this.to.k }
}
