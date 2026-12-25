// The road: four nights, in this order.
import type { CaseFile } from '../types.ts'
import type { NightPlan } from '../sim.ts'
import canelons from './canelons.ts'
import gat from './gat.ts'
import ovelles from './ovelles.ts'
import junts from './junts.ts'
import torronet from './torronet.ts'
import advocada from './advocada.ts'
import joguines from './joguines.ts'
import nassos from './nassos.ts'
import marti from './marti.ts'
import raim from './raim.ts'
import bruna from './bruna.ts'
import queralt from './queralt.ts'
import camells from './camells.ts'
import reis from './reis.ts'
import { ASKS } from './asks.ts'

export const FILES: Record<string, CaseFile> = Object.fromEntries([canelons, gat, ovelles, junts, torronet, advocada, joguines, nassos, marti, raim, bruna, queralt, camells, reis].map((f) => f as CaseFile).map((f) => [f.id, { ...f, make: (v) => { const c = f.make(v); return { ...c, rungs: c.rungs.map((r, i) => ({ ...r, ask: ASKS[f.id][v][i] })) } } }]))
export const NIGHTS: readonly NightPlan[] = [
  { n: 1, cases: ['canelons', 'gat', 'ovelles'] },
  { n: 2, cases: ['junts', 'torronet', 'advocada', 'joguines'] },
  { n: 3, cases: ['nassos', 'marti', 'raim', 'bruna'] },
  { n: 4, cases: ['queralt', 'camells', 'reis'] },
]
