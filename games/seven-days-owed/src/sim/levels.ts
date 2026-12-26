// The places. Each is a short plan of clearings and the paths between them, carved out of solid ground,
// then dressed: trees along the edges, one landmark to steer by, lights beside the path.
import { TAU, TILE, blocked, clamp, sight, type Aim, type AimKind, type Level, type Prop, type Thing, type Vec } from './core.ts'

type Rnd = () => number
type Room = { x: number; y: number; r: number; pack?: number; elite?: boolean; mark?: boolean; thing?: Thing['kind']; spot?: number; from?: boolean } // x, y, r in tiles; pack: how many monsters
type Plan = { w: number; h: number; rooms: Room[]; paths: [number, number][] } // the hero starts in the first room

export const DAY_BIOME = ['village', 'graveyard', 'marsh', 'wood', 'crypt', 'moor', 'court'] // where the week has got to
const LAIR_BIOME: Record<string, string> = { miller: 'village', drowned: 'marsh', ossuary: 'crypt', moth: 'wood', twins: 'moor', hollowking: 'court', stag: 'court' }
const BUILT = new Set(['crypt', 'court']) // straight rooms; the rest grow round

// ---------- who waits there ----------
const FIRST_MET: [string, number, number][] = [['ghoul', 1, 9], ['crawler', 1, 9], ['hound', 2, 9], ['bowbones', 2, 2], ['bloat', 3, 2], ['wisp', 3, 2], ['shieldbones', 4, 2], ['stalker', 5, 2], ['cultist', 5, 1], ['knight', 6, 1]] // kind, first day, most in one pack
const ELITES: [string, number][] = [['ghoul', 1], ['hound', 2], ['shieldbones', 4], ['stalker', 5], ['knight', 6]]
const LIGHT = ['ghoul', 'crawler', 'hound']
// A pack has one idea: a special kind leads it (today's newest more often than not), and simple ones fill it up.
export function pack(day: number, size: number, elite: boolean, rnd: Rnd): string[] {
  const one = <T>(l: T[]) => l[Math.floor(rnd() * l.length)]
  const known = FIRST_MET.filter(([, d]) => d <= day), special = known.filter(([k]) => !LIGHT.includes(k)), fresh = special.filter(([, d]) => d >= day - 1)
  const out: string[] = []
  if (elite) out.push(one(ELITES.filter(([, d]) => d <= day && d >= day - 3))[0] + '*')
  if (special.length) for (let left = Math.min(day > 3 ? 3 : 2, size - out.length - 1); left > 0;) {
    const [kind, , most] = one(fresh.length && rnd() < 0.6 ? fresh : special), n = Math.min(left, most, 1 + Math.floor(rnd() * 2))
    if (out.includes(kind)) { left--; continue }
    for (let i = 0; i < n; i++) out.push(kind)
    left -= n
  }
  const fill = one(known.filter(([k]) => LIGHT.includes(k)))[0]
  while (out.length < size) out.push(rnd() < 0.75 ? fill : 'ghoul')
  return out
}

// Those who come afterwards, never twice the same way: a swarm of small ones from every side, hunters in two packs, captains with their guard, or one champion to fight as a duel.
export type Act = 'swarm' | 'hunters' | 'captains' | 'champion'
export function comers(act: Act, day: number, rnd: Rnd): string[][] { // one list for each way they come
  const more = (day > 2 ? 1 : 0) + (day > 4 ? 1 : 0)
  if (act === 'swarm') return Array.from({ length: 4 }, () => [...Array<string>(4 + more).fill('crawler'), day > 1 && rnd() < 0.5 ? 'hound' : 'ghoul'])
  if (act === 'champion') return [pack(day, 1, true, rnd), Array<string>(5 + more).fill('crawler')]
  return Array.from({ length: 2 }, () => pack(day, (act === 'captains' ? 5 : 6) + more, act === 'captains', rnd))
}

// ---------- plans ----------
function wilds(day: number, rnd: Rnd): Plan {
  const w = 96 + Math.floor(rnd() * 9), h = 48 + Math.floor(rnd() * 5), n = (k: number) => k + (day === 1 ? 3 : 1) + (day > 2 ? 1 : 0) + (day > 5 ? 1 : 0), e = day > 1
  const at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y: y * h, r, ...more })
  const plans: (() => [Room[], [number, number][]])[] = [
    // a winding road, with a short cut that skips the landmark
    () => [[at(0.05, 0.74, 4.5), at(0.14, 0.28, 6.5, { pack: n(4) }), at(0.26, 0.74, 7, { pack: n(5) }), at(0.38, 0.28, 7, { pack: n(5) }), at(0.5, 0.72, 7.5, { pack: n(6), mark: true }), at(0.62, 0.28, 7, { pack: n(5) }), at(0.74, 0.74, 7, { pack: n(5) }), at(0.85, 0.28, 7, { pack: n(5), elite: e }), at(0.95, 0.72, 4.5, { thing: 'exit' })], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [3, 5]]],
    // two rings round something solid: always two ways to go
    () => [[at(0.05, 0.5, 4.5), at(0.17, 0.25, 6.5, { pack: n(4) }), at(0.18, 0.77, 6.5, { pack: n(5) }), at(0.36, 0.5, 8, { pack: n(6), mark: true }), at(0.54, 0.24, 7, { pack: n(5) }), at(0.54, 0.77, 6.5, { pack: n(5) }), at(0.71, 0.5, 7, { pack: n(5) }), at(0.84, 0.24, 7, { pack: n(5), elite: e }), at(0.94, 0.6, 4.5, { thing: 'exit' })], [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 6], [5, 6], [6, 7], [7, 8], [6, 8]]],
    // one great clearing with side pockets
    () => [[at(0.06, 0.82, 4.5), at(0.33, 0.54, 9, { pack: n(6), mark: true }), at(0.15, 0.3, 6.5, { pack: n(5) }), at(0.4, 0.17, 6, { pack: n(4) }), at(0.6, 0.28, 7, { pack: n(5) }), at(0.55, 0.8, 6.5, { pack: n(5) }), at(0.75, 0.68, 7, { pack: n(5) }), at(0.84, 0.24, 7, { pack: n(5), elite: e }), at(0.94, 0.66, 4.5, { thing: 'exit' })], [[0, 1], [1, 2], [2, 3], [1, 4], [3, 4], [1, 5], [5, 6], [4, 6], [4, 7], [7, 8], [6, 8]]],
    // up one bank and down the other
    () => [[at(0.06, 0.24, 4.5), at(0.15, 0.73, 6.5, { pack: n(4) }), at(0.32, 0.77, 6.5, { pack: n(5) }), at(0.33, 0.27, 7, { pack: n(6), mark: true }), at(0.5, 0.28, 6.5, { pack: n(5) }), at(0.56, 0.75, 7, { pack: n(5) }), at(0.74, 0.74, 6.5, { pack: n(5) }), at(0.77, 0.26, 7, { pack: n(5), elite: e }), at(0.94, 0.42, 4.5, { thing: 'exit' })], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [2, 5]]],
  ]
  const [rooms, paths] = plans[Math.floor(rnd() * plans.length)]()
  if (day === 1) { rooms[rooms.length - 2].thing = 'chest'; rooms.find((r) => r.mark)!.thing = 'shrine' } // a second weapon and a bargain before the first lair
  return { w, h, rooms, paths }
}
function plan(kind: string, day: number, rnd: Rnd): Plan {
  const e = day > 1, n = (k: number) => k + (day === 1 ? 3 : 1) + (day > 3 ? 1 : 0) + (day > 5 ? 1 : 0)
  const road = (k: number): [number, number][] => Array.from({ length: k - 1 }, (_, i) => [i, i + 1])
  if (kind === 'cave') return rnd() < 0.5
    ? { w: 78, h: 44, rooms: [{ x: 6, y: 34, r: 4 }, { x: 11, y: 14, r: 5.5, pack: n(5) }, { x: 25, y: 31, r: 6, pack: n(5) }, { x: 31, y: 11, r: 5.5, pack: n(5) }, { x: 45, y: 31, r: 6, pack: n(5) }, { x: 51, y: 11, r: 6, pack: n(5) }, { x: 67, y: 12, r: 6.5, pack: n(4), elite: true, thing: 'chest', mark: true }, { x: 69, y: 33, r: 4, thing: 'exit' }], paths: [...road(8), [2, 4]] }
    : { w: 78, h: 44, rooms: [{ x: 7, y: 10, r: 4 }, { x: 22, y: 11, r: 5.5, pack: n(5) }, { x: 12, y: 32, r: 5.5, pack: n(5) }, { x: 31, y: 32, r: 6, pack: n(5) }, { x: 41, y: 12, r: 5.5, pack: n(5) }, { x: 50, y: 32, r: 6, pack: n(5) }, { x: 67, y: 31, r: 6.5, pack: n(4), elite: true, thing: 'chest', mark: true }, { x: 66, y: 11, r: 4, thing: 'exit' }], paths: [...road(8), [1, 4]] }
  if (kind === 'smith') return { w: 60, h: 32, rooms: [{ x: 6, y: 22, r: 4 }, { x: 15, y: 10, r: 5.5, pack: n(5) }, { x: 26, y: 22, r: 5.5, pack: n(5) }, { x: 38, y: 11, r: 5.5, pack: n(5) }, { x: 51, y: 15, r: 6.5, thing: 'smith', mark: true }, { x: 54, y: 25, r: 3.5, thing: 'exit' }], paths: road(6) }
  if (kind === 'rescue') return { w: 80, h: 42, rooms: [{ x: 6, y: 10, r: 4.5 }, { x: 14, y: 29, r: 6, pack: n(5) }, { x: 31, y: 30, r: 6, pack: n(5) }, { x: 34, y: 11, r: 6, pack: n(5) }, { x: 51, y: 13, r: 6, pack: n(5) }, { x: 66, y: 19, r: 7.5, pack: n(5), elite: true, thing: 'captive', mark: true }, { x: 70, y: 34, r: 4, thing: 'exit' }], paths: [...road(7), [2, 4]] }
  if (kind === 'shrine') return { w: 74, h: 40, rooms: [{ x: 6, y: 30, r: 4.5 }, { x: 14, y: 11, r: 6, pack: n(5) }, { x: 28, y: 28, r: 6, pack: n(5) }, { x: 44, y: 17, r: 7.5, pack: n(5), thing: 'shrine', mark: true }, { x: 49, y: 32, r: 5.5, pack: n(4) }, { x: 64, y: 28, r: 6, pack: n(5), elite: e }, { x: 65, y: 10, r: 4, thing: 'exit' }], paths: [...road(7), [3, 5]] }
  return wilds(day, rnd)
}

// ---------- plans of the roads with a rule ----------
// One shape for each rule, so the ground says what is going to happen. `big` is the open country; the rest are smaller. spot: a radius in pixels to stand in.
const TURNABLE = new Set<AimKind>(['lantern', 'chase', 'calm', 'tide', 'lamps', 'cords', 'feed', 'turns']) // may be laid upside down: nothing of theirs hangs on the wall above
function ruled(aim: AimKind, kind: string, day: number): Plan {
  const big = kind === 'wilds', small = kind === 'smith' || kind === 'shrine', n = (k: number) => k + (day > 3 ? 1 : 0), thing = { cave: 'chest', smith: 'smith', rescue: 'captive', shrine: 'shrine' }[kind] as Thing['kind'] | undefined
  if (aim === 'graves') { // a cross: every grave at the end of an arm
    const w = big ? 88 : small ? 58 : 76, h = big ? 56 : small ? 40 : 50, r = small ? 5 : 6, at = (x: number, y: number, more: Partial<Room>): Room => ({ x: x * w, y: y * h, r, ...more })
    const arms = [at(0.16, 0.25, {}), at(0.84, 0.76, {}), at(0.84, 0.25, {}), at(0.16, 0.76, {})].slice(0, big ? 4 : small ? 2 : 3).map((a, i) => ({ ...a, spot: 30, pack: n(i ? 4 : 3) }))
    return { w, h, rooms: [at(0.5, 0.88, { r: 4 }), at(0.5, 0.48, { r: small ? 6.5 : 8, mark: true, thing, pack: big ? n(4) : undefined }), ...arms, at(0.5, 0.13, { r: 4, thing: 'exit' })], paths: [[0, 1], ...arms.map((_, i): [number, number] => [1, i + 2]), [1, arms.length + 2], ...(arms.length > 3 ? [[2, 5], [3, 4]] as [number, number][] : [])] }
  }
  if (aim === 'lantern') { // a causeway: one long narrow way
    const k = big ? 6 : small ? 4 : 5, rooms: Room[] = [{ x: 6, y: 13, r: 4 }]
    for (let i = 1; i <= k; i++) rooms.push({ x: 6 + i * 15.5, y: i % 2 ? 8.5 : 18, r: 4.5, pack: i < k || big ? n(i === 1 ? 3 : 4) : undefined, thing: i === k ? thing : undefined, mark: i === 2 })
    rooms.push({ x: 14 + k * 15.5, y: 13, r: 4, thing: 'exit' }); return { w: 20 + Math.round(k * 15.5), h: 27, rooms, paths: rooms.slice(1).map((_, i) => [i, i + 1]) }
  }
  if (aim === 'chase') { // it forks and joins again: the short way through them, or the long way round
    const w = big ? 104 : 82, h = big ? 50 : 44, at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y: y * h, r, ...more })
    return { w, h, rooms: [at(0.17, 0.8, 4.5), at(0.24, 0.47, 5, { pack: n(3) }), at(0.4, 0.2, 5.5, { pack: n(4), thing: thing === 'smith' ? undefined : thing }), at(0.42, 0.8, 5, { pack: n(4) }), at(0.56, 0.5, 5.5, { pack: n(4), mark: true }), at(0.7, 0.82, 5, { pack: n(4) }), at(0.7, 0.18, 5, {}), at(0.93, 0.13, 4, { thing: 'exit' }), at(0.88, 0.52, 7, { pack: n(4), elite: true, thing: thing === 'smith' ? thing : undefined }), at(0.05, 0.8, 3.5, { from: true })], paths: [[9, 0], [0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5], [4, 6], [5, 8], [6, 8], [8, 7]] } // the last room is where the dark comes in, behind you
  }
  if (aim === 'pair') { // two halls as far from each other as the place allows
    const w = big ? 98 : small ? 66 : 84, h = 38, at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y, r, ...more })
    return { w, h, rooms: [at(0.5, 32, 4), at(0.5, 19, 6, { mark: true, thing }), at(0.13, 24, 6, { pack: n(5), elite: true, from: true }), at(0.87, 24, 6, { pack: n(5), elite: true, from: true }), at(0.31, 10, 5, { pack: big ? n(4) : undefined }), at(0.69, 10, 5, { pack: small ? undefined : n(4) }), at(0.5, 6.5, 3.5, { thing: 'exit' })], paths: [[0, 1], [1, 2], [1, 3], [2, 4], [4, 1], [3, 5], [5, 1], [1, 6]] }
  }
  if (aim === 'hold') { // one great clearing, and a way in from every side
    const w = big ? 66 : 58, h = big ? 50 : 44, at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y: y * h, r, ...more })
    return { w, h, rooms: [at(0.5, 0.9, 4), at(0.5, 0.52, big ? 12 : 10.5, { spot: 88, thing }), at(0.11, 0.2, 4.5, { from: true, pack: n(3) }), at(0.89, 0.2, 4.5, { from: true }), at(0.11, 0.84, 4.5, { from: true }), at(0.89, 0.84, 4.5, { from: true, pack: big ? n(4) : undefined }), at(0.5, 0.12, 4, { thing: 'exit' })], paths: [[0, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6]] }
  }
  if (aim === 'restless') { // three graves close together on a ring, so you can run from one to the next
    const w = 52, h = 40, at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y: y * h, r, ...more })
    return { w, h, rooms: [at(0.5, 0.9, 3.5), at(0.2, 0.68, 5, { spot: 30, pack: n(3) }), at(0.8, 0.68, 5, { spot: 30, pack: n(3) }), at(0.5, 0.24, 5, { spot: 30, pack: n(3) }), at(0.5, 0.56, 4.5, { mark: !thing, thing }), at(0.86, 0.22, 3.5, { thing: 'exit' })], paths: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [0, 4], [4, 3], [3, 5]] }
  }
  if (aim === 'feed') { // one great grave at the end of a short walk, and two ways in behind you
    const w = 60, h = 30, at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y: y * h, r, ...more })
    return { w, h, rooms: [at(0.1, 0.5, 4), at(0.52, 0.52, 9, { spot: 82, pack: n(3) }), at(0.3, 0.2, 3.5, { from: true }), at(0.3, 0.82, 3.5, { from: true }), at(0.79, 0.68, 5, { thing, from: true }), at(0.92, 0.34, 3.5, { thing: 'exit' })], paths: [[0, 1], [0, 2], [2, 1], [0, 3], [3, 1], [1, 4], [4, 5]] }
  }
  if (aim === 'lamps') { // open country: the lamps can be lit in any order, but not on one flame
    const w = big ? 80 : 66, h = big ? 52 : 46, at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y: y * h, r, ...more })
    return { w, h, rooms: [at(0.12, 0.55, 4.5), at(0.33, 0.2, 5, { spot: 16, pack: n(3) }), at(0.36, 0.82, 5, { spot: 16, pack: n(3) }), at(0.62, 0.52, 7, { spot: 16, thing, pack: n(4) }), at(0.86, 0.8, 5, { spot: 16, pack: n(3), elite: true }), at(0.88, 0.22, 4, { thing: 'exit' }), at(0.6, 0.14, 4.5, { spot: 16, pack: n(2) })], paths: [[1, 6], [6, 5], [0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [2, 4], [3, 4], [3, 5], [4, 5]] }
  }
  if (aim === 'tide') { // islands, each a short run from the next, zigzag
    const k = big ? 8 : 7, rooms: Room[] = [{ x: 8, y: 20, r: 5, spot: 44 }]
    for (let i = 1; i <= k; i++) rooms.push({ x: 8 + i * 12, y: i % 2 ? 9 : 21, r: 5, spot: i === k ? 52 : 40, pack: i < k ? n(3) : undefined, thing: i === k ? thing : undefined })
    rooms.push({ x: 18 + k * 12, y: k % 2 ? 17 : 12, r: 3.5, thing: 'exit' }); return { w: 24 + k * 12, h: 30, rooms, paths: [...rooms.slice(1).map((_, i): [number, number] => [i, i + 1]), [0, 2], [1, 3], [2, 4]] }
  }
  if (aim === 'closing') { // a round clearing with one way in and one way out
    const w = 48, h = 44, at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y: y * h, r, ...more })
    return { w, h, rooms: [at(0.5, 0.9, 3.5), at(0.5, 0.48, 11, { spot: 190, elite: true, pack: n(3), thing }), at(0.88, 0.14, 3.5, { thing: 'exit' })], paths: [[0, 1], [1, 2]] }
  }
  if (aim === 'turns') { // one long hall: the two are in sight of each other
    const w = big ? 78 : 66, h = 30, at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y: y * h, r, ...more })
    return { w, h, rooms: [at(0.1, 0.74, 4), at(0.24, 0.3, 5, { pack: n(3) }), at(0.45, 0.5, 6.5, { pack: n(3), elite: true }), at(0.7, 0.5, 6.5, { pack: n(3), elite: true, thing }), at(0.57, 0.5, 5), at(0.92, 0.3, 3.5, { thing: 'exit' })], paths: [[0, 1], [1, 2], [0, 2], [2, 4], [4, 3], [3, 5]] }
  }
  if (aim === 'cords') { // he stands in the middle, and what holds him up in four chapels round him
    const w = 64, h = 46, at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y: y * h, r, ...more })
    return { w, h, rooms: [at(0.09, 0.5, 4), at(0.5, 0.5, 7.5, { spot: 24, pack: 1, elite: true }), at(0.27, 0.2, 5, { pack: 3, from: true }), at(0.27, 0.8, 5, { pack: 3, from: true }), at(0.74, 0.8, 5, { pack: 3, from: true }), at(0.74, 0.2, 5, { pack: 3, from: true }), at(0.91, 0.5, 4.5, { thing }), at(0.91, 0.18, 3, { thing: 'exit' })], paths: [[0, 2], [0, 3], [2, 1], [3, 1], [4, 1], [5, 1], [2, 5], [3, 4], [1, 6], [6, 7]] }
  }
  if (aim === 'ward') { // the stake in the open, three ways in
    const w = 62, h = 38, at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y: y * h, r, ...more })
    return { w, h, rooms: [at(0.1, 0.75, 4), at(0.46, 0.5, 7.5, { spot: 30, thing }), at(0.38, 0.13, 4, { from: true, pack: n(3) }), at(0.62, 0.88, 4, { from: true }), at(0.85, 0.55, 5, { from: true, pack: n(3) }), at(0.86, 0.17, 3.5, { thing: 'exit' })], paths: [[0, 1], [1, 2], [1, 3], [1, 4], [4, 5], [2, 5]] }
  }
  if (aim === 'twin') { // two round yards that share a side, like the twins' own
    const w = 66, h = 36, at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y: y * h, r, ...more })
    return { w, h, rooms: [at(0.5, 0.9, 3.5), at(0.31, 0.5, 8, { spot: 60, pack: n(3) }), at(0.69, 0.5, 8, { spot: 60 }), at(0.08, 0.3, 3.5, { from: true }), at(0.93, 0.72, 3.5, { from: true }), at(0.5, 0.42, 5), at(0.5, 0.12, 4, { thing: thing, from: true }), at(0.9, 0.16, 3, { thing: 'exit' })], paths: [[0, 5], [1, 5], [5, 2], [3, 1], [2, 4], [5, 6], [6, 7], [2, 7]] }
  }
  if (aim === 'key') { // halls joined in a ring: he can always run on
    const w = 72, h = 46, at = (x: number, y: number, r: number, more: Partial<Room> = {}): Room => ({ x: x * w, y: y * h, r, ...more })
    return { w, h, rooms: [at(0.5, 0.88, 4), at(0.2, 0.72, 5.5, { pack: n(5) }), at(0.16, 0.28, 5.5, { pack: n(5) }), at(0.5, 0.17, 6, { pack: n(5), thing }), at(0.84, 0.28, 5.5, { pack: n(5) }), at(0.8, 0.72, 5.5, { pack: n(5) }), at(0.5, 0.52, 5, { pack: n(4), mark: true }), at(0.95, 0.5, 3, { thing: 'exit' })], paths: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [6, 0], [6, 3], [4, 7], [5, 7]] }
  }
  return { w: 44, h: 28, rooms: [{ x: 6, y: 20, r: 4 }, { x: 22, y: 14, r: 7.5, thing, mark: true }, { x: 38, y: 13, r: 4, thing: 'exit' }], paths: [[0, 1], [1, 2]] } // calm: a yard with a fire in it
}

// ---------- dressing ----------
const SHAPE: Record<string, { solid: number; light?: number }> = {
  tree: { solid: 7 }, deadtree: { solid: 6 }, pine: { solid: 7 }, rock: { solid: 8 }, grave: { solid: 5 }, cross: { solid: 4 }, brazier: { solid: 5, light: 80 }, fence: { solid: 5 }, barrel: { solid: 5 }, cart: { solid: 11 },
  ruin: { solid: 13 }, pillar: { solid: 8 }, reed: { solid: 0 }, stump: { solid: 6 }, bones: { solid: 0 }, candle: { solid: 0, light: 34 }, banner: { solid: 3 }, statue: { solid: 9 }, mushroom: { solid: 0, light: 22 }, bush: { solid: 0 }, lamp: { solid: 3, light: 70 }, well: { solid: 11 },
}
// edge: along the walls, where a repeated name is likelier. open: a few in the clearings, nothing solid. post: the light beside the path.
const DRESS: Record<string, { edge: string[]; open: string[]; post: string; thick: number }> = {
  village: { edge: ['tree', 'tree', 'bush', 'fence', 'barrel'], open: ['bush', 'bush', 'bones'], post: 'lamp', thick: 0.45 },
  graveyard: { edge: ['deadtree', 'grave', 'cross', 'bush', 'deadtree'], open: ['bones', 'candle', 'bush'], post: 'lamp', thick: 0.45 },
  marsh: { edge: ['reed', 'reed', 'reed', 'deadtree', 'stump'], open: ['reed', 'reed', 'mushroom'], post: 'lamp', thick: 0.7 },
  wood: { edge: ['pine', 'tree', 'pine', 'bush', 'stump'], open: ['mushroom', 'bush', 'mushroom'], post: 'lamp', thick: 0.75 },
  crypt: { edge: ['pillar', 'bones', 'candle', 'candle', 'grave'], open: ['bones', 'bones', 'candle'], post: 'brazier', thick: 0.3 },
  moor: { edge: ['rock', 'bush', 'rock', 'deadtree', 'bush'], open: ['bush', 'bones', 'bush'], post: 'lamp', thick: 0.4 },
  court: { edge: ['pillar', 'banner', 'statue', 'bones', 'banner'], open: ['bones', 'candle', 'bones'], post: 'brazier', thick: 0.35 },
}
const row = (kind: string, n: number, gap: number, y: number): [string, number, number][] => Array.from({ length: n }, (_, i) => [kind, (i - (n - 1) / 2) * gap, y])
const circle = (kind: string, n: number, r: number, turn = 0): [string, number, number][] => Array.from({ length: n }, (_, i) => [kind, Math.cos(turn + (i * TAU) / n) * r, Math.sin(turn + (i * TAU) / n) * r * 0.75])
// What you see from afar and remember the way by. Offsets in pixels from a point in the upper half of the clearing.
const LANDMARK: Record<string, [string, number, number][]> = {
  village: [['well', 0, 0], ['lamp', -34, 6], ['cart', 52, -6], ['barrel', 74, 4], ['barrel', 66, -18], ['fence', -62, -12], ['fence', -78, -12], ['fence', -94, -12]],
  graveyard: [['statue', 0, -14], ...row('grave', 6, 26, 14), ...row('grave', 6, 26, 42), ['candle', -12, 2], ['candle', 12, 2], ['cross', -90, 10], ['cross', 90, 10]],
  marsh: [['ruin', 0, 0], ['ruin', 38, -10], ['lamp', -26, 8], ['cart', -64, 0], ...circle('reed', 9, 62), ['mushroom', 20, 16], ['mushroom', 28, 12]],
  wood: [['stump', 0, 0], ...circle('mushroom', 11, 34), ...circle('rock', 5, 72, 0.3), ['lamp', 14, -14]],
  crypt: [...row('pillar', 4, 46, -10), ['statue', 0, -14], ...row('candle', 5, 16, 8), ['bones', -40, 18], ['bones', 48, 14]],
  moor: [...circle('rock', 7, 58, 0.2), ['cross', 0, 0], ['candle', -10, 6], ['candle', 10, 8], ['bones', 24, 14]],
  court: [['statue', -46, 0], ['statue', 46, 0], ['banner', -80, -10], ['banner', 80, -10], ['brazier', -20, -6], ['brazier', 20, -6], ['ruin', 0, -24]],
}

// ---------- the ground itself ----------
type Yard = { w: number; h: number; solid: Uint8Array }
const TOP = 3 // fixed: rows of rock kept along the top, so its front face always shows
const yard = (w: number, h: number): Yard => ({ w, h, solid: new Uint8Array(w * h).fill(1) })
const open = (g: Yard, x: number, y: number) => { if (x >= 2 && y >= TOP && x < g.w - 2 && y < g.h - 2) g.solid[y * g.w + x] = 0 }
function dig(g: Yard, inside: (x: number, y: number) => boolean) { for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (inside(x + 0.5, y + 0.5)) open(g, x, y) }
function digRoom(g: Yard, r: Room, built: boolean, rnd: Rnd) {
  const a = rnd() * TAU, b = rnd() * TAU
  if (built) dig(g, (x, y) => { const dx = Math.abs(x - r.x), dy = Math.abs(y - r.y); return dx < r.r * 1.2 && dy < r.r * 0.9 && dx + dy < r.r * 1.75 }) // a hall with its corners cut
  else dig(g, (x, y) => { const dx = (x - r.x) / 1.2, dy = y - r.y, t = Math.atan2(dy, dx); return Math.hypot(dx, dy) < r.r * (1 + 0.14 * Math.sin(2 * t + a) + 0.09 * Math.sin(3 * t + b)) })
}
// A path bends once between two clearings, or turns a corner between two halls. Returns its middle line, in tiles.
function digPath(g: Yard, a: Room, b: Room, built: boolean, rnd: Rnd): Vec[] {
  const long = Math.hypot(b.x - a.x, b.y - a.y), side = (rnd() < 0.5 ? -1 : 1) * long * (0.12 + rnd() * 0.12), line: Vec[] = []
  const mid = built ? (rnd() < 0.5 ? { x: a.x, y: b.y } : { x: b.x, y: a.y }) : { x: clamp((a.x + b.x) / 2 - ((b.y - a.y) / long) * side, 5, g.w - 5), y: clamp((a.y + b.y) / 2 + ((b.x - a.x) / long) * side, TOP + 2, g.h - 5) }
  const n = Math.ceil(long * 3)
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t
    if (!built) line.push({ x: u * u * a.x + 2 * u * t * mid.x + t * t * b.x, y: u * u * a.y + 2 * u * t * mid.y + t * t * b.y })
    else line.push(t < 0.5 ? { x: a.x + (mid.x - a.x) * t * 2, y: a.y + (mid.y - a.y) * t * 2 } : { x: mid.x + (b.x - mid.x) * (t * 2 - 1), y: mid.y + (b.y - mid.y) * (t * 2 - 1) })
  }
  for (const p of line) { const r = built ? 1.6 : 1.9; for (let y = Math.floor(p.y - 2); y <= p.y + 2; y++) for (let x = Math.floor(p.x - 2); x <= p.x + 2; x++) if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < r) open(g, x, y) }
  return line
}
// Takes away what looks like noise: slivers of wall, and walls too low to show a face. It only ever opens ground.
function tidy(g: Yard) {
  const s = (x: number, y: number) => x < 0 || y < 0 || x >= g.w || y >= g.h || g.solid[y * g.w + x] > 0
  for (let again = true; again;) {
    again = false
    for (let y = TOP; y < g.h - 2; y++) for (let x = 2; x < g.w - 2; x++) if (s(x, y) && ((!s(x, y + 1) && !s(x, y - 1)) || (!s(x - 1, y) && !s(x + 1, y)))) { open(g, x, y); again = true }
  }
  const seen = new Uint8Array(g.w * g.h)
  for (let i = 0; i < seen.length; i++) if (g.solid[i] && !seen[i]) { // crumbs of fewer than nine tiles
    const lump = [i]; seen[i] = 1
    for (let k = 0; k < lump.length; k++) for (const d of [1, -1, g.w, -g.w]) { const j = lump[k] + d; if (j >= 0 && j < seen.length && g.solid[j] && !seen[j]) { seen[j] = 1; lump.push(j) } }
    if (lump.length < 9) for (const j of lump) g.solid[j] = 0
  }
}
// Which picture each tile wears: worn patches rather than speckles, the path, the tops and the faces of walls.
function paint(g: Yard, spine: Vec[], rnd: Rnd) {
  const ground = new Uint8Array(g.w * g.h), a = rnd() * 9, b = rnd() * 9
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const i = y * g.w + x
    if (g.solid[i]) { ground[i] = (y + 1 < g.h && !g.solid[i + g.w] ? 12 : 8) + Math.floor(rnd() * 4); continue }
    const patch = Math.sin(x * 0.55 + a) * Math.cos(y * 0.7 + b) + Math.sin((x + y) * 0.31 + b)
    ground[i] = patch > 0.75 && rnd() < 0.7 ? 1 + Math.floor(rnd() * 3) : rnd() < 0.03 ? 4 + Math.floor(rnd() * 2) : 0
    if (spine.some((p) => Math.hypot(p.x - x - 0.5, p.y - y - 0.5) < 1.1)) ground[i] = rnd() < 0.75 ? 6 : 7
  }
  return ground
}

// ---------- can you get there? ----------
// Every spot a body of that radius can stand on, walking from the start, on a grid of half tiles.
export function flood(l: Level, r: number) { // steps from the start to every cell, -1 where nobody gets
  const S = TILE / 2, w = l.w * 2, h = l.h * 2, seen = new Int32Array(w * h).fill(-1), solids = l.props.filter((p) => p.solid)
  const free = (i: number) => { const x = (i % w) * S, y = Math.floor(i / w) * S; return !blocked(l, x, y, r) && !solids.some((p) => Math.hypot(p.x - x, p.y - y) < p.solid + r) }
  const from = Math.round(l.start.y / S) * w + Math.round(l.start.x / S), todo = [from]; seen[from] = 0
  for (let k = 0; k < todo.length; k++) for (const d of [1, -1, w, -w]) { const j = todo[k] + d; if (seen[j] < 0 && free(j)) { seen[j] = seen[todo[k]] + 1; todo.push(j) } }
  return seen
}
export function reachable(l: Level, r = 7) {
  const S = TILE / 2, w = l.w * 2, seen = flood(l, r)
  return (p: Vec, near = 14) => { // pixels to walk to within `near` of p; Infinity if there is no way
    let best = Infinity
    for (let y = Math.floor((p.y - near) / S); y <= (p.y + near) / S; y++) for (let x = Math.floor((p.x - near) / S); x <= (p.x + near) / S; x++) {
      const n = seen[y * w + x]; if (n >= 0 && Math.hypot(x * S - p.x, y * S - p.y) <= near) best = Math.min(best, n * S)
    }
    return best
  }
}
// The way to a point from everywhere: ask from a spot and it names the next spot to walk to, or nothing if it is already there.
export function wayTo(l: Level, to: Vec, r = 7) {
  const S = TILE / 2, w = l.w * 2, far = flood({ ...l, start: { x: to.x, y: to.y } }, r)
  return (p: Vec): Vec | null => {
    const cx = Math.round(p.x / S), cy = Math.round(p.y / S); let best: Vec | null = null, low = Infinity
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) { const n = far[y * w + x]; if (n >= 0 && n + Math.hypot(x * S - p.x, y * S - p.y) / S / 2 < low && sight(l, p, { x: x * S, y: y * S })) { low = n + Math.hypot(x * S - p.x, y * S - p.y) / S / 2; best = { x: x * S, y: y * S } } }
    return low > 1 ? best : null
  }
}
const crossable = (l: Level) => { const to = reachable(l); return l.things.every((t) => to(t) < Infinity) && l.waves.every((v) => to(v.at) < Infinity) }

// ---------- putting it together ----------
export function makeLevel(kind: string, day: number, rnd: Rnd, aim: AimKind | '' = ''): Level {
  if (kind.startsWith('lair:')) return lair(kind, kind.slice(5), rnd)
  for (let i = 0; i < 6; i++) { const l = place(kind, day, rnd, aim); if (crossable(l)) return l }
  const l = place(kind, day, rnd, aim); l.props = l.props.filter((p) => !p.solid) // the ground alone is always joined up
  return l
}

const px = (r: Vec): Vec => ({ x: Math.round(r.x * TILE), y: Math.round(r.y * TILE) })
const prop = (kind: string, x: number, y: number): Prop => ({ kind, x: Math.round(x), y: Math.round(y), ...SHAPE[kind] })
// A place at the foot of the wall above this room, in the middle of it: where a gate belongs.
function underWall(g: Yard, r: Room): Vec { let x = Math.floor(r.x), y = Math.floor(r.y); while (!g.solid[(y - 1) * g.w + x]) y--; return { x: x * TILE + 8, y: y * TILE + 12 } }

function place(kind: string, day: number, rnd: Rnd, aim: AimKind | ''): Level {
  const biome = kind === 'cave' ? 'crypt' : DAY_BIOME[clamp(day, 1, 7) - 1], built = BUILT.has(biome), p = aim ? ruled(aim, kind, day) : plan(kind, day, rnd)
  if ((aim ? TURNABLE.has(aim) : kind !== 'smith') && rnd() < 0.5) for (const r of p.rooms) r.y = p.h + 1 - r.y // the same plan upside down is another place
  if (aim && aim !== 'calm' && rnd() < 0.5) for (const r of p.rooms) r.x = p.w - r.x // and so is one that you enter from the right
  const g = yard(p.w, p.h), spine: Vec[] = []
  for (const r of p.rooms) digRoom(g, r, built, rnd)
  for (const r of p.rooms) if (r.pack) dig(g, (x, y) => Math.hypot(x - r.x, y - r.y) < 4.3) // room for every monster to stand where enter() drops it
  for (const [a, b] of p.paths) spine.push(...digPath(g, p.rooms[a], p.rooms[b], built, rnd))
  tidy(g)

  const things: Thing[] = [], start = px(p.rooms[0])
  for (const r of p.rooms) if (r.thing) {
    const at = r.thing === 'exit' ? underWall(g, r) : r.pack ? { x: px(r).x, y: px(r).y - 40 } : px(r)
    things.push({ kind: r.thing, ...at, used: false, open: r.thing === 'smith' }) // the rest open when the last monster falls
  }
  const waves = p.rooms.filter((r) => r.pack).map((r) => ({ at: px(r), r: 150, foes: pack(day, Math.min(7, r.pack! + (r.elite ? 1 : 0)), !!r.elite, rnd), woken: false }))

  const props: Prop[] = [], spots = p.rooms.filter((r) => r.spot).map((r) => ({ ...px(r), r: r.spot!, n: 0, next: 1.5, done: false })), line = spine.map((s) => ({ x: s.x * TILE, y: s.y * TILE })), dress = DRESS[biome]
  const put = (k: string, x: number, y: number, gap = 6) => { // refuses anything that would stand in the way
    const s = SHAPE[k].solid
    if (blocked(g as Level, x, y, Math.max(s, 5))) return false
    if (things.some((t) => Math.hypot(t.x - x, t.y - y) < 24 + s) || props.some((q) => Math.hypot(q.x - x, q.y - y) < gap + s + q.solid)) return false
    if (s && spots.some((q) => Math.hypot(q.x - x, q.y - y) < Math.min(q.r, 60) + s)) return false
    if (s && (Math.hypot(start.x - x, start.y - y) < 34 + s || line.some((q) => Math.hypot(q.x - x, q.y - y) < 14 + s) || waves.some((v) => Math.hypot(v.at.x - x, v.at.y - y) < 54 + s))) return false
    props.push(prop(k, x, y)); return true
  }
  const stand = (list: [string, number, number][], at: Vec) => { for (const [k, dx, dy] of list) put(k, at.x + dx, at.y + dy, 1) }
  for (const r of p.rooms) if (r.mark) stand(LANDMARK[biome], { x: px(r).x, y: px(r).y - r.r * TILE * 0.55 })
  if (kind === 'smith') { const y = things.find((t) => t.kind === 'smith')!; stand([['brazier', -30, -4], ['barrel', 30, -8], ['barrel', 42, 0], ['cart', 60, -20], ['lamp', -50, 26]], y) }
  if (kind === 'rescue') { const c = things.find((t) => t.kind === 'captive')!; stand([['brazier', -30, 0], ['brazier', 30, 0], ['bones', -16, 18], ['bones', 20, 14]], c) }
  if (kind === 'shrine') { const c = things.find((t) => t.kind === 'shrine')!; stand([...circle('candle', 8, 28), ['pillar', -44, -4], ['pillar', 44, -4]], c) }
  if (aim === 'graves' || aim === 'restless' || aim === 'feed') for (const s of spots) { props.push(prop('grave', s.x, s.y - 8)); stand([['candle', -20, -6], ['candle', 20, -6], ['bones', -14, 18], ['cross', -34, -16], ['cross', 34, -16]], s) }
  if (aim === 'hold' || aim === 'twin') for (const s of spots) { if (!things.some((t) => t.x === s.x && t.y === s.y)) props.push(prop('brazier', s.x, s.y)); stand(circle('rock', aim === 'hold' ? 10 : 7, s.r + 22, 0.3), s) }
  if (aim === 'lamps') for (const s of spots) props.push({ ...prop('lamp', s.x, s.y), light: 0 }) // dark until you come: the view lights them (view/aims.ts)
  if (day === 1) stand([['grave', -18, -40], ['candle', -4, -32], ['bones', -28, -28]], start) // where the hero climbed out
  if (aim !== 'lamps') for (let i = 12; i < line.length - 1; i += 24) { // a light every eight tiles or so, always beside the way
    const a = Math.atan2(line[i + 1].y - line[i].y, line[i + 1].x - line[i].x) + (rnd() < 0.5 ? 1 : -1) * Math.PI / 2, d = 19 + SHAPE[dress.post].solid
    if (!props.some((q) => (q.light ?? 0) > 50 && Math.hypot(q.x - line[i].x, q.y - line[i].y) < 90)) put(dress.post, line[i].x + Math.cos(a) * d, line[i].y + Math.sin(a) * d)
  }
  for (let y = TOP; y < g.h - 2; y++) for (let x = 2; x < g.w - 2; x++) {
    if (g.solid[y * g.w + x]) continue
    const wall = g.solid[(y - 1) * g.w + x] || g.solid[(y + 1) * g.w + x] || g.solid[y * g.w + x - 1] || g.solid[y * g.w + x + 1]
    const list = wall ? dress.edge : dress.open, lush = Math.sin(x * 0.7) * Math.cos(y * 0.6) > -0.2 // grows in clumps
    if (rnd() < (wall ? (lush ? dress.thick : 0.08) : lush ? 0.05 : 0.01)) put(list[Math.floor(rnd() * list.length)], x * TILE + 4 + rnd() * 8, y * TILE + 6 + rnd() * 6)
  }
  const l: Level = { place: kind, biome, w: g.w, h: g.h, solid: g.solid, ground: paint(g, spine, rnd), props, things, start, waves }
  if (aim) l.aim = aimOf(aim, kind, l, spots, line, p.rooms.filter((r) => r.from).map(px))
  return l
}

function aimOf(kind: AimKind, where: string, l: Level, spots: Aim['spots'], line: Vec[], from: Vec[]): Aim {
  const a: Aim = { kind, spots, way: from, n: 0, need: 0, t: 0, out: 0, tick: 0, tick2: 5, fallen: '', done: false }, small = where === 'smith' || where === 'shrine'
  const w = where === 'wilds', need: Partial<Record<AimKind, number>> = { graves: 5, restless: 2.6, feed: w ? 14 : 9, pair: w ? 3 : small ? 1 : 2, hold: w ? 60 : small ? 36 : 45, ward: 52, twin: w ? 54 : 44, closing: 190, key: 4 }
  a.need = need[kind] ?? 0
  if (kind === 'lantern') { a.way = line.filter((_, i) => i % 4 === 0); a.spots = [{ x: l.start.x, y: l.start.y, r: 92, n: 0, next: 4, done: false }] }
  if (kind === 'lamps') a.n = 1
  if (kind === 'chase') { const far = reachable({ ...l, start: from[0] }); a.n = far(l.start) - 74; a.need = far(l.waves[l.waves.length - 1].at) } // its edge can be seen from the first moment
  if (kind === 'tide') a.tick2 = 0
  return a
}

// ---------- the seven lairs ----------
// One room each, about 26 by 17 tiles, whose outline belongs to its monster. Solid things stay by the wall, out of the fight.
const ARENA: Record<string, (x: number, y: number) => boolean> = { // x, y from the middle, in tiles
  miller: (x, y) => Math.hypot(x / 13, y / 8.7) < 1, // a threshing floor
  drowned: (x, y) => Math.hypot(x / 13.2, y / 8.6) < 1 + 0.09 * Math.sin(3 * Math.atan2(y, x) + 0.6), // the edge of a pool
  ossuary: (x, y) => Math.abs(x) < 13 && Math.abs(y) < 8.6 && Math.abs(x) + Math.abs(y) < 17, // a chapel
  moth: (x, y) => Math.hypot(x / 13, y / 8.7) < 1 + 0.08 * Math.sin(5 * Math.atan2(y, x)), // a clearing with five bays
  twins: (x, y) => Math.hypot(Math.abs(x) - 5.6, y) < 8.6, // two stone circles that share a side
  hollowking: (x, y) => (Math.abs(x) < 13 && Math.abs(y) < 7) || (Math.abs(x) < 7 && Math.abs(y) < 8.7), // a throne room
  stag: (x, y) => Math.hypot(x / 13.4, y / 8.8) < 1, // the round court of the last night
}
const LAIR_EDGE: Record<string, string[]> = {
  miller: ['barrel', 'fence', 'fence', 'cart', 'lamp', 'bush'], drowned: ['reed', 'reed', 'deadtree', 'lamp', 'reed', 'stump'], ossuary: ['pillar', 'bones', 'candle', 'brazier', 'bones', 'grave'],
  moth: ['pine', 'mushroom', 'pine', 'bush', 'mushroom', 'tree'], twins: ['rock', 'bush', 'rock', 'brazier', 'rock', 'bones'], hollowking: ['pillar', 'banner', 'pillar', 'brazier', 'statue', 'banner'], stag: ['pillar', 'bones', 'banner', 'brazier', 'pillar', 'bones'],
}
function lair(kind: string, boss: string, rnd: Rnd): Level {
  const w = 34, h = 24, cx = 17, cy = 12.5, g = yard(w, h), at = (x: number, y: number): Vec => ({ x: (cx + x) * TILE, y: (cy + y) * TILE })
  dig(g, (x, y) => ARENA[boss](x - cx, y - cy)); tidy(g)
  let south = 6.4; while (blocked(g as Level, at(0, south).x, at(0, south).y, 14)) south -= 0.4 // the twins' circles leave a corner of rock right there
  const props: Prop[] = [], start = at(0, south), edge = LAIR_EDGE[boss]
  const put = (k: string, x: number, y: number) => { const s = SHAPE[k].solid; if (!blocked(g as Level, x, y, Math.max(s, 5)) && Math.hypot(x - start.x, y - start.y) > 40 && !props.some((q) => Math.hypot(q.x - x, q.y - y) < 4 + s + q.solid)) props.push(prop(k, x, y)) }
  if (boss === 'moth') for (const x of [-7, 7]) { const p = at(x, -2.5); put('lamp', p.x, p.y) } // she flies to the lights, so they stand in the open
  if (boss === 'miller') { const r = at(-6, -6); put('ruin', r.x, r.y); put('ruin', r.x + 28, r.y - 6) }
  if (boss === 'hollowking') for (const x of [-3, 3]) { const b = at(x, -7.4); put('statue', b.x, b.y) }
  // Walk round the middle and leave something at the foot of the wall every so often.
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU, k = edge[i % edge.length], s = Math.max(SHAPE[k].solid, 5)
    let d = 0; const step = (n: number): Vec => ({ x: cx * TILE + Math.cos(a) * n, y: cy * TILE + Math.sin(a) * n })
    while (!blocked(g as Level, step(d + 4).x, step(d + 4).y, s + 1)) d += 4
    if (d > 90) put(k, step(d).x, step(d).y)
  }
  for (let i = 0; i < 14; i++) { const a = rnd() * TAU, d = 40 + rnd() * 90; put(rnd() < 0.7 ? 'bones' : boss === 'drowned' ? 'reed' : 'bush', at(0, 0).x + Math.cos(a) * d * 1.3, at(0, 0).y + Math.sin(a) * d * 0.7) }
  const ring = Array.from({ length: 60 }, (_, i) => ({ x: cx + Math.cos((i / 60) * TAU) * 6.5, y: cy + Math.sin((i / 60) * TAU) * 4.3 })) // the worn circle in the middle
  return { place: kind, biome: LAIR_BIOME[boss], w, h, solid: g.solid, ground: paint(g, ring, rnd), props, things: [], start, waves: [{ at: at(0, -2), r: 400, foes: [boss], woken: false }] }
}
