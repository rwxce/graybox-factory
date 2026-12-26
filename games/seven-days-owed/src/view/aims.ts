// What a road's rule looks like on the ground (src/sim/roads.ts): the grave to stand on, the lantern and the water round it, the dark that
// comes, the cord between two captains, the circle to hold. All drawn with what the game already had: teal is yours to stand in, ember bites.
import { TAU, dist, type Vec, type World, type Zone } from '../sim/core.ts'
import { depths } from '../sim/roads.ts'
import { tune } from '../tuning.ts'
import { fire, soul, type Lights } from './light.ts'
import { C, H, RAMP, W, ball, bayer, hash, hex, keep, paint, type Ctx } from './pal.ts'
import { drawZone } from './zones.ts'

const S = 8 // fixed: half a tile, the grid the dark is counted on
const zone = (at: Vec, r: number, over: Partial<Zone>): Zone => ({ id: 0, kind: 'soul', team: 'hero', shape: 'circle', x: at.x, y: at.y, r, aim: 0, arc: 0, width: 0, warn: 0, live: 9, t: 0, every: 0, next: 0, dmg: 0, knock: 0, hit: [], opts: {}, follow: 0, by: 0, ...over })
// The dark: cells the front has passed. thick 0..3, from its edge inwards.
const dark = (thick: number, turn: number) => keep(`dark${thick}|${turn}`, () => paint(S, S, (put) => { const e = RAMP.ember.map(hex), n = hex(C.night); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const m = bayer(x + turn, y); if (thick === 0 && m < 0.32) put(x, y, e[m < 0.1 ? 1 : 2], 235); else if (thick === 1 && m < 0.14) put(x, y, e[3], 230); else put(x, y, n, [120, 190, 230, 246][thick]) } }))

/** On the floor, under everybody. */
export function floor(c: Ctx, w: World, ox: number, oy: number, time: number) {
  const a = w.level.aim; if (!a || a.done) return
  if (a.kind === 'graves') for (const s of a.spots) if (!s.done) drawZone(c, zone(s, s.r, { warn: a.need, t: s.n }), ox, oy, time)
  if (a.kind === 'hold') { const s = a.spots[0]; drawZone(c, zone(s, s.r, { warn: a.need, t: s.n }), ox, oy, time) }
  if (a.kind === 'lantern') drawZone(c, zone(a.spots[0], 9999, { team: 'foe', kind: 'tide', shape: 'ring', width: 9999 - a.spots[0].r, warn: 1.001, t: Math.min(1, a.out) }), ox, oy, time)
  if (a.kind === 'pair' && a.spots[0]) drawZone(c, zone(a.spots[0], a.spots[0].r, { team: 'foe', kind: 'bond', warn: tune.bondTime, t: Math.max(0, tune.bondTime - a.spots[0].next) }), ox, oy, time)
  if (a.kind === 'chase') {
    const far = depths(w.level), row = w.level.w * 2, turn = Math.floor(time * 5) % 4
    for (let y = Math.max(0, Math.floor(oy / S)); y <= Math.min(w.level.h * 2 - 1, (oy + H) / S + 1); y++) for (let x = Math.max(0, Math.floor(ox / S)); x <= Math.min(row - 1, (ox + W) / S + 1); x++) {
      const n = far[y * row + x]; if (n < 0) continue
      const past = a.n - n * S + (hash(x, y) - 0.5) * 22; if (past > 0) c.drawImage(dark(past < 26 ? 0 : past < 52 ? 1 : past < 84 ? 2 : 3, turn), x * S - (S >> 1) - ox, y * S - (S >> 1) - oy)
    }
  }
}
/** What shines, before the light falls. */
export function shining(w: World, lights: Lights) {
  const a = w.level.aim; if (!a || a.done) return
  if (a.kind === 'graves') for (const s of a.spots) if (!s.done) lights.add(s.x, s.y - 6, 60 + s.n * 12, soul, 0.9)
  if (a.kind === 'lantern') { const s = a.spots[0]; lights.add(s.x, s.y - 10, 150, soul); lights.add(s.x, s.y - 10, 90, fire, 0.7) }
  if (a.kind === 'chase') { // its edge smoulders, or nobody would see black on black
    const far = depths(w.level), row = w.level.w * 2, edge = Math.floor(a.n / S), cx = Math.round(w.hero.x / S), cy = Math.round(w.hero.y / S)
    for (let y = Math.max(0, cy - 26); y < Math.min(w.level.h * 2, cy + 26); y += 3) for (let x = Math.max(0, cx - 40); x < Math.min(row, cx + 40); x += 3) { const n = far[y * row + x]; if (n >= 0 && Math.abs(n - edge) < 2) lights.add(x * S, y * S, 46, fire, 0.8) }
  }
  if (a.kind === 'hold') { const s = a.spots[0]; lights.add(s.x, s.y - 10, 120 + Math.round((s.n / a.need) * 60), fire) }
}
/** Over the bodies: the flame that goes ahead, and the cord. */
export function above(c: Ctx, w: World, ox: number, oy: number, time: number) {
  const a = w.level.aim; if (!a || a.done) return
  if (a.kind === 'lantern') {
    const s = a.spots[0], x = Math.round(s.x) - ox, y = Math.round(s.y - 22 + Math.sin(time * 2.4) * 3) - oy, b = ball('teal', 6)
    c.fillStyle = C.night; c.fillRect(x - 5, y - 12, 11, 2); c.fillRect(x - 6, y - 10, 1, 20); c.fillRect(x + 6, y - 10, 1, 20); c.fillRect(x - 5, y + 9, 11, 2); c.fillRect(x - 1, y - 16, 3, 4) // the cage
    c.drawImage(b, x - (b.width >> 1), y - (b.height >> 1)); c.fillStyle = RAMP.teal[0]; c.fillRect(x - 1, y - 2 - Math.floor(time * 8) % 2, 2, 4)
  }
  if (a.kind === 'pair') for (const f of w.foes) if (f.data.bond && f.hp > 0) {
    const o = w.foes.find((q) => q.id === f.data.bond && q.hp > 0) ?? (a.spots[0]?.n === f.id ? a.spots[0] : null); if (!o || ('id' in o && o.id < f.id)) continue
    const long = dist(f, o), n = Math.floor(long / 9), up = 'id' in o ? 16 : 4
    for (let i = 1; i < n; i++) { const k = (i + (time * 2) % 1) / n, sag = Math.sin(k * TAU / 2) * Math.min(14, long / 12), x = Math.round(f.x + (o.x - f.x) * k) - ox, y = Math.round(f.y - 16 + (o.y - up - f.y + 16) * k + sag) - oy; if (x < -4 || y < -4 || x > W || y > H) continue; c.fillStyle = C.night; c.fillRect(x - 1, y - 1, 5, 4); c.fillStyle = RAMP.ember[i % 2 ? 1 : 2]; c.fillRect(x, y, 3, 2) }
  }
}
/** Where to go, for the arrow at the edge of the picture. */
export function goal(w: World): { at: Vec; mine: boolean } | null {
  const a = w.level.aim, h = w.hero; if (!a || a.done) return null
  if (a.kind === 'graves') { const s = a.spots.filter((q) => !q.done).sort((p, q) => dist(p, h) - dist(q, h))[0]; return s ? { at: s, mine: true } : null }
  if (a.kind === 'lantern' || a.kind === 'hold') return { at: a.spots[0], mine: true }
  if (a.kind === 'chase') { const t = w.level.things.find((q) => q.kind === 'exit'); return t ? { at: t, mine: true } : null }
  const f = w.foes.filter((q) => q.data.bond && q.hp > 0).sort((p, q) => dist(q, h) - dist(p, h))[0]; return f ? { at: f, mine: false } : null // the one farther away
}
