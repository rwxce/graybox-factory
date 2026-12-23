// The whole road: which table, whose dice, what is left to wear. Everything here can be written to a save and read back.
import { createDuel, LENT, type Duel } from './duel.ts'
import { crooked, plain, PARTS, rng, smell, type Die, type Face, type PartId } from './dice.ts'
import { CLOTHES, has, RIVALS } from './rivals.ts'
export type Tool = 'paint' | 'lead' | 'file'
export type Stage = 'duel' | 'bench' | 'end'
export type Run = {
  v: 1; seed: number; table: number; stage: Stage; dice: Die[]; sleeve: Die | null; bag: Die[]; lost: number // lost: garments gone, in the order of CLOTHES
  jobs: number; offer: PartId[]; nailed: Die | null; ids: number; duel: Duel | null; tries: number[]
  stats: { hands: number; tricks: number; seen: number; swallowed: number; best: number; seconds: number }
}
const JOBS = [0, 1, 2, 3, 3, 3, 3] // fixed: jobs before each table
/** The tools on the bench before a table: one more each time. */
export const tools = (table: number): Tool[] => (['paint', 'lead', 'file'] as Tool[]).filter((_, i) => table >= [1, 2, 4][i])
export const strange = (table: number) => table >= 3

export function newRun(seed: number): Run {
  const r: Run = { v: 1, seed, table: 0, stage: 'duel', dice: [1, 2, 3, 4, 5].map(plain), sleeve: null, bag: [], lost: 0, jobs: 0, offer: [], nailed: null, ids: 10, duel: null, tries: RIVALS.map(() => 0), stats: { hands: 0, tricks: 0, seen: 0, swallowed: 0, best: 0, seconds: 0 } }
  sit(r); return r
}
const next = (r: Run) => { const v = rng(r.seed)(); r.seed = (r.seed + 0x6d2b79f5) | 0; return v }
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x))
/** Sit down at the table of this run. */
export function sit(r: Run) { r.stage = 'duel'; r.tries[r.table]++; r.duel = createDuel(r.table, copy(r.dice), copy(r.sleeve), Math.floor(next(r) * 2 ** 31), r.lost) }
/** The table is over: settle the clothes and the dice, and go to the bench, the same table or the end. */
export function leave(r: Run) {
  const d = r.duel!, won = d.phase === 'won'
  // Dice come home. A swallowed one too, and nobody asks how. Lent ones stay.
  const mine = [...d.me.dice, d.sleeve, ...d.swallowed].filter((x): x is Die => !!x && x.id < LENT)
  r.dice = r.dice.map((x) => mine.find((y) => y.id === x.id) ?? x); if (r.sleeve) r.sleeve = mine.find((y) => y.id === r.sleeve!.id) ?? r.sleeve
  r.stats.hands += d.hand + 1; r.stats.seconds += d.t; r.stats.swallowed += d.swallowed.length
  if (won) {
    for (const g of d.won) r.bag.push({ ...g, id: r.ids++ })
    if (r.nailed) { r.bag.push(r.nailed); r.nailed = null }
    r.lost = Math.max(0, r.lost - 1); r.duel = null; r.table++
    if (r.table >= RIVALS.length) { r.table = RIVALS.length - 1; r.stage = 'end'; return }
    if (has('sleeve', r.table) && !r.sleeve) { const i = r.dice.reduce((a, x, i) => (smell(x) > smell(r.dice[a]) ? i : a), 0); r.sleeve = r.dice[i]; r.dice[i] = plain(r.ids++) } // the crookedest one goes up the sleeve
    r.jobs = JOBS[r.table]; r.offer = strange(r.table) ? offer(r) : []
  } else {
    r.lost = Math.min(CLOTHES.length, r.lost + 1); r.duel = null
    if (d.caught) { const all = r.dice.map((x, i) => [i, smell(x)]).sort((a, b) => b[1] - a[1]), i = all[0][0]; if (crooked(r.dice[i])) { if (r.nailed) r.bag.push(r.nailed); r.nailed = r.dice[i]; r.dice[i] = plain(r.ids++) } }
    r.jobs = tools(r.table).length ? 1 : 0; r.offer = []
  }
  r.bag = r.bag.filter((x) => crooked(x)); if (r.jobs || r.offer.length) r.stage = 'bench'; else sit(r)
}
function offer(r: Run) { const left = PARTS.filter((p) => ![...r.dice, r.sleeve, ...r.bag].some((d) => d?.part === p)), out: PartId[] = []; while (out.length < 3 && left.length) out.push(left.splice(Math.floor(next(r) * left.length), 1)[0]); return out }
export const allDice = (r: Run) => [...r.dice, ...(r.sleeve ? [r.sleeve] : []), ...r.bag]
export function canWork(r: Run, tool: Tool, d: Die, face: Face) {
  if (r.stage !== 'bench' || r.jobs < 1 || !tools(r.table).includes(tool)) return false
  return tool === 'paint' ? d.pips[face] > 0 && d.pips[face] < 6 : tool === 'lead' ? !d.lead : d.file.length < 2 && !d.file.includes(face)
}
/** paint: one more pip on that face. lead: behind the opposite face, so that this one comes up. file: this face comes up more. */
export function work(r: Run, tool: Tool, id: number, face: Face): boolean {
  const d = allDice(r).find((x) => x.id === id); if (!d || !canWork(r, tool, d, face)) return false
  if (tool === 'paint') { d.pips[face]++; d.paint.push(face) } else if (tool === 'lead') d.lead = (7 - face) as Face; else d.file.push(face)
  r.jobs--; return true
}
export function fit(r: Run, part: PartId, id: number): boolean {
  const d = allDice(r).find((x) => x.id === id); if (!d || d.part || !r.offer.includes(part)) return false
  d.part = part; if (part === 'seven') d.pips[6] = 7; if (part === 'mirror') d.pips[1] = 0; if (part === 'ice') d.hands = 3
  r.offer = []; return true
}
/** A jar of plain bone dice stands on the bench: put one in the place of any die, which goes to the bag. */
export function bone(r: Run, id: number) { const spare = r.bag.find((x) => !crooked(x)); if (spare) return trade(r, id, spare.id); r.bag.push(plain(r.ids++)); return trade(r, id, r.ids - 1) }
/** Change two dice of place: table, sleeve or bag. */
export function trade(r: Run, a: number, b: number) {
  const get = (id: number) => { const i = r.dice.findIndex((x) => x.id === id); if (i >= 0) return { v: r.dice[i], set: (x: Die) => { r.dice[i] = x } }; if (r.sleeve?.id === id) return { v: r.sleeve, set: (x: Die) => { r.sleeve = x } }; const j = r.bag.findIndex((x) => x.id === id); return j < 0 ? null : { v: r.bag[j], set: (x: Die) => { r.bag[j] = x } } }
  const x = get(a), y = get(b); if (!x || !y || a === b) return false
  x.set(y.v); y.set(x.v); return true
}
