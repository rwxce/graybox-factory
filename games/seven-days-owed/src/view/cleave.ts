// A monster a blade has killed comes apart along the line of that very swing, and the light of its soul shows in the cut.
import type { Corpse } from '../sim/core.ts'
import { BODY } from '../sim/body.ts'
import { cut, look, type Cut, type Look, type Sheet } from './assets.ts'
import { bayer, hex, keep, layer, paint, RAMP } from './pal.ts'
import { body, shine } from './stage.ts'
import { CROSS, ROUND, type Rim } from './deaths.ts'

/** turn: the line of the blade on the screen, -PI/2 to PI/2. dir: the side the blow went to, 1 or -1. */
export type Cleft = { turn: number; dir: number }
const R = 60, FOOT = 86, SIZE = R * 2 // fixed: room for a turned knight, and where the foot stands in it
const FALLS = 0.3 // fixed: seconds from the end of the stop until both halves lie on the ground

// One side of a picture, cut by a line through mid (px above the foot). Side -1 is above the line. 'cut' is only the lit face of it.
type Skin = Look | 'cut'
const half = (s: Sheet, k: Cut, flip: boolean, turn: number, mid: number, side: number, skin: Skin) => keep(`half${s.name}|${k.x}|${k.y}|${flip}|${turn.toFixed(2)}|${mid}|${side}|${skin}`, () => {
  const c = layer(SIZE, SIZE); c.setTransform(flip ? -1 : 1, 0, 0, 1, R, FOOT); c.drawImage(look(s, skin === 'cut' ? 'white' : skin), k.x, k.y, k.w, k.h, -k.fx, -k.fy, k.w, k.h); c.setTransform(1, 0, 0, 1, 0, 0)
  const nx = -Math.sin(turn), ny = Math.cos(turn), glow = RAMP.teal.map(hex)
  c.globalCompositeOperation = skin === 'cut' ? 'source-in' : 'destination-in'
  c.drawImage(paint(SIZE, SIZE, (put) => { for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const d = ((x + 0.5 - R) * nx + (y + 0.5 - FOOT + mid) * ny) * side; if (d >= 0 && (skin !== 'cut' || d < 1 || (d < 2 && bayer(x, y) < 0.5))) put(x, y, glow[1]) } }), 0, 0)
  return c.canvas
})
type Pose = { x: number; y: number; spin?: number; sy?: number; pivot?: number }
function lay(s: Sheet, k: Cut, flip: boolean, turn: number, mid: number, side: number, p: Pose, o: { alpha?: number; light: number; rim: Rim }) {
  const spin = Math.round((p.spin ?? 0) / 0.2) * 0.2, cos = Math.cos(spin), sin = Math.sin(spin), sy = p.sy ?? 1, up = p.pivot ?? 0
  const go = (c: CanvasRenderingContext2D, skin: Skin, dx = 0, dy = 0) => { c.setTransform(cos, sin, -sin * sy, cos * sy, Math.round(p.x) + dx, Math.round(p.y) + dy - up); c.drawImage(half(s, k, flip, turn, mid, side, skin), -R, -FOOT + up); c.setTransform(1, 0, 0, 1, 0, 0) }
  if (o.rim === 'outline') { for (const [a, b] of ROUND) go(shine, 'white', a, b); return }
  if (o.rim === 'among') { shine.globalCompositeOperation = 'destination-out'; for (const [a, b] of CROSS) { go(body, 'dark', a, b); go(shine, 'dark', a, b) } shine.globalCompositeOperation = 'source-over' }
  body.globalAlpha = o.alpha ?? 1; go(body, 'base'); body.globalAlpha = 1
  if (o.rim === 'alone') for (const [a, b] of CROSS) go(shine, 'white', a, b)
  shine.globalCompositeOperation = 'destination-out'; go(shine, 'base'); shine.globalCompositeOperation = 'source-over'
  shine.globalAlpha = o.alpha ?? 1; go(shine, 'glow'); if (o.light > 0) { shine.globalAlpha = Math.min(1, o.light); go(shine, 'cut') } shine.globalAlpha = 1
}
const middle = (kind: string) => { const b = BODY[kind]; return b ? Math.round(b.up + b.tall * 0.52) : 22 }
/** Which way the upper half goes: down the slope of the cut; a level one goes with the blow. */
const slope = (c: Cleft) => (Math.abs(c.turn) < 0.2 || Math.abs(c.turn) > 1.2 ? c.dir : Math.sign(c.turn))

/** While the world stands still on the blow: its own colours, a white rim, and the line opens. t: seconds since the blow. */
export function struck(s: Sheet, kind: string, c: Cleft, flip: boolean, x: number, y: number, t: number, rim: Rim) {
  const k = cut(s, 'hurt', 0), mid = middle(kind), way = slope(c), open = Math.min(3, Math.floor(t / 0.0334)) * way * (Math.abs(c.turn) < 0.2 ? 1 : Math.sign(Math.cos(c.turn)))
  const ux = Math.cos(c.turn) * open, uy = Math.sin(c.turn) * open
  lay(s, k, flip, c.turn, mid, 1, { x: x - ux * 0.5, y }, { light: 1, rim }); lay(s, k, flip, c.turn, mid, -1, { x: x + ux, y: y + uy }, { light: 1, rim })
}
/** From the stop on: the halves slide apart, fall, and stay where they lie. */
export function fallen(s: Sheet, c: Corpse, cl: Cleft, flip: boolean, x: number, y: number, many: boolean) {
  const mid = middle(c.kind), way = slope(cl), upright = Math.abs(cl.turn) > 1.2, q = Math.min(1, c.t / FALLS), light = 1.1 - c.t * 0.9, alpha = c.t < 0.6 ? 1 : 0.7, rim: Rim = many ? (c.t < FALLS ? 'among' : 'none') : c.t < 0.05 ? 'alone' : 'none'
  if (q < 1 || upright) {
    const k = cut(s, 'hurt', 0), slide = 1 - (1 - q) ** 2, drop = q * q
    if (upright) for (const side of [-1, 1]) { const out = side * (cl.turn > 0 ? -1 : 1); lay(s, k, flip, cl.turn, mid, side, { x: x + out * (3 + 9 * slide), y, spin: out * drop * 1.4 }, { alpha, light, rim }) }
    else {
      lay(s, k, flip, cl.turn, mid, 1, { x: x - way * 2, y, spin: -way * drop * 0.5, sy: 1 - Math.max(0, q - 0.35) * 0.7 }, { light, rim })
      lay(s, k, flip, cl.turn, mid, -1, { x: x + way * (3 + 15 * slide), y: y + Math.abs(Math.sin(cl.turn)) * 6 * slide + drop * mid * 0.75, spin: way * drop * 1.2, pivot: Math.round(mid * 1.35) }, { light, rim })
    }
    return
  }
  const k = cut(s, 'die', 2), turn = 1.15, low = Math.round(mid * 0.32), wide = 4 // the drawing of the one that lies, parted where the blade went through
  lay(s, k, flip, turn, low, 1, { x: x - wide, y: y + 1 }, { alpha, light, rim }); lay(s, k, flip, turn, low, -1, { x: x + wide, y: y - 1 }, { alpha, light, rim })
}
