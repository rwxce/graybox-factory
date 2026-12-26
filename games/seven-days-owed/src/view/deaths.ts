// How a monster dies of anything but the sword: crushed, nailed, burnt to ash, frozen and broken, and so on. The sword's cut is in cleave.ts.
// Nothing here is a new drawing. Each way takes the pixels of the monster's own picture and moves or recolours them, so you always see who it was.
import type { Corpse } from '../sim/core.ts'
import { BODY } from '../sim/body.ts'
import type { Way } from '../weight.ts'
import { cut, look, type Sheet } from './assets.ts'
import { bayer, hash, hex, keep, paint, RAMP, C, type RampName, type RGB } from './pal.ts'
import { body, shine } from './stage.ts'

/** dir: the side the blow went to, 1 or -1. turn: its line on the screen. by: what did it. */
export type Death = { way: Way; turn: number; dir: number; by: string; rank: number }
// How it is set apart from what is round it. Alone: a white rim. In a pile: 'outline' draws one white rim round them all, before any body, and 'among' a dark line round each.
export type Rim = 'none' | 'alone' | 'outline' | 'among'
export const CROSS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, ROUND = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const
export const LASTS = 0.5 // fixed: seconds from the end of the stop until what is left lies on the ground
const R = 80, FOOT = 116, WIDE = R * 2, HIGH = FOOT + 34, STEPS = 12 // fixed: room for a thrown knight, where the foot stands in it, and pictures from the stop to the ground

type Px = { x: number; y: number; c: RGB; l: number } // from the foot, already turned to its side; l: how bright, 0 to 1
type Pen = (x: number, y: number, c: RGB, lit?: boolean, apart?: boolean) => void // lit: it shines in the dark. apart: not the body, so it gets no white rim
// h: 0-3 while the world stands still, q: 0-1 from there to the ground. tall, wide, mid: of the drawn body.
type Scene = { px: (anim: string, i: number) => Px[]; pen: Pen; h: number; q: number; tall: number; wide: number; mid: number; dir: number; turn: number; by: string; first: boolean } // first: the nearest of those that die of one blow. What the blow does to the ground or the air is drawn once

const sources = new Map<string, Px[]>()
function source(s: Sheet, anim: string, i: number, flip: boolean): Px[] {
  const key = `${s.name}|${anim}|${i}|${flip}`, have = sources.get(key); if (have) return have
  const k = cut(s, anim, i), d = look(s, 'base').getContext('2d')!.getImageData(k.x, k.y, k.w, k.h).data, out: Px[] = []
  for (let y = 0; y < k.h; y++) for (let x = 0; x < k.w; x++) { const o = (y * k.w + x) * 4; if (d[o + 3] > 60) out.push({ x: flip ? k.fx - x - 1 : x - k.fx, y: y - k.fy, c: [d[o], d[o + 1], d[o + 2]], l: (d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11) / 255 }) }
  sources.set(key, out); return out
}

// ---------- small tools ----------
const ramps = Object.fromEntries(Object.entries(RAMP).map(([n, l]) => [n, l.map(hex)])) as Record<RampName, RGB[]>, night = hex(C.night)
const mix = (a: RGB, b: RGB, k: number): RGB => { k = clamp(k); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] }
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const shade = (r: RampName, l: number) => ramps[r][Math.round(4 - clamp(l * 1.5) * 4)]
const coal = (p: Px): RGB => mix(night, ramps.dust[2], p.l * 1.1)
/** Turns the picture round a point. Four samples to a pixel, so no holes open. */
function turned(px: Px[], ang: number, x0: number, y0: number, pen: (x: number, y: number, p: Px) => void) {
  const c = Math.cos(ang), s = Math.sin(ang)
  for (const p of px) for (const a of [0.25, 0.75]) for (const b of [0.25, 0.75]) { const x = p.x + a - x0, y = p.y + b - y0; pen(Math.floor(x0 + x * c - y * s), Math.floor(y0 + x * s + y * c), p) }
}
const stroke = (x0: number, y0: number, x1: number, y1: number, put: (x: number, y: number, k: number) => void) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) put(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), i / n) }
/** A shaft with its point at x, y, coming from the angle a. */
function shaft(pen: Pen, x: number, y: number, a: number, long: number, fat: boolean, feather = true) {
  const ca = Math.cos(a), sa = Math.sin(a), k = ramps.bone
  for (const o of fat ? [-1, 0, 1, 2] : [-1, 0, 1]) stroke(x, y + o, x - ca * long, y - sa * long + o, (u, v) => { pen(u, v, night) })
  for (const o of fat ? [0, 1] : [0]) stroke(x, y + o, x - ca * long, y - sa * long + o, (u, v, t) => pen(u, v, t < 0.18 ? k[0] : k[o ? 2 : 1], true))
  if (feather) for (const o of [-2, 2]) stroke(x - ca * long * 0.8 - sa * o, y - sa * long * 0.8 + ca * o, x - ca * long - sa * o, y - sa * long + ca * o, (u, v) => pen(u, v, ramps.teal[1], true))
}
/** Falls to its knees and lies: the monster's own three drawings of dying. */
const sag = (s: Scene) => s.px('die', s.q < 0.3 ? 0 : s.q < 0.65 ? 1 : 2)
const jag = (i: number, y: number) => (hash(i, Math.floor(y / 6)) - 0.5) * 13
/** Pieces of the picture that slide apart and drop. */
function pieces(s: Scene, px: Px[], part: (p: Px) => number, colour: (p: Px, edge: boolean) => [RGB, boolean], spread: number) {
  const of = new Map<number, { x: number; n: number; low: number }>(), id = new Map<number, number>()
  for (const p of px) { const i = part(p), o = of.get(i) ?? { x: 0, n: 0, low: -999 }; o.x += p.x; o.n++; o.low = Math.max(o.low, p.y); of.set(i, o); id.set(p.y * 512 + p.x, i) }
  const out = 1 - (1 - s.q) ** 2
  for (const p of px) {
    const i = part(p), o = of.get(i)!, cx = o.x / o.n, late = hash(i, 5) * 0.25, drop = clamp((s.q - late) / (1 - late)) ** 2, near = (a: number, b: number) => { const v = id.get((p.y + b) * 512 + p.x + a); return v !== undefined && v !== i }
    const [c, lit] = colour(p, near(1, 0) || near(0, 1))
    s.pen(Math.round(p.x + (cx * spread + s.dir * 5 + (hash(i, 9) - 0.5) * 10) * out), Math.round(p.y + Math.max(0, -o.low + (hash(i, 3) - 0.5) * 6) * drop), c, lit)
  }
}
/** Burnt or rotten: a line climbs from the feet, and what it has passed falls in a heap. */
function eaten(s: Scene, front: [RGB, RGB], turnedTo: (p: Px) => RGB, sparks: RGB, heap: number, spread: number) {
  const up = (s.q > 0 ? 0.72 + s.q * 1.4 : [0.2, 0.4, 0.56, 0.7][s.h]) * (s.tall + 6), d = clamp((s.q - 0.12) / 0.88)
  for (const p of s.px('hurt', 0)) {
    const edge = up + (hash(p.x, 3) - 0.5) * 7 + p.y, k = clamp(d * 1.35 - hash(p.x >> 1, 8) * 0.35)
    if (d > 0 && hash(p.x, p.y) < d * 0.35) continue
    const x = Math.round(p.x * (1 + spread * k * k)), y = Math.round(p.y * (1 - (1 - heap) * k * k))
    if (edge < 0) s.pen(x, y, p.c); else if (edge < 2.5) s.pen(x, y, front[edge < 1 ? 0 : 1], true); else if (hash(p.x + 7, p.y) < 0.05) s.pen(x, y, sparks, true); else s.pen(x, y, turnedTo(p))
  }
}

// ---------- the ways ----------
const WAYS: Record<Exclude<Way, 'cut'>, (s: Scene) => void> = {
  // The greatsword takes the upper half with it. The legs stand a moment longer.
  sunder(s) {
    const up = -s.mid, over = (p: Px) => (p.x * -Math.sin(s.turn) + (p.y - up) * Math.cos(s.turn)) * (Math.cos(s.turn) < 0 ? -1 : 1), px = s.px('hurt', 0), gap = [1, 3, 5, 7][s.h], edge = s.q > 0.85 ? 0 : 1.6, out = 1 - (1 - s.q) ** 2, give = clamp((s.q - 0.35) / 0.65) ** 2
    for (const p of px) { const d = over(p); if (d >= 0) s.pen(Math.round(p.x - s.dir * 2 * give), Math.round(p.y * (1 - give * 0.5)), d < edge ? ramps.teal[1] : p.c, d < edge) }
    const x0 = s.dir * (gap + 27 * out), y0 = s.q > 0 ? -Math.sin(Math.min(1, s.q * 1.1) * Math.PI) * 15 - gap * 0.5 + (s.mid * 0.95 + 3) * s.q * s.q : -gap * 0.5
    turned(px.filter((p) => over(p) < 0), s.dir * 2 * out * s.q, 0, up - s.tall * 0.2, (x, y, p) => s.pen(Math.round(x + x0), Math.min(3, Math.round(y + y0)), over(p) > -edge ? ramps.teal[1] : p.c, over(p) > -edge))
  },
  // The scythe hooks it towards you, and what it came for leaves through the cut.
  reap(s) {
    const up = -s.mid, over = (p: Px) => (p.x * -Math.sin(s.turn) + (p.y - up) * Math.cos(s.turn)) * (Math.cos(s.turn) < 0 ? -1 : 1), px = s.px('hurt', 0), gap = [1, 2, 3, 5][s.h], edge = s.q > 0.85 ? 0 : 1.6, out = 1 - (1 - s.q) ** 2, k = s.q * s.q
    for (const p of px) { const d = over(p); if (d >= 0) s.pen(Math.round(p.x + s.dir * 3 * out), Math.round(p.y * (1 - k * 0.45)), d < edge ? ramps.teal[1] : p.c, d < edge) }
    turned(px.filter((p) => over(p) < 0), -s.dir * 1.3 * k, 0, up, (x, y, p) => s.pen(Math.round(x - s.dir * (gap + 14 * out)), Math.min(3, Math.round(y + s.mid * 0.72 * k)), over(p) > -edge ? ramps.teal[1] : p.c, over(p) > -edge))
    if (s.q > 0 && s.q < 0.95) for (const p of px) { const x = Math.round(p.x * (1 - s.q * 0.5) - s.dir * s.q * 8 + Math.sin(p.y * 0.2 + s.q * 8) * s.q * 3), y = Math.round(p.y - 6 - s.q * 34); if (bayer(x, y) < 0.55 - s.q * 0.5) s.pen(x, y, shade('teal', p.l + 0.3), true) }
  },
  // Two axes: two chops that cross, four pieces.
  hew(s) {
    const a = 0.75, up = -s.mid, side = (p: Px, t: number) => (p.x * -Math.sin(t) + (p.y - up) * Math.cos(t) > 0 ? 1 : 0), k = [0, 1, 2, 3][s.h]
    const open = s.q > 0 ? 3 : k, px = s.px('hurt', 0), part = (p: Px) => side(p, a) + (s.h > 0 || s.q > 0 ? 2 * side(p, -a) : 0) // the second axe arrives one picture after the first
    if (s.q > 0) return pieces(s, px, part, (p, e) => (e && s.q < 0.85 ? [ramps.teal[1], true] : [p.c, false]), 1.1)
    for (const p of px) { const i = part(p), sx = i === 1 || i === 2 ? (i === 1 ? -1 : 1) : 0, sy = i === 0 ? -1 : i === 3 ? 1 : 0; s.pen(p.x + Math.round((sx * open) / 2), p.y + Math.round((sy * open) / 2), p.c) }
    for (const t of s.h > 0 ? [a, -a] : [a]) stroke(-Math.cos(t) * s.wide * 0.75, up - Math.sin(t) * s.wide * 0.75, Math.cos(t) * s.wide * 0.75, up + Math.sin(t) * s.wide * 0.75, (x, y) => s.pen(x, y, ramps.teal[0], true))
  },
  // The hammer comes down: flat, in a hole of cracked ground.
  crush(s) {
    const grown = s.q > 0 ? 1 : [0.5, 0.7, 0.85, 1][s.h]
    if (s.first) for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283 + hash(i, 2), long = (s.wide * 0.6 + 8 + hash(i, 4) * 12) * grown; let x = 0, y = 1; for (let j = 1; j <= 4; j++) { const b = a + (hash(i, j + 10) - 0.5) * 0.9, u = x + (Math.cos(b) * long) / 4, v = y + (Math.sin(b) * long * 0.45) / 4; stroke(x, y, u, v, (m, n) => { s.pen(m, n, night, false, true); if (j < 4) s.pen(m, n + 1, ramps.dust[2], false, true) }); x = u; y = v } }
    const bounce = s.q > 0 && s.q < 0.4 ? Math.sin((s.q / 0.4) * Math.PI) * 0.1 : 0, sy = (s.q > 0 ? 0.42 - 0.2 * s.q : [0.78, 0.62, 0.5, 0.42][s.h]) + bounce, sx = 1 + (1 - sy) * 0.6
    for (const p of s.px('hurt', 0)) for (const o of [0, 0.5]) s.pen(Math.floor((p.x + o) * sx), Math.min(2, Math.round(p.y * sy) + 1), p.c)
  },
  // Thrown back by something too big to go through: a bolt that stays in, or only the shove.
  hurl(s) { thrown(s, false) }, bolt(s) { thrown(s, true) },
  // An arrow in the chest. It staggers round it, and lies down with the arrow standing.
  arrow(s) {
    const small = s.by === 'knife', rain = s.by === 'volley', a = rain ? 1.3 * s.dir + (s.dir < 0 ? Math.PI : 0) : s.turn, long = small ? 13 : 25, n = rain ? 3 : 1
    const down = s.q > 0 ? clamp(s.q * 1.4) : 0, y = -s.mid * (1 - down * 0.78), lean = s.q > 0 ? 0 : s.h * 0.055 * s.dir, tilt = a + s.dir * down * 0.85
    const through = (over: boolean) => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 11 - lean * y, v = y + (i % 2) * 5; if (over) shaft(s.pen, x - Math.cos(tilt) * 3, v - Math.sin(tilt) * 3, tilt, long * 0.75, false); else shaft(s.pen, x + Math.cos(tilt) * (small ? 8 : 13), v + Math.sin(tilt) * (small ? 8 : 13), tilt, 10, false, false) } }
    if (s.q < 0.65) through(false) // the point comes out behind it
    for (const p of s.q > 0 ? sag(s) : s.px('hurt', 0)) s.pen(Math.round(p.x - p.y * lean), p.y, p.c)
    through(true)
  },
  // A shot that does not stop: a hole you can see through, and the line of light it left.
  pierce(s) {
    const y = -s.mid * (1 - clamp(s.q * 1.3 - 0.2) * 0.75), r = s.q > 0 ? 4.5 - s.q * 2 : 2.5 + s.h * 0.8, far = s.q > 0 ? 0 : [16, 28, 38, 44][s.h]
    for (const p of s.q > 0.25 ? sag(s) : s.px('hurt', 0)) { const d = Math.hypot(p.x + 0.5, p.y + 0.5 - y); if (d < r) continue; if (d < r + 1.4) s.pen(p.x, p.y, ramps.teal[1], true); else s.pen(p.x + (s.q > 0 ? 0 : Math.round(clamp(1 - d / 12) * s.dir * s.h * 0.6)), p.y, p.c) }
    if (far) for (const o of [0, 1]) stroke(Math.cos(s.turn) * (far - 26), y + Math.sin(s.turn) * (far - 26) + o, Math.cos(s.turn) * far, y + Math.sin(s.turn) * far + o, (x, v) => s.pen(x, v, ramps.teal[o], true))
  },
  // Daggers: three small lines of light, one after another, and it goes down on its knees as if asleep.
  stab(s) {
    for (const p of s.q > 0 ? sag(s) : s.px('hurt', 0)) s.pen(p.x + (s.q > 0 ? 0 : s.h % 2 ? s.dir : 0), p.y, p.c)
    const low = s.q > 0 ? clamp(s.q * 1.5) * 0.7 : 0, size = Math.min(11, s.tall * 0.3)
    for (let i = 0; i <= Math.min(2, s.q > 0 ? 2 : s.h); i++) { const t = [0.6, -0.7, 0.1][i], y = (-s.mid + [7, -8, 0][i] * (s.tall / 44)) * (1 - low), long = size * (1 - s.q * 0.8); stroke(-Math.cos(t) * long, y - Math.sin(t) * long, Math.cos(t) * long, y + Math.sin(t) * long, (x, v, k) => { s.pen(x, v, ramps.teal[Math.abs(k - 0.5) < 0.3 ? 0 : 1], true); if (Math.abs(k - 0.5) < 0.25 && s.q < 0.4) s.pen(x, v + 1, ramps.teal[1], true) }) }
  },
  // Fire climbs from the feet, leaves coal, and the coal falls into a heap of ash.
  ash(s) { eaten(s, [ramps.gold[0], ramps.gold[2]], coal, ramps.gold[2], 0.2, 0.35) },
  rot(s) { eaten(s, [ramps.plague[0], ramps.plague[1]], (p) => mix(ramps.plague[4], ramps.plague[1], p.l * 1.2), ramps.plague[1], 0.1, 0.75) },
  // Ice climbs from the feet to the head, cracks, and the statue breaks.
  shatter(s) {
    const ice = (p: Px): RGB => shade('ice', p.l * 0.95 + 0.02), up = [0.35, 0.7, 1, 1.3][s.h] * (s.tall + 4), n = s.tall < 24 ? 5 : 9
    const seed = Array.from({ length: n }, (_, i) => ({ x: (hash(i, 21) - 0.5) * s.wide, y: -s.tall * (i + 0.5) / n })), part = (p: Px) => { let b = 0, d = 1e9; seed.forEach((o, i) => { const e = Math.hypot(p.x - o.x, (p.y - o.y) * 1.3); if (e < d) { d = e; b = i } }); return b }
    if (s.q > 0) return pieces(s, s.px('hurt', 0), part, (p, e) => (e && s.q < 0.8 ? [ramps.ice[1], true] : [ice(p), false]), 1.3)
    const at = new Map(s.px('hurt', 0).map((p) => [p.y * 512 + p.x, part(p)]))
    for (const p of s.px('hurt', 0)) { const e = up + p.y + (hash(p.x, 6) - 0.5) * 6, i = part(p), crack = s.h > 1 && [at.get(p.y * 512 + p.x + 1), at.get(p.y * 512 + 512 + p.x)].some((o) => o !== undefined && o !== i); if (e < 0) s.pen(p.x, p.y, p.c); else if (crack || (e < 2 && s.h < 3)) s.pen(p.x, p.y, ramps.ice[crack ? 0 : 1], true, false); else s.pen(p.x, p.y, ice(p)) }
  },
  // The bolt goes in at the head and out at the feet; what is left is black, stiff, and falls like a board.
  strike(s) {
    const dark = s.q > 0 ? 1 : [0, 0.45, 0.8, 1][s.h], ang = s.dir * 1.5 * s.q * s.q, vein = (y: number, i: number) => jag(i + 40, y) * 0.8 + (i ? 5 : -3)
    turned(s.px('hurt', 0), ang, 0, 0, (x, y, p) => { const v = s.h + s.q > 0 && (Math.abs(p.x - vein(p.y, 0)) < 0.8 || (p.y > -s.mid && Math.abs(p.x - vein(p.y, 1)) < 0.8)); s.pen(x, Math.min(3, y), v ? ramps.storm[s.q > 0.6 ? 2 : 1] : mix(p.c, coal(p), dark), v) })
    if (s.q === 0 && s.h < 3) for (let y = -FOOT + 2, x = jag(s.h, y); y < -s.tall + 6; y++) { const to = y > -s.tall ? 0 : jag(s.h, y); x += clamp(to - x, -2, 2); for (const o of [-1, 0, 1]) s.pen(Math.round(x) + o, y, ramps.storm[o ? 2 : 0], true) }
  },
  // The rune takes it back, square by square, from the head down.
  unwrite(s) {
    const T = 5, r = s.wide * 0.55 + 6, lit = s.q > 0 ? 1 - s.q * 0.6 : (s.h + 1) / 4 // fixed: T, px of each square
    if (s.first) for (let i = 0; i < 90 * lit; i++) { const a = (i / 90) * 6.283 - 1.57; for (const k of [1, 0.72]) if (k === 1 || i % 6 < 4) s.pen(Math.round(Math.cos(a) * r * k), Math.round(Math.sin(a) * r * k * 0.42) + 1, ramps.teal[s.q > 0.7 ? 3 : 1], true) }
    for (const p of s.px('hurt', 0)) {
      const u = Math.floor(p.x / T), v = Math.floor(p.y / T), late = clamp(1 + (v * T) / (s.tall + 4)) * 0.5 + hash(u, v) * 0.18, k = clamp((s.q - late) / 0.32), ex = p.x - u * T, ey = p.y - v * T, edge = ex === 0 || ey === 0
      if (k >= 1 || ex < k * 2.5 || ey < k * 2.5 || ex > T - 1 - k * 2.5 || ey > T - 1 - k * 2.5) continue
      const y = Math.round(p.y - k * k * 26), marked = s.q > 0 ? edge && k > 0 : edge && -p.y < ((s.h + 1) / 4) * (s.tall + 4) && s.h > 0
      if (k > 0.35) s.pen(p.x, y, shade('teal', p.l + 0.35), true); else s.pen(p.x, y, marked ? ramps.teal[2] : p.c, marked)
    }
  },
  // The soul is pulled out of it, whole, towards the lantern. What falls down is empty.
  soul(s) {
    const grey = (p: Px) => mix(p.c, shade('dust', p.l), s.q > 0 ? 1 : s.h * 0.3), away = s.q > 0 ? 15 + s.q * 20 : [3, 7, 11, 15][s.h]
    const falls = () => { for (const p of s.q > 0 ? sag(s) : s.px('hurt', 0)) s.pen(p.x, p.y, grey(p)) } // in front of its soul, or it could not be told from it
    if (s.q < 0.95) for (const p of s.px('hurt', 0)) { const x = Math.round(p.x * (1 - s.q * 0.45) - s.dir * away * 0.9 + Math.sin(p.y * 0.2 + s.q * 7) * s.q * 3), y = Math.round(p.y - away); if (bayer(x, y) < 0.62 - s.q * 0.55) s.pen(x, y, shade('teal', p.l + 0.3), true) }
    falls()
  },
  // The bell is heard inside its bones: it shakes in layers until the layers no longer hold.
  toll(s) {
    const px = s.px('hurt', 0), k = s.q * s.q
    for (const p of px) { const row = Math.floor(p.y / 3), side = row % 2 ? 1 : -1, amp = s.q > 0 ? 4.5 * (1 - s.q) : 1.2 + s.h * 1.1, dx = Math.sin(row * 1.4 + (s.h + s.q * 9) * 2.1) * amp + side * k * (5 + hash(row, 2) * 9); if (hash(p.x, p.y + 50) < k * 0.3) continue; s.pen(Math.round(p.x + dx), Math.round(p.y * (1 - k * 0.8)), p.c) }
    const r = s.q > 0 ? 99 : s.wide * 0.4 + 5 + s.h * 5; if (r < 60 && s.first) for (let a = -0.7; a <= 0.7; a += 0.03) for (const d of [-1, 1]) for (const o of [0, 5]) s.pen(Math.round(d * Math.cos(a) * (r + o)), Math.round(-s.mid + Math.sin(a) * (r + o)), ramps.gold[o ? 2 : 1], true)
  },
  // Its blood goes back to the blade in ribbons, and it dries up.
  bleed(s) {
    const pale = s.q > 0 ? 1 : s.h * 0.28, thin = 1 - s.q * 0.4, stain = s.q > 0 ? 0.4 + s.q * 0.6 : s.h * 0.12
    for (let y = -6; y <= 6; y++) for (let x = -20; x <= 20; x++) { const d = Math.hypot(x / 20, y / 6); if (d < stain && bayer(x, y) < 1.15 - d) s.pen(x, y + 1, ramps.blood[d < stain * 0.6 ? 2 : 3], false, true) }
    for (const p of s.q > 0 ? sag(s) : s.px('hurt', 0)) s.pen(Math.round(p.x * thin), p.y, mix(p.c, shade('bone', p.l * 0.8), pale * 0.75))
    if (s.q < 0.7) for (let i = 0; i < 3; i++) { const from = s.q * 34, to = s.q > 0 ? 40 : 10 + s.h * 9, y0 = -s.mid + (i - 1) * s.tall * 0.2; for (let u = from; u < to; u++) { const x = Math.round(-s.dir * u), y = Math.round(y0 + Math.sin(u * 0.22 + i * 2) * 3.5 - u * 0.12), k = i === 1 ? 2 : 1; for (let o = 0; o <= k; o++) s.pen(x, y + o, ramps.blood[o ? 2 : 1], o === 0, true) } }
  },
  // The dead pull it down among them.
  bury(s) {
    const sink = (s.q > 0 ? 0.16 + s.q * 0.5 : s.h * 0.05) * s.tall, half = s.wide * 0.5, k = ramps.bone
    for (let x = -half - 5; x <= half + 5; x++) for (let y = -1; y <= 3; y++) if (Math.hypot(x / (half + 5), (y - 1) / 3) < 0.5 + (s.q > 0 ? 0.5 : s.h * 0.15) && y >= 0) s.pen(Math.round(x), y, ramps.dirt[bayer(Math.round(x), y) < 0.5 ? 3 : 4], false, true)
    for (const p of s.px('hurt', 0)) { const y = Math.round(p.y + sink); if (y <= 1) s.pen(p.x + (s.q > 0 && s.q < 0.8 && Math.floor(s.q * STEPS) % 2 ? 1 : 0), y, p.c) }
    const high = Math.min(s.tall * 0.55, s.q > 0 ? 20 - s.q * 11 : 8 + s.h * 4)
    ;[-half * 0.85, -half * 0.1, half * 0.75].forEach((x0, i) => { const lean = i - 1, h = high * [0.85, 0.65, 1][i], top = -h, bend = -lean * 3; for (const [o, c] of [[-1, night], [2, night], [0, k[1]], [1, k[2]]] as const) stroke(x0 + o, 2, x0 + bend + o, top, (x, y) => s.pen(x, y, c)); for (let f = -2; f <= 2; f++) { const fx = x0 + bend + f * 1.6 + 0.5, ft = top - 4 + Math.abs(f); stroke(x0 + bend + f + 0.5, top, fx, ft, (x, y) => { s.pen(x, y - 1, night) }); stroke(x0 + bend + f + 0.5, top, fx, ft, (x, y) => s.pen(x, y, k[f % 2 ? 2 : 0])) } })
  },
  // The trap shuts on it. The jaws hold, and it folds over them.
  jaws(s) {
    const y0 = -Math.min(s.mid * 0.75, 17), shut = s.q > 0 ? 1 : [0.35, 0.8, 1, 1][s.h], bite = (y: number) => 1 - 0.5 * shut * Math.exp(-(((y - y0) / 5) ** 2)), fold = s.dir * 1.9 * clamp(s.q * 1.3) ** 2, px = s.px('hurt', 0)
    for (const p of px) if (p.y >= y0) s.pen(Math.round(p.x * bite(p.y)), p.y, p.c)
    turned(px.filter((p) => p.y < y0), fold, 0, y0, (x, y, p) => s.pen(Math.round(fold ? x : p.x * bite(p.y)), Math.min(2, y), p.c))
    const k = ramps.dust
    for (const d of [-1, 1]) { // each jaw rises from the ground in a curve and closes on the middle
      const half = Math.max(9, s.wide * 0.42), wide = half * (1 - shut) + 5
      for (let t = 0; t <= 1; t += 0.03) { const x = d * (wide + Math.sin(t * Math.PI) * 7 * (1 - t * 0.4)), y = 2 + (y0 - 2) * t; for (let o = -1; o <= 3; o++) s.pen(Math.round(x + d * o), Math.round(y), o < 0 || o > 2 ? night : k[o === 0 ? 0 : o]) }
      for (let i = 0; i < 4; i++) { const y = Math.round(y0 + i * 3 - 1); for (let o = 0; o < 4 - i * 0.6; o++) { s.pen(Math.round(d * (wide - o)), y, ramps.bone[0], true); s.pen(Math.round(d * (wide - o)), y + 1, night) } }
    }
  },
}
function thrown(s: Scene, bolt: boolean) {
  const out = 1 - (1 - s.q) ** 2, x0 = s.dir * 26 * out, hop = Math.sin(Math.min(1, s.q * 1.2) * Math.PI) * 9
  const low = -s.mid * (1 - out * 0.78) - hop, a = s.turn + s.dir * out * 0.6, pen: Pen = (x, y, c, lit) => s.pen(Math.round(x + x0), Math.round(y), c, lit)
  if (s.q === 0) for (const p of s.px('hurt', 0)) s.pen(Math.round(p.x + s.dir * s.h * 2.4 * (Math.exp(-(((p.y + s.mid) / (s.tall * 0.28)) ** 2)) - 0.25)), p.y, p.c) // it bends round the blow
  else if (s.q < 0.75) turned(s.px('hurt', 0), s.dir * 1.25 * out, 0, -s.mid * 0.5, (x, y, p) => pen(x, Math.min(2, y - hop), p.c))
  else for (const p of s.px('die', 2)) pen(p.x, p.y, p.c)
  if (bolt) shaft(pen, Math.cos(a) * 5 + (s.q ? 0 : s.dir * s.h), low + Math.sin(a) * 5, a, 21, true)
}

// ---------- on the screen ----------
type Skin = 'body' | 'lit' | 'white' | 'dark'
function draw(s: Sheet, kind: string, d: Death, flip: boolean, h: number, q: number, skin: Skin) {
  const aims = Math.round((d.turn / Math.PI) * 16), step = Math.round(q * STEPS)
  return keep(`dead${d.way}|${/^(knife|volley)$/.test(d.by) ? d.by : ''}|${s.name}|${flip}|${d.dir}|${/arrow|bolt|pierce|sunder|reap/.test(d.way) ? aims : 0}|${h}|${step}|${skin}|${d.rank > 0}`, () => paint(WIDE, HIGH, (put) => {
    const b = BODY[kind] ?? { x: 0, wide: 30, tall: 40, up: 2 }
    // Whatever is drawn later covers what glowed there before: both pictures are made from the same strokes.
    const seen = new Map<number, [RGB, boolean, boolean]>(), pen: Pen = (x, y, c, lit = false, apart = lit) => { x += R; y += FOOT; if (x >= 0 && y >= 0 && x < WIDE && y < HIGH) seen.set(y * WIDE + x, [c, lit, apart]) }
    WAYS[d.way as Exclude<Way, 'cut'>]({ px: (anim, i) => source(s, anim, i, flip), pen, h, q: step / STEPS, tall: b.tall + b.up, wide: b.wide, mid: Math.round(b.up + b.tall * 0.52), dir: d.dir, turn: (aims * Math.PI) / 16, by: d.by, first: d.rank === 0 })
    const flat = skin === 'white' ? hex(C.white) : skin === 'dark' ? night : undefined; for (const [i, [c, lit, apart]] of seen) if (skin === 'body' || (skin === 'lit' ? lit : !apart)) put(i % WIDE, Math.floor(i / WIDE), flat ?? c)
  }))
}
function lay(s: Sheet, kind: string, d: Death, flip: boolean, x: number, y: number, h: number, q: number, alpha: number, light: number, rim: Rim) {
  const go = (c: CanvasRenderingContext2D, skin: Skin, dx = 0, dy = 0) => c.drawImage(draw(s, kind, d, flip, h, q, skin), Math.round(x) - R + dx, Math.round(y) - FOOT + dy)
  if (rim === 'outline') { for (const [a, b] of ROUND) go(shine, 'white', a, b); return }
  if (rim === 'among') { shine.globalCompositeOperation = 'destination-out'; for (const [a, b] of CROSS) { go(body, 'dark', a, b); go(shine, 'dark', a, b) } shine.globalCompositeOperation = 'source-over' }
  body.globalAlpha = alpha; go(body, 'body'); body.globalAlpha = 1
  if (rim === 'alone') for (const [a, b] of CROSS) go(shine, 'white', a, b)
  shine.globalCompositeOperation = 'destination-out'; go(shine, 'body'); shine.globalCompositeOperation = 'source-over'
  if (light > 0) { shine.globalAlpha = Math.min(1, light); go(shine, 'lit'); shine.globalAlpha = 1 }
}
/** While the world stands still on the blow. t: seconds since it. */
export const struck = (s: Sheet, kind: string, d: Death, flip: boolean, x: number, y: number, t: number, rim: Rim) => lay(s, kind, d, flip, x, y, Math.min(3, Math.floor(t / 0.0334)), 0, 1, 1, rim)
/** From the stop on. */
export const fallen = (s: Sheet, c: Corpse, d: Death, flip: boolean, x: number, y: number, t: number, many: boolean) => lay(s, c.kind, d, flip, x, y, 3, Math.max(0.01, Math.min(1, t / LASTS)), t < 0.9 ? 1 : 0.7, 1.3 - t, many ? (t < LASTS ? 'among' : 'none') : t < 0.05 ? 'alone' : 'none')
