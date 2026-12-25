// Between two cases Fumera blinks: two furry lids shut over the whole screen, what is behind them changes, and they open on the next child.
import { settings } from '../settings.ts'

const SHUT = 300, OPEN = 440 // fixed: ms, quick enough that nobody waits and slow enough to see that it is an eye
const c = document.querySelector<HTMLCanvasElement>('#blink')!, g = c.getContext('2d')!
/** 0 shut, 1 out of sight */
let p = 1, to = 1, speed = 1, last = 0, running = false, fur: HTMLCanvasElement[] = [], waiting: (() => void)[] = []

const hash = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
/** One hair: thick at the root, nothing at the tip. */
function hair(k: CanvasRenderingContext2D, x: number, y: number, a: number, len: number, wide: number, bend: number) {
  const tx = x + Math.cos(a) * len, ty = y + Math.sin(a) * len, nx = -Math.sin(a), ny = Math.cos(a), mx = (x + tx) / 2 + nx * bend, my = (y + ty) / 2 + ny * bend
  k.beginPath(); k.moveTo(x + nx * wide, y + ny * wide); k.quadraticCurveTo(mx + nx * wide * 0.6, my + ny * wide * 0.6, tx, ty); k.quadraticCurveTo(mx - nx * wide * 0.6, my - ny * wide * 0.6, x - nx * wide, y - ny * wide); k.fill()
}
/** The fur of one lid, painted once for each size of screen: warm by the fire side, dark towards the crease. */
function coat(w: number, h: number, u: number, seed: number) {
  const o = document.createElement('canvas'); o.width = w; o.height = h; const k = o.getContext('2d')!
  k.fillStyle = '#5b3a22'; k.fillRect(0, 0, w, h)
  const tones = ['#3a2316', '#4a2d1b', '#6d4629', '#7f5432', '#93643b', '#a97845'], n = Math.min(5200, Math.round((w * h) / (u * u * 46)))
  for (let i = 0; i < n; i++) {
    const x = hash(i + seed) * w, y = hash(i * 1.7 + seed + 3) * h, warm = 1 - x / w, t = Math.min(5, Math.floor(hash(i * 2.3 + seed) * 4.6 + warm * 1.4))
    k.globalAlpha = 0.55 + hash(i * 3.1) * 0.4; k.fillStyle = tones[t]
    hair(k, x, y, Math.PI / 2 + (x / w - 0.5) * 1.5 + (hash(i * 4.7) - 0.5) * 0.8, u * (22 + hash(i * 5.3) * 34), u * (1 + hash(i * 6.1) * 1.8), u * (hash(i * 7.9) - 0.5) * 16)
  }
  k.globalAlpha = 1; return o
}
function size() {
  const d = Math.min(1.5, devicePixelRatio || 1), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d)
  if (c.width === w && c.height === h && fur.length) return
  c.width = w; c.height = h; const u = Math.max(0.8, Math.min(w, h) / 620); fur = [coat(w, h, u, 1), coat(w, h, u, 400)]
}
function draw() {
  const w = c.width, h = c.height, u = Math.max(0.8, Math.min(w, h) / 620), mid = h * 0.56, sag = h * 0.09
  g.clearRect(0, 0, w, h)
  // [height at the corners, height of the bend] of each edge. The middle leaves first, so the gap is the shape of an eye.
  const q = settings.reduced ? 0 : p, far = q * q, top = [mid * (1 - far) - h * 0.12 * far, (mid + sag * 2) * (1 - q) - h * 0.6 * q], low = [mid * (1 - far) + h * 1.12 * far, (mid + sag * 2) * (1 - q) + h * 1.6 * q]
  g.globalAlpha = settings.reduced ? 1 - p : 1
  const at = (e: number[], t: number) => (1 - t) * (1 - t) * e[0] + 2 * t * (1 - t) * e[1] + t * t * e[0]
  const lid = (e: number[], up: boolean) => {
    const path = new Path2D(); path.moveTo(0, e[0]); path.quadraticCurveTo(w / 2, e[1], w, e[0]); path.lineTo(w, up ? -9 : h + 9); path.lineTo(0, up ? -9 : h + 9); path.closePath()
    const dir = up ? 1 : -1, n = Math.round(w / (u * 9)), low = Math.max(e[0], at(e, 0.5)), high = Math.min(e[0], at(e, 0.5))
    // Loose hair over the edge, then the coat, then the shade near the crease.
    for (let i = 0; i <= n; i++) { const t = i / n, x = t * w; g.fillStyle = ['#3a2316', '#5b3a22', '#7f5432'][i % 3]; hair(g, x, at(e, t) - dir * u * 8, dir * (Math.PI / 2 - (t - 0.5) * 1.4) + (hash(i * 3.3) - 0.5) * 0.7, u * (18 + hash(i) * 16), u * 4, u * (hash(i * 5) - 0.5) * 12) }
    g.save(); g.clip(path); g.drawImage(fur[up ? 0 : 1], 0, up ? low - h : high)
    const s = up ? g.createLinearGradient(0, low, 0, low - h * 0.42) : g.createLinearGradient(0, high, 0, high + h * 0.42); s.addColorStop(0, '#1a0f0ae0'); s.addColorStop(0.35, '#1a0f0a60'); s.addColorStop(1, '#1a0f0a10'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.restore()
  }
  lid(low, false); lid(top, true)
  // The crease and the lashes belong to the upper lid.
  g.strokeStyle = '#120a08'; g.lineWidth = u * 9; g.beginPath(); g.moveTo(0, top[0]); g.quadraticCurveTo(w / 2, top[1], w, top[0]); g.stroke()
  g.fillStyle = '#120a08'; const m = Math.max(13, Math.round(w / (u * 46)))
  for (let i = 0; i < m; i++) { const t = (i + 0.5) / m; hair(g, t * w, at(top, t), Math.PI / 2 - (t - 0.5) * 1.5, u * (44 + hash(i * 9) * 26), u * 6, u * (t - 0.5) * 34) }
  g.globalAlpha = 1
}
function tick(now: number) {
  const dt = Math.min(50, now - last) * speed; last = now
  if (to < p) p = Math.max(0, p - dt / SHUT); else if (to > p) p = Math.min(1, p + dt / OPEN)
  if (p >= 1 && to === 1) { running = false; c.classList.remove('on'); g.clearRect(0, 0, c.width, c.height); return }
  draw()
  if (p <= 0 && waiting.length) { const w = waiting; waiting = []; for (const f of w) f() }
  requestAnimationFrame(tick)
}
/** Shuts the lids. It answers when nothing of the screen can be seen. */
export function shut(fast = 1) { return new Promise<void>((ok) => { waiting.push(ok); to = 0; speed = fast; if (!running) { size(); running = true; last = performance.now(); c.classList.add('on'); requestAnimationFrame(tick) } }) }
/** Opens them, unless somebody has just asked for them shut. */
export function reveal() { if (!waiting.length) to = 1 }
export const blinking = () => ({ on: running, p })
// The coat is painted while nobody is waiting for it, and again when the phone turns.
let later = 0
const soon = () => { clearTimeout(later); later = window.setTimeout(() => { if (!running) size() }, 400) }
soon(); addEventListener('resize', () => { if (running) size(); else soon() })
