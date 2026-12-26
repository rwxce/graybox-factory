// What a road's rule looks like on the ground (src/sim/roads.ts): the grave to stand on, the light and the water round it, the dark that comes,
// the cord between two captains, the circle to hold. All drawn with what the game already had: teal is yours to stand in, ember bites.
import { TAU, dist, type Aim, type Foe, type Vec, type World, type Zone } from '../sim/core.ts'
import { RISES, depths, dry } from '../sim/roads.ts'
import { tune } from '../tuning.ts'
import { fire, soul, type Lights } from './light.ts'
import { C, H, RAMP, W, ball, bayer, hash, hex, keep, paint, type Ctx } from './pal.ts'
import { drawZone } from './zones.ts'

const S = 8 // fixed: half a tile, the grid the dark is counted on
const zone = (at: Vec, r: number, over: Partial<Zone>): Zone => ({ id: 0, kind: 'soul', team: 'hero', shape: 'circle', x: at.x, y: at.y, r, aim: 0, arc: 0, width: 0, warn: 0, live: 9, t: 0, every: 0, next: 0, dmg: 0, knock: 0, hit: [], opts: {}, follow: 0, by: 0, ...over })
// The dark: cells the front has passed. thick 0..3, from its edge inwards.
const dark = (thick: number, turn: number) => keep(`dark${thick}|${turn}`, () => paint(S, S, (put) => { const e = RAMP.ember.map(hex), n = hex(C.night); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const m = bayer(x + turn, y); if (thick === 0 && m < 0.32) put(x, y, e[m < 0.1 ? 1 : 2], 235); else if (thick === 1 && m < 0.14) put(x, y, e[3], 230); else put(x, y, n, [120, 190, 230, 246][thick]) } }))
// The tide: 0 wet sand, 1..4 the water rising, 5 up.
const tide = (level: number, turn: number) => keep(`tide${level}|${turn}`, () => paint(S, S, (put) => { const e = RAMP.ember.map(hex), k = RAMP.ice.map(hex); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const m = bayer(x + turn, y + (turn >> 1)); if (level === 5) { if (m < 0.16) put(x, y, e[2], 235); else put(x, y, m < 0.3 ? k[2] : k[4], m < 0.3 ? 220 : 205) } else if (m < 0.05 + level * 0.09) put(x, y, level > 1 ? e[m < 0.1 ? 2 : 3] : k[3], 200) } }))
// Every cell of the picture somebody can stand on, with its pattern.
function cells(c: Ctx, w: World, ox: number, oy: number, pic: (x: number, y: number) => HTMLCanvasElement | null) {
  const l = w.level, row = l.w * 2
  for (let y = Math.max(0, Math.floor(oy / S)); y <= Math.min(l.h * 2 - 1, (oy + H) / S + 1); y++) for (let x = Math.max(0, Math.floor(ox / S)); x <= Math.min(row - 1, (ox + W) / S + 1); x++) { if (l.solid[(y >> 1) * l.w + (x >> 1)]) continue; const p = pic(x, y); if (p) c.drawImage(p, x * S - ox, y * S - oy) }
}
const shade = (past: number, turn: number) => (past > 0 ? dark(past < 26 ? 0 : past < 52 ? 1 : past < 84 ? 2 : 3, turn) : null)
const wane = (a: Aim) => 34 + a.n * 96 // the light you carry, in pixels

/** On the floor, under everybody. */
export function floor(c: Ctx, w: World, ox: number, oy: number, time: number) {
  const a = w.level.aim; if (!a || a.done) return
  const s = a.spots[0], turn = Math.floor(time * 5) % 4, ring = (at: Vec, r: number, t: number, warn: number) => drawZone(c, zone(at, r, { t, warn }), ox, oy, time)
  switch (a.kind) {
    case 'graves': case 'restless': for (const q of a.spots) if (!q.done) ring(q, q.r, q.n, a.need); else if (a.kind === 'restless') ring(q, Math.max(6, (q.r * q.next) / tune.graveHold), 9, 0); return // a closed one shrinks until it opens again
    case 'feed': return ring(s, s.r, s.n, a.need + 0.01)
    case 'hold': case 'ward': return ring(s, s.r, Math.min(s.n, a.need * 0.99), a.need)
    case 'twin': a.spots.forEach((q, i) => (i === a.tick ? ring(q, q.r, Math.min(a.n, a.need * 0.99), a.need) : a.tick2 < 1.6 && Math.floor(time * 6) % 2 ? ring(q, q.r, 0, 1) : ring(q, q.r, 9, 0))); return
    case 'lantern': return drawZone(c, zone(s, 9999, { team: 'foe', kind: 'tide', shape: 'ring', width: 9999 - s.r, warn: 1.001, t: Math.min(1, a.out) }), ox, oy, time)
    case 'lamps': for (const q of a.spots) if (!q.done) ring(q, q.r + 6, 0, 1); return drawZone(c, zone(w.hero, 9999, { team: 'foe', kind: 'tide', shape: 'ring', width: 9999 - wane(a), warn: 1.001, t: a.n > 0.3 ? 0 : 1 - a.n * 3 }), ox, oy, time)
    case 'tide': {
      const left = tune.ebbTime - a.tick2, level = left <= 0 ? 5 : left > RISES ? 0 : 4 - Math.floor(left / 0.6)
      cells(c, w, ox, oy, (x, y) => (dry(a, { x: x * S + 4, y: y * S + 4 }) ? null : tide(level, turn)))
      for (const q of a.spots) ring(q, q.r, 9, 0); return
    }
    case 'chase': { const far = depths(w.level), row = w.level.w * 2; cells(c, w, ox, oy, (x, y) => { const n = far[y * row + x]; return n < 0 ? null : shade(a.n - n * S + (hash(x, y) - 0.5) * 22, turn) }); return }
    case 'closing': cells(c, w, ox, oy, (x, y) => shade(Math.hypot(x * S + 4 - s.x, y * S + 4 - s.y) - s.r + (hash(x, y) - 0.5) * 18, turn)); return
    case 'pair': if (s) drawZone(c, zone(s, s.r, { team: 'foe', kind: 'bond', warn: tune.bondTime, t: Math.max(0, tune.bondTime - s.next) }), ox, oy, time)
  }
}
/** What shines, before the light falls. */
export function shining(w: World, lights: Lights) {
  const a = w.level.aim; if (!a) return
  if (a.kind === 'lamps') for (const s of a.spots) if (s.done) lights.add(s.x, s.y - 24, 128, fire) // they stay lit
  if (a.done) return
  const s = a.spots[0], h = w.hero
  switch (a.kind) {
    case 'graves': case 'restless': for (const q of a.spots) if (!q.done) lights.add(q.x, q.y - 6, 60 + q.n * 12, soul, 0.9); return
    case 'feed': lights.add(s.x, s.y - 6, 100, soul, 0.8); return
    case 'lantern': lights.add(s.x, s.y - 10, 150, soul); lights.add(s.x, s.y - 10, 90, fire, 0.7); return
    case 'lamps': lights.add(h.x, h.y - 10, 40 + wane(a), fire); for (const q of a.spots) if (!q.done) lights.add(q.x, q.y - 20, 48, soul, 0.7); return
    case 'tide': for (const q of a.spots) lights.add(q.x, q.y, q.r + 30, soul, 0.7); return
    case 'closing': lights.add(s.x, s.y, s.r + 24, fire, 0.7); return
    case 'chase': { // its edge smoulders, or nobody would see black on black
      const far = depths(w.level), row = w.level.w * 2, edge = Math.floor(a.n / S), cx = Math.round(h.x / S), cy = Math.round(h.y / S)
      for (let y = Math.max(0, cy - 26); y < Math.min(w.level.h * 2, cy + 26); y += 3) for (let x = Math.max(0, cx - 40); x < Math.min(row, cx + 40); x += 3) { const n = far[y * row + x]; if (n >= 0 && Math.abs(n - edge) < 2) lights.add(x * S, y * S, 46, fire, 0.8) }
      return
    }
    case 'hold': lights.add(s.x, s.y - 10, 120 + Math.round((s.n / a.need) * 60), fire); return
    case 'ward': lights.add(s.x, s.y - 10, 110, soul); return
    case 'twin': lights.add(a.spots[a.tick].x, a.spots[a.tick].y - 10, 130, fire); return
    case 'key': { const f = w.foes.find((o) => o.data.thief && o.hp > 0); if (f) lights.add(f.x, f.y - 20, 80, soul); return }
    case 'turns': for (const f of w.foes) if (f.data.bond && !f.data.stoned && f.hp > 0) lights.add(f.x, f.y - 14, 90, fire, 0.8)
  }
}
/** Over the bodies: the flame that goes ahead, the eyes in the dark, the key, and the cords. */
export function above(c: Ctx, w: World, ox: number, oy: number, time: number) {
  const a = w.level.aim; if (!a || a.done) return
  if (a.kind === 'lantern') {
    const s = a.spots[0], x = Math.round(s.x) - ox, y = Math.round(s.y - 22 + Math.sin(time * 2.4) * 3) - oy, b = ball('teal', 6)
    c.fillStyle = C.night; c.fillRect(x - 5, y - 12, 11, 2); c.fillRect(x - 6, y - 10, 1, 20); c.fillRect(x + 6, y - 10, 1, 20); c.fillRect(x - 5, y + 9, 11, 2); c.fillRect(x - 1, y - 16, 3, 4) // the cage
    c.drawImage(b, x - (b.width >> 1), y - (b.height >> 1)); c.fillStyle = RAMP.teal[0]; c.fillRect(x - 1, y - 2 - Math.floor(time * 8) % 2, 2, 4)
  }
  if (a.kind === 'chase' || a.kind === 'closing') { // somebody is in there: pairs of eyes that open and shut
    const l = w.level, far = a.kind === 'chase' ? depths(l) : null, s = a.spots[0]
    for (let y = Math.floor(oy / 24); y <= (oy + H) / 24; y++) for (let x = Math.floor(ox / 24); x <= (ox + W) / 24; x++) {
      const p = { x: x * 24 + hash(x, y + 9) * 14, y: y * 24 + hash(x + 9, y) * 14 }, i = Math.floor(p.y / S) * l.w * 2 + Math.floor(p.x / S), past = far ? (far[i] >= 0 ? a.n - far[i] * S : -1) : dist(p, s) - s.r
      if (past < 34 || l.solid[Math.floor(p.y / 16) * l.w + Math.floor(p.x / 16)] !== 0 || (time * (0.25 + hash(x, y) * 0.3) + hash(y, x)) % 1 > 0.45) continue
      c.fillStyle = RAMP.ember[1]; c.fillRect(Math.round(p.x) - ox, Math.round(p.y) - oy, 2, 2); c.fillRect(Math.round(p.x) - ox + 5, Math.round(p.y) - oy, 2, 2)
    }
  }
  if (a.kind === 'key') {
    const f = w.foes.find((o) => o.data.thief && o.hp > 0); if (!f) return
    const x = Math.round(f.x) - ox, y = Math.round(f.y - 62 + Math.sin(time * 4) * 2) - oy
    for (const [o, k] of [[1, C.night], [0, RAMP.gold[1]]] as const) { c.fillStyle = k; c.fillRect(x - 9 - o, y - 3 - o, 7 + o * 2, 7 + o * 2); c.fillRect(x - 2 - o, y - 1 - o, 11 + o * 2, 2 + o * 2); c.fillRect(x + 4 - o, y - o, 2 + o * 2, 4 + o * 2); c.fillRect(x + 7 - o, y - o, 2 + o * 2, 5 + o * 2) }
    c.fillStyle = C.night; c.fillRect(x - 7, y - 1, 3, 3)
  }
  if (a.kind === 'pair' || a.kind === 'turns') for (const f of w.foes) if (f.data.bond && f.hp > 0) {
    const o = w.foes.find((q) => q.id === f.data.bond && q.hp > 0) ?? (a.kind === 'pair' && a.spots[0]?.n === f.id ? a.spots[0] : null); if (!o || ('id' in o && o.id < f.id)) continue
    const back = a.kind === 'turns' && !!f.data.stoned; cord(c, back ? o : f, back ? f : o, 'id' in o ? 16 : 4, ox, oy, time)
  }
  if (a.kind === 'cords') { const he = w.foes.find((f) => f.data.held && f.hp > 0); if (he) for (const f of w.foes) if (f.data.cord && f.hp > 0) cord(c, f, he, 26, ox, oy, time) }
}
function cord(c: Ctx, f: Vec, o: Vec | Foe, up: number, ox: number, oy: number, time: number) { // it runs from the first to the second
  const long = dist(f, o), n = Math.floor(long / 9)
  for (let i = 1; i < n; i++) { const k = (i + (time * 2) % 1) / n, sag = Math.sin(k * TAU / 2) * Math.min(14, long / 12), x = Math.round(f.x + (o.x - f.x) * k) - ox, y = Math.round(f.y - 16 + (o.y - up - f.y + 16) * k + sag) - oy; if (x < -4 || y < -4 || x > W || y > H) continue; c.fillStyle = C.night; c.fillRect(x - 1, y - 1, 5, 4); c.fillStyle = RAMP.ember[i % 2 ? 1 : 2]; c.fillRect(x, y, 3, 2) }
}
/** Where to go, for the arrow at the edge of the picture, and for the look ahead when you come in. */
export function goal(w: World): { at: Vec; mine: boolean } | null {
  const a = w.level.aim, h = w.hero; if (!a || a.done) return null
  const nearest = <T extends Vec>(l: T[]) => l.sort((p, q) => dist(p, h) - dist(q, h))[0], alive = w.foes.filter((q) => q.team === 'foe' && q.hp > 0), him = (f?: Foe) => (f ? { at: f, mine: false } : null)
  switch (a.kind) {
    case 'graves': case 'restless': case 'lamps': { const s = nearest(a.spots.filter((q) => !q.done)); return s ? { at: s, mine: true } : null }
    case 'tide': return { at: a.spots[Math.min(a.spots.length - 1, a.n + 1)], mine: true }
    case 'twin': return { at: a.spots[a.tick], mine: true }
    case 'chase': { const t = w.level.things.find((q) => q.kind === 'exit'); return t ? { at: t, mine: true } : null }
    case 'key': return him(alive.find((f) => f.data.thief))
    case 'cords': return him(nearest(alive.filter((f) => f.data.cord)) ?? alive.find((f) => f.data.held))
    case 'turns': return him(alive.find((f) => f.data.bond && !f.data.stoned))
    case 'pair': return him(alive.filter((f) => f.data.bond).sort((p, q) => dist(q, h) - dist(p, h))[0]) // the one farther away
    case 'calm': return null
  }
  return { at: a.spots[0], mine: true }
}
