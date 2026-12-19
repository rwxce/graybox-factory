// A felt-tip pen for canvas: every line wobbles a little, and the wobble "boils" a few times a second,
// so the drawings look hand-made and alive. Everything else draws through these few calls.
import { tune } from './tuning.ts'

export const INK = '#2a2238'
export const PAPER = '#f3ead6'
export const LILAC = '#9d86d6'
export const DEEP = '#4b3b78'
export const LIGHT = '#ffd95a'
export const MINT = '#7fdc8a'
export const GOLD = '#f2b632'
export const BLUSH = '#ff7a8a'

let boil = 0
export function setBoil(time: number) { boil = Math.floor(time * 6) % 3 }

// a small deterministic noise in [-1, 1]
export function hash(a: number, b = 0, c = 0) {
  const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
  return (x - Math.floor(x)) * 2 - 1
}

type P = [number, number]

// A wobbly path through points. amp is in pixels.
export function path(ctx: CanvasRenderingContext2D, pts: P[], closed = false, seed = 0, amp = 1.2) {
  const a = amp * tune.wobble
  const n = pts.length
  ctx.beginPath()
  const segs = closed ? n : n - 1
  for (let i = 0; i <= segs; i++) {
    const [x, y] = pts[i % n]
    const jx = hash(seed, i, boil) * a, jy = hash(seed + 9, i, boil) * a
    if (i === 0) ctx.moveTo(x + jx, y + jy)
    else {
      const [px, py] = pts[(i - 1) % n]
      const mx = (px + x) / 2 + hash(seed + 3, i, boil) * a * 1.4, my = (py + y) / 2 + hash(seed + 5, i, boil) * a * 1.4
      ctx.quadraticCurveTo(mx, my, x + jx, y + jy)
    }
  }
  if (closed) ctx.closePath()
}

export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed = 0, amp = 1.2) {
  path(ctx, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true, seed, amp)
}

export function blob(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, seed = 0, amp = 1.2, n = 14) {
  const pts: P[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry])
  }
  smooth(ctx, pts, seed, amp)
}

// closed smooth curve through points (for round shapes)
export function smooth(ctx: CanvasRenderingContext2D, pts: P[], seed = 0, amp = 1.2) {
  const a = amp * tune.wobble
  const q = pts.map(([x, y], i) => [x + hash(seed, i, boil) * a, y + hash(seed + 7, i, boil) * a] as P)
  const n = q.length
  ctx.beginPath()
  const mid = (i: number) => [(q[i % n][0] + q[(i + 1) % n][0]) / 2, (q[i % n][1] + q[(i + 1) % n][1]) / 2]
  const [sx, sy] = mid(n - 1)
  ctx.moveTo(sx, sy)
  for (let i = 0; i < n; i++) { const [mx, my] = mid(i); ctx.quadraticCurveTo(q[i][0], q[i][1], mx, my) }
  ctx.closePath()
}

export function ink(ctx: CanvasRenderingContext2D, fill: string | null, width: number, stroke = INK) {
  if (fill) { ctx.fillStyle = fill; ctx.fill() }
  if (width > 0) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke() }
}

export function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, width: number, seed = 0, color = INK, amp = 1) {
  path(ctx, [[x1, y1], [x2, y2]], false, seed, amp)
  ink(ctx, null, width, color)
}

// a paper grain to lay over everything, made once
let grain: HTMLCanvasElement | null = null
export function paperGrain(): HTMLCanvasElement {
  if (grain) return grain
  grain = document.createElement('canvas')
  grain.width = grain.height = 256
  const g = grain.getContext('2d')!
  const img = g.createImageData(256, 256)
  for (let i = 0; i < 256 * 256; i++) {
    const v = 128 + (hash(i % 256, Math.floor(i / 256)) * 0.5 + hash(i * 0.37) * 0.5) * 40
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = 22
  }
  g.putImageData(img, 0, 0)
  return grain
}

export const ease = {
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  in: (t: number) => t * t * t,
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: (t: number) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2) },
}
export const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
