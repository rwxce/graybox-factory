// Everything drawn between rooms, never a cut to black: the night sky, the title, the floor plan that draws
// itself in pencil, the duct the monster squeezes through, the camera sliding through the doll's-house wall,
// and the front panel that closes and opens again when the monster is seen.
import { INK, PAPER, LILAC, DEEP, LIGHT, GOLD, path, rect, ink, line, blob, hash, ease, clamp01, paperGrain, smooth } from './pen.ts'
import { drawMonster } from './chars.ts'
import { copy } from './strings.ts'
import type { Sim } from './sim.ts'
import type { Cam } from './draw.ts'
import { FLOOR_H } from './levels.ts'

const HAND = '"Patrick Hand", "Comic Sans MS", cursive'
const TITLE = 'Chewy, "Patrick Hand", cursive'

export function backdrop(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#1d1530'); g.addColorStop(1, '#3a2a5a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 70; i++) {
    const x = ((hash(i, 1) + 1) / 2) * w, y = ((hash(i, 2) + 1) / 2) * h * 0.9
    const tw = 0.5 + 0.5 * Math.sin(time * (1 + (i % 5) * 0.3) + i)
    ctx.fillStyle = `rgba(255, 244, 210, ${0.25 + tw * 0.5})`
    const r = 0.8 + (i % 3) * 0.5
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  // the moon
  if (h > w * 1.3) return // a tall phone has the map of the building where the moon would be
  ctx.save(); ctx.globalAlpha = 0.9
  blob(ctx, w * 0.88, h * 0.12, 26, 26, 3, 1); ink(ctx, '#fff4cf', 3, '#2a2238')
  blob(ctx, w * 0.88 + 8, h * 0.12 - 5, 5, 4, 4, 0.5); ink(ctx, '#efe0b0', 0)
  ctx.restore()
}

export function grain(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save()
  ctx.fillStyle = ctx.createPattern(paperGrain(), 'repeat')!
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

// ---------- title: the museum from outside, and the monster peeking round a column ----------
export function title(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
  const wide = w > h * 1.1
  const cx = wide ? w * 0.7 : w * 0.5, base = h * 0.92
  const bw = Math.min(wide ? w * 0.5 : w * 0.95, h * 1.1), bh = bw * 0.62
  ctx.save()
  if (!wide) ctx.globalAlpha = 0.35
  // ground
  path(ctx, [[0, base], [w, base], [w, h], [0, h]], true, 1, 2); ink(ctx, '#2b2140', 0)
  // steps
  for (let k = 0; k < 3; k++) { rect(ctx, cx - bw * (0.5 - k * 0.02) - 10, base - (k + 1) * bh * 0.04, bw * (1 - k * 0.04) + 20, bh * 0.04, 10 + k); ink(ctx, '#cfc3dc', 3) }
  const top = base - bh * 0.12
  // walls and columns
  rect(ctx, cx - bw * 0.46, top - bh * 0.62, bw * 0.92, bh * 0.62, 20); ink(ctx, '#e7dcc6', 3)
  const cols = 6
  for (let k = 0; k < cols; k++) {
    const x = cx - bw * 0.42 + (k * bw * 0.84) / (cols - 1)
    rect(ctx, x - bw * 0.025, top - bh * 0.6, bw * 0.05, bh * 0.6, 30 + k); ink(ctx, '#f4ecdc', 3)
    for (let f = 1; f < 3; f++) line(ctx, x - bw * 0.025 + f * bw * 0.0167, top - bh * 0.58, x - bw * 0.025 + f * bw * 0.0167, top - bh * 0.02, 1.5, 40 + k * 3 + f, '#b9ad98')
  }
  // windows glow between the columns
  for (let k = 0; k < cols - 1; k++) {
    const x = cx - bw * 0.42 + ((k + 0.5) * bw * 0.84) / (cols - 1)
    const lit = k === 1 || k === 3
    rect(ctx, x - bw * 0.03, top - bh * 0.45, bw * 0.06, bh * 0.25, 50 + k); ink(ctx, lit ? LIGHT : DEEP, 3)
    if (lit) { ctx.globalAlpha *= 0.3; path(ctx, [[x - bw * 0.03, top], [x + bw * 0.03, top], [x + bw * 0.08, base], [x - bw * 0.08, base]], true, 55 + k, 1); ink(ctx, LIGHT, 0); ctx.globalAlpha = wide ? 1 : 0.35 }
  }
  // pediment
  path(ctx, [[cx - bw * 0.52, top - bh * 0.62], [cx, top - bh * 1.0], [cx + bw * 0.52, top - bh * 0.62]], true, 60, 2); ink(ctx, '#f4ecdc', 3)
  blob(ctx, cx, top - bh * 0.76, bh * 0.07, bh * 0.07, 61, 1); ink(ctx, GOLD, 3)
  blob(ctx, cx, top - bh * 0.76, bh * 0.025, bh * 0.035, 62, 0.5); ink(ctx, INK, 0)
  // a guard's torch sweeping in a window
  const sweep = Math.sin(time * 0.8)
  ctx.globalAlpha = (wide ? 1 : 0.35) * 0.5
  const wx = cx - bw * 0.42 + (3.5 * bw * 0.84) / (cols - 1)
  path(ctx, [[wx, top - bh * 0.33], [wx + sweep * bw * 0.05 + bw * 0.03, top - bh * 0.42], [wx + sweep * bw * 0.05 + bw * 0.03, top - bh * 0.24]], true, 63, 1); ink(ctx, '#fff8c8', 0)
  ctx.globalAlpha = wide ? 1 : 0.35
  // the monster peeks out from behind the first column
  const peek = 0.5 + 0.5 * Math.sin(time * 1.1)
  const mx = cx - bw * 0.42 - bw * 0.03 - peek * bw * 0.035
  drawMonster(ctx, mx, base - bh * 0.12, bh * 0.26, { dir: -1, walk: NaN, dark: true, look: -0.3 }, time)
  ctx.restore()
}

// ---------- the floor plan, drawn in pencil ----------
// The museum seen from above: four galleries round an entrance hall. Coordinates are shares of the sheet.
const PLAN = [
  { x: 0.05, y: 0.1, w: 0.27, h: 0.4 }, // Egypt
  { x: 0.32, y: 0.1, w: 0.36, h: 0.4 }, // arms and armour
  { x: 0.68, y: 0.1, w: 0.27, h: 0.4 }, // natural history
  { x: 0.32, y: 0.5, w: 0.36, h: 0.34 }, // modern art
]
const HALLS = [{ x: 0.05, y: 0.5, w: 0.27, h: 0.34 }, { x: 0.68, y: 0.5, w: 0.27, h: 0.34 }]

function sheet(w: number, h: number) {
  const sw = Math.min(w * 0.92, h * 1.45), sh = sw * 0.66
  return { x: (w - sw) / 2, y: (h - sh) / 2 + 10, w: sw, h: sh }
}

// a pencil line that appears from start to end as frac goes 0 -> 1
function pencil(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, frac: number, seed: number, color = '#4a4458', width = 2) {
  if (frac <= 0) return
  const f = Math.min(1, frac)
  const ex = x1 + (x2 - x1) * f, ey = y1 + (y2 - y1) * f
  ctx.globalAlpha = 0.85
  line(ctx, x1 - (x2 - x1) * 0.02, y1 - (y2 - y1) * 0.02, ex, ey, width, seed, color, 1.2)
  ctx.globalAlpha = 0.4
  line(ctx, x1 + hash(seed) * 2, y1 + hash(seed, 1) * 2, ex + hash(seed, 2) * 2, ey + hash(seed, 3) * 2, width * 0.7, seed + 99, color, 1.6)
  ctx.globalAlpha = 1
}

function roomLines(r: { x: number; y: number; w: number; h: number }, S: { x: number; y: number; w: number; h: number }) {
  const X = (v: number) => S.x + v * S.w, Y = (v: number) => S.y + v * S.h
  return [[X(r.x), Y(r.y), X(r.x + r.w), Y(r.y)], [X(r.x + r.w), Y(r.y), X(r.x + r.w), Y(r.y + r.h)], [X(r.x + r.w), Y(r.y + r.h), X(r.x), Y(r.y + r.h)], [X(r.x), Y(r.y + r.h), X(r.x), Y(r.y)]]
}

export function drawPlan(ctx: CanvasRenderingContext2D, p: number, w: number, h: number, target: number, stars: boolean[][], justWon: boolean) {
  const S = sheet(w, h)
  ctx.save()
  // the sheet slides up slightly as it appears
  const rise = (1 - ease.out(clamp01(p * 4))) * 30
  ctx.translate(0, rise)
  ctx.save(); ctx.translate(S.x + S.w / 2, S.y + S.h / 2); ctx.rotate(-0.012); ctx.translate(-(S.x + S.w / 2), -(S.y + S.h / 2))
  if (justWon && p < 0.3) {
    const g = 1 - ease.out(p / 0.3)
    ctx.fillStyle = PAPER
    ctx.fillRect(S.x - S.x * g - 40 * g, S.y - (S.y + 40) * g, S.w + (w - S.w + 80) * g, S.h + (h - S.h + 80) * g)
  }
  rect(ctx, S.x, S.y, S.w, S.h, 1, 2); ink(ctx, PAPER, 3)
  // faint grid
  ctx.globalAlpha = 0.12
  for (let gx = 1; gx < 24; gx++) line(ctx, S.x + (gx * S.w) / 24, S.y + 4, S.x + (gx * S.w) / 24, S.y + S.h - 4, 1, 200 + gx, '#3a6ab0', 0.3)
  for (let gy = 1; gy < 16; gy++) line(ctx, S.x + 4, S.y + (gy * S.h) / 16, S.x + S.w - 4, S.y + (gy * S.h) / 16, 1, 300 + gy, '#3a6ab0', 0.3)
  ctx.globalAlpha = 1
  // walls draw themselves one after another
  const all = [...PLAN, ...HALLS].flatMap((r) => roomLines(r, S))
  const drawP = justWon ? 1 : clamp01(p / 0.55)
  all.forEach(([x1, y1, x2, y2], i) => {
    const a = (i / all.length) * 0.85, f = clamp01((drawP - a) / 0.15)
    pencil(ctx, x1, y1, x2, y2, f, 400 + i, '#4a4458', 2.2)
  })
  // labels and little drawings of each piece
  const X = (v: number) => S.x + v * S.w, Y = (v: number) => S.y + v * S.h
  const fs = Math.max(12, S.w * 0.026)
  ctx.font = `${fs}px ${HAND}`
  ctx.textAlign = 'center'
  ctx.fillStyle = '#4a4458'
  PLAN.forEach((r, i) => {
    const a = clamp01((drawP - 0.5 - i * 0.08) / 0.2)
    if (a <= 0) return
    ctx.globalAlpha = a
    ctx.fillText(copy.rooms_[i], X(r.x + r.w / 2), Y(r.y + r.h * 0.82))
    sketchPiece(ctx, i, X(r.x + r.w / 2), Y(r.y + r.h * 0.45), S.w * 0.05)
    const st = stars[i]
    if (st.some(Boolean)) {
      ctx.font = `${fs * 1.1}px ${HAND}`
      ctx.fillStyle = '#c0392b'
      ctx.fillText(st.map((b) => (b ? '★' : '☆')).join(''), X(r.x + r.w / 2), Y(r.y + r.h * 0.18))
      ctx.font = `${fs}px ${HAND}`; ctx.fillStyle = '#4a4458'
    }
    ctx.globalAlpha = 1
  })
  ctx.globalAlpha = clamp01((drawP - 0.7) / 0.2)
  ctx.fillText('⌂', X(0.185), Y(0.7)); ctx.fillText('☕', X(0.815), Y(0.7))
  ctx.globalAlpha = 1
  // the gang's route through the ducts: dashed blue pencil to the target
  const r = PLAN[target]
  const tx = X(r.x + r.w / 2), ty = Y(r.y + r.h * 0.45)
  const routeP = justWon ? clamp01(p / 0.6) : clamp01((p - 0.45) / 0.25)
  if (routeP > 0) {
    const sx = X(0.185), sy = Y(0.95)
    const pts: [number, number][] = [[sx, sy], [sx, Y(0.5)], [tx, Y(0.5)], [tx, ty + S.h * 0.06]]
    ctx.setLineDash([8, 7])
    const total = pts.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0)
    let left = total * routeP
    for (let i = 1; i < pts.length && left > 0; i++) {
      const [x1, y1] = pts[i - 1], [x2, y2] = pts[i]
      const len = Math.hypot(x2 - x1, y2 - y1)
      const f = Math.min(1, left / len)
      line(ctx, x1, y1, x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, 2.2, 700 + i, '#3a6ab0', 0.8)
      left -= len
    }
    ctx.setLineDash([])
  }
  // the target gets circled in red pencil, twice round, a little sloppily
  const circleP = justWon ? 0 : clamp01((p - 0.62) / 0.3)
  if (circleP > 0) {
    const rx = S.w * r.w * 0.42, ry = S.h * r.h * 0.42
    const n = Math.floor(80 * circleP)
    ctx.beginPath()
    for (let k = 0; k <= n; k++) {
      const a = -Math.PI * 0.6 + (k / 80) * Math.PI * 2 * 1.15
      const wob = 1 + Math.sin(k * 0.3) * 0.03 + k * 0.0012
      const px = tx + Math.cos(a) * rx * wob, py = ty + Math.sin(a) * ry * wob
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
    }
    ink(ctx, null, 3.2, '#d03a3a')
    if (circleP > 0.8) {
      ctx.globalAlpha = (circleP - 0.8) * 5
      ctx.font = `${fs * 1.2}px ${HAND}`; ctx.fillStyle = '#d03a3a'
      ctx.fillText(`${copy.target}: ${copy.pieces[target]}`, tx, Math.max(S.y + fs * 1.4, ty - ry - fs * 0.6))
      ctx.globalAlpha = 1
    }
  }
  // after a win: a big tick over the room just robbed
  if (justWon) {
    const tp = clamp01((p - 0.3) / 0.4)
    if (tp > 0) {
      const a: [number, number] = [tx - S.w * 0.05, ty], b: [number, number] = [tx - S.w * 0.01, ty + S.h * 0.06], c: [number, number] = [tx + S.w * 0.07, ty - S.h * 0.09]
      const f1 = clamp01(tp * 2), f2 = clamp01(tp * 2 - 1)
      line(ctx, a[0], a[1], a[0] + (b[0] - a[0]) * f1, a[1] + (b[1] - a[1]) * f1, 5, 801, '#2e8b57')
      if (f2 > 0) line(ctx, b[0], b[1], b[0] + (c[0] - b[0]) * f2, b[1] + (c[1] - b[1]) * f2, 5, 802, '#2e8b57')
    }
  }
  ctx.restore()
  // a pencil hovering where the drawing is happening
  const pp = justWon ? clamp01(p / 0.7) : p
  if (pp < 1) {
    const px = S.x + S.w * (0.15 + 0.7 * (0.5 + 0.5 * Math.sin(pp * 9))), py = S.y + S.h * (0.2 + 0.6 * (0.5 + 0.5 * Math.cos(pp * 7)))
    const fx = circleP > 0 && circleP < 1 ? tx + Math.cos(-Math.PI * 0.6 + circleP * Math.PI * 2.3) * S.w * r.w * 0.42 : px
    const fy = circleP > 0 && circleP < 1 ? ty + Math.sin(-Math.PI * 0.6 + circleP * Math.PI * 2.3) * S.h * r.h * 0.42 : py
    drawPencil(ctx, fx, fy, S.w * 0.16, circleP > 0 && circleP < 1 ? '#d03a3a' : '#f2b632')
  }
  ctx.restore()
}

function drawPencil(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, color: string) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.9)
  path(ctx, [[0, 0], [len * 0.12, -len * 0.04], [len, -len * 0.04], [len, len * 0.04], [len * 0.12, len * 0.04]], true, 900, 0.6); ink(ctx, color, 2.5)
  path(ctx, [[0, 0], [len * 0.12, -len * 0.04], [len * 0.12, len * 0.04]], true, 901, 0.3); ink(ctx, '#f3d7a8', 2)
  path(ctx, [[len * 0.9, -len * 0.04], [len, -len * 0.04], [len, len * 0.04], [len * 0.9, len * 0.04]], true, 902, 0.3); ink(ctx, '#ef8fa0', 2)
  ctx.restore()
}

function sketchPiece(ctx: CanvasRenderingContext2D, i: number, x: number, y: number, s: number) {
  ctx.save(); ctx.translate(x, y)
  const c = '#4a4458'
  if (i === 0) { blob(ctx, 0, 0, s * 0.5, s * 0.6, 1, 1); ink(ctx, null, 2, c); line(ctx, 0, -s * 0.6, 0, s * 0.6, 1.5, 2, c); for (const k of [-1, 1]) { path(ctx, [[k * s * 0.4, -s * 0.2], [k * s * 1.1, -s * 0.6], [k * s * 0.9, s * 0.1]], false, 3 + k, 1); ink(ctx, null, 1.8, c) } }
  if (i === 1) { path(ctx, [[-s * 0.6, s * 0.5], [-s * 0.6, -s * 0.1], [0, -s * 0.7], [s * 0.6, -s * 0.1], [s * 0.6, s * 0.5]], true, 4, 1); ink(ctx, null, 2, c); line(ctx, -s * 0.4, 0, s * 0.4, 0, 2, 5, c); smooth(ctx, [[0, -s * 0.9], [s * 0.2, -s * 1.1], [s * 0.1, -s * 0.8]], 6, 0.5); ink(ctx, null, 1.6, c) }
  if (i === 2) { blob(ctx, 0, 0, s * 0.5, s * 0.65, 7, 1); ink(ctx, null, 2, c); for (let k = 0; k < 4; k++) line(ctx, -s * 0.3, -s * 0.3 + k * s * 0.2, s * 0.3, -s * 0.3 + k * s * 0.2, 1, 8 + k, c) }
  if (i === 3) { rect(ctx, -s * 0.5, -s * 0.5, s, s, 9, 1); ink(ctx, null, 2.2, '#3a6ab0'); rect(ctx, -s * 0.2, -s * 0.2, s * 0.4, s * 0.4, 10, 0.6); ink(ctx, null, 1.6, '#3a6ab0') }
  ctx.restore()
}

export function planScene(target: number, stars: boolean[][], dur: number, justWon = false) {
  return { dur, t: 0, draw: (ctx: CanvasRenderingContext2D, p: number, w: number, h: number) => drawPlan(ctx, p, w, h, target, stars, justWon) }
}

// The plan zooms into the circled gallery, and the doll's house fades up in its place.
export function planToRoom(ctx: CanvasRenderingContext2D, p: number, target: number, w: number, h: number, room: (c: CanvasRenderingContext2D) => void, stars: boolean[][]) {
  const S = sheet(w, h)
  const r = PLAN[target]
  const tx = S.x + (r.x + r.w / 2) * S.w, ty = S.y + (r.y + r.h / 2) * S.h
  const z = 1 + ease.in(clamp01(p / 0.7)) * 5
  const e = ease.inOut(clamp01(p / 0.8))
  ctx.save()
  ctx.translate(tx + (w / 2 - tx) * e, ty + (h / 2 - ty) * e); ctx.scale(z, z); ctx.translate(-tx, -ty)
  drawPlan(ctx, 1, w, h, target, stars, false)
  ctx.restore()
  const a = ease.inOut(clamp01((p - 0.35) / 0.5))
  if (a > 0) {
    ctx.save()
    ctx.globalAlpha = a
    const s = 1.25 - 0.25 * ease.out(clamp01((p - 0.35) / 0.65))
    ctx.translate(w / 2, h / 2); ctx.scale(s, s); ctx.translate(-w / 2, -h / 2)
    room(ctx)
    ctx.restore()
  }
}

// ---------- the camera slides through the doll's-house wall from one room to the next ----------
export function wallSlide(ctx: CanvasRenderingContext2D, p: number, w: number, h: number, a: (c: CanvasRenderingContext2D) => void, b: (c: CanvasRenderingContext2D) => void) {
  const e = ease.inOut(p)
  const wall = Math.max(120, w * 0.22)
  const off = -e * (w + wall)
  const z = 1 - Math.sin(p * Math.PI) * 0.12
  ctx.save()
  ctx.translate(w / 2, h / 2); ctx.scale(z, z); ctx.translate(-w / 2, -h / 2)
  ctx.save(); ctx.translate(off, 0); a(ctx); ctx.restore()
  ctx.save(); ctx.translate(off + w + wall, 0); b(ctx); ctx.restore()
  // the wall between the two rooms, cut open: bricks, a duct and pipes
  const x0 = off + w
  ctx.save()
  rect(ctx, x0 - 6, -20, wall + 12, h + 40, 1, 2); ink(ctx, '#6b5a86', 4)
  const bh = 26
  for (let row = 0; row * bh < h + 40; row++) {
    const y = -20 + row * bh
    const shift = row % 2 ? 0 : 28
    for (let bx = -shift; bx < wall; bx += 56) rect(ctx, x0 + Math.max(0, bx), y, Math.min(56, wall - Math.max(0, bx)) - 2, bh - 3, row * 31 + bx, 1)
    ink(ctx, null, 1.6, '#4b3b6a')
  }
  // a duct running through the wall at mid-height, with the monster's silhouette crawling in it
  const dy = h * 0.5
  rect(ctx, x0 - 10, dy - 22, wall + 20, 44, 77, 1.5); ink(ctx, '#b9b2c9', 3)
  for (let k = 0; k < 4; k++) line(ctx, x0 + (k + 0.5) * wall / 4, dy - 22, x0 + (k + 0.5) * wall / 4, dy + 22, 2, 80 + k, '#8a82a0')
  ctx.restore()
  ctx.restore()
}

// ---------- seen: the lights come on, and the doll's-house front swings shut and open again ----------
export function shutter(ctx: CanvasRenderingContext2D, p: number, w: number, h: number) {
  const close = p < 0.5 ? ease.inOut(p * 2) : 1 - ease.inOut((p - 0.5) * 2)
  const x = p < 0.5 ? -w + close * w : (1 - close) * w
  ctx.save()
  ctx.translate(x, 0)
  rect(ctx, 0, -10, w, h + 20, 5, 2); ink(ctx, '#e7dcc6', 6)
  // painted facade: windows in rows
  const cols = Math.max(3, Math.round(w / 220)), rows = Math.max(2, Math.round(h / 260))
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cw = w / cols, rh = h / rows
    const lit = (r + c) % 2 === 0
    rect(ctx, c * cw + cw * 0.3, r * rh + rh * 0.25, cw * 0.4, rh * 0.5, 10 + r * 7 + c, 1.5)
    ink(ctx, lit ? LIGHT : DEEP, 4)
    line(ctx, c * cw + cw * 0.5, r * rh + rh * 0.25, c * cw + cw * 0.5, r * rh + rh * 0.75, 3, 40 + r * 7 + c)
  }
  line(ctx, w - 4, -10, w - 4, h + 10, 8, 3, '#8a7a5a')
  ctx.restore()
}

// ---------- won: the camera dives into the vent ----------
export function zoomToVent(ctx: CanvasRenderingContext2D, p: number, w: number, h: number, sim: Sim, draw: (c: CanvasRenderingContext2D, cam: Cam) => void, cam: Cam) {
  const v = sim.level.vent
  const vx = cam.ox + v.x * cam.s, vy = cam.oy - (v.floor * FLOOR_H + 0.7) * cam.s
  const z = 1 + ease.in(p) * 5
  ctx.save()
  ctx.translate(w / 2 + (vx - w / 2) * (1 - p) - (vx - w / 2), 0)
  ctx.translate(vx, vy); ctx.scale(z, z); ctx.translate(-vx, -vy)
  ctx.translate((w / 2 - vx) * ease.inOut(p) / z, (h / 2 - vy) * ease.inOut(p) / z)
  draw(ctx, cam)
  ctx.restore()
  // the duct's dark mouth grows to fill the screen, but in metal grey, not black
  const a = clamp01((p - 0.6) / 0.4)
  if (a > 0) { ctx.globalAlpha = a; ctx.fillStyle = '#8f88a6'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1 }
}

// ---------- the duct crawl: the monster squeezes along a ventilation duct with the loot ----------
export function ductCrawl(ctx: CanvasRenderingContext2D, p: number, w: number, h: number, room: number) {
  ctx.fillStyle = '#8f88a6'; ctx.fillRect(0, 0, w, h)
  // the wall's insides around the duct
  const cy = h * 0.52, th = Math.min(h * 0.34, 220)
  ctx.save()
  const scroll = p * w * 1.6
  for (let k = -1; k < 12; k++) {
    const x = ((k * 160 - scroll * 0.4) % (w + 320)) - 160
    line(ctx, x, 0, x + 60, h, 2, 900 + k, 'rgba(60,50,90,0.25)', 2)
  }
  // the duct: two long metal walls with joints and rivets, pinching in the middle
  const pinch = (x: number) => { const d = (x + scroll - w * 1.1) / (w * 0.25); return 1 - 0.45 * Math.exp(-d * d) }
  const top: [number, number][] = [], bot: [number, number][] = []
  for (let x = -20; x <= w + 20; x += 20) { top.push([x, cy - (th / 2) * pinch(x)]); bot.push([x, cy + (th / 2) * pinch(x)]) }
  path(ctx, [...top, ...bot.reverse()], true, 3, 1.5); ink(ctx, '#d9d4e6', 5)
  bot.reverse()
  for (let k = 0; k < 16; k++) {
    const x = ((k * 140 - scroll) % (w + 280) + w + 280) % (w + 280) - 140
    const pt = pinch(x)
    line(ctx, x, cy - (th / 2) * pt, x, cy + (th / 2) * pt, 3, 950 + k, '#9a94b0')
    for (const sgn of [-1, 1]) { blob(ctx, x - 8, cy + sgn * (th / 2 - 10) * pt, 2.5, 2.5, 960 + k, 0.2); ink(ctx, '#7a7490', 0) }
  }
  // dust bunnies drifting
  for (let k = 0; k < 6; k++) {
    const x = ((k * 250 - scroll * 1.2) % (w + 200) + w + 200) % (w + 200) - 100
    blob(ctx, x, cy + th * 0.36 * pinch(x), 7, 4, 970 + k, 1.5); ink(ctx, '#bdb7cc', 1.5, '#8a84a0')
  }
  // the monster crawls in the middle, squashed as the duct narrows
  const mx = w * 0.48, pt = pinch(mx)
  const crawl = p * 40
  drawMonster(ctx, mx, cy + (th / 2) * pt - 4, th * 0.62 * Math.max(0.6, pt), { dir: 1, walk: crawl, squash: 0.55 + pt * 0.45, carry: true, look: 0.2 }, p * 10)
  // a little label of the loot
  ctx.font = `${Math.max(16, th * 0.14)}px ${HAND}`; ctx.textAlign = 'center'; ctx.fillStyle = INK
  ctx.globalAlpha = clamp01(p * 4) * (1 - clamp01((p - 0.8) * 5))
  ctx.fillText(copy.pieces[room], mx, cy - th * 0.62)
  ctx.globalAlpha = 1
  ctx.restore()
  // at the end the duct turns into pencil on paper
  const a = clamp01((p - 0.82) / 0.18)
  if (a > 0) { ctx.globalAlpha = a; ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1 }
  void LILAC
}
