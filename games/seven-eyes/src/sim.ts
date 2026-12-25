// The rules, without a screen. Node plays the whole game through this file.
import type { Case, CaseFile, Line, Rung, Thing, Verdict } from './types.ts'
import { step } from './track.ts'
import { tune } from './tuning.ts'

export type Seal = 'gold' | 'silver' | 'wax'
export interface Closed { verdict: Verdict; right: boolean; variant: 0 | 1; rungs: number; of: number; night: number }
export interface Game {
  seed: number
  night: number
  /** Cases still to judge tonight, the first one being the one at the hearth. */
  queue: string[]
  /** 4 eyes above, 3 below. true = open. */
  eyes: boolean[]
  closed: Record<string, Closed>
  seals: Partial<Record<number, Seal>>
  crumbs: boolean
  tries: number
  run: Run
  /** Who has to come back tonight after the bucket. */
  back?: string[]
  /** The morning of the Kings has been seen. */
  finished?: boolean
  over: null | 'won' | 'lost'
}
export interface Run { rung: number; bribed: boolean; misses: number; judged: null | Verdict; /** Moments whose excuse has fallen, to be marked on the strip of time. */ marks?: { t: number; room: string }[]; /** What has been shown and accepted. */ shown?: string[] }
export interface NightPlan { n: number; cases: readonly string[] }

const fresh = (): Run => ({ rung: 0, bribed: false, misses: 0, judged: null })
export const variantOf = (g: Game, file: CaseFile): 0 | 1 => file.variants === 1 || g.seed === 0 ? 0 : (((hash(file.id) ^ g.seed) >>> 3) & 1) as 0 | 1
export function hash(s: string) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }

export function newGame(seed: number, first: NightPlan): Game {
  const g: Game = { seed, night: 0, queue: [], eyes: [], closed: {}, seals: {}, crumbs: false, tries: 0, run: fresh(), over: null }
  startNight(g, first); return g
}
export function startNight(g: Game, plan: NightPlan) {
  g.night = plan.n; g.queue = [...plan.cases]; g.eyes = Array(7).fill(true); g.crumbs = false; g.tries = 0; g.back = []; g.run = fresh(); g.over = null
  for (const id of plan.cases) delete g.closed[id]
}
/** After the bucket: what was right stays closed, what was wrong queues again before the rest. */
export function washAndRepeat(g: Game, plan: NightPlan) {
  const wrong = plan.cases.filter((id) => g.closed[id] && !g.closed[id].right)
  for (const id of wrong) delete g.closed[id]
  g.back = [...wrong, ...g.queue.filter((id) => !g.closed[id] && !wrong.includes(id)).slice(0, 1)]
  g.queue = plan.cases.filter((id) => !g.closed[id]); g.eyes = Array(7).fill(true); g.tries++; g.run = fresh(); g.over = null
}
export const open = (g: Game) => g.eyes.filter(Boolean).length

const ORDER = [6, 4, 5, 3, 0, 2, 1] // the order in which soot finds them
export function shut(g: Game, n: number): number[] {
  const hit: number[] = []
  for (const i of ORDER) if (hit.length < n && g.eyes[i]) { g.eyes[i] = false; hit.push(i) }
  if (!open(g)) g.over = 'lost'
  return hit
}
export function wash(g: Game): number | null {
  for (const i of [...ORDER].reverse()) if (!g.eyes[i]) { g.eyes[i] = true; return i }
  return null
}

export const visible = (th: Thing, room: string, t: number) => step(th.room, t, null) === room
const within = (p: { thing: string; room?: string; from: number; to: number }, thing: string, room: string, t: number) => p.thing === thing && (!p.room || p.room === room) && t >= p.from && t <= p.to
export const rungNow = (g: Game, c: Case): Rung | null => c.rungs[g.run.rung] ?? null

export type Pointed = { kind: 'breaks'; answer: readonly Line[]; last: boolean } | { kind: 'backs'; answer: readonly Line[]; last: boolean } | { kind: 'nothing'; answer: readonly Line[]; shut: number[] } | { kind: 'again' } | { kind: 'early' } | { kind: 'when' }
export function point(g: Game, c: Case, thing: string, room: string, t: number): Pointed {
  const all = rungNow(g, c), shown = g.run.shown ?? [], now = all && { ...all, proofs: all.proofs.filter((p) => !p.fresh || !shown.includes(p.thing)) }
  // A moment either side counts: the player meant this frame.
  const near = (p: { thing: string; room?: string; from: number; to: number }) => within({ ...p, from: p.from - tune.grace, to: p.to + tune.grace }, thing, room, t)
  // What somebody wears or holds is still that person, unless the thing itself is the proof.
  const whose = thing.split(':')[0], hit = now?.proofs.find(near) ?? (whose === thing || c.decoys?.some(near) ? undefined : now?.proofs.find((p) => within({ ...p, from: p.from - tune.grace, to: p.to + tune.grace }, whose, room, t)))
  if (now && hit) { g.run.rung++; (g.run.shown ??= []).push(hit.thing); return { kind: now.backs ? 'backs' : 'breaks', answer: hit.answer ?? now.answer, last: g.run.rung === c.rungs.length } }
  // The very thing they were told to tap, at another moment: nobody pays for that.
  if (now?.ask && now.ask.thing.split(':')[0] === whose) return { kind: 'when' }
  if (!c.decoys?.some(near) && (c.rungs.slice(0, g.run.rung).some((r) => r.proofs.some(near)) || !now)) return { kind: 'again' }
  // A proof of something they have not said yet is the player running ahead, not a mistake.
  if (!c.decoys?.some(near) && c.rungs.some((r, i) => i > g.run.rung && r.proofs.some(near))) return { kind: 'early' }
  g.run.misses++
  const decoy = c.decoys?.find(near), so = c.so ?? []
  return { kind: 'nothing', answer: decoy?.answer ?? (so.length ? [so[(g.run.misses - 1) % so.length]] : []), shut: shut(g, tune.missCost) }
}

export interface Judged { blind: boolean; right: boolean; shut: number[]; washed: number | null; full: boolean }
export function judge(g: Game, c: Case, verdict: Verdict, variant: 0 | 1): Judged {
  const right = c.free || verdict === c.right, full = g.run.rung >= c.rungs.length, blind = !c.free && g.run.rung === 0
  g.run.judged = verdict
  g.closed[c.id] = { verdict, right, variant, rungs: g.run.rung, of: c.rungs.length, night: g.night }
  // A verdict without papers costs its own eye, right or wrong.
  const hit = shut(g, (right ? 0 : tune.wrongCost) + (blind ? tune.blindCost : 0)), washed = right && full ? wash(g) : null
  return { blind, right, shut: hit, washed, full }
}
/** After the verdict has been seen. */
export function next(g: Game) {
  g.queue.shift(); g.run = fresh()
  if (g.over === 'lost' || g.queue.length) return
  settle(g)
}
/** The night is judged: its seal, the best one if it was played before. */
export function settle(g: Game) {
  g.over = 'won'
  const wrong = Object.values(g.closed).filter((c) => c.night === g.night && !c.right).length
  const seal: Seal = g.crumbs || wrong > 1 || g.tries ? 'wax' : wrong ? 'silver' : 'gold'
  const rank = { wax: 0, silver: 1, gold: 2 }, was = g.seals[g.night]
  if (!was || rank[seal] > rank[was]) g.seals[g.night] = seal
}
export function takeBribe(g: Game): number | null { g.run.bribed = true; g.crumbs = true; return wash(g) }

/** How hot the moment is, 0 to 1, for the face: near the proof in time, more with the finger on it. */
export function heat(g: Game, c: Case, room: string, t: number, thing: string | null): number {
  const r = rungNow(g, c); if (!r) return 0
  let h = 0
  for (const p of r.proofs) {
    if (p.room ? p.room !== room : !visible(c.things.find((x) => x.id === p.thing.split(':')[0])!, room, Math.min(Math.max(t, p.from), p.to))) continue
    const away = t < p.from ? p.from - t : t > p.to ? t - p.to : 0
    h = Math.max(h, Math.max(0, 1 - away / tune.heatSpread) * (p.thing === thing || p.thing === thing?.split(':')[0] ? 1 : tune.heatNoFinger))
  }
  return h * (c.tell ?? 1)
}
