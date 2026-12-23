// What flies: soot into an eye, coal dust, the ribbons of a present, sparks from the fire. One canvas over everything, asleep when nothing moves.
import { on } from '../events.ts'
import { settings } from '../settings.ts'
interface Bit { x: number; y: number; vx: number; vy: number; g: number; r: number; c: string; life: number; age: number; spin: number; kind: 'soot' | 'bit' | 'spark' }
const bits: Bit[] = [], MOST = 260 // fixed: enough to read, cheap on a phone
let canvas: HTMLCanvasElement, g: CanvasRenderingContext2D, clean = true, ember = 0
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const at = (q: string) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } : null }
function burst(n: number, x: number, y: number, o: Partial<Bit> & { speed?: number; colours?: readonly string[]; up?: number }) { if (settings.reduced) n = Math.ceil(n / 4); for (let i = 0; i < n && bits.length < MOST; i++) { const a = rnd(0, Math.PI * 2), v = rnd(0.2, 1) * (o.speed ?? 160); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up ?? 0), g: o.g ?? 500, r: rnd(0.5, 1) * (o.r ?? 5), c: o.colours ? o.colours[i % o.colours.length] : o.c ?? '#141118', life: rnd(0.6, 1) * (o.life ?? 0.9), age: 0, spin: rnd(-9, 9), kind: o.kind ?? 'soot' }) } }
export function initFx(c: HTMLCanvasElement) {
  canvas = c; g = c.getContext('2d')!
  on((e, d) => {
    if (e === 'shut') { const eye = at('.eyeball.hit'); if (eye) for (let i = 0; i < 26; i++) bits.push({ x: eye.x + rnd(-16, 16), y: eye.y - rnd(60, 150), vx: 0, vy: rnd(90, 200), g: 700, r: rnd(4, 11), c: i % 3 ? '#0f0d12' : '#5d525c', life: 0.75, age: -i * 0.006, spin: 0, kind: 'soot' }) }
    if (e === 'coal') setTimeout(() => { const p = at('#kidbox'); if (p) burst(46, p.x, p.y + p.h * 0.28, { speed: 330, up: 160, r: 7, colours: ['#1d1a22', '#4a414c', '#8b8096'] }) }, 470)
    if (e === 'present') setTimeout(() => { const p = at('#kidbox'); if (p) burst(54, p.x, p.y + p.h * 0.2, { speed: 380, up: 220, r: 7, g: 420, life: 1.5, kind: 'bit', colours: ['#e2a93b', '#5b8a72', '#f4e6c8', '#4a6fa5', '#96505c'] }) }, 470)
    if (e === 'breaks') { const f = at('#finger'); if (f) burst(22, f.x - f.w * 0.4, f.y - f.h * 0.4, { speed: 300, up: 40, r: 5, g: 260, life: 0.7, kind: 'spark', colours: ['#ff9a5c', '#ffd27a'] }) }
    if (e === 'wash') { const w = at('.eyeball.washed'); if (w) burst(18, w.x, w.y, { speed: 170, r: 4, g: 300, colours: ['#a9d0dc', '#f4e6c8'], kind: 'spark' }) }
    if (e === 'seal') { const w = at('.paper .stamp'); if (w && d !== 'wax') burst(36, w.x, w.y, { speed: 300, up: 120, r: 6, life: 1.3, kind: 'bit', colours: ['#e2a93b', '#f4e6c8', '#5b8a72'] }) }
    if (e === 'bucket' && !settings.reduced) for (let i = 0; i < 120; i++) bits.push({ x: rnd(0, innerWidth), y: rnd(-innerHeight * 0.6, -10), vx: rnd(-20, 20), vy: rnd(500, 1100), g: 900, r: rnd(4, 13), c: i % 3 ? '#8fb9cc' : '#d8ecf2', life: 1.6, age: 0, spin: 0, kind: 'soot' })
  })
}
export const sizeFx = () => { canvas.width = innerWidth; canvas.height = innerHeight }
export function drawFx(dt: number) {
  // The fire under the child: a spark now and then.
  if (!settings.reduced && (ember -= dt) < 0) { ember = rnd(0.25, 0.9); const p = at('#kidbox'); if (p) bits.push({ x: p.x + rnd(-p.w / 2, p.w / 2), y: p.y + p.h / 2, vx: rnd(-14, 14), vy: rnd(-70, -30), g: -12, r: rnd(1.4, 3), c: '#e8a24a', life: rnd(1.6, 3.2), age: 0, spin: 0, kind: 'spark' }) }
  if (!bits.length) { if (!clean) { g.clearRect(0, 0, canvas.width, canvas.height); clean = true } return }
  clean = false; g.clearRect(0, 0, canvas.width, canvas.height)
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i]; b.age += dt; if (b.age < 0) continue; if (b.age > b.life) { bits.splice(i, 1); continue }
    b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; const k = 1 - b.age / b.life; g.globalAlpha = Math.min(1, k * 2.2); g.fillStyle = b.c
    if (b.kind === 'bit') { g.save(); g.translate(b.x, b.y); g.rotate(b.spin * b.age); g.scale(1, Math.cos(b.age * 9 + b.spin)); g.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2); g.restore() }
    else { g.beginPath(); g.ellipse(b.x, b.y, b.r * (b.kind === 'spark' ? k : 1), b.r * (b.kind === 'spark' ? k : 1.15), 0, 0, 7); g.fill() }
  }
  g.globalAlpha = 1
}
