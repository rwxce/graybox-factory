// A die, how it lies, what it is worth, and the odds. Pure: no browser, no clock, no Math.random.
import { tune } from '../tuning.ts'

export type Face = 1 | 2 | 3 | 4 | 5 | 6 // the place on the body: 1 is opposite 6, 2 opposite 5, 3 opposite 4. What is painted there is another matter
export type PartId = 'seven' | 'twin' | 'mirror' | 'hiccup' | 'soap' | 'ice' | 'cat' | 'egg'
export const PARTS: PartId[] = ['seven', 'twin', 'mirror', 'hiccup', 'soap', 'ice', 'cat', 'egg']
export type Die = {
  id: number
  pips: number[] // by face, 1 to 6 (0 is unused). A pip count of 0 on a face is a mirror
  paint: Face[]; file: Face[]; lead: Face | 0 // where it was worked on. lead: the face the lead hides behind; the opposite one comes up
  part?: PartId; hands?: number // hands: how many the ice still lasts
  gold?: boolean // came from the dentist's mouth
}
/** How a die lies: the face on top and the one towards you. */
export type Lie = { top: Face; front: Face }
export type Dir = 'up' | 'down' | 'left' | 'right'

export const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export const plain = (id: number): Die => ({ id, pips: [0, 1, 2, 3, 4, 5, 6], paint: [], file: [], lead: 0 })
export const threeSixes = (id: number): Die => ({ ...plain(id), pips: [0, 6, 2, 3, 4, 6, 6], paint: [1, 5] })

/** Body axes of each face. x right, y up, z towards the player. A die with 1 on top and 2 in front has 3 on the right. */
export const AXIS: Record<Face, [number, number, number]> = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0] }
export const opposite = (f: Face) => (7 - f) as Face
const at = (v: number[]) => (Object.keys(AXIS).map(Number) as Face[]).find((f) => AXIS[f].every((x, i) => x === v[i] || (!x && !v[i])))!
export const rightOf = ({ top, front }: Lie) => { const a = AXIS[top], b = AXIS[front]; return at([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]) }
/** Push a die one side over. Up is away from you, and brings up the face you were looking at. */
export function tipped(l: Lie, dir: Dir): Lie {
  const right = rightOf(l)
  return dir === 'up' ? { top: l.front, front: opposite(l.top) } : dir === 'down' ? { top: opposite(l.front), front: l.top } : { top: dir === 'left' ? right : opposite(right), front: l.front }
}
export const lie = (top: Face, rnd: () => number): Lie => { const side = ([1, 2, 3, 4, 5, 6] as Face[]).filter((f) => f !== top && f !== opposite(top)); return { top, front: side[Math.floor(rnd() * 4)] } }

/** Chance of each face, 1 to 6. The physics throw is chosen to end on the face these pick. */
export function odds(d: Die): number[] {
  const w = [0, 1, 1, 1, 1, 1, 1]
  if (d.lead) { w[opposite(d.lead)] *= tune.leadPull; w[d.lead] /= tune.leadPull / 1.25 }
  for (const f of d.file) w[f] *= tune.filePull
  const sum = w.reduce((a, b) => a + b); return w.map((x) => x / sum)
}
export function pick(d: Die, rnd: () => number): Face { let r = rnd(); const p = odds(d); for (let f = 1; f < 6; f++) if ((r -= p[f]) < 0) return f as Face; return 6 }

export type Count = { values: number[]; rats: number; sum: number; match: number; total: number; group: number }
/** What a row of dice is worth. Mirrors and twins copy the die on their left; the first one copies the last. */
export function count(dice: (Die | null)[], tops: Face[]): Count {
  const n = dice.length, values: number[] = [], rat: boolean[] = []
  const value = (i: number, left: number): number => {
    const d = dice[i]; if (!d) return 0
    const p = d.pips[tops[i]]
    if (d.part === 'twin' || p === 0) return left ? value((i + n - 1) % n, left - 1) : 0 // a ring of mirrors shows nothing
    return p === 1 && d.part === 'cat' ? 9 : p
  }
  for (let i = 0; i < n; i++) { values[i] = value(i, n); rat[i] = values[i] === 1 && dice[i]!.part !== 'soap' }
  const groups = new Map<number, number>(); values.forEach((v, i) => { if (v && !rat[i]) groups.set(v, (groups.get(v) ?? 0) + 1) })
  let match = 1, group = 0; for (const [v, k] of groups) if (k > match || (k === match && v > group)) { match = k; group = v }
  const rats = rat.filter(Boolean).length, sum = values.reduce((a, b) => a + b, 0)
  return { values, rats, sum, match, group, total: rats >= 3 ? 0 : sum * match }
}
export const isRat = (dice: (Die | null)[], tops: Face[], i: number) => { const d = dice[i]; return !!d && d.part !== 'soap' && count(dice, tops).values[i] === 1 }

const PART_SMELL: Record<PartId, number> = { seven: 12, twin: 10, mirror: 8, hiccup: 6, soap: 4, ice: 8, cat: 8, egg: 7 }
export type Sense = 'paint' | 'lead' | 'file'
/** How much a die gives itself away in a hand you win, to a rival with these senses. */
export function smell(d: Die, sharp?: Sense, blind?: Sense[]) {
  const k = (s: Sense) => (blind?.includes(s) ? 0 : s === sharp ? 2 : 1)
  return tune.smell * (d.paint.length * 5 * k('paint') + (d.lead ? 3 : 0) * k('lead') + d.file.length * 4 * k('file') + (d.part ? PART_SMELL[d.part] : 0))
}
export const crooked = (d: Die) => !!(d.paint.length || d.lead || d.file.length || d.part || d.gold)

// ---------- playing well: exact, going back from the last throw ----------
// A state is five digits in base 7: the face on top, or 0 for a die still in the air.
const N = 5, S = 7 ** N, POW = [1, 7, 49, 343, 2401] // fixed: five dice
const DIG = Uint8Array.from({ length: S * N }, (_, k) => Math.floor(Math.floor(k / N) / POW[k % N]) % 7)
const AIR: number[][] = [[], [], [], [], [], []]; for (let s = 0; s < S; s++) { let z = 0; for (let i = 0; i < N; i++) if (!DIG[s * N + i]) z++; AIR[z].push(s) }
const sums = new Map<string, { total: Float64Array; stuck: Uint8Array; p: number[][] }>(), plans = new Map<string, Float64Array[]>()
const key = (dice: (Die | null)[]) => dice.map((d) => (d ? [d.pips.join(''), d.lead, d.file.join(''), d.part ?? ''].join('/') : '-')).join('|') + tune.leadPull + tune.filePull
function table(dice: (Die | null)[]) {
  const k = key(dice); let t = sums.get(k); if (t) return t
  if (sums.size > 300) sums.clear()
  const p = dice.map((d) => {
    if (!d) return [0, 1, 0, 0, 0, 0, 0] // an empty place never counts
    const o = odds(d)
    if (d.part === 'ice') return [0, 0, 0, 0, 0, 0, 1]
    if (d.part !== 'hiccup') return o
    const low = o.reduce((a, x, f) => a + (f && d.pips[f] <= 3 ? x : 0), 0); return o.map((x, f) => (f && d.pips[f] > 3 ? x : 0) + low * x)
  })
  t = { total: new Float64Array(S), stuck: new Uint8Array(S), p }
  for (const s of AIR[0]) { const tops = Array.from({ length: N }, (_, i) => DIG[s * N + i] as Face), c = count(dice, tops); t.total[s] = c.total; for (let i = 0; i < N; i++) if (!dice[i] || (c.values[i] === 1 && dice[i]!.part !== 'soap')) t.stuck[s] |= 1 << i }
  sums.set(k, t); return t
}
/** plan[k][state] = the worth of a state with k throws left, where `worth` says what a final total is worth. */
function plan(dice: (Die | null)[], name: string, worth: (total: number) => number) {
  const k = key(dice) + '#' + name; let v = plans.get(k); if (v) return v
  if (plans.size > 900) plans.clear()
  const { total, stuck, p } = table(dice); let V = new Float64Array(S); for (const s of AIR[0]) V[s] = worth(total[s])
  v = []
  for (let left = 0; left <= 2; left++) {
    for (let z = 1; z <= N; z++) for (const s of AIR[z]) { let i = 0; while (DIG[s * N + i]) i++; let e = 0; for (let f = 1; f <= 6; f++) e += p[i][f] * V[s + f * POW[i]]; V[s] = e }
    v.push(V); if (left === 2) break
    const W = new Float64Array(S)
    for (const s of AIR[0]) { let b = worth(total[s]); if (total[s] > 0) for (let m = 1; m < 32; m++) { if (m & stuck[s]) continue; let t = s; for (let i = 0; i < N; i++) if (m >> i & 1) t -= DIG[s * N + i] * POW[i]; if (V[t] > b) b = V[t] } W[s] = b }
    V = W
  }
  plans.set(k, v); return v
}
/** The chance that honest dice beat a total. The yardstick for whoever throws first. */
const beats: number[] = []
const HONEST = [1, 2, 3, 4, 5].map(plain)
export const beat = (t: number) => (beats[t = Math.round(t)] ??= plan(HONEST, 'b' + t, (x) => (x > t ? 1 : x === t ? 0.5 : 0))[2][0])
const goal = (target: number | null): [string, (t: number) => number] => (target === null ? ['first', (t) => 1 - beat(t)] : ['b' + target, (x) => (x > target ? 1 : x === target ? 0.5 : 0)])
/** Best dice to throw again: a mask of places, 0 to stop. `worth` is the chance of winning the hand from there. */
export function best(dice: (Die | null)[], tops: Face[], left: number, target: number | null): { mask: number; worth: number } {
  const [name, worth] = goal(target), { total, stuck } = table(dice), s = tops.reduce((a, f, i) => a + f * POW[i], 0)
  let b = worth(total[s]), mask = 0
  if (left > 0) { const E = plan(dice, name, worth)[left - 1]; for (let m = 1; m < 32; m++) { if (m & stuck[s]) continue; let t = s; for (let i = 0; i < N; i++) if (m >> i & 1) t -= tops[i] * POW[i]; if (E[t] > b + 1e-9) { b = E[t]; mask = m } } }
  return { mask, worth: b }
}
export const chance = (dice: (Die | null)[], target: number | null) => { const [name, worth] = goal(target); return plan(dice, name, worth)[2][0] } // [2]: the first of three throws leaves two
