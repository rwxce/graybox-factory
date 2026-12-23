// The road: seven rivals in a fixed order, and the one thing each table adds.
import type { Sense } from './dice.ts'
export type RivalId = 'pim' | 'odile' | 'anselm' | 'dolores' | 'quill' | 'bray' | 'nana'
export type CheatId = 'thump' | 'mouth' | 'evidence' | 'sum' | 'fourth'
export type Rival = {
  id: RivalId; prize: string
  look: [number, number]; away: [number, number] // seconds, shortest and longest
  skill: number // share of choices made perfectly; the others are the obvious ones
  sharp?: Sense; blind: Sense[]; cheats: CheatId[]
  heavy: number // how many of their own dice have lead in them
  eye: number // how much worse it is to be seen
}
// What is in play from each table on. Table 1 has only throwing, keeping, tipping and the eyes.
export const UNLOCK = { suspicion: 1, sleeve: 2, accuse: 3, talk: 4, distract: 5, double: 6 } // fixed: the order things are taught, by table counted from 0
export type Rule = keyof typeof UNLOCK
export const has = (rule: Rule, table: number) => table >= UNLOCK[rule]
export const TWO_TRICKS = 4 // fixed: from the fifth table on, two tricks a hand
export const RIVALS: Rival[] = [
  { id: 'pim', prize: 'doorbell', look: [1.4, 2.6], away: [1.6, 2.6], skill: 0.45, blind: ['paint', 'lead', 'file'], cheats: [], heavy: 0, eye: 1 },
  { id: 'odile', prize: 'teapot', look: [1.4, 2.8], away: [1.3, 2.3], skill: 0.92, sharp: 'lead', blind: ['paint'], cheats: [], heavy: 1, eye: 1 },
  { id: 'anselm', prize: 'armchair', look: [1.5, 3], away: [1.3, 2.2], skill: 0.92, sharp: 'paint', blind: ['lead'], cheats: [], heavy: 1, eye: 1 },
  { id: 'dolores', prize: 'stove', look: [1.6, 3], away: [1.2, 2.1], skill: 0.92, sharp: 'lead', blind: ['file'], cheats: ['thump'], heavy: 2, eye: 1 },
  { id: 'quill', prize: 'door', look: [1.6, 3.2], away: [1.1, 2], skill: 0.96, sharp: 'file', blind: ['paint'], cheats: ['mouth'], heavy: 2, eye: 1 },
  { id: 'bray', prize: 'roof', look: [3, 5], away: [1.1, 1.9], skill: 1, blind: [], cheats: ['evidence'], heavy: 2, eye: 1 },
  { id: 'nana', prize: 'house', look: [1.8, 3.4], away: [1, 1.8], skill: 1, blind: [], cheats: ['thump', 'mouth', 'evidence', 'sum', 'fourth'], heavy: 3, eye: 1.3 },
]
export const CLOTHES = ['hat', 'scarf', 'coat', 'shoe', 'trousers'] as const
