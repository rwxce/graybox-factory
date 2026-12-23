// Who is who. The drawing of each head has no face; the numbers say where the face goes.
import type { HeadId } from '../types.ts'
import type { HeadSpec } from './face.ts'
import { addPaint } from '../art/sprites.ts'

const base: HeadSpec = { ex: 0.5, ey: 0.47, gap: 0.125, er: 0.062, tall: 1.05, mx: 0.5, my: 0.645, mw: 0.095, iris: '#5b3a1e', brow: '#3a2418', browW: 0.014, browY: 0.105, skin: '#d99a6c', lip: '#a8483c', teeth: 'full', lash: 0, bag: 0, blush: 'rgba(206,82,58,.75)', hx: 0.5, hy: 0.43, hr: 0.32, chin: 0.76, pace: 1, pitch: 300 }
const H = (o: Partial<HeadSpec>): HeadSpec => ({ ...base, ...o })
export const HEADS: Record<HeadId, HeadSpec> = {
  martina: H({ teeth: 'gap', lash: 2, pitch: 330, pace: 1.1, ex: 0.505, ey: 0.445, my: 0.64, mx: 0.504, hx: 0.504, hy: 0.42, hr: 0.29, chin: 0.735, er: 0.066, browW: 0.017, skin: '#e89154' }),
  marti: H({ teeth: 'gap', lash: 2, pitch: 210, pace: 0.9, ex: 0.505, ey: 0.445, my: 0.64, mx: 0.504, hx: 0.504, hy: 0.42, hr: 0.29, chin: 0.735, er: 0.066, browW: 0.017, skin: '#e89154' }),
  nil: H({ small: 0.88, neck: 0.078, ex: 0.504, mx: 0.504, hx: 0.504, ey: 0.462, my: 0.645, hy: 0.43, hr: 0.27, chin: 0.742, gap: 0.112, er: 0.058, iris: '#4a6b8a', brow: '#b98a4a', browW: 0.009, teeth: 'one', curl: 0.6, mw: 0.06, pitch: 420, pace: 0.75, skin: '#f3bd97' }),
  pol: H({ small: 0.95, ex: 0.5, mx: 0.5, hx: 0.5, ey: 0.45, my: 0.655, hy: 0.42, hr: 0.27, chin: 0.755, gap: 0.081, er: 0.046, curl: 0, iris: '#3f6b4a', brow: '#8c4a24', teeth: 'none', mw: 0.085, pitch: 390, pace: 0.9, skin: '#f0b48e' }),
  queralt: H({ small: 0.95, chin: 0.747, hr: 0.25, hy: 0.43, my: 0.655, ey: 0.462, gap: 0.093, er: 0.054, iris: '#2d1b12', brow: '#1d1512', browW: 0.017, teeth: 'full', mw: 0.08, pitch: 370, pace: 1.35, skin: '#b5673c' }),
  jan: H({ chin: 0.747, hr: 0.25, hy: 0.41, my: 0.645, ey: 0.43, gap: 0.097, er: 0.052, tall: 0.95, iris: '#6b5a2e', brow: '#5a4028', browW: 0.017, teeth: 'brace', curl: 0.5, mw: 0.095, pitch: 250, pace: 0.8, skin: '#dda06b' }),
  bruna: H({ plaits: [[[0.243, 0.604], [0.383, 0.625], [0.386, 0.708], [0.347, 0.859], [0.362, 0.883], [0.399, 1.005], [0.357, 1.038], [0.269, 1.033], [0.264, 0.979], [0.291, 0.896], [0.284, 0.854], [0.253, 0.729]], [[0.757, 0.604], [0.617, 0.625], [0.614, 0.708], [0.653, 0.859], [0.637, 0.883], [0.601, 1.005], [0.643, 1.038], [0.731, 1.033], [0.736, 0.979], [0.709, 0.896], [0.716, 0.854], [0.747, 0.729]]], browW: 0.013, chin: 0.7, hr: 0.28, hy: 0.38, my: 0.605, ey: 0.402, gap: 0.108, er: 0.06, iris: '#5a7a72', brow: '#c26a2c', teeth: 'big', mw: 0.09, pitch: 340, pace: 1.2, skin: '#f3b482' }),
  biel: H({ crook: 0.75, browW: 0.013, browY: 0.092, chin: 0.7, hr: 0.28, hy: 0.38, my: 0.605, ey: 0.41, gap: 0.108, er: 0.06, iris: '#5a7a72', brow: '#c26a2c', teeth: 'big', mw: 0.09, pitch: 325, pace: 1.2, skin: '#f3b482' }),
  aina: H({ plaits: [[[0.134, 0.599], [0.285, 0.589], [0.426, 0.693], [0.405, 0.776], [0.332, 0.807], [0.259, 0.839], [0.186, 0.922], [0.155, 1.036], [0.098, 1.036]], [[0.718, 0.599], [0.806, 0.589], [0.848, 0.911], [0.817, 1.016], [0.791, 0.911], [0.718, 0.839], [0.666, 0.797], [0.572, 0.745], [0.572, 0.693]]], chin: 0.7, hr: 0.29, hy: 0.38, my: 0.6, ey: 0.405, gap: 0.104, er: 0.06, tall: 1.15, iris: '#33251c', brow: '#1f1a1c', browW: 0.011, teeth: 'full', rest: 0.18, curl: 0, mw: 0.066, lash: 3, pitch: 310, pace: 1, skin: '#e9a468' }),
  remei: H({ cut: 0.72, chin: 0.726, hr: 0.31, hy: 0.41, my: 0.635, ey: 0.42, gap: 0.11, er: 0.046, iris: '#51708c', brow: '#b9b0a4', browW: 0.012, teeth: 'one', mw: 0.085, bag: 1, pitch: 190, pace: 0.7, skin: '#f0b780' }),
  page: H({ cut: 0.675, browY: 0.075, chin: 0.727, hr: 0.19, hy: 0.36, my: 0.615, ey: 0.36, gap: 0.092, er: 0.04, tall: 0.8, iris: '#3a2a1c', brow: '#2a1c16', browW: 0.014, teeth: 'full', mw: 0.062, bag: 1, pitch: 160, pace: 1.2, skin: '#f0b887' }),
  melcior: H({ plaits: [], browY: 0.06, chin: 0.745, hr: 0.19, hy: 0.45, my: 0.608, ey: 0.447, er: 0.036, gap: 0.066, iris: '#51708c', brow: '#efe8da', browW: 0.022, mw: 0.05, bag: 1, beard: true, pitch: 105, pace: 0.7, skin: '#eeb48c' }),
  gaspar: H({ plaits: [], browY: 0.062, chin: 0.69, hr: 0.17, hy: 0.42, my: 0.577, ey: 0.42, er: 0.037, gap: 0.066, iris: '#4f6b3a', brow: '#4a2c1c', browW: 0.02, mw: 0.055, bag: 1, beard: true, pitch: 130, pace: 0.9, skin: '#e8ad7e' }),
  baltasar: H({ plaits: [], browY: 0.062, chin: 0.715, hr: 0.17, hy: 0.44, my: 0.592, ey: 0.443, er: 0.037, gap: 0.068, iris: '#24150e', brow: '#1a1210', browW: 0.018, mw: 0.055, bag: 1, beard: true, pitch: 118, pace: 0.8, skin: '#93592f' }),
  dad: H({ cut: 0.7, browY: 0.08, chin: 0.715, hr: 0.29, hy: 0.34, my: 0.605, ey: 0.345, er: 0.04, gap: 0.112, iris: '#4a3624', brow: '#3a2a20', browW: 0.02, mw: 0.08, bag: 1, pitch: 120, skin: '#eeb084' }),
  mum: H({ cut: 0.79, browY: 0.09, chin: 0.688, hr: 0.25, hy: 0.37, my: 0.58, ey: 0.39, er: 0.048, gap: 0.1, iris: '#4a3624', brow: '#3a2418', mw: 0.075, lash: 3, bag: 1, pitch: 220, skin: '#f2b88a' }),
  nassos: H({ cut: 0.665, browY: 0.062, chin: 0.695, hr: 0.24, hy: 0.33, ey: 0.305, er: 0.036, gap: 0.108, iris: '#4a3624', brow: '#8b857c', browW: 0.022, mw: 0.045, my: 0.668, bag: 1, pitch: 100, skin: '#f0b694' }),
  fumera: H({ er: 0.05, gap: 0.11, iris: '#8a5a1e', brow: '#0f0d12', browW: 0.02, mw: 0.1, bag: 2, pitch: 90, skin: '#3a3440' }),
}

// Grey-box heads: hair and neck in flat paint, until the drawings arrive in assets/heads/<id>.webp.
const HAIR: Record<HeadId, [string, string]> = { martina: ['#4a2d1d', 'buns'], marti: ['#4a2d1d', 'cap'], nil: ['#d8b068', 'tuft'], pol: ['#a8552a', 'curl'], queralt: ['#1f1614', 'puffs'], jan: ['#6b4a2c', 'wave'], bruna: ['#c8702e', 'braids'], biel: ['#c8702e', 'bowl'], aina: ['#241c1e', 'long'], remei: ['#d9d3cc', 'bun'], page: ['#2a1c16', 'hat'], melcior: ['#efe8da', 'crown'], gaspar: ['#8a4a22', 'crown'], baltasar: ['#1a1210', 'crown'], dad: ['#3a2a20', 'short'], mum: ['#4a2d1d', 'long'], nassos: ['#8b857c', 'hat'], fumera: ['#1d1a22', 'tuft'] }
const drawings = import.meta.glob('../assets/heads/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const ready = new Map<HeadId, Promise<HTMLCanvasElement | HTMLImageElement>>()
export const HEAD_PX = 1024 // fixed: size of every head drawing
export function head(id: HeadId): Promise<HTMLCanvasElement | HTMLImageElement> {
  const was = ready.get(id); if (was) return was
  if (id === 'marti') { const p = head('martina').then(capped); ready.set(id, p); return p }
  const url = drawings[`../assets/heads/${id}.webp`]
  const p = url ? new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url }) : Promise.resolve(grey(id))
  ready.set(id, p); return p
}
/** "Martí" is Martina with her father's cap on. The buns do not fit under it, and nobody mentions it. */
function capped(d: CanvasImageSource) {
  const c = document.createElement('canvas'); c.width = c.height = HEAD_PX; const g = c.getContext('2d')!; g.drawImage(d, 0, 0, HEAD_PX, HEAD_PX)
  const k = document.createElement('canvas'); k.width = k.height = HEAD_PX; const q = k.getContext('2d')!; q.scale(HEAD_PX / 100, HEAD_PX / 100); const w = (path: string, fill: string) => { q.fillStyle = fill; q.fill(new Path2D(path)) }
  w('M22 27Q24 5 51 5Q79 5 80 27Q66 20 51 21Q36 20 22 27Z', '#56604a'); w('M52 5Q79 5 80 27Q70 22 62 21Q66 12 52 5Z', '#414a39'); w('M27 22Q34 8 48 7Q36 13 33 23Z', '#73805f')
  w('M20 28Q34 18 51 18.5Q70 18 82 28Q78 33 70 30Q52 24 32 30Q23 33 20 28Z', '#3b4334'); w('M24 27.5Q38 20 51 20.5Q64 20 77 27Q60 22 51 22.4Q38 22 24 27.5Z', '#66705a'); w('M48 4.4a3 1.8 0 1 1 6 0a3 1.8 0 1 1 -6 0', '#3b4334')
  q.strokeStyle = 'rgba(30,34,24,.45)'; q.lineWidth = 0.4; for (const s of ['M51 6V20', 'M40 8Q36 14 36 21', 'M62 8Q67 14 67 21']) q.stroke(new Path2D(s))
  q.setTransform(1, 0, 0, 1, 0, 0); addPaint(q, HEAD_PX, HEAD_PX, 0.7); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(k, 0, 0); return c
}
function grey(id: HeadId) {
  const c = document.createElement('canvas'); c.width = c.height = HEAD_PX; const g = c.getContext('2d')!, h = HEADS[id], [hair, cut] = HAIR[id], s = HEAD_PX
  const oval = (x: number, y: number, rx: number, ry: number, f: string) => { g.fillStyle = f; g.beginPath(); g.ellipse(x * s, y * s, rx * s, ry * s, 0, 0, 7); g.fill() }
  if (cut === 'buns' || cut === 'puffs') for (const d of [-1, 1]) oval(0.5 + d * 0.26, 0.16, 0.11, 0.11, hair)
  if (cut === 'long' || cut === 'braids') { oval(0.5, 0.52, 0.35, 0.36, hair) }
  if (cut === 'bun') oval(0.5, 0.1, 0.1, 0.09, hair)
  oval(0.5, 0.42, 0.33, 0.33, hair); g.fillStyle = h.skin; g.fillRect(0.43 * s, 0.7 * s, 0.14 * s, 0.2 * s)
  g.fillStyle = '#8b8790'; g.beginPath(); g.moveTo(0.12 * s, s); g.quadraticCurveTo(0.16 * s, 0.84 * s, 0.4 * s, 0.82 * s); g.lineTo(0.6 * s, 0.82 * s); g.quadraticCurveTo(0.84 * s, 0.84 * s, 0.88 * s, s); g.fill()
  for (const d of [-1, 1]) oval(0.5 + d * 0.3, 0.5, 0.05, 0.065, h.skin)
  oval(0.5, 0.5, 0.29, 0.27, h.skin); if (cut !== 'crown' && cut !== 'hat') { g.fillStyle = hair; g.beginPath(); g.ellipse(0.5 * s, 0.32 * s, 0.29 * s, 0.13 * s, 0, Math.PI, 0); g.quadraticCurveTo(0.6 * s, 0.24 * s, 0.21 * s, 0.32 * s); g.fill() }
  if (h.beard) { oval(0.5, 0.68, 0.22, 0.16, hair); oval(0.5, 0.645, 0.08, 0.03, h.skin) }
  if (cut === 'crown') { g.fillStyle = '#e2a93b'; g.fillRect(0.24 * s, 0.17 * s, 0.52 * s, 0.09 * s) } if (cut === 'hat') { g.fillStyle = '#4a6fa5'; g.fillRect(0.2 * s, 0.12 * s, 0.6 * s, 0.14 * s) }
  g.strokeStyle = 'rgba(80,40,30,.5)'; g.lineWidth = 8; g.beginPath(); g.moveTo(0.485 * s, 0.56 * s); g.quadraticCurveTo(0.5 * s, 0.59 * s, 0.525 * s, 0.565 * s); g.stroke()
  return c
}

/** The head without neck and shoulders, so it can turn on its own. */
export function skullOf(drawing: CanvasImageSource, spec: HeadSpec, hair = false): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = HEAD_PX; const q = c.getContext('2d')!, s = HEAD_PX
  q.drawImage(drawing, 0, 0, s, s); q.globalCompositeOperation = 'destination-in'; q.fillStyle = '#000'; q.beginPath(); if (spec.plaits && !hair) q.rect(0, 0, s, (spec.chin + 0.02) * s); else { q.rect(0, 0, s, spec.hy * s); q.ellipse(spec.hx * s, spec.hy * s, Math.max(spec.hr * 1.5, 0.46) * s, (spec.chin - spec.hy + 0.015) * s, 0, 0, Math.PI) } q.fill()
  // Hair that hangs over the jumper goes with the small head; at the hearth it stays on the body.
  if (hair) for (const p of spec.plaits ?? []) { const w = document.createElement('canvas'); w.width = w.height = s; const o = w.getContext('2d')!; o.beginPath(); for (const [x, y] of p) o.lineTo(x * s, y * s); o.clip(); o.drawImage(drawing, 0, 0, s, s); q.globalCompositeOperation = 'destination-over'; q.drawImage(w, 0, 0) }
  return c
}
