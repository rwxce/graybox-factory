// The road: seven rivals in a fixed order, and the one thing each table adds.
import type { Sense } from './dice.ts'
export type RivalId = 'pim' | 'odile' | 'anselm' | 'dolores' | 'quill' | 'bray' | 'nana'
export type CheatId = 'thump' | 'mouth' | 'evidence' | 'sum' | 'fourth'
export type Rival = {
  id: RivalId; prize: string
  away: [number, number]; rest: number // seconds looking elsewhere, and how often they do
  speed: number // dice a second their eyes travel
  stay: [number, number] // seconds on one spot
  bait: 'follow' | 'beside' | 'mirror'; trust: number // what a tap on a die does to their eyes, and how often it works
  nose: number // chance a second that they turn to your hand in the middle of a trick
  sweep?: boolean // looks along the row in order instead of here and there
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
  { id: 'pim', prize: 'doorbell', away: [1, 1.8], rest: 0.4, speed: 5, stay: [0.7, 1.4], bait: 'follow', trust: 1, nose: 0.25, skill: 0.45, blind: ['paint', 'lead', 'file'], cheats: [], heavy: 0, eye: 1 },
  { id: 'odile', prize: 'teapot', away: [0.9, 1.5], rest: 0.27, speed: 4.5, stay: [0.7, 1.4], bait: 'beside', trust: 0.9, nose: 0.65, skill: 0.97, sharp: 'lead', blind: ['paint'], cheats: [], heavy: 1, eye: 1 },
  { id: 'anselm', prize: 'armchair', away: [1.4, 2.6], rest: 0.4, speed: 6, stay: [0.7, 1.3], bait: 'follow', trust: 0.6, nose: 0.5, skill: 0.92, sharp: 'paint', blind: ['lead'], cheats: [], heavy: 1, eye: 1 },
  { id: 'dolores', prize: 'stove', away: [0.8, 1.5], rest: 0.25, speed: 3, stay: [0.9, 1.7], bait: 'follow', trust: 0.9, nose: 0.6, skill: 0.92, sharp: 'lead', blind: ['file'], cheats: ['thump'], heavy: 3, eye: 1 },
  { id: 'quill', prize: 'door', away: [0.8, 1.4], rest: 0.25, speed: 8, stay: [0.5, 1.1], bait: 'follow', trust: 0.75, nose: 0.8, skill: 0.9, sharp: 'file', blind: ['paint'], cheats: ['mouth'], heavy: 3, eye: 1 },
  { id: 'bray', prize: 'roof', away: [1.2, 2], rest: 0.12, speed: 4.5, stay: [0.5, 0.8], bait: 'follow', trust: 0.4, nose: 0.9, sweep: true, skill: 1, blind: [], cheats: ['evidence'], heavy: 3, eye: 1 },
  { id: 'nana', prize: 'house', away: [0.7, 1.3], rest: 0.2, speed: 7, stay: [0.6, 1.2], bait: 'mirror', trust: 0.9, nose: 1.2, skill: 0.94, blind: [], cheats: ['thump', 'mouth', 'evidence', 'sum', 'fourth'], heavy: 2, eye: 1.3 },
]
export const CLOTHES = ['hat', 'scarf', 'coat', 'shoe', 'trousers'] as const
