// The road: four nights, in this order.
import type { CaseFile } from '../types.ts'
import type { NightPlan } from '../sim.ts'
import canelons from './martina-canelons.ts'

export const FILES: Record<string, CaseFile> = Object.fromEntries([canelons].map((f) => [f.id, f]))
export const NIGHTS: readonly NightPlan[] = [
  { n: 1, cases: ['canelons'] },
]
