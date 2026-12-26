// The map: the seven maps of the week in a row, and the road of this one with its steps. It shows where you are; there is nothing to choose.
import { rng, type Choice, type PlaceOffer, type World } from '../sim/core.ts'
import { t } from '../strings.ts'
import { optionButton, type Panel } from './choice.ts'
import { first } from './words.ts'
import { board, el, INK, PICS, pic, size, stamp } from './dom.ts'
import { BOSSES } from '../sim/days.ts'
import { ruleOf } from '../sim/roads.ts'

const W = 330, H = 112 // fixed: the drawn map, in art pixels
type Spot = { x: number; y: number }
const lay = (n: number): Spot[] => Array.from({ length: n }, (_, i) => ({ x: Math.round(n === 1 ? 190 : 78 + (i * (W - 78 - 34)) / (n - 1)), y: i % 2 ? 34 : 60 }))
const spline = (p: Spot[], f: (x: number, y: number) => void) => { for (let i = 0; i < p.length - 1; i++) for (let k = 0; k <= 60; k++) { const s = k / 60, e = s * s * (3 - 2 * s); f(p[i].x + (p[i + 1].x - p[i].x) * s, p[i].y + (p[i + 1].y - p[i].y) * e) } }

function land(day: number, spots: Spot[], places: PlaceOffer[]) {
  const c = board(W, H, 'land'), g = c.getContext('2d')!, r = rng(day * 977 + 5), dot = (x: number, y: number, k: string, w = 1, h = 1) => { g.fillStyle = INK[k]; g.fillRect(Math.round(x), Math.round(y), w, h) }
  dot(0, 0, 'n', W, H)
  // Moss in dithered patches, fewer as the week goes dark.
  const hills = Array.from({ length: 16 - day }, () => [r() * W, r() * H, 14 + r() * 26])
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (const [a, b, s] of hills) v = Math.max(v, 1 - Math.hypot((x - a) * 0.7, (y - b) * 1.4) / s); if (v > 0.45 || (v > 0.2 && (x + y) % 2) || (v > 0.05 && x % 2 && y % 2)) dot(x, y, v > 0.7 && (x + y * 3) % 7 === 0 ? 'm' : 'M') }
  const road = [{ x: 24, y: 72 }, ...spots.map((p) => ({ x: p.x, y: p.y + 10 }))]
  spline(road, (x, y) => dot(x - 3, y - 2, 'k', 7, 5)); spline(road, (x, y) => dot(x - 2, y - 1, 'r', 5, 3)); spline(road, (x, y) => { if (r() < 0.3) dot(x - 2 + r() * 4, y - 1 + r() * 3, 's') })
  const clear = (x: number, y: number) => { let d = 99; spline(road, (a, b) => { d = Math.min(d, Math.hypot(a - x, b - y)) }); for (const p of spots) d = Math.min(d, Math.hypot(p.x - x, (p.y + 8 - y) * 0.8) - 14); return d }
  const trees = Array.from({ length: 90 }, () => [r() * W, 6 + r() * (H - 10)]).filter(([x, y]) => clear(x, y) > 15).sort((a, b) => a[1] - b[1])
  for (const [x, y] of trees) { const s = 3 + Math.floor(r() * 3); for (let i = 0; i < s + 3; i++) { const h = Math.ceil((i + 1) * 0.6); dot(x - h - 1, y - s - 3 + i, 'k', h * 2 + 2); dot(x - h, y - s - 3 + i, i % 3 ? 'M' : 'm', h) } dot(x - 1, y, 'k', 2, 2) }
  stamp(g, PICS.grave, 14, 54); stamp(g, PICS.soul, 20, 42)
  places.forEach((p, i) => { if (p.done) { const s = PICS[p.kind], [w, h] = size(s); stamp(g, s, spots[i].x - (w >> 1), spots[i].y - (h >> 1), { w: 'D', b: 'D', p: 'd', t: 'D', T: 'd', m: 'd', M: 'n', s: 'd', e: 'D' }) } })
  return c
}

export function roadMap(w: World, c: Choice, pick: (i: number) => void): Panel {
  const places = w.places, spots = lay(places.length), title = t(c.title, { day: w.day, ...c.args })
  const week = el('ol', 'week', ...BOSSES.map((b, i) => {
    const n = i + 1, state = n < w.day ? 'past' : n === w.day ? 'now' : 'next', known = n <= w.day
    const e = el('li', state, el('b', '', String(n)), pic(n < w.day ? 'soul' : n === w.day ? 'lair' : 'lock')); e.setAttribute('aria-label', `${n}. ${known ? t('place.lair:' + b) : t('map.locked')}`); if (n === w.day) e.setAttribute('aria-current', 'step'); return e
  }))
  const map = el('div', 'map', land(w.day, spots, places)); map.style.setProperty('--n', String(places.length))
  places.forEach((p, i) => {
    const here = i === w.step, e = el('div', 'spot' + (p.kind === 'lair' ? ' lair' : '') + (here ? ' here' : p.done ? ' past' : ''), pic(p.kind), el('span', 'tag', el('b', '', t('place.' + (p.kind === 'lair' ? p.id : p.kind))), ruleOf(w, i) && el('i', 'rule', t('aim.' + ruleOf(w, i))), here && !ruleOf(w, i) && el('i', '', t('map.here')), p.done && !here && el('i', '', t('map.done'))))
    e.style.setProperty('--x', String(spots[i].x)); e.style.setProperty('--y', String(spots[i].y)); map.append(e)
  })
  const buttons = c.options.map((o, i) => optionButton(o, i, 'btn', pick, t(o.label, o.args)))
  const now = places[w.step], rule = ruleOf(w, w.step), what = rule ? t('rule.' + rule) : now ? first(['place.' + (now.kind === 'lair' ? 'lair' : now.kind) + '.d'], { biome: 'biome.' + w.level.biome }) : ''
  return { el: el('section', 'choice wide place', el('header', 'head', el('h2', '', title)), week, map, el('p', 'say', what), el('div', 'answers', ...buttons)) }
}
