// The museum cut open like a doll's house, drawn with the pen: walls in each gallery's colours, every prop
// with its own look when prepared and when it goes off, the guards and the monster, then the night on top:
// lilac shadow everywhere except where a lamp or a torch makes yellow light.
import { FLOOR_H } from './levels.ts'
import type { Sim, Trap, Guard } from './sim.ts'
import { lit, torchOn } from './sim.ts'
import { tune } from './tuning.ts'
import { INK, LIGHT, GOLD, MINT, path, rect, blob, ink, line, hash, smooth, clamp01, ease } from './pen.ts'
import { drawMonster, drawGuard } from './chars.ts'
import type { Cam } from './draw.ts'

interface Theme { wall: string; wall2: string; floor: string; accent: string; accent2: string; trim: string }
const THEMES: Record<string, Theme> = {
  egypt: { wall: '#e8c98e', wall2: '#dcb676', floor: '#b4864f', accent: '#2f6f9e', accent2: '#c8423a', trim: '#8a5a2b' },
  armoury: { wall: '#b9b6c8', wall2: '#a9a5ba', floor: '#7b6c60', accent: '#a83a3a', accent2: '#d9a93a', trim: '#5d5870' },
  natural: { wall: '#a8cba0', wall2: '#97bd8f', floor: '#8a6a48', accent: '#4f7f3a', accent2: '#d98a3a', trim: '#5a4a32' },
  modern: { wall: '#f4f1ea', wall2: '#e9e5dc', floor: '#c4bdb0', accent: '#2f6fdd', accent2: '#ff5a5a', trim: '#9a948a' },
}
const SLAB = 0.35 // fixed: floor thickness in metres, part of the drawing

// effects that outlive one frame: dust, impact lines, little yelps of ink
interface Fx { kind: string; x: number; y: number; t: number; life: number; seed: number; n?: number }
const fx: Fx[] = []
export function addFx(kind: string, x: number, y: number, life = 0.8, n = 0) { fx.push({ kind, x, y, t: 0, life, seed: Math.random() * 100, n }) }
export function clearFx() { fx.length = 0 }

let dark: HTMLCanvasElement | null = null
let lastTime = 0

export function drawArt(ctx: CanvasRenderingContext2D, sim: Sim, cam: Cam, time: number) {
  const dt = Math.max(0, Math.min(0.1, time - lastTime)); lastTime = time
  const { s, ox, oy } = cam
  const X = (x: number) => ox + x * s, Y = (y: number) => oy - y * s
  const L = sim.level, th = THEMES[L.id]
  const nf = L.floors.length, H = nf * FLOOR_H
  const lw = Math.max(1.5, s * 0.09)

  // ---------- the shell: outside wall, roof, ground ----------
  const wallT = 0.7
  rect(ctx, X(-wallT), Y(H + 0.5), (L.width + wallT * 2) * s, (H + 0.5 + 0.6) * s, 3, 1.5)
  ink(ctx, '#6a5a8c', lw * 1.3)
  // roof: a low gable
  path(ctx, [[X(-wallT - 0.8), Y(H + 0.5)], [X(L.width / 2), Y(H + 2.2)], [X(L.width + wallT + 0.8), Y(H + 0.5)]], true, 4, 1.5)
  ink(ctx, '#7d6c9e', lw * 1.3)
  ctx.font = `${Math.max(11, s * 0.55)}px Chewy, "Patrick Hand", cursive`
  ctx.textAlign = 'center'; ctx.fillStyle = '#e9e0f5'
  ctx.fillText('MVSEVM', X(L.width / 2), Y(H + 0.95))
  // ground
  path(ctx, [[X(-wallT - 3), Y(-0.6)], [X(L.width + wallT + 3), Y(-0.6)], [X(L.width + wallT + 3), Y(-3)], [X(-wallT - 3), Y(-3)]], true, 5, 1.5)
  ink(ctx, '#2b2140', 0)

  // ---------- inside each floor ----------
  L.floors.forEach((f, i) => {
    const y0 = i * FLOOR_H
    // back wall
    rect(ctx, X(f.x0), Y(y0 + FLOOR_H - SLAB), (f.x1 - f.x0) * s, (FLOOR_H - SLAB) * s, 10 + i, 1)
    ink(ctx, th.wall, 0)
    wallpaper(ctx, L.id, th, X, Y, f.x0, f.x1, y0, s, i)
    // skirting
    rect(ctx, X(f.x0), Y(y0 + 0.35), (f.x1 - f.x0) * s, 0.35 * s, 20 + i, 0.6)
    ink(ctx, th.trim, lw * 0.5)
    // the floor slab (cut, hatched)
    rect(ctx, X(f.x0 - wallT), Y(y0), (f.x1 - f.x0 + wallT * 2) * s, (i === 0 ? 0.6 : SLAB) * s, 30 + i, 1)
    ink(ctx, th.floor, lw)
    for (let x = f.x0; x < f.x1; x += 0.9) line(ctx, X(x), Y(y0 - 0.02), X(x + 0.35), Y(y0 - (i === 0 ? 0.55 : SLAB) + 0.02), lw * 0.35, 40 + x * 3, 'rgba(42,34,56,0.35)', 0.4)
  })
  // partitions between galleries, with a doorway
  for (const w of L.walls) {
    // a doorway between galleries: a lintel and two posts, the opening left clear
    const y0 = w.floor * FLOOR_H, top = y0 + FLOOR_H - SLAB
    rect(ctx, X(w.x - 0.9), Y(top), 1.8 * s, (top - y0 - 3.0) * s, 50 + w.x, 0.6)
    ink(ctx, th.wall2, lw * 0.6, th.trim)
    for (const k of [-1, 1]) { rect(ctx, X(w.x + k * 0.75 - 0.15), Y(y0 + 3.0), 0.3 * s, 3.0 * s, 52 + w.x + k, 0.4); ink(ctx, th.wall2, lw * 0.6, th.trim) }
    smooth(ctx, [[X(w.x - 0.6), Y(y0 + 3.0)], [X(w.x), Y(y0 + 3.35)], [X(w.x + 0.6), Y(y0 + 3.0)]], 51 + w.x, 0.3)
    ink(ctx, null, lw * 0.6, th.trim)
  }
  // outside walls, cut open: brick hatch
  for (const side of [-1, 1]) {
    const x = side < 0 ? -wallT : L.width
    rect(ctx, X(x), Y(H + 0.5), wallT * s, (H + 0.5) * s, 60 + side, 1)
    ink(ctx, '#7a68a0', lw)
    for (let yy = 0.4; yy < H + 0.4; yy += 0.55) line(ctx, X(x + 0.05), Y(yy), X(x + wallT - 0.05), Y(yy), lw * 0.3, 61 + yy * 7 + side, 'rgba(42,34,56,0.5)', 0.3)
  }
  // ceilings of the top floor
  rect(ctx, X(-wallT), Y(H + 0.5), (L.width + wallT * 2) * s, 0.5 * s, 70, 1)
  ink(ctx, '#8a78b0', lw)

  // ---------- stairs, ducts, the vent ----------
  for (const c of L.connectors) {
    if (c.kind === 'stairs') stairs(ctx, X, Y, c.a, c.b, s, lw, th)
  }
  for (const [ci, c] of L.connectors.entries()) if (c.kind === 'duct') duct(ctx, X, Y, c.a, c.b, s, lw, ci)
  const v = L.vent
  grille(ctx, X(v.x), Y(v.floor * FLOOR_H + 1.2), s * 1.1, s * 0.9, lw, 80, true)

  // ---------- the lamps ----------
  for (const l of L.lamps) {
    const on = sim.lampsOn[l.id] || !!sim.caught
    const y = l.floor * FLOOR_H + FLOOR_H - SLAB
    line(ctx, X(l.x), Y(y), X(l.x), Y(y - 0.45), lw * 0.6, 90 + l.x)
    path(ctx, [[X(l.x - 0.45), Y(y - 0.75)], [X(l.x - 0.2), Y(y - 0.45)], [X(l.x + 0.2), Y(y - 0.45)], [X(l.x + 0.45), Y(y - 0.75)]], true, 91 + l.x, 0.6)
    ink(ctx, '#55506a', lw * 0.7)
    const bulb = sim.traps.find((t) => t.lampId === l.id)
    const dangle = bulb && (bulb.armed || bulb.spent) ? 0.18 : 0
    blob(ctx, X(l.x), Y(y - 0.85 - dangle), s * 0.17, s * 0.17, 92 + l.x, 0.4)
    ink(ctx, on ? '#fff6c0' : '#8c86a0', lw * 0.5)
  }

  // ---------- the case and the piece ----------
  pieceCase(ctx, sim, X, Y, s, lw, time)

  // ---------- props ----------
  const order = [...sim.traps].sort((a, b) => (a.kind === 'dino' ? -1 : 0) - (b.kind === 'dino' ? -1 : 0))
  for (const t of order) prop(ctx, sim, t, X, Y, s, lw, time, th)

  // ---------- keys on the floor ----------
  const S = s * zoom(s)
  for (const k of sim.keys) {
    const s = S
    const kx = X(k.x), ky = Y(k.floor * FLOOR_H + 0.15) - Math.abs(Math.sin(time * 4)) * s * 0.08
    blob(ctx, kx, ky - s * 0.12, s * 0.12, s * 0.12, 95, 0.4); ink(ctx, null, lw * 0.7, GOLD)
    line(ctx, kx + s * 0.1, ky - s * 0.12, kx + s * 0.4, ky - s * 0.12, lw * 0.7, 96, GOLD)
    line(ctx, kx + s * 0.32, ky - s * 0.12, kx + s * 0.32, ky - s * 0.02, lw * 0.6, 97, GOLD)
    sparkle(ctx, kx + s * 0.2, ky - s * 0.4, s * 0.12, time)
  }

  // ---------- guards ----------
  for (const g of sim.guards) if (g.state !== 'gone') guard(ctx, g, X, Y, S, time, sim)

  // ---------- the night: lilac shadow, yellow light ----------
  night(ctx, sim, cam, time)

  // ---------- the monster, readable in the dark ----------
  monster(ctx, sim, X, Y, S, time)

  // ---------- marks on top: queue numbers, fear, alarms ----------
  for (const t of sim.traps) {
    if (!t.armed) continue
    const n = sim.queue.indexOf(t.id) + 1
    const top = propTop(t)
    const tx = X(t.x), ty = Y(t.floor * FLOOR_H + top + 0.45)
    blob(ctx, tx, ty, S * 0.26, S * 0.26, 100 + n, 0.6)
    ink(ctx, t.passive ? '#7ab8ff' : '#ff7a8a', lw * 0.6)
    ctx.font = `${Math.max(11, S * 0.38)}px Chewy, "Patrick Hand", cursive`
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'
    ctx.fillText(t.passive ? '~' : String(n || '•'), tx, ty + S * 0.13)
  }
  for (const g of sim.guards) if (g.state !== 'gone') guardMarks(ctx, g, X, Y, S, lw, time)
  // the chain: a dotted line through every trap fired in it, while it runs
  chainLine(ctx, sim, X, Y, s, time)
  // effects
  for (let i = fx.length - 1; i >= 0; i--) {
    const e = fx[i]
    e.t += dt
    if (e.t >= e.life) { fx.splice(i, 1); continue }
    drawFx(ctx, e, X, Y, s, lw)
  }
}

// ---------- the walls of each gallery ----------
function wallpaper(ctx: CanvasRenderingContext2D, id: string, th: Theme, X: (x: number) => number, Y: (y: number) => number, x0: number, x1: number, y0: number, s: number, i: number) {
  const lw = Math.max(1, s * 0.05)
  if (id === 'egypt') {
    // a lapis band with little hieroglyphs, and sandstone blocks
    rect(ctx, X(x0), Y(y0 + 4.2), (x1 - x0) * s, 0.45 * s, 200 + i, 0.5); ink(ctx, th.accent, 0)
    for (let x = x0 + 0.6; x < x1; x += 1.1) {
      const k = Math.floor(hash(x, i) * 3 + 3) % 4
      const cx = X(x), cy = Y(y0 + 3.97)
      ctx.strokeStyle = '#f2d77a'; ctx.lineWidth = lw * 0.8
      if (k === 0) { blob(ctx, cx, cy, s * 0.12, s * 0.08, x, 0.2); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, s * 0.03, 0, 7); ctx.fillStyle = '#f2d77a'; ctx.fill() }
      else if (k === 1) line(ctx, cx - s * 0.12, cy + s * 0.1, cx + s * 0.12, cy - s * 0.1, lw, x, '#f2d77a', 0.2)
      else if (k === 2) { path(ctx, [[cx - s * 0.12, cy + s * 0.12], [cx, cy - s * 0.12], [cx + s * 0.12, cy + s * 0.12]], true, x, 0.2); ctx.stroke() }
      else { ctx.beginPath(); ctx.arc(cx, cy, s * 0.1, Math.PI, 0); ctx.stroke() }
    }
    for (let row = 0; row < 4; row++) for (let x = x0 + (row % 2) * 0.9; x < x1; x += 1.8) line(ctx, X(x), Y(y0 + 0.4 + row * 0.95), X(x), Y(y0 + 1.35 + row * 0.95), lw * 0.6, x + row * 9, 'rgba(140,100,50,0.25)', 0.3)
    for (let row = 1; row < 4; row++) line(ctx, X(x0), Y(y0 + 0.4 + row * 0.95), X(x1), Y(y0 + 0.4 + row * 0.95), lw * 0.6, row * 13 + i, 'rgba(140,100,50,0.25)', 0.5)
  } else if (id === 'armoury') {
    // stone blocks and red pennants along the top
    for (let row = 0; row < 5; row++) {
      line(ctx, X(x0), Y(y0 + 0.4 + row * 0.85), X(x1), Y(y0 + 0.4 + row * 0.85), lw * 0.6, row * 17 + i, 'rgba(60,55,80,0.25)', 0.5)
      for (let x = x0 + (row % 2) * 0.7; x < x1; x += 1.4) line(ctx, X(x), Y(y0 + 0.4 + row * 0.85), X(x), Y(y0 + 1.25 + row * 0.85), lw * 0.6, x + row * 5, 'rgba(60,55,80,0.25)', 0.3)
    }
    for (let x = x0 + 1.5; x < x1; x += 3.2) {
      path(ctx, [[X(x - 0.3), Y(y0 + 4.5)], [X(x + 0.3), Y(y0 + 4.5)], [X(x), Y(y0 + 3.9)]], true, x + i, 0.4)
      ink(ctx, hash(x) > 0 ? th.accent : th.accent2, lw * 0.6)
    }
  } else if (id === 'natural') {
    // leafy wallpaper and a dado rail
    line(ctx, X(x0), Y(y0 + 1.3), X(x1), Y(y0 + 1.3), lw * 1.2, 300 + i, th.trim, 0.5)
    for (let x = x0 + 0.7; x < x1; x += 1.6) for (const yy of [2.3, 3.6]) {
      const cx = X(x + (yy > 3 ? 0.8 : 0)), cy = Y(y0 + yy)
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(hash(x, yy) * 0.6)
      blob(ctx, 0, 0, s * 0.2, s * 0.09, x * yy, 0.3); ink(ctx, 'rgba(79,127,58,0.35)', 0)
      ctx.restore()
    }
  } else {
    // a white cube: nothing at all, which is the point, plus a thin rail of gallery lights
    line(ctx, X(x0), Y(y0 + 4.35), X(x1), Y(y0 + 4.35), lw * 0.8, 400 + i, '#cfc9be', 0.3)
    for (let x = x0 + 3; x < x1; x += 7) {
      rect(ctx, X(x - 0.5), Y(y0 + 2.9), 1 * s, 0.6 * s, x + i, 0.4); ink(ctx, '#fff', lw * 0.4, '#bdb7ac')
      ctx.fillStyle = '#9a948a'; ctx.font = `${Math.max(7, s * 0.14)}px "Patrick Hand"`; ctx.textAlign = 'center'
      ctx.fillText('—', X(x), Y(y0 + 2.55))
    }
  }
}

function stairs(ctx: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, a: { floor: number; x: number }, b: { floor: number; x: number }, s: number, lw: number, th: Theme) {
  const lo = a.floor < b.floor ? a : b, hi = a.floor < b.floor ? b : a
  const y0 = lo.floor * FLOOR_H, y1 = hi.floor * FLOOR_H
  const n = 9
  const pts: [number, number][] = [[X(lo.x), Y(y0)]]
  for (let k = 0; k < n; k++) {
    const x1 = lo.x + ((hi.x - lo.x) * (k + 1)) / n, yy = y0 + ((y1 - y0) * (k + 1)) / n
    pts.push([X(lo.x + ((hi.x - lo.x) * k) / n), Y(yy)], [X(x1), Y(yy)])
  }
  pts.push([X(hi.x), Y(y0)])
  path(ctx, pts, true, 500 + lo.x, 0.6)
  ink(ctx, th.floor, lw * 0.7)
  line(ctx, X(lo.x), Y(y0 + 1), X(hi.x), Y(y1 + 1), lw * 0.6, 501 + lo.x, th.trim, 0.8)
}

function duct(ctx: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, a: { floor: number; x: number }, b: { floor: number; x: number }, s: number, lw: number, seed: number) {
  const metal = '#cfc9dc', edge = '#8f88a6'
  if (a.floor === b.floor) {
    // a crawl-duct under the ceiling, with a grille at each end
    const y = a.floor * FLOOR_H + FLOOR_H - SLAB - 0.45
    const xa = Math.min(a.x, b.x), xb = Math.max(a.x, b.x)
    rect(ctx, X(xa - 0.5), Y(y + 0.35), (xb - xa + 1) * s, 0.7 * s, 600 + seed, 0.6); ink(ctx, metal, lw * 0.7, edge)
    for (let x = xa; x < xb; x += 2.2) line(ctx, X(x), Y(y + 0.35), X(x), Y(y - 0.35), lw * 0.5, 601 + x, edge, 0.3)
    for (const x of [a.x, b.x]) {
      // a little hatch down to the floor
      line(ctx, X(x - 0.15), Y(y - 0.35), X(x - 0.15), Y(a.floor * FLOOR_H + 1.7), lw * 0.35, 603 + x, 'rgba(143,136,166,0.6)', 0.3)
      line(ctx, X(x + 0.15), Y(y - 0.35), X(x + 0.15), Y(a.floor * FLOOR_H + 1.7), lw * 0.35, 604 + x, 'rgba(143,136,166,0.6)', 0.3)
      grille(ctx, X(x), Y(a.floor * FLOOR_H + 1.2), s * 0.8, s * 0.7, lw, 605 + x, false)
    }
  } else {
    // a vertical shaft inside the wall
    const lo = a.floor < b.floor ? a : b, hi = a.floor < b.floor ? b : a
    rect(ctx, X(lo.x - 0.35), Y(hi.floor * FLOOR_H + 1.4), 0.7 * s, ((hi.floor - lo.floor) * FLOOR_H) * s, 610 + seed, 0.6); ink(ctx, metal, lw * 0.7, edge)
    for (const e of [lo, hi]) grille(ctx, X(e.x), Y(e.floor * FLOOR_H + 1.0), s * 0.8, s * 0.7, lw, 611 + e.floor, false)
  }
}

function grille(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, lw: number, seed: number, big: boolean) {
  rect(ctx, cx - w / 2, cy - h / 2, w, h, seed, 0.5)
  ink(ctx, big ? '#3a3150' : '#5a5270', lw * 0.7)
  for (let k = 1; k < 4; k++) line(ctx, cx - w / 2 + 2, cy - h / 2 + (h * k) / 4, cx + w / 2 - 2, cy - h / 2 + (h * k) / 4, lw * 0.4, seed + k, '#9a92b5', 0.3)
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, time: number) {
  const k = 0.6 + 0.4 * Math.sin(time * 6 + x)
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k)
  path(ctx, [[0, -r], [r * 0.25, -r * 0.25], [r, 0], [r * 0.25, r * 0.25], [0, r], [-r * 0.25, r * 0.25], [-r, 0], [-r * 0.25, -r * 0.25]], true, 7, 0.2)
  ink(ctx, '#fff6b0', 0)
  ctx.restore()
}

// ---------- the case and the stolen piece ----------
function pieceCase(ctx: CanvasRenderingContext2D, sim: Sim, X: (x: number) => number, Y: (y: number) => number, s: number, lw: number, time: number) {
  const p = sim.level.piece
  const y0 = p.floor * FLOOR_H
  rect(ctx, X(p.x - 0.45), Y(y0 + 1.1), 0.9 * s, 1.1 * s, 700, 0.6); ink(ctx, '#d8cfe6', lw)
  if (!sim.caseOpen) {
    drawPiece(ctx, sim.room, X(p.x), Y(y0 + 1.5), s * 0.5, time)
    rect(ctx, X(p.x - 0.4), Y(y0 + 2.1), 0.8 * s, 1.0 * s, 701, 0.5); ink(ctx, 'rgba(200,230,255,0.25)', lw * 0.7)
    line(ctx, X(p.x - 0.25), Y(y0 + 1.95), X(p.x - 0.05), Y(y0 + 1.6), lw * 0.5, 702, 'rgba(255,255,255,0.7)', 0.2)
  } else {
    path(ctx, [[X(p.x - 0.4), Y(y0 + 2.1)], [X(p.x - 0.9), Y(y0 + 2.5)], [X(p.x - 0.9), Y(y0 + 1.5)], [X(p.x - 0.4), Y(y0 + 1.1)]], true, 703, 0.5)
    ink(ctx, 'rgba(200,230,255,0.25)', lw * 0.7)
  }
}

export function drawPiece(ctx: CanvasRenderingContext2D, room: number, x: number, y: number, size: number, time: number) {
  const r = size / 2, w = Math.max(1.5, size * 0.08)
  ctx.save(); ctx.translate(x, y)
  if (room === 0) { // the golden scarab
    blob(ctx, 0, 0, r * 0.6, r * 0.75, 1, 0.5); ink(ctx, GOLD, w)
    line(ctx, 0, -r * 0.7, 0, r * 0.7, w * 0.6, 2, '#a8781a')
    for (const k of [-1, 1]) { path(ctx, [[k * r * 0.5, -r * 0.2], [k * r * 1.1, -r * 0.6], [k * r * 1.0, r * 0.2]], true, 3 + k, 0.4); ink(ctx, '#ffd96a', w * 0.8) }
  } else if (room === 1) { // the moon helmet
    path(ctx, [[-r * 0.7, r * 0.6], [-r * 0.75, -r * 0.1], [0, -r * 0.8], [r * 0.75, -r * 0.1], [r * 0.7, r * 0.6]], true, 4, 0.5); ink(ctx, '#d6dbe8', w)
    line(ctx, -r * 0.5, r * 0.05, r * 0.5, r * 0.05, w, 5, INK)
    smooth(ctx, [[-r * 0.2, -r * 1.25], [r * 0.25, -r * 1.05], [r * 0.05, -r * 0.8]], 6, 0.3); ink(ctx, '#fff3a0', w * 0.7)
  } else if (room === 2) { // the amber egg
    blob(ctx, 0, 0, r * 0.6, r * 0.8, 7, 0.5); ink(ctx, '#ffb03a', w)
    blob(ctx, -r * 0.2, -r * 0.3, r * 0.12, r * 0.2, 8, 0.2); ink(ctx, 'rgba(255,255,255,0.6)', 0)
    blob(ctx, r * 0.1, r * 0.1, r * 0.15, r * 0.1, 9, 0.2); ink(ctx, 'rgba(120,60,10,0.6)', 0)
  } else { // the little blue square
    rect(ctx, -r * 0.7, -r * 0.7, r * 1.4, r * 1.4, 10, 0.4); ink(ctx, '#f6f2e6', w)
    rect(ctx, -r * 0.35, -r * 0.35, r * 0.7, r * 0.7, 11, 0.3); ink(ctx, '#2f6fdd', 0)
  }
  sparkle(ctx, r * 0.8, -r * 0.8, r * 0.3, time)
  ctx.restore()
}

// ---------- the props ----------
function propTop(t: Trap) {
  const tops: Record<string, number> = { painting: 3.4, armour: 2.4, toy: 0.8, footprints: 0.5, bulb: 4.0, sarcophagus: 2.5, jars: 1.7, mummy: 2.5, shields: 3.3, banner: 4.2, bear: 2.5, owl: 2.4, whale: 4.1, dino: 7.6, plinth: 1.4, mobile: 4.1, cubes: 1.9, canvas: 3.4, tv: 1.8, balloon: 1.9 }
  return tops[t.kind] ?? 2
}

function prop(ctx: CanvasRenderingContext2D, sim: Sim, t: Trap, X: (x: number) => number, Y: (y: number) => number, s: number, lw: number, time: number, th: Theme) {
  const x = X(t.x), y = Y(t.floor * FLOOR_H)
  const a = t.age // seconds since it went off
  const going = a < 1.6 && t.fired > 0 // just fired
  const settled = !t.armed && t.fired > 0 && !going
  const wob = t.armed ? Math.sin(time * 9 + t.x) * 0.06 : 0
  const inside = sim.monster.inside === t.id
  const m = s // metres to pixels
  const seed = t.x * 13 + t.floor
  const jolt = going ? Math.sin(a * 40) * Math.exp(-a * 4) : 0
  ctx.save()
  ctx.translate(x, y)
  switch (t.kind) {
    case 'painting': case 'canvas': {
      // falls off the wall when it goes off
      const fallen = going ? ease.in(clamp01(a / 0.4)) : settled ? 1 : 0
      const top = -3.3 * m + fallen * 2.15 * m
      ctx.translate(0, top); ctx.rotate((t.armed ? 0.12 : 0) + wob + fallen * 0.25 * (t.kind === 'canvas' ? -1 : 1))
      rect(ctx, -0.75 * m, 0, 1.5 * m, 1.15 * m, seed, 0.8)
      ink(ctx, t.kind === 'canvas' ? '#fbfaf6' : '#c89a4a', lw)
      if (t.kind === 'painting') {
        rect(ctx, -0.6 * m, 0.12 * m, 1.2 * m, 0.9 * m, seed + 1, 0.6)
        ink(ctx, sim.level.id === 'egypt' ? '#e0b86a' : sim.level.id === 'armoury' ? '#7a8aa8' : sim.level.id === 'natural' ? '#9ac08a' : '#f4d3c0', lw * 0.5)
        // a stern little portrait whose eyes follow
        blob(ctx, 0, 0.5 * m, 0.22 * m, 0.26 * m, seed + 2, 0.3); ink(ctx, '#f0d0b0', lw * 0.4)
        const look = going ? 0.06 * m : 0
        for (const ex of [-0.08, 0.08]) { blob(ctx, ex * m, 0.47 * m - look, 0.03 * m, (going ? 0.07 : 0.03) * m, seed + 3, 0.1); ink(ctx, INK, 0) }
      } else {
        const open = going ? 1 : t.armed ? 0.25 : 0
        if (open > 0) for (const ex of [-0.28, 0.28]) { blob(ctx, ex * m, 0.5 * m, 0.16 * m, 0.16 * m * (0.3 + open), seed + 4, 0.3); ink(ctx, '#fff', lw * 0.5); blob(ctx, ex * m, 0.52 * m, 0.06 * m, 0.06 * m * (0.3 + open), seed + 5, 0.1); ink(ctx, INK, 0) }
        if (going) { blob(ctx, 0, 0.85 * m, 0.25 * m, 0.12 * m, seed + 6, 0.3); ink(ctx, '#5a2030', 0) }
      }
      break
    }
    case 'armour': case 'bear': {
      const lunge = going ? Math.sin(clamp01(a / 0.5) * Math.PI) : 0
      ctx.translate(lunge * 0.3 * m * (sim.guards[0] ? 1 : 1), -lunge * 0.3 * m)
      if (t.kind === 'armour') {
        // plinth, legs, plate, helmet with a visor slit
        rect(ctx, -0.45 * m, -0.25 * m, 0.9 * m, 0.25 * m, seed, 0.4); ink(ctx, '#8c86a0', lw * 0.6)
        for (const k of [-1, 1]) { rect(ctx, (k * 0.18 - 0.1) * m, -1.0 * m, 0.2 * m, 0.75 * m, seed + k, 0.4); ink(ctx, '#c9ccd8', lw * 0.7) }
        path(ctx, [[-0.35 * m, -1.0 * m], [-0.4 * m, -1.8 * m], [0.4 * m, -1.8 * m], [0.35 * m, -1.0 * m]], true, seed + 2, 0.6); ink(ctx, '#d6d9e4', lw)
        const arm = lunge * 1.2
        for (const k of [-1, 1]) { path(ctx, [[k * 0.38 * m, -1.75 * m], [k * (0.55 + arm * 0.2) * m, (-1.3 - arm * 0.7) * m]], false, seed + 3 + k, 0.4); ink(ctx, null, lw * 2.2, '#b9bccb') }
        blob(ctx, 0, -2.05 * m, 0.28 * m, 0.32 * m, seed + 5, 0.4); ink(ctx, '#d6d9e4', lw)
        line(ctx, -0.18 * m, -2.08 * m, 0.18 * m, -2.08 * m, lw * 1.2, seed + 6, INK, 0.2)
        line(ctx, 0, -2.36 * m, 0.1 * m, -2.6 * m, lw * 1.2, seed + 7, th.accent, 0.3)
        if (inside || going) for (const ex of [-0.08, 0.08]) { blob(ctx, ex * m, -2.08 * m, 0.04 * m, 0.03 * m, seed + 8, 0.1); ink(ctx, LIGHT, 0) }
      } else {
        rect(ctx, -0.55 * m, -0.3 * m, 1.1 * m, 0.3 * m, seed, 0.4); ink(ctx, '#7a5a3a', lw * 0.6)
        blob(ctx, 0, -1.1 * m, 0.5 * m, 0.8 * m, seed + 1, 0.8); ink(ctx, '#7a4f2e', lw)
        blob(ctx, 0.05 * m, -2.05 * m, 0.33 * m, 0.3 * m, seed + 2, 0.5); ink(ctx, '#7a4f2e', lw)
        for (const k of [-1, 1]) { blob(ctx, k * 0.25 * m, -2.3 * m, 0.1 * m, 0.1 * m, seed + 3, 0.2); ink(ctx, '#7a4f2e', lw * 0.7) }
        blob(ctx, 0.2 * m, -1.98 * m, 0.13 * m, 0.1 * m, seed + 4, 0.2); ink(ctx, '#c49a6a', lw * 0.5)
        const arm = lunge
        for (const k of [-1, 1]) { path(ctx, [[k * 0.4 * m, -1.5 * m], [k * (0.65 + arm * 0.2) * m, (-1.1 - arm * 1.0) * m]], false, seed + 5 + k, 0.4); ink(ctx, null, lw * 3.2, '#6a4326') }
        if (going) { blob(ctx, 0.2 * m, -1.85 * m, 0.12 * m, 0.1 * m, seed + 6, 0.2); ink(ctx, '#5a2030', 0) }
        for (const ex of [-0.05, 0.15]) { blob(ctx, ex * m, -2.12 * m, 0.035 * m, 0.035 * m, seed + 7, 0.1); ink(ctx, inside || going ? LIGHT : INK, 0) }
      }
      break
    }
    case 'sarcophagus': case 'plinth': {
      if (t.kind === 'sarcophagus') {
        const open = going ? Math.sin(clamp01(a / 0.8) * Math.PI) : 0
        path(ctx, [[-0.45 * m, 0], [-0.55 * m, -1.6 * m], [-0.4 * m, -2.3 * m], [0, -2.5 * m], [0.4 * m, -2.3 * m], [0.55 * m, -1.6 * m], [0.45 * m, 0]], true, seed, 0.6)
        ink(ctx, '#3d3550', lw)
        ctx.save(); ctx.translate(-0.5 * m, 0); ctx.scale(1 - open * 0.6, 1); ctx.translate(0.5 * m, 0)
        path(ctx, [[-0.45 * m, 0], [-0.55 * m, -1.6 * m], [-0.4 * m, -2.3 * m], [0, -2.5 * m], [0.4 * m, -2.3 * m], [0.55 * m, -1.6 * m], [0.45 * m, 0]], true, seed + 1, 0.6)
        ink(ctx, GOLD, lw)
        for (let k = 0; k < 5; k++) line(ctx, -0.4 * m, (-0.3 - k * 0.3) * m, 0.4 * m, (-0.3 - k * 0.3) * m, lw * 0.6, seed + k, th.accent, 0.4)
        blob(ctx, 0, -2.0 * m, 0.24 * m, 0.28 * m, seed + 6, 0.3); ink(ctx, '#e8b860', lw * 0.6)
        for (const ex of [-0.09, 0.09]) { blob(ctx, ex * m, -2.05 * m, 0.05 * m, 0.03 * m, seed + 7, 0.1); ink(ctx, inside ? LIGHT : INK, 0) }
        path(ctx, [[-0.26 * m, -2.25 * m], [-0.32 * m, -1.7 * m], [-0.2 * m, -1.75 * m]], true, seed + 8, 0.2); ink(ctx, th.accent, 0)
        path(ctx, [[0.26 * m, -2.25 * m], [0.32 * m, -1.7 * m], [0.2 * m, -1.75 * m]], true, seed + 9, 0.2); ink(ctx, th.accent, 0)
        ctx.restore()
        if (open > 0.2) { for (const ex of [-0.1, 0.1]) { blob(ctx, ex * m, -1.9 * m, 0.08 * m, 0.08 * m, seed + 10, 0.1); ink(ctx, LIGHT, 0) } }
      } else {
        // an empty white plinth with a label; the monster on it is "the art"
        rect(ctx, -0.45 * m, -1.1 * m, 0.9 * m, 1.1 * m, seed, 0.5); ink(ctx, '#fbfaf6', lw, '#8a847a')
        rect(ctx, -0.25 * m, -0.6 * m, 0.5 * m, 0.22 * m, seed + 1, 0.2); ink(ctx, '#e9e5dc', lw * 0.4, '#8a847a')
        if (inside || going) {
          const jump = going ? Math.sin(clamp01(a / 0.5) * Math.PI) * 0.4 * m : 0
          drawMonster(ctx, 0, -1.1 * m - jump, 1.3 * m, { dir: 1, walk: NaN, dark: !lit(sim, t.floor, t.x, tune), squash: going ? 1.2 : 1, look: going ? 0 : -0.5 }, inside && !going ? 0 : time)
        }
      }
      break
    }
    case 'toy': case 'balloon': {
      const run = going ? ease.out(clamp01(a / 1.5)) * 2.5 * m : 0
      ctx.translate(run * (t.x > sim.level.width / 2 ? -1 : 1), going ? -Math.abs(Math.sin(a * 18)) * 0.12 * m : 0)
      if (t.kind === 'toy') {
        // a tin wind-up mouse with a big key
        blob(ctx, 0, -0.28 * m, 0.38 * m, 0.24 * m, seed, 0.5); ink(ctx, '#b8b2c8', lw)
        blob(ctx, 0.34 * m, -0.34 * m, 0.12 * m, 0.12 * m, seed + 1, 0.3); ink(ctx, '#e9a0b0', lw * 0.7)
        blob(ctx, 0.25 * m, -0.3 * m, 0.03 * m, 0.03 * m, seed + 2, 0.1); ink(ctx, INK, 0)
        const turn = t.armed || going ? time * 8 : 0
        ctx.save(); ctx.translate(-0.3 * m, -0.5 * m); ctx.rotate(turn)
        path(ctx, [[0, 0], [-0.14 * m, -0.14 * m], [0, -0.28 * m], [0.14 * m, -0.14 * m]], true, seed + 3, 0.2); ink(ctx, GOLD, lw * 0.6)
        ctx.restore()
        line(ctx, -0.38 * m, -0.2 * m, -0.6 * m, -0.05 * m, lw * 0.6, seed + 4)
      } else {
        // a balloon sculpture: three shiny sausages
        const size = t.armed || going ? 1 : 0.55
        for (const [bx, by, r] of [[-0.25, -0.45, 0.22], [0.15, -0.6, 0.2], [0.35, -1.0, 0.18]]) { blob(ctx, bx * m, by * m * size, r * m * size, r * 1.3 * m * size, seed + bx * 10, 0.5); ink(ctx, th.accent2, lw * 0.8) }
        blob(ctx, 0.3 * m, -1.05 * m * size, 0.05 * m, 0.08 * m, seed + 9, 0.1); ink(ctx, 'rgba(255,255,255,0.8)', 0)
        line(ctx, 0, 0, 0, -0.3 * m * size, lw * 0.4, seed + 8)
      }
      break
    }
    case 'footprints': {
      if (t.armed || going) {
        for (let k = 0; k < 4; k++) { ctx.globalAlpha = going ? 1 - clamp01(a) : 0.9; blob(ctx, (k * 0.45 - 0.7) * m, -0.04 * m - (k % 2) * 0.08 * m, 0.14 * m, 0.06 * m, seed + k, 0.3); ink(ctx, '#7ab8ff', lw * 0.4, '#3a6ab0') }
        ctx.globalAlpha = 1
      } else if (!t.spent) {
        // a bucket and a mop
        path(ctx, [[-0.25 * m, 0], [-0.3 * m, -0.5 * m], [0.3 * m, -0.5 * m], [0.25 * m, 0]], true, seed, 0.4); ink(ctx, '#8aa0c0', lw * 0.8)
        line(ctx, 0.15 * m, -0.4 * m, 0.55 * m, -1.6 * m, lw * 0.8, seed + 1, '#8a6a48')
      }
      break
    }
    case 'bulb': break // drawn with the lamps
    case 'jars': case 'cubes': {
      const fall = going ? ease.in(clamp01(a / 0.5)) : settled ? 1 : 0
      rect(ctx, -0.5 * m, -0.9 * m, 1.0 * m, 0.9 * m, seed, 0.4); ink(ctx, t.kind === 'jars' ? '#d9b37a' : '#fbfaf6', lw * 0.8, INK)
      const items = t.kind === 'jars' ? 3 : 4
      for (let k = 0; k < items; k++) {
        const edge = t.armed ? 0.25 : 0
        const fx = (k - (items - 1) / 2) * 0.3 + edge + fall * (k - 1) * 0.5
        const fy = -0.9 - (t.kind === 'cubes' ? (k % 2 ? 0.6 : 0.25) + (t.armed ? k * 0.18 : 0) : 0.3) + fall * 0.85
        ctx.save(); ctx.translate(fx * m, fy * m); ctx.rotate(fall * (k + 1) * 0.7)
        if (t.kind === 'jars') { blob(ctx, 0, 0, 0.13 * m, 0.22 * m, seed + k, 0.3); ink(ctx, k === 1 ? th.accent : '#c0884a', lw * 0.7); blob(ctx, 0, -0.25 * m, 0.08 * m, 0.08 * m, seed + 5 + k, 0.2); ink(ctx, GOLD, lw * 0.5) }
        else { rect(ctx, -0.15 * m, -0.15 * m, 0.3 * m, 0.3 * m, seed + k, 0.2); ink(ctx, [th.accent, th.accent2, GOLD, MINT][k], lw * 0.6) }
        ctx.restore()
      }
      break
    }
    case 'mummy': {
      rect(ctx, -0.45 * m, -2.4 * m, 0.9 * m, 2.4 * m, seed, 0.5); ink(ctx, 'rgba(200,230,255,0.25)', lw * 0.7)
      const arms = going ? clamp01(a / 0.4) : 0
      blob(ctx, 0, -1.1 * m, 0.28 * m, 0.95 * m, seed + 1, 0.4); ink(ctx, '#ece3cc', lw * 0.8)
      blob(ctx, 0, -2.05 * m, 0.2 * m, 0.22 * m, seed + 2, 0.3); ink(ctx, '#ece3cc', lw * 0.8)
      for (let k = 0; k < 6; k++) line(ctx, -0.25 * m, (-0.4 - k * 0.3) * m, 0.25 * m, (-0.5 - k * 0.3) * m, lw * 0.4, seed + k, '#b9ae92', 0.3)
      if (t.armed || going) { path(ctx, [[0.2 * m, -1.4 * m], [0.5 * m, -1.0 * m + Math.sin(time * 4) * 0.1 * m], [0.4 * m, -0.4 * m]], false, seed + 9, 0.4); ink(ctx, null, lw * 0.9, '#ece3cc') }
      if (arms > 0) for (const k of [-1, 1]) { path(ctx, [[k * 0.2 * m, -1.6 * m], [k * (0.3 + arms * 0.3) * m, -1.7 * m], [k * (0.4 + arms * 0.5) * m, -1.75 * m]], false, seed + 10 + k, 0.3); ink(ctx, null, lw * 2, '#ece3cc') }
      for (const ex of [-0.07, 0.07]) { blob(ctx, ex * m, -2.08 * m, 0.035 * m, going ? 0.05 * m : 0.02 * m, seed + 12, 0.1); ink(ctx, going ? '#ff4060' : INK, 0) }
      break
    }
    case 'shields': {
      for (let k = 0; k < 3; k++) {
        const fall = going ? ease.in(clamp01((a - k * 0.1) / 0.4)) : settled ? 1 : 0
        const sx = (k - 1) * 0.6 * m + fall * (k - 1) * 0.6 * m, sy = -2.9 * m + fall * 2.55 * m
        ctx.save(); ctx.translate(sx, sy); ctx.rotate((t.armed ? Math.sin(time * 12 + k) * 0.15 : 0) + fall * (k - 1) * 1.2)
        blob(ctx, 0, 0, 0.3 * m, 0.3 * m, seed + k, 0.4); ink(ctx, [th.accent, th.accent2, '#9aa0b8'][k], lw * 0.8)
        blob(ctx, 0, 0, 0.08 * m, 0.08 * m, seed + 4 + k, 0.2); ink(ctx, '#d6d9e4', lw * 0.5)
        ctx.restore()
      }
      break
    }
    case 'banner': {
      const drop = going ? ease.in(clamp01(a / 0.5)) : settled ? 1 : 0
      const top = -4.2 * m + drop * 2.6 * m
      line(ctx, -0.6 * m, -4.2 * m, 0.6 * m, -4.2 * m, lw, seed, '#6a5a3a')
      const wave = Math.sin(time * 3) * 0.05 * m + (t.armed ? Math.sin(time * 9) * 0.06 * m : 0)
      path(ctx, [[-0.5 * m, top], [0.5 * m, top], [0.5 * m + wave, top + 1.8 * m], [0, top + 1.5 * m], [-0.5 * m + wave, top + 1.8 * m]], true, seed + 1, 0.6)
      ink(ctx, th.accent, lw)
      blob(ctx, 0, top + 0.7 * m, 0.22 * m, 0.22 * m, seed + 2, 0.3); ink(ctx, th.accent2, lw * 0.5)
      if (going || settled) for (const ex of [-0.15, 0.15]) { blob(ctx, ex * m, top + 0.65 * m, 0.08 * m, 0.1 * m, seed + 3, 0.2); ink(ctx, '#fff', lw * 0.4); blob(ctx, ex * m, top + 0.67 * m, 0.03 * m, 0.04 * m, seed + 4, 0.1); ink(ctx, INK, 0) }
      break
    }
    case 'owl': {
      line(ctx, 0, 0, 0, -1.4 * m, lw * 1.2, seed, '#6a5a3a')
      line(ctx, -0.4 * m, -1.4 * m, 0.4 * m, -1.4 * m, lw * 1.2, seed + 1, '#6a5a3a')
      const spread = going ? Math.sin(clamp01(a / 0.6) * Math.PI) : 0
      for (const k of [-1, 1]) { path(ctx, [[k * 0.15 * m, -1.9 * m], [k * (0.3 + spread * 0.6) * m, (-1.8 - spread * 0.4) * m], [k * 0.25 * m, -1.5 * m]], true, seed + 2 + k, 0.3); ink(ctx, '#8a6a48', lw * 0.7) }
      blob(ctx, 0, -1.75 * m, 0.28 * m, 0.38 * m, seed + 4, 0.4); ink(ctx, '#a08060', lw)
      const turn = t.armed ? Math.PI : going ? a * 20 : 0
      const face = Math.cos(turn)
      for (const ex of [-0.1, 0.1]) { blob(ctx, ex * m * face, -1.95 * m, 0.09 * m, 0.09 * m, seed + 5, 0.2); ink(ctx, going ? LIGHT : '#f4e6b0', lw * 0.4); blob(ctx, ex * m * face, -1.95 * m, 0.035 * m, 0.035 * m, seed + 6, 0.1); ink(ctx, INK, 0) }
      break
    }
    case 'whale': {
      // a whale jaw hanging from the ceiling on chains
      const drop = going ? ease.in(clamp01(a / 0.4)) * 0.9 : settled ? 0.9 : t.armed ? 0.15 : 0
      for (const k of [-1, 1]) line(ctx, k * 0.9 * m, -4.6 * m, k * 0.9 * m, (-3.6 + drop) * m, lw * 0.5, seed + k, '#8a84a0')
      path(ctx, [[-1.3 * m, (-3.5 + drop) * m], [0, (-3.0 + drop) * m], [1.3 * m, (-3.5 + drop) * m], [1.1 * m, (-3.65 + drop) * m], [0, (-3.25 + drop) * m], [-1.1 * m, (-3.65 + drop) * m]], true, seed + 3, 0.6)
      ink(ctx, '#efe6cf', lw * 0.8)
      for (let k = -3; k <= 3; k++) line(ctx, k * 0.3 * m, (-3.2 + drop - Math.abs(k) * 0.05) * m, k * 0.3 * m, (-3.05 + drop) * m, lw * 0.5, seed + 5 + k, '#bdb39a', 0.2)
      break
    }
    case 'dino': dino(ctx, t, m, lw, time, going, a, settled, seed); break
    case 'mobile': {
      line(ctx, 0, -4.6 * m, 0, -3.9 * m, lw * 0.5, seed)
      const spin = going ? a * 14 : t.armed ? Math.sin(time * 2) * 1.5 : Math.sin(time * 0.6) * 0.3
      for (let k = 0; k < 3; k++) {
        const ang = spin + (k * Math.PI * 2) / 3
        const hx = Math.cos(ang) * 0.7 * m, hy = -3.9 * m + k * 0.35 * m
        line(ctx, 0, -3.9 * m, hx, hy, lw * 0.4, seed + k)
        line(ctx, hx, hy, hx, hy + 0.35 * m, lw * 0.3, seed + 5 + k)
        blob(ctx, hx, hy + 0.5 * m, 0.16 * m * Math.max(0.3, Math.abs(Math.sin(ang + 1))), 0.16 * m, seed + 9 + k, 0.3)
        ink(ctx, [th.accent, th.accent2, GOLD][k], lw * 0.5)
      }
      break
    }
    case 'tv': {
      rect(ctx, -0.35 * m, -0.7 * m, 0.7 * m, 0.7 * m, seed, 0.3); ink(ctx, '#d6d0c4', lw * 0.6)
      rect(ctx, -0.55 * m, -1.65 * m, 1.1 * m, 0.9 * m, seed + 1, 0.4); ink(ctx, '#5a5266', lw)
      rect(ctx, -0.45 * m, -1.55 * m, 0.9 * m, 0.7 * m, seed + 2, 0.3)
      ink(ctx, going ? '#fff' : t.armed ? '#c8c4d8' : '#3a3550', lw * 0.4)
      if (t.armed) for (let k = 0; k < 10; k++) { ctx.fillStyle = hash(k, Math.floor(time * 20)) > 0 ? '#fff' : '#5a5570'; ctx.fillRect((hash(k, 3, Math.floor(time * 15)) * 0.4) * m - 0.04 * m, -1.2 * m + hash(k, 4, Math.floor(time * 15)) * 0.3 * m, 0.08 * m, 0.04 * m) }
      if (going) { for (const ex of [-0.15, 0.15]) { blob(ctx, ex * m, -1.3 * m, 0.08 * m, 0.1 * m, seed + 3, 0.2); ink(ctx, INK, 0) } blob(ctx, 0, -1.05 * m, 0.15 * m, 0.08 * m, seed + 4, 0.2); ink(ctx, INK, 0) }
      line(ctx, -0.2 * m, -1.65 * m, -0.35 * m, -1.95 * m, lw * 0.4, seed + 5)
      line(ctx, 0.2 * m, -1.65 * m, 0.35 * m, -1.95 * m, lw * 0.4, seed + 6)
      break
    }
  }
  // the moment it goes off: it shakes
  if (jolt) ctx.translate(jolt * 4, 0)
  ctx.restore()
  // the prop "breathes" while it waits to be used
  if (!t.armed && !t.spent && !t.passive && t.kind !== 'dino' && sim.monster.floor === t.floor && Math.abs(sim.monster.x - t.x) < 1.2 && !sim.monster.inside) {
    ctx.save(); ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 6)
    path(ctx, [[x - 0.25 * m, Y(t.floor * FLOOR_H + propTop(t) + 0.2)], [x, Y(t.floor * FLOOR_H + propTop(t) + 0.05)], [x + 0.25 * m, Y(t.floor * FLOOR_H + propTop(t) + 0.2)]], false, seed + 50, 0.3)
    ink(ctx, null, lw * 0.8, '#fff')
    ctx.restore()
  }
}

function dino(ctx: CanvasRenderingContext2D, t: Trap, m: number, lw: number, time: number, going: boolean, a: number, settled: boolean, seed: number) {
  // a long-necked plant-eater's bones, reaching up through the gallery into the floor above
  const lunge = going ? Math.sin(clamp01(a / 1.0) * Math.PI) : 0
  const wob = t.armed ? Math.sin(time * 7) * 0.05 * m : 0
  const bone = '#f1e8d0'
  rect(ctx, -2.6 * m, -0.35 * m, 5.2 * m, 0.35 * m, seed, 0.6); ink(ctx, '#8a7a9a', lw * 0.7)
  // legs
  for (const lx of [-1.6, -0.9, 0.9, 1.6]) { path(ctx, [[lx * m, -0.35 * m], [lx * 1.05 * m + wob, -1.6 * m], [lx * m, -2.6 * m]], false, seed + lx, 0.5); ink(ctx, null, lw * 1.6, bone) }
  // body: spine and ribs
  path(ctx, [[-2.4 * m, -2.4 * m], [-1.2 * m, -3.0 * m], [0.6 * m, -3.1 * m], [1.8 * m, -2.8 * m]], false, seed + 1, 0.5); ink(ctx, null, lw * 1.6, bone)
  for (let k = 0; k < 7; k++) { const rx = -1.5 + k * 0.45; path(ctx, [[rx * m, -3.0 * m], [(rx + 0.15) * m + wob, -2.4 * m], [rx * m, -1.9 * m]], false, seed + 2 + k, 0.3); ink(ctx, null, lw * 0.9, bone) }
  // tail
  path(ctx, [[-2.4 * m, -2.4 * m], [-3.4 * m, -1.8 * m], [-4.2 * m, -1.2 * m]], false, seed + 9, 0.5); ink(ctx, null, lw * 1.2, bone)
  // neck: rises through the ceiling into the floor above, and lunges forward when it goes off
  const hx = 3.1 + lunge * 1.6, hy = -7.2 + lunge * 0.8
  path(ctx, [[1.8 * m, -2.8 * m], [2.6 * m, -4.4 * m], [2.8 * m + wob, -5.9 * m], [hx * m, hy * m]], false, seed + 10, 0.5); ink(ctx, null, lw * 2, bone)
  for (let k = 0; k < 6; k++) { const nx = 2.0 + k * 0.17, ny = -3.2 - k * 0.65; line(ctx, nx * m, ny * m, (nx + 0.25) * m, (ny + 0.05) * m, lw * 0.8, seed + 11 + k, bone, 0.2) }
  // skull
  ctx.save(); ctx.translate(hx * m, hy * m); ctx.rotate(lunge * 0.4)
  path(ctx, [[-0.2 * m, 0], [0.2 * m, -0.35 * m], [0.85 * m, -0.25 * m], [0.95 * m, 0.05 * m], [0.3 * m, 0.2 * m]], true, seed + 20, 0.4); ink(ctx, bone, lw)
  const jaw = going ? Math.abs(Math.sin(a * 10)) * 0.3 : 0
  path(ctx, [[0.1 * m, 0.15 * m], [0.85 * m, (0.1 + jaw) * m], [0.3 * m, (0.3 + jaw) * m]], true, seed + 21, 0.3); ink(ctx, bone, lw * 0.8)
  blob(ctx, 0.35 * m, -0.12 * m, 0.08 * m, 0.08 * m, seed + 22, 0.1); ink(ctx, going ? '#ff4060' : INK, 0)
  ctx.restore()
  // the bolts, glinting when undone
  if (t.armed) for (const bx of [-1.6, 1.6]) sparkle(ctx, bx * m, -0.5 * m, 0.15 * m, time)
  void settled
}

// ---------- guards ----------
// When the whole building is shrunk onto a phone, the people grow a little so they stay readable.
export function zoom(s: number) { return s < 32 ? Math.min(1.6, 32 / s) : 1 }
function guard(ctx: CanvasRenderingContext2D, g: Guard, X: (x: number) => number, Y: (y: number) => number, s: number, time: number, sim: Sim) {
  const fright = g.state === 'scared' ? 1 : g.state === 'flee' ? 1 : g.state === 'alert' ? 0.25 : 0
  const spin = g.state === 'flee' && g.stateT > 0 ? 1 : 0
  const run = g.state === 'flee' && g.stateT <= 0
  const walking = g.walking || run
  const phase = walking ? g.x * (run ? 2.2 : 2.6) : NaN
  const seed = sim.guards.indexOf(g) * 7 + 3
  drawGuard(ctx, X(g.x), Y(g.y), s * 1.9, { type: g.type, dir: g.dir, walk: phase, fright, spin, run, alert: g.alerted || g.state === 'investigate' || g.state === 'called', sees: g.sees, play: g.state === 'distracted' && !g.route.length, torchOn: torchOn(g) }, time, seed)
}

function guardMarks(ctx: CanvasRenderingContext2D, g: Guard, X: (x: number) => number, Y: (y: number) => number, s: number, lw: number, time: number) {
  const gx = X(g.x), top = Y(g.y) - (g.type === 'dog' ? 1.3 : 2.75) * s
  if (g.type !== 'dog' && g.state !== 'flee') {
    // the fear bar: one box per scare he can take
    const n = g.threshold, w = s * 0.24, gap = s * 0.06
    const x0 = gx - (n * w + (n - 1) * gap) / 2
    for (let k = 0; k < n; k++) {
      rect(ctx, x0 + k * (w + gap), top, w, w, 120 + k + g.x, 0.4)
      const full = k < g.fear
      ink(ctx, full ? '#ff5470' : 'rgba(255,255,255,0.75)', lw * 0.5)
    }
    if (g.fear > 0) {
      // the fear drains with the chain window
      const share = Math.max(0, g.fearT / tune.chainWindow)
      line(ctx, x0, top + w + s * 0.1, x0 + (n * w + (n - 1) * gap) * share, top + w + s * 0.1, lw * 0.6, 130, '#ff5470', 0.2)
    }
  }
  ctx.font = `${Math.max(14, s * 0.7)}px Chewy, "Patrick Hand", cursive`
  ctx.textAlign = 'center'
  const mark = g.sees ? '!' : g.state === 'scared' ? '!!' : g.state === 'alert' || g.state === 'investigate' || g.state === 'called' ? '?' : g.state === 'distracted' ? '♥' : ''
  if (mark) {
    const bob = Math.sin(time * 8) * s * 0.05
    ctx.lineWidth = lw * 1.2; ctx.strokeStyle = INK; ctx.fillStyle = g.sees ? '#ff3050' : mark === '♥' ? '#ff7a8a' : LIGHT
    ctx.strokeText(mark, gx, top - s * 0.25 + bob); ctx.fillText(mark, gx, top - s * 0.25 + bob)
  }
  if (g.state === 'called' || (g.state === 'alert' && g.stateT > 2)) {
    // radio waves
    for (let k = 1; k <= 3; k++) {
      const r = ((time * 1.5 + k / 3) % 1) * s * 0.9
      ctx.globalAlpha = 1 - r / (s * 0.9)
      ctx.beginPath(); ctx.arc(gx + g.dir * s * 0.3, top + s * 0.5, r, -0.8, 0.8); ctx.strokeStyle = '#fff'; ctx.lineWidth = lw * 0.6; ctx.stroke()
      ctx.globalAlpha = 1
    }
  }
}

// ---------- the monster ----------
function monster(ctx: CanvasRenderingContext2D, sim: Sim, X: (x: number) => number, Y: (y: number) => number, s: number, time: number) {
  const m = sim.monster
  if (m.inside) {
    const t = sim.traps.find((q) => q.id === m.inside)
    if (t && t.kind !== 'plinth') return // its eyes glow in the prop
    if (t) return
  }
  const lw = Math.max(1.5, s * 0.08)
  if (m.transit) {
    const c = sim.level.connectors[m.transit.via]
    if (c.kind === 'duct') {
      // a bump moving through the duct, and two eyes
      const y = c.a.floor === c.b.floor ? m.y + FLOOR_H - SLAB - 0.45 : m.y + 0.9
      blob(ctx, X(m.x), Y(y), s * 0.28, s * 0.22, 140, 0.5)
      ink(ctx, 'rgba(127,220,138,0.5)', lw * 0.5)
      for (const ex of [-0.08, 0.1]) { blob(ctx, X(m.x + ex * m.dir), Y(y + 0.03), s * 0.05, s * 0.05, 141, 0.1); ink(ctx, LIGHT, 0) }
      return
    }
  }
  const shadow = !lit(sim, m.floor, m.x, tune)
  const busy = m.busy
  const phase = m.walking ? m.x * 3.2 : NaN
  drawMonster(ctx, X(m.x), Y(m.y), s * 1.25, { dir: m.dir, walk: phase, dark: shadow, carry: sim.hasPiece, tiptoe: m.walking, look: busy ? 0.4 : 0, squash: busy ? 0.92 + Math.sin(time * 14) * 0.05 : 1 }, time)
  if (busy) {
    // a progress ring above its head
    const p = busy.t / busy.total
    const cx = X(m.x), cy = Y(m.y) - 1.75 * s
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.22, 0, Math.PI * 2); ctx.fillStyle = 'rgba(42,34,56,0.6)'; ctx.fill()
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.22, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); ctx.strokeStyle = MINT; ctx.lineWidth = lw * 1.2; ctx.stroke()
  }
}

// ---------- the night ----------
function night(ctx: CanvasRenderingContext2D, sim: Sim, cam: Cam, time: number) {
  const { s, ox, oy } = cam
  const X = (x: number) => ox + x * s, Y = (y: number) => oy - y * s
  const L = sim.level
  const w = ctx.canvas.width, h = ctx.canvas.height
  if (!dark) dark = document.createElement('canvas')
  if (dark.width !== w || dark.height !== h) { dark.width = w; dark.height = h }
  const d = dark.getContext('2d')!
  d.setTransform(ctx.getTransform())
  const tf = ctx.getTransform()
  d.clearRect(-tf.e / tf.a, -tf.f / tf.d, w / tf.a, h / tf.d)
  const lightsOn = sim.caught ? clamp01(sim.caught.t * 3) : 0
  d.globalCompositeOperation = 'source-over'
  d.fillStyle = `rgba(52, 34, 112, ${0.6 * (1 - lightsOn)})`
  L.floors.forEach((f, i) => d.fillRect(X(f.x0 - 0.1), Y(i * FLOOR_H + FLOOR_H - SLAB + 0.05), (f.x1 - f.x0 + 0.2) * s, (FLOOR_H - SLAB + 0.1) * s))
  // cut out the light
  d.globalCompositeOperation = 'destination-out'
  const cones: [number, number, number, number, number, number][] = [] // floor, x at top, half-width top, x at bottom, half-width bottom, height of top
  for (const l of L.lamps) if (sim.lampsOn[l.id]) cones.push([l.floor, l.x, 0.25, l.x, l.r, FLOOR_H - SLAB - 0.85])
  for (const g of sim.guards) if (g.type === 'torch' && torchOn(g) && !g.transit) {
    const reach = tune.torchReach
    cones.push([g.floor, g.x + g.dir * 0.5, 0.05, g.x + g.dir * reach * 0.6, reach * 0.4, 1.25])
  }
  for (const [floor, xt, wt, xb, wb, ht] of cones) {
    const y0 = floor * FLOOR_H
    const grad = d.createLinearGradient(0, Y(y0 + ht), 0, Y(y0))
    grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(1, 'rgba(0,0,0,0.95)')
    d.fillStyle = grad
    d.beginPath(); d.moveTo(X(xt - wt), Y(y0 + ht)); d.lineTo(X(xt + wt), Y(y0 + ht)); d.lineTo(X(xb + wb), Y(y0)); d.lineTo(X(xb - wb), Y(y0)); d.closePath(); d.fill()
  }
  // torch beams are thin cones from the hand: draw them properly as wedges
  for (const g of sim.guards) if (g.type === 'torch' && torchOn(g) && !g.transit) {
    const y0 = g.y
    d.beginPath(); d.moveTo(X(g.x + g.dir * 0.55), Y(y0 + 1.25)); d.lineTo(X(g.x + g.dir * tune.torchReach), Y(y0 + 2.3)); d.lineTo(X(g.x + g.dir * tune.torchReach), Y(y0)); d.closePath(); d.fill()
  }
  d.globalCompositeOperation = 'source-over'
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(dark, 0, 0); ctx.restore()
  // warm glow in the light
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  for (const [floor, xt, wt, xb, wb, ht] of cones) {
    const y0 = floor * FLOOR_H
    const grad = ctx.createLinearGradient(0, Y(y0 + ht), 0, Y(y0))
    grad.addColorStop(0, 'rgba(255, 200, 80, 0.6)'); grad.addColorStop(1, 'rgba(255, 220, 140, 0.25)')
    ctx.fillStyle = grad
    ctx.beginPath(); ctx.moveTo(X(xt - wt), Y(y0 + ht)); ctx.lineTo(X(xt + wt), Y(y0 + ht)); ctx.lineTo(X(xb + wb), Y(y0)); ctx.lineTo(X(xb - wb), Y(y0)); ctx.closePath(); ctx.fill()
  }
  ctx.globalCompositeOperation = 'source-over'
  for (const [floor, xt, wt, xb, wb, ht] of cones) {
    const y0 = floor * FLOOR_H
    ctx.fillStyle = 'rgba(255, 222, 96, 0.3)'
    ctx.beginPath(); ctx.moveTo(X(xt - wt), Y(y0 + ht)); ctx.lineTo(X(xt + wt), Y(y0 + ht)); ctx.lineTo(X(xb + wb), Y(y0)); ctx.lineTo(X(xb - wb), Y(y0)); ctx.closePath(); ctx.fill()
  }
  ctx.globalCompositeOperation = 'multiply'
  for (const g of sim.guards) if (g.type === 'torch' && torchOn(g) && !g.transit) {
    ctx.fillStyle = 'rgba(255, 220, 120, 0.55)'
    ctx.beginPath(); ctx.moveTo(X(g.x + g.dir * 0.55), Y(g.y + 1.25)); ctx.lineTo(X(g.x + g.dir * tune.torchReach), Y(g.y + 2.3)); ctx.lineTo(X(g.x + g.dir * tune.torchReach), Y(g.y)); ctx.closePath(); ctx.fill()
  }
  ctx.restore()
  // the light's edge, inked
  ctx.save(); ctx.globalAlpha = 0.5
  for (const [floor, xt, wt, xb, wb, ht] of cones) {
    const y0 = floor * FLOOR_H
    line(ctx, X(xt - wt), Y(y0 + ht), X(xb - wb), Y(y0), Math.max(1, s * 0.04), floor * 31 + xb, '#e8b84a', 0.6)
    line(ctx, X(xt + wt), Y(y0 + ht), X(xb + wb), Y(y0), Math.max(1, s * 0.04), floor * 37 + xb, '#e8b84a', 0.6)
  }
  ctx.restore()
  if (lightsOn > 0) { ctx.save(); ctx.fillStyle = `rgba(255, 236, 150, ${0.35 * lightsOn * (0.7 + 0.3 * Math.sin(time * 30))})`; ctx.fillRect(X(-1), Y(L.floors.length * FLOOR_H + 0.5), (L.width + 2) * s, (L.floors.length * FLOOR_H + 1) * s); ctx.restore() }
}

// ---------- the chain line and effects ----------
function chainLine(ctx: CanvasRenderingContext2D, sim: Sim, X: (x: number) => number, Y: (y: number) => number, s: number, time: number) {
  if (sim.chain.length < 2) return
  const fired = sim.traps.filter((t) => t.age < tune.chainWindow * sim.chain.length && t.fired > 0).sort((a, b) => b.age - a.age).slice(-sim.chain.length)
  if (fired.length < 2) return
  ctx.save()
  ctx.setLineDash([s * 0.2, s * 0.15]); ctx.lineDashOffset = -time * s * 2
  ctx.strokeStyle = '#ffe680'; ctx.lineWidth = Math.max(2, s * 0.1); ctx.lineCap = 'round'
  ctx.globalAlpha = 0.85
  ctx.beginPath()
  fired.forEach((t, i) => { const px = X(t.x), py = Y(t.floor * FLOOR_H + propTop(t) * 0.6); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py) })
  ctx.stroke()
  ctx.restore()
}

function drawFx(ctx: CanvasRenderingContext2D, e: Fx, X: (x: number) => number, Y: (y: number) => number, s: number, lw: number) {
  const p = e.t / e.life
  const x = X(e.x), y = Y(e.y)
  ctx.save()
  ctx.globalAlpha = 1 - p
  if (e.kind === 'burst') {
    // impact lines, like a cartoon crash
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + e.seed
      const r0 = s * (0.4 + p * 0.8), r1 = s * (0.9 + p * 1.6)
      line(ctx, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, lw * (1.4 - p), e.seed + k, k % 2 ? LIGHT : '#fff', 0.5)
    }
    if (e.n && e.n > 1) {
      ctx.font = `${Math.max(14, s * (0.7 + e.n * 0.06))}px Chewy, "Patrick Hand", cursive`; ctx.textAlign = 'center'
      ctx.lineWidth = lw * 1.4; ctx.strokeStyle = INK; ctx.fillStyle = LIGHT
      ctx.strokeText(`×${e.n}`, x, y - s * (1 + p)); ctx.fillText(`×${e.n}`, x, y - s * (1 + p))
    }
  } else if (e.kind === 'dust') {
    for (let k = 0; k < 5; k++) { blob(ctx, x + (k - 2) * s * 0.3 * (1 + p), y - p * s * 0.4 - Math.abs(k - 2) * s * 0.05, s * (0.15 + p * 0.2), s * (0.12 + p * 0.15), e.seed + k, 0.5); ink(ctx, 'rgba(230,220,240,0.8)', lw * 0.4, '#8a84a0') }
  } else if (e.kind === 'sweat') {
    for (let k = 0; k < 4; k++) { const a = -Math.PI / 2 + (k - 1.5) * 0.5; blob(ctx, x + Math.cos(a) * s * (0.4 + p), y - s * 2 + Math.sin(a) * s * (0.4 + p) + p * p * s, s * 0.07, s * 0.11, e.seed + k, 0.2); ink(ctx, '#9fd8ff', lw * 0.3) }
  } else if (e.kind === 'keys') {
    sparkle(ctx, x, y - p * s, s * 0.3 * (1 - p), p * 10)
  } else if (e.kind === 'puff') {
    blob(ctx, x, y - p * s * 0.5, s * (0.3 + p * 0.5), s * (0.3 + p * 0.4), e.seed, 0.6); ink(ctx, 'rgba(200,190,220,0.7)', 0)
  }
  ctx.restore()
}

export function onEvent(sim: Sim, type: string, id?: string, n?: number) {
  const trap = sim.traps.find((t) => t.id === id)
  const g = sim.guards.find((q) => q.id === id)
  if (type === 'fire' && trap) addFx('burst', trap.x, trap.floor * FLOOR_H + Math.min(3, propTop(trap) * 0.6), 0.7, n)
  if (type === 'scare' && g) addFx('sweat', g.x, g.y, 0.8)
  if (type === 'flee' && g) { addFx('dust', g.x, g.y + 0.2, 1.2) }
  if (type === 'keys') addFx('keys', sim.monster.x, sim.monster.y + 1.5, 0.8)
  if (type === 'armed' && trap) addFx('puff', trap.x, trap.floor * FLOOR_H + 1, 0.6)
}
