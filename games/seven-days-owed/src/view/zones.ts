// Areas on the ground: ember warnings that fill up until the blow, the hero's zones in the colour of their magic, and blade smears.
import { TAU, turn, type Zone } from '../sim/core.ts'
import { C, H, RAMP, W, bayer, element, hash, hex, keep, paint, type Ctx, type RampName, type RGB } from './pal.ts'

type Shape = Pick<Zone, 'shape' | 'r' | 'aim' | 'arc' | 'width'>
type Pic = { pic: HTMLCanvasElement; ox: number; oy: number }
const boxes = new Map<string, [number, number, number, number]>()

function bounds(z: Shape): [number, number, number, number] {
  if (z.shape === 'circle' || z.shape === 'ring') { const r = Math.ceil(z.r) + 3; return [-r, -r, r, r] }
  const xs = [0], ys = [0], add = (a: number, r: number, side = 0) => { xs.push(Math.cos(a) * r - Math.sin(a) * side); ys.push(Math.sin(a) * r + Math.cos(a) * side) }
  if (z.shape === 'line') for (const s of [-z.width / 2, z.width / 2]) { add(z.aim, 0, s); add(z.aim, z.r, s) }
  else for (let i = 0; i <= 24; i++) add(z.aim - z.arc / 2 + (z.arc * i) / 24, z.r)
  return [Math.floor(Math.min(...xs)) - 3, Math.floor(Math.min(...ys)) - 3, Math.ceil(Math.max(...xs)) + 3, Math.ceil(Math.max(...ys)) + 3]
}
// Depth inside the shape in pixels (negative outside) and how far along its blow travels, 0..1.
function measure(z: Shape, x: number, y: number): [number, number, number] {
  const d = Math.hypot(x, y)
  if (z.shape === 'circle') return [z.r - d, d / z.r, d > 1 ? Math.atan2(y, x) : 0]
  if (z.shape === 'ring') return [Math.min(z.r - d, d - (z.r - z.width)), (d - z.r + z.width) / z.width, 0]
  if (z.shape === 'cone') { const a = turn(z.aim, Math.atan2(y, x)), e = z.arc / 2 - Math.abs(a); return [Math.min(z.r - d, z.arc >= TAU - 0.01 ? 99 : e > 1.57 ? d : d * Math.sin(e)), d / z.r, a] }
  const ca = Math.cos(z.aim), sa = Math.sin(z.aim), along = x * ca + y * sa, across = y * ca - x * sa
  return [Math.min(along, z.r - along, z.width / 2 - Math.abs(across)), along / z.r, across]
}
type Style = 'warn' | 'flash' | 'fade' | 'pool' | 'edge' | 'calm'
const night = hex(C.night)
function picture(z: Shape, style: Style, step: number, of: number, ramp: RampName): Pic {
  const slots = z.r > 60 ? 240 : 64, aim = z.shape === 'circle' || z.shape === 'ring' ? 0 : (Math.round((z.aim / TAU) * slots) / slots) * TAU
  const q: Shape = { shape: z.shape, r: Math.max(2, Math.round(z.r)), aim, arc: Math.round(z.arc * 20) / 20, width: Math.round(z.width) }
  const id = `${q.shape}${q.r}|${aim.toFixed(3)}|${q.arc}|${q.width}`, key = `z${id}|${style}|${step}|${ramp}`
  let b = boxes.get(id); if (!b) { if (boxes.size > 2000) boxes.clear(); b = bounds(q); boxes.set(id, b) }
  const [x0, y0, x1, y1] = b, k = RAMP[ramp].map(hex) as RGB[], cracks = q.shape === 'circle' && q.r >= 26, spokes = Math.round(q.r / 5)
  return {
    ox: x0, oy: y0, pic: keep(key, () => paint(x1 - x0, y1 - y0, (put) => {
      const grown = step / of
      const sa = Math.sin(aim), ca = Math.cos(aim), thin = q.shape === 'line' && Math.abs(sa) > 0.05, half = q.width / 2 + 3, far = (q.r + 2) ** 2, hole = q.shape === 'ring' ? Math.max(0, q.r - q.width - 2) ** 2 : 0
      for (let y = y0; y < y1; y++) for (let x = thin ? Math.max(x0, Math.floor(Math.min((y * ca - half) / sa, (y * ca + half) / sa)) - 1) : x0, end = thin ? Math.min(x1, Math.ceil(Math.max((y * ca - half) / sa, (y * ca + half) / sa)) + 1) : x1; x < end; x++) {
        const dd = x * x + y * y; if (q.shape !== 'line' && (dd > far || dd < hole)) continue
        const [depth, p, a] = measure(q, x + 0.5, y + 0.5); if (depth < -1.4) continue
        const X = x - x0, Y = y - y0, m = bayer(x, y)
        if (depth < 0) { if (style !== 'fade') put(X, Y, night, style === 'calm' ? 70 : 170); continue }
        if (style === 'edge') { if (depth < 1.4) put(X, Y, k[1]); continue }
        if (style === 'flash') { put(X, Y, depth < 2 ? k[0] : m < 0.3 ? k[1] : m < 0.8 ? k[0] : k[2], depth < 2 ? 255 : 225); continue }
        if (style === 'fade') { if (m < 0.62 - grown * 0.6 + (depth < 2 ? 0.25 : 0)) put(X, Y, k[grown > 0.5 ? 3 : 2], 230); continue }
        if (depth < 1.6) { if (style !== 'calm') put(X, Y, k[style === 'pool' && (x + y + step * 2) % 8 < 3 ? 2 : 1]); else if ((x + y + step * 2) % 8 < 5) put(X, Y, k[2]); continue }
        if (style === 'pool') { const n = Math.sin(x * 0.31 + step * 1.6) + Math.sin(y * 0.37 - step * 1.6 + x * 0.1); if (m < 0.42 + n * 0.16) put(X, Y, k[n > 1.1 ? 1 : 2], 235); else put(X, Y, k[4], 130); continue }
        if (style === 'calm') { if (m < 0.16) put(X, Y, k[2], 200); else if (depth < 5 && m < 0.5) put(X, Y, k[3], 200); continue }
        const front = Math.abs(p - grown) * (q.shape === 'ring' ? q.width : q.r) < 1.3 && step > 0
        let crack = false
        if (cracks && p < grown && p > 0.16) { // the ground splits from the middle outwards
          const s = ((a + Math.PI) / TAU) * spokes, i = Math.floor(s), bend = 0.5 + (hash(i, Math.floor(p * 5)) - 0.5) * 0.5
          crack = Math.abs(s - i - bend) * (TAU / spokes) * p * q.r < 0.8 && hash(i, 77) > p - 0.45
        }
        if (front || crack) put(X, Y, k[front ? 0 : 1])
        else if (p < grown) put(X, Y, m < 0.55 ? k[2] : k[3], m < 0.55 ? 225 : 150)
        else if (m < 0.2) put(X, Y, k[2], 215); else put(X, Y, k[4], 90)
      }
    })),
  }
}
function stamp(c: Ctx, z: Zone, camX: number, camY: number, style: Style, step: number, of: number, ramp: RampName) {
  const x = Math.round(z.x) - camX, y = Math.round(z.y) - camY; if (x + z.r < -20 || y + z.r < -20 || x - z.r > W + 20 || y - z.r > H + 20) return
  const p = picture(z, style, step, of, ramp); c.drawImage(p.pic, x + p.ox, y + p.oy)
}

// A ring wider than the screen (the stag's night): only its inner edge matters, the rest is a pattern to the picture's borders.
function flood(c: Ctx, z: Zone, camX: number, camY: number, time: number) {
  const inner = Math.round(z.r - z.width), k = z.warn > 0 ? z.t / z.warn : 1, on = k >= 1, phase = Math.floor(time * 6) % 4, ox = Math.round(z.x) - camX, oy = Math.round(z.y) - camY
  const level = on ? 7 : 1 + Math.floor(k * 4)
  const tile = keep(`flood${level}|${on ? phase : 0}`, () => paint(16, 16, (put) => { const q = RAMP.ember.map(hex); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const m = bayer(x + (on ? phase : 0), y); if (m < level / 16) put(x, y, q[on && m < 0.1 ? 1 : 2], 235); else put(x, y, on ? [28, 10, 30] : q[4], on ? 170 : 90) } }))
  c.fillStyle = c.createPattern(tile, 'repeat')!; const px = ((ox % 16) + 16) % 16, py = ((oy % 16) + 16) % 16
  c.translate(px, py)
  for (let y = 0; y < H; y++) {
    const d = inner * inner - (y - oy) ** 2; if (d <= 0) { c.fillRect(-px, y - py, W, 1); continue }
    const half = Math.round(Math.sqrt(d)); if (ox - half > 0) c.fillRect(-px, y - py, ox - half, 1); if (ox + half < W) c.fillRect(ox + half - px, y - py, W - ox - half, 1)
  }
  c.translate(-px, -py)
  stamp(c, { ...z, shape: 'circle', r: inner + 1 }, camX, camY, 'edge', 0, 1, 'ember')
}

export function drawZone(c: Ctx, z: Zone, camX: number, camY: number, time: number) {
  const foe = z.team === 'foe', el = element(z.kind)
  if (foe && z.shape === 'ring' && z.r > 220) return flood(c, z, camX, camY, time)
  if (z.t < z.warn) { const of = z.r > 110 || z.shape === 'line' ? 7 : 10; stamp(c, z, camX, camY, 'warn', Math.floor((z.t / z.warn) * of), of, foe ? 'ember' : el === 'teal' ? 'teal' : el); return }
  const since = z.t - z.warn, lasts = z.live > 0.3
  if (foe && since < 0.09) stamp(c, z, camX, camY, 'flash', 0, 1, 'ember')
  else if (lasts) stamp(c, z, camX, camY, foe ? 'pool' : 'calm', Math.floor(time * 7) % 4, 4, foe ? 'ember' : el)
}
// Drawn again over the bodies, faint: a crowd never hides where the blow lands.
export function drawEdge(c: Ctx, z: Zone, camX: number, camY: number) { if (z.team === 'foe' && z.r <= 220 && (z.t < z.warn || z.live > 0.3)) stamp(c, z, camX, camY, 'edge', 0, 1, 'ember') }

// What a blow leaves behind for a moment.
export type Smear = { z: Zone; t: number; dur: number; dir: number; ramp: RampName }
export function drawSmear(c: Ctx, s: Smear, camX: number, camY: number) {
  const { z } = s, k = Math.min(0.999, s.t / s.dur)
  if (z.team === 'foe') { stamp(c, z, camX, camY, 'fade', Math.floor(k * 4), 4, 'ember'); return }
  const f = Math.floor(k * 5), x = Math.round(z.x) - camX, y = Math.round(z.y) - camY - (z.shape === 'cone' || z.shape === 'line' ? 12 : 0), r = Math.max(4, Math.round(z.r))
  if (x < -r || y < -r || x > W + r || y > H + r) return
  const ramp = RAMP[s.ramp], n = 48, a = (Math.round((z.aim / TAU) * n) / n) * TAU, arc = Math.round(z.arc * 10) / 10
  if (z.shape === 'line') {
    const w = Math.max(2, Math.round((z.width / 2) * (1 - k)))
    const pic = keep(`pierce${r}|${a}|${w}|${s.ramp}|${f}`, () => paint(r * 2 + 4, r * 2 + 4, (put) => {
      const kk = ramp.map(hex); for (let py = -r; py < r; py++) for (let px = -r; px < r; px++) {
        const al = px * Math.cos(a) + py * Math.sin(a), ac = Math.abs(py * Math.cos(a) - px * Math.sin(a)), p = al / r; if (al < 0 || p > 1) continue
        const half = w * Math.min(1, p * 4) * Math.min(1, (1 - p) * 3); if (ac < half && p > k * 0.8 - bayer(px, py) * 0.2) put(px + r, py + r, kk[ac < half * 0.4 ? 0 : ac < half * 0.75 ? 1 : 2])
      }
    }))
    c.drawImage(pic, x - r, y - r); return
  }
  const whole = z.shape !== 'cone'
  const pic = keep(`smear${r}|${whole ? 0 : a}|${whole ? 0 : arc}|${s.dir}|${s.ramp}|${f}`, () => paint(r * 2 + 4, r * 2 + 4, (put) => {
    const kk = ramp.map(hex), half = arc / 2
    for (let py = -r; py <= r; py++) for (let px = -r; px <= r; px++) {
      const d = Math.hypot(px, py) / r; if (d > 1 || d < 0.3) continue
      if (whole) { const at = 0.45 + f * 0.13, e = Math.abs(d - at); if (e < 0.1 - f * 0.014 && bayer(px, py) > f * 0.17) put(px + r, py + r, kk[e < 0.03 ? 0 : e < 0.06 ? 1 : 2]); continue }
      const t = (turn(a, Math.atan2(py, px)) * s.dir + half) / arc; if (t < 0 || t > 1) continue // 0 where the blade starts, 1 where it ends
      const head = 0.55 + f * 0.16, tail = f * 0.24 - 0.1; if (t > head || t < tail) continue
      const thick = 0.5 * Math.pow((t - tail) / (head - tail), 0.7) * (1 - f * 0.12), in1 = 1 - d
      if (in1 > thick || bayer(px, py) < f * 0.16 - (in1 < 0.08 ? 0.3 : 0)) continue
      put(px + r, py + r, kk[in1 < thick * 0.28 ? 0 : in1 < thick * 0.62 ? 1 : bayer(px, py) < 0.5 ? 2 : 3], in1 < thick * 0.62 ? 255 : 190)
    }
  }))
  c.drawImage(pic, x - r, y - r)
}
