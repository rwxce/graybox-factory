// The body you see, as the hero's blows meet it. A monster stands on a small circle (f.x, f.y, f.r): that is what walks, touches and
// strikes. Its picture rises far above that, so shots, swings, zones and skills are measured against the drawn body instead.
import type { Foe, Vec } from './core.ts'

type Circle = Vec & { r: number }
type Shape = { x: number; wide: number; tall: number; up: number } // px: x = middle, ahead of the feet when it faces right; up = from the feet to its underside
export const LIFT = 12 // fixed: shots and blades are drawn this far above their point on the ground (view/actors.ts, view/zones.ts)
// A box with round ends over the walking frames in assets/foes, without antlers, blades, hair, claws or the miller's stone.
export const BODY: Record<string, Shape> = {
  ghoul: { x: 0, wide: 32, tall: 43, up: 2 }, hound: { x: 2, wide: 48, tall: 31, up: 4 }, crawler: { x: 0, wide: 32, tall: 16, up: 1 },
  bowbones: { x: 1, wide: 32, tall: 43, up: 3 }, bloat: { x: 0, wide: 44, tall: 49, up: 2 }, wisp: { x: 0, wide: 40, tall: 28, up: 13 },
  shieldbones: { x: 0, wide: 36, tall: 44, up: 3 }, stalker: { x: 3, wide: 40, tall: 39, up: 3 }, cultist: { x: -1, wide: 36, tall: 46, up: 0 }, knight: { x: -3, wide: 40, tall: 52, up: 3 },
  miller: { x: 22, wide: 112, tall: 135, up: 0 }, drowned: { x: 2, wide: 80, tall: 132, up: 0 }, ossuary: { x: -10, wide: 149, tall: 119, up: 0 },
  moth: { x: 4, wide: 128, tall: 96, up: 32 }, // the view draws her 14 px lower than her sheet; data.z lifts her
  twins: { x: 0, wide: 84, tall: 118, up: 2 }, hollowking: { x: -3, wide: 72, tall: 126, up: 5 }, stag: { x: 2, wide: 116, tall: 104, up: 4 },
}

/** Keeps the side the picture faces: the same rule as the view, which does not turn for a blow straight up or down. */
export function facing(f: Foe) {
  if (Math.abs(Math.cos(f.aim)) > 0.2) f.data.face = Math.cos(f.aim) < 0 ? -1 : 1
  if (f.data.aim2 !== undefined && Math.abs(Math.cos(f.data.aim2)) > 0.2) f.data.face2 = Math.cos(f.data.aim2) < 0 ? -1 : 1
}
/** Where it stands: one circle, two for the twins. */
export const feet = (f: Foe): Circle[] => (f.data.x2 === undefined ? [f] : [f, { x: f.data.x2, y: f.data.y2, r: f.r }])
/** Does any circle of the body, feet included, say yes? */
// All in ground coordinates: LIFT is already taken off.
export function some(f: Foe, yes: (c: Circle) => boolean) {
  const s = BODY[f.kind]
  return feet(f).some((p, i) => {
    if (yes(p)) return true
    if (!s) return false
    const r = Math.min(s.wide, s.tall) / 2, m = middle(f, s, p, i), w = s.wide / 2 - r, h = s.tall / 2 - r, n = Math.ceil((w + h) / (r * 0.3)) // close enough together to make a smooth side
    for (let k = -n; k <= n; k++) if (yes({ x: m.x + (n ? (w * k) / n : 0), y: m.y + (n ? (h * k) / n : 0), r })) return true
    return false
  })
}
const middle = (f: Foe, s: Shape, p: Vec, i: number): Vec => ({ x: p.x + s.x * ((i ? f.data.face2 : f.data.face) ?? 1), y: p.y - s.up - (f.data.z ?? 0) - s.tall / 2 + LIFT })

/** The middle of the body, as the point on the ground to aim at: a shot sent there is drawn through its chest. Of the twins, the one at f.x, f.y. */
export function bodyCentre(f: Foe): Vec { const s = BODY[f.kind]; return s ? middle(f, s, f, 0) : { x: f.x, y: f.y } }
/** Distance to the body, counted like a distance to a circle of f.r: away(p, f) < f.r + reach is a touch. */
export function away(p: Vec, f: Foe) {
  const s = BODY[f.kind], all = feet(f); let d = Infinity
  for (let i = 0; i < all.length; i++) {
    d = Math.min(d, Math.hypot(p.x - all[i].x, p.y - all[i].y)); if (!s) continue
    const r = Math.min(s.wide, s.tall) / 2, m = middle(f, s, all[i], i)
    d = Math.min(d, Math.hypot(Math.max(0, Math.abs(p.x - m.x) - s.wide / 2 + r), Math.max(0, Math.abs(p.y - m.y) - s.tall / 2 + r)) - r + f.r)
  }
  return d
}
/** How far an aim passes beside the body, in radians; 0 when it goes through. */
export function beside(p: Vec, aim: number, f: Foe) {
  let low = Math.PI
  some(f, (c) => { const x = c.x - p.x, y = c.y - p.y, d = Math.hypot(x, y), off = d <= c.r ? 0 : Math.abs(Math.atan2(Math.sin(Math.atan2(y, x) - aim), Math.cos(Math.atan2(y, x) - aim))) - Math.asin(c.r / d); low = Math.min(low, Math.max(0, off)); return low === 0 })
  return low
}
/** The feet nearest to a blow: of the twins, the one that took it. */
export const struck = (f: Foe, from: Vec): Vec => feet(f).reduce((a, b) => (Math.hypot(b.x - from.x, b.y - from.y) < Math.hypot(a.x - from.x, a.y - from.y) ? b : a))
