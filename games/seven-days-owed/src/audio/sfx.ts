// What every event sounds like. The Record makes TypeScript refuse an event with no sound.
import type { EventName } from '../events.ts'
import { hz, type Voice } from './synth.ts'

import type { Tier, Way } from '../weight.ts'
export type Ev = { kind?: string; n?: number; tier?: Tier; way?: Way }
export type Scene = { weapon: string; cls: string; biome: string; foe: boolean } // foe: the blow comes from the other side
type Family = 'blade' | 'heavy' | 'axe' | 'hammer' | 'fire' | 'ice' | 'storm' | 'rune' | 'bow' | 'crossbow' | 'dagger' | 'trap' | 'scythe' | 'lantern' | 'bell' | 'blood' | 'bone' | 'shield'
type Patch = {
  level: number; max: number; gap: number // how loud; how many at once; seconds between two
  vary?: number; wet?: number; top?: boolean; reach?: number // semitones of chance; reverb; over the rest; how far it carries (1 = normal)
  duck?: [music: number, fx: number, hold: number]
  play: (v: Voice, e: Ev, s: Scene) => void
}

const words = (o: Record<Family, string>) => Object.fromEntries(Object.entries(o).flatMap(([f, k]) => k.split(' ').map((id) => [id, f as Family])))
export const FAMILY: Record<string, Family> = words({
  blade: 'sword swordwave slash riposte', heavy: 'greatsword whirl charge warcry cleave', axe: 'axes axe axeback', hammer: 'hammer leap groundsplit quake slam',
  fire: 'firestaff firebolt fireball fireburst breath meteor scorch', ice: 'frostwand shard icespike splinter frostnova icewall blizzard', storm: 'stormorb lightning orbfade',
  rune: 'tome rune sigil selfrune rift riftend ward blink', bow: 'longbow arrow longarrow echoline volley mark piercer hawk', crossbow: 'crossbow bolt boltburst', dagger: 'daggers knife shadowstep caltrops stab',
  trap: 'traplauncher trapfield lobtrap smalltrap trap snap', scythe: 'scythe reap crescent ghostcleave', lantern: 'lantern lanternlight soulwisp command', bell: 'bell bellwave bellecho',
  blood: 'blooddagger bloodstab bloodrip bloodnova drain plague bloat', bone: 'raise bone skull boneprison gravehands detonate thrallclaw', shield: 'bulwark',
})
const family = (kind: string | undefined, s: Scene): Family => FAMILY[kind ?? ''] ?? FAMILY[s.weapon] ?? 'blade'
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const D = (v: Voice, midi: number) => hz(midi + v.m.key) // a note in today's key

// ---------- monsters: how each speaks ----------
type Mouth = { f: number; to: number; d: number; mouth: [number, number]; am?: number; fm?: [number, number]; g?: number; dry?: 'bone' | 'air' | 'metal' | 'wet' }
const MONSTER: Record<string, Mouth> = {
  crawler: { f: 420, to: 700, d: 0.14, mouth: [1500, 3200], am: 45 }, ghoul: { f: 105, to: 72, d: 0.5, mouth: [520, 1100], am: 24 }, thrall: { f: 130, to: 95, d: 0.35, mouth: [420, 900], am: 18, g: 0.6 },
  hound: { f: 190, to: 85, d: 0.24, mouth: [700, 1500], am: 38 }, bowbones: { f: 240, to: 200, d: 0.2, mouth: [900, 2100], am: 28, g: 0.4, dry: 'bone' }, bloat: { f: 62, to: 44, d: 0.7, mouth: [300, 650], am: 11, dry: 'wet' },
  wisp: { f: 620, to: 930, d: 0.5, mouth: [1200, 2500], am: 9, g: 0.5, dry: 'air' }, shieldbones: { f: 150, to: 110, d: 0.3, mouth: [650, 1400], am: 22, g: 0.6, dry: 'bone' }, stalker: { f: 260, to: 150, d: 0.6, mouth: [1100, 2700], am: 60, g: 0.7, dry: 'air' },
  cultist: { f: 147, to: 139, d: 0.7, mouth: [480, 1000], g: 0.9 }, knight: { f: 70, to: 55, d: 0.7, mouth: [380, 850], am: 15, dry: 'metal' },
}
const rattle = (v: Voice, n: number, over: number, g: number, at = 0) => { for (let i = 0; i < n; i++) v.hiss({ at: at + v.m.rng() * over, d: 0.045, f: 1100 + v.m.rng() * 1900, q: 9, g: g * (0.6 + v.m.rng() * 0.8) }) }
const clank = (v: Voice, f: number, g: number, d: number, at = 0) => { for (const [k, l] of [[1, 1], [2.32, 0.7], [3.71, 0.5], [5.4, 0.3]]) v.osc({ at, f: f * k, type: 'triangle', g: g * l, d: d * l }) }
function speak(v: Voice, kind: string | undefined, long = 1, bend = 1) {
  const c = MONSTER[kind ?? ''] ?? MONSTER.ghoul, d = c.d * long
  v.sing(c.f, c.g ?? 0.8, { a: 0.02, hold: d * 0.35, d, f2: c.to * bend, mouth: c.mouth, am: c.am })
  if (c.dry === 'bone') rattle(v, 5, d, 0.5)
  if (c.dry === 'air') v.hiss({ a: d * 0.4, d, f: 2600, f2: 1300, q: 2, g: 0.35 })
  if (c.dry === 'metal') clank(v, 190, 0.22, 0.5, 0.05)
  if (c.dry === 'wet') for (let i = 0; i < 4; i++) v.osc({ at: v.m.rng() * d, f: 130 + v.m.rng() * 90, f2: 320, d: 0.08, g: 0.3 })
}
// The seven great monsters, each with a voice of its own.
export const ROAR: Record<string, (v: Voice) => void> = {
  miller(v) { v.sing(58, 1, { a: 0.12, hold: 0.7, d: 0.9, f2: 41, mouth: [330, 720], am: 17 }); v.hiss({ a: 0.2, hold: 0.8, d: 0.8, f: 260, f2: 170, q: 2, g: 0.9, am: 7 }) }, // and his stone turning
  drowned(v) { v.sing(330, 0.6, { a: 0.35, hold: 0.5, d: 1.2, f2: 208, mouth: [780, 1300], wob: [5.5, 14] }); v.sing(110, 0.7, { a: 0.3, hold: 0.6, d: 1, f2: 98, mouth: [400, 820] }); for (let i = 0; i < 9; i++) v.osc({ at: 0.2 + v.m.rng() * 1.5, f: 180 + v.m.rng() * 250, f2: 700, d: 0.09, g: 0.25 }) },
  ossuary(v) { v.sing(44, 0.8, { a: 0.2, hold: 0.9, d: 0.8, f2: 37, mouth: [260, 1500], am: 13 }); rattle(v, 26, 1.7, 0.8); v.osc({ f: 60, f2: 34, d: 0.9, g: 0.7 }) },
  moth(v) { v.sing(740, 0.5, { a: 0.1, hold: 0.8, d: 0.8, f2: 1180, mouth: [1700, 3400], am: 31 }); v.hiss({ a: 0.3, hold: 0.8, d: 0.8, f: 480, q: 0.8, g: 0.9, am: 12 }) },
  twins(v) { v.sing(98, 0.8, { a: 0.06, hold: 0.5, d: 0.7, f2: 82, mouth: [560, 1050], am: 21 }); v.sing(147, 0.7, { at: 0.28, a: 0.06, hold: 0.6, d: 0.8, f2: 116, mouth: [740, 1500], am: 27 }); for (let i = 0; i < 7; i++) clank(v, 520 + v.m.rng() * 300, 0.12, 0.16, 0.2 + i * 0.12) },
  hollowking(v) { v.sing(73, 0.7, { a: 0.4, hold: 0.8, d: 1, f2: 69, mouth: [300, 610] }); v.sing(110, 0.6, { a: 0.4, hold: 0.8, d: 1, f2: 104, mouth: [300, 900] }); clank(v, 87, 0.5, 1.6); v.hiss({ a: 0.5, hold: 0.4, d: 1, f: 700, q: 6, g: 0.6 }) }, // an empty suit
  stag(v) { v.sing(82, 1, { a: 0.3, hold: 0.2, d: 0.5, f2: 175, mouth: [620, 1200], am: 29 }); v.sing(175, 1, { at: 0.75, a: 0.08, hold: 0.6, d: 1.1, f2: 58, mouth: [560, 1050], am: 23 }); rattle(v, 8, 1.4, 0.5, 0.5); v.osc({ at: 0.75, f: 52, f2: 36, d: 1.2, g: 0.7 }) },
}

// ---------- blows ----------
const thump = (v: Voice, f: number, g: number, d: number, at = 0) => v.osc({ at, f: f * 2.1, f2: f * 0.8, d, g, a: 0.001 })
const BONY = new Set(['bowbones', 'shieldbones', 'ossuary']), IRON = new Set(['knight', 'hollowking'])
// What the weapon adds to a blow that lands.
const EDGE: Record<Family, (v: Voice, k: number) => void> = {
  blade: (v, k) => v.hiss({ d: 0.09 * k, f: 4200, f2: 1700, q: 1.2, g: 0.6 }), heavy: (v, k) => v.hiss({ d: 0.17 * k, f: 2600, f2: 700, q: 1, g: 0.8 }), axe: (v, k) => v.hiss({ d: 0.08 * k, f: 2300, f2: 1100, q: 2.5, g: 0.9 }),
  hammer: (v, k) => v.hiss({ d: 0.2 * k, f: 900, f2: 200, q: 0.8, g: 1, kind: 'lowpass' }), fire: (v, k) => { v.hiss({ d: 0.2 * k, f: 1300, f2: 500, q: 0.8, g: 0.7 }); rattle(v, 3, 0.15, 0.3) },
  ice: (v) => { for (const f of [2900, 3900]) v.osc({ f, f2: f * 0.96, type: 'triangle', d: 0.1, g: 0.16 }); v.hiss({ d: 0.06, f: 6000, q: 1, g: 0.4 }) }, storm: (v, k) => v.osc({ f: 900, f2: 160, type: 'sawtooth', d: 0.1 * k, g: 0.25, am: 90 }),
  rune: (v, k) => v.osc({ f: 520, f2: 390, type: 'triangle', fm: [1.41, 260], d: 0.18 * k, g: 0.3 }), bow: (v) => v.hiss({ d: 0.05, f: 3000, q: 3, g: 0.9 }), crossbow: (v) => v.hiss({ d: 0.07, f: 1900, q: 2.5, g: 1 }),
  dagger: (v) => v.hiss({ d: 0.05, f: 5600, f2: 3000, q: 1.6, g: 0.7 }), trap: (v) => clank(v, 640, 0.14, 0.1), scythe: (v, k) => v.hiss({ d: 0.18 * k, f: 3300, f2: 900, q: 2, g: 0.8 }),
  lantern: (v, k) => v.osc({ f: 330, f2: 440, wob: [11, 20], d: 0.2 * k, g: 0.25 }), bell: (v, k) => { v.bell(330, 0.12, 0.5 * k) }, blood: (v) => { v.hiss({ d: 0.12, f: 800, f2: 2200, q: 2, g: 0.7 }) },
  bone: (v) => rattle(v, 3, 0.08, 0.7), shield: (v) => clank(v, 300, 0.2, 0.2),
}
// noise + body + tail. k: weight, 1 for a plain blow.
function land(v: Voice, e: Ev, s: Scene, k: number) {
  const size = clamp((e.n ?? 10) / 40, 0.15, 1.2)
  v.hiss({ d: 0.03 * k, f: 3400 / k, q: 0.6, g: 0.8, a: 0.001 })
  thump(v, 92 / Math.sqrt(k) - size * 22, 0.75 + size * 0.3, (0.12 + size * 0.1) * k)
  v.hiss({ at: 0.015, d: 0.13 * k, f: 420, kind: 'lowpass', g: 0.55 })
  EDGE[family(s.weapon, s)](v, k)
  if (BONY.has(e.kind ?? '')) rattle(v, 3, 0.07 * k, 0.6)
  if (IRON.has(e.kind ?? '')) clank(v, 410, 0.17, 0.22 * k)
  if (e.kind === 'wisp') v.osc({ f: 980, f2: 620, d: 0.2, g: 0.16 })
}
// Laid over the blow, one for each tier: a click, a knock, a crack with a ring, and the one that ends it, lower and longer than all.
export const WEIGH: Record<Tier, (v: Voice) => void> = {
  light: (v) => { v.hiss({ d: 0.018, f: 5200, q: 0.7, g: 0.5, a: 0.001 }) },
  heavy: (v) => { v.hiss({ d: 0.03, f: 2400, q: 0.6, g: 0.7, a: 0.001 }); v.osc({ f: 120, f2: 38, d: 0.3, g: 0.55, a: 0.001 }) },
  crit: (v) => { v.hiss({ d: 0.04, f: 3600, q: 0.6, g: 0.9, a: 0.001 }); v.osc({ f: 130, f2: 36, d: 0.36, g: 0.6, a: 0.001 }); clank(v, 880, 0.1, 0.35) },
  kill: (v) => { v.hiss({ d: 0.05, f: 1900, q: 0.5, g: 1, a: 0.001 }); v.osc({ f: 125, f2: 27, d: 0.6, g: 0.95, a: 0.001 }); v.hiss({ at: 0.01, d: 0.28, f: 900, f2: 120, kind: 'lowpass', g: 0.8 }) },
}
// How it dies, over the kill: the blade goes through and rings as the halves part, the hammer goes on into the ground, the ice breaks, and so on.
const edge = (v: Voice, at = 0) => { v.hiss({ at: at + 0.012, a: 0.02, d: 0.15, f: 2600, f2: 7400, q: 3, g: 0.6 }); v.osc({ at: at + 0.03, f: 2349, f2: 2330, d: 0.34, g: 0.07, a: 0.004 }); v.osc({ at: at + 0.03, f: 3520, f2: 3490, d: 0.22, g: 0.04, a: 0.004 }) }
const stuck = (v: Voice, f: number) => { v.hiss({ d: 0.03, f: f * 14, q: 2, g: 0.9, a: 0.001 }); v.osc({ at: 0.02, f, f2: f * 0.92, type: 'triangle', wob: [27, 14], d: 0.32, g: 0.16 }) } // the shaft goes on trembling
export const DEATH: Record<Way, (v: Voice) => void> = {
  cut: (v) => edge(v), sunder: (v) => { edge(v); v.osc({ f: 90, f2: 30, d: 0.5, g: 0.6, a: 0.001 }); v.osc({ at: 0.45, f: 105, f2: 45, d: 0.16, g: 0.5, a: 0.001 }) },
  reap: (v) => { edge(v); v.sing(294, 0.28, { at: 0.1, a: 0.1, hold: 0.15, d: 0.6, f2: 587, mouth: [520, 1100] }) }, hew: (v) => { edge(v); edge(v, 0.034); v.hiss({ at: 0.03, d: 0.08, f: 1500, q: 2, g: 0.7 }) },
  stab: (v) => { for (const i of [0, 1, 2]) v.hiss({ at: i * 0.034, d: 0.035, f: 5200 + i * 900, q: 3, g: 0.7, a: 0.001 }); v.hiss({ at: 0.14, a: 0.05, d: 0.3, f: 1500, f2: 500, q: 1.2, g: 0.25 }) },
  crush: (v) => { v.osc({ f: 78, f2: 24, d: 0.7, g: 0.8, a: 0.001 }); v.hiss({ at: 0.03, d: 0.4, f: 260, q: 1.1, g: 0.9 }); rattle(v, 7, 0.4, 0.45, 0.05) },
  hurl: (v) => { v.hiss({ at: 0.1, a: 0.08, d: 0.25, f: 500, f2: 1500, q: 1.2, g: 0.6 }); v.osc({ at: 0.42, f: 120, f2: 45, d: 0.16, g: 0.5, a: 0.001 }) },
  ash: (v) => { v.hiss({ a: 0.06, d: 0.5, f: 700, f2: 2400, q: 0.8, g: 0.7 }); rattle(v, 9, 0.6, 0.3, 0.08) },
  shatter: (v) => { for (let i = 0; i < 9; i++) v.osc({ at: 0.11 + v.m.rng() * 0.22, f: 2100 + v.m.rng() * 3400, type: 'triangle', d: 0.14, g: 0.13 }); v.hiss({ at: 0.11, d: 0.16, f: 6200, f2: 3000, q: 0.9, g: 0.8, a: 0.001 }) },
  strike: (v) => { v.hiss({ d: 0.04, f: 5200, q: 0.5, g: 1, a: 0.001 }); v.osc({ f: 1700, f2: 60, type: 'sawtooth', lp: 4200, d: 0.26, g: 0.35, am: 70 }); v.osc({ at: 0.45, f: 95, f2: 50, d: 0.12, g: 0.5, a: 0.001 }) },
  unwrite: (v) => { for (const [i, f] of [523, 659, 784, 1047, 1319].entries()) v.osc({ at: 0.08 + i * 0.07, f, type: 'triangle', fm: [1.41, 90], d: 0.2, g: 0.13 }) },
  arrow: (v) => stuck(v, 190), bolt: (v) => { stuck(v, 118); v.osc({ at: 0.42, f: 110, f2: 45, d: 0.16, g: 0.5, a: 0.001 }) },
  pierce: (v) => { v.hiss({ a: 0.01, d: 0.3, f: 6500, f2: 1400, q: 2.5, g: 0.8 }); v.osc({ f: 1760, f2: 880, d: 0.3, g: 0.08 }) },
  jaws: (v) => { clank(v, 520, 0.4, 0.22); clank(v, 340, 0.3, 0.3, 0.034); v.hiss({ at: 0.034, d: 0.04, f: 2300, q: 2, g: 1, a: 0.001 }) },
  soul: (v) => { v.sing(330, 0.3, { a: 0.08, hold: 0.12, d: 0.6, f2: 660, mouth: [520, 1100] }); v.osc({ a: 0.05, f: 587, f2: 1175, wob: [8, 18], d: 0.55, g: 0.16 }) },
  toll: (v) => { v.bell(165, 0.34, 1.3); rattle(v, 8, 0.4, 0.4, 0.05) },
  bleed: (v) => { v.hiss({ a: 0.05, d: 0.35, f: 600, f2: 2600, q: 2.2, g: 0.7 }); for (let i = 0; i < 5; i++) v.osc({ at: 0.05 + v.m.rng() * 0.3, f: 180 + v.m.rng() * 160, f2: 480, d: 0.07, g: 0.2 }) },
  bury: (v) => { rattle(v, 9, 0.4, 0.6); v.hiss({ at: 0.05, a: 0.1, d: 0.5, f: 300, q: 1, g: 0.9 }) },
  rot: (v) => { for (let i = 0; i < 8; i++) v.osc({ at: v.m.rng() * 0.5, f: 120 + v.m.rng() * 110, f2: 340, d: 0.08, g: 0.26 }); v.hiss({ a: 0.05, d: 0.45, f: 1800, f2: 500, q: 1.5, g: 0.35 }) },
}
const whoosh = (v: Voice, f: number, d: number, g: number, q = 1.4, at = 0) => { v.hiss({ at, a: d * 0.45, d: d * 0.7, f: f * 0.5, f2: f * 1.5, q, g }) }
const boom = (v: Voice, k: number, g = 1) => { v.osc({ f: 105 / Math.sqrt(k), f2: 30, d: 0.4 * k, g, a: 0.001 }); v.hiss({ d: 0.4 * k, f: 1900, f2: 130, kind: 'lowpass', g: g * 0.75 }); v.hiss({ d: 0.05, f: 2600, q: 0.7, g: g * 0.5 }) }

// n: the step of the chain, higher = the finishing one.
const SWING: Record<Family, (v: Voice, n: number) => void> = {
  blade: (v, n) => { whoosh(v, 2100 + n * 240, 0.16 + n * 0.03, 1); v.osc({ at: 0.05, f: 2400 + n * 200, type: 'triangle', d: 0.13, g: 0.05 }) },
  heavy: (v, n) => { whoosh(v, 760 + n * 70, 0.36 + n * 0.04, 1.3, 1.1); v.osc({ a: 0.12, f: 95, f2: 62, d: 0.25, g: 0.4 }) },
  axe: (v, n) => { whoosh(v, 1500 + (n % 2) * 380, 0.13, 1.1, 2) },
  hammer: (v, n) => { whoosh(v, 430 + n * 40, 0.42, 1.6, 1); v.osc({ a: 0.2, f: 70, f2: 48, d: 0.25, g: 0.5 }) },
  fire: (v) => { whoosh(v, 900, 0.3, 1.1, 0.8); rattle(v, 4, 0.25, 0.3) }, ice: (v) => { whoosh(v, 4200, 0.2, 0.7, 2) }, storm: (v) => { v.osc({ f: 120, f2: 420, type: 'sawtooth', d: 0.2, g: 0.25, am: 70 }) }, rune: (v) => { v.osc({ f: 390, f2: 520, type: 'triangle', fm: [1.41, 200], d: 0.3, g: 0.35 }) },
  bow: (v, n) => { if (n) { v.osc({ f: 1568, type: 'triangle', d: 0.09, g: 0.5 }); v.hiss({ d: 0.02, f: 3500, q: 3, g: 0.7 }) } else for (let i = 0; i < 4; i++) v.hiss({ at: i * 0.09, d: 0.07, f: 420 + i * 90, q: 9, g: 5 }) }, // the string creaks; n = 1 is the click that says now
  crossbow: (v) => { for (const at of [0, 0.09]) { v.hiss({ at, d: 0.03, f: 2100, q: 4, g: 1.1 }); v.osc({ at, f: 310, f2: 240, type: 'square', d: 0.03, g: 0.25 }) } },
  dagger: (v, n) => { whoosh(v, 3600 + n * 300, 0.09, 1, 2) }, trap: (v) => { clank(v, 760, 0.25, 0.08); v.hiss({ d: 0.03, f: 2600, q: 3, g: 0.8 }) },
  scythe: (v, n) => { whoosh(v, 1250 - n * 60, 0.32 + n * 0.03, 1.2, 2.4); v.osc({ a: 0.08, f: 1180, f2: 1420, d: 0.24, g: 0.06 }) }, lantern: (v) => { v.osc({ a: 0.06, f: 294, f2: 440, wob: [9, 16], d: 0.35, g: 0.45 }) },
  bell: (v, n) => { v.bell([147, 220, 110][n] ?? 147, 0.42, [1.1, 0.7, 1.9][n] ?? 1); v.hiss({ d: 0.03, f: 1500, q: 1, g: 0.4 }) },
  blood: (v, n) => { whoosh(v, 2900 + n * 260, 0.1, 0.9, 1.7); v.osc({ f: 260, f2: 140, d: 0.1, g: 0.25 }) }, bone: (v) => { whoosh(v, 1700, 0.18, 0.8, 1.5); rattle(v, 3, 0.12, 0.5) }, shield: (v) => clank(v, 260, 0.3, 0.3),
}
const SHOOT: Record<Family, (v: Voice, n: number) => void> = {
  ...SWING,
  blade: (v) => { whoosh(v, 1800, 0.34, 1.2, 1.1); v.osc({ f: 880, f2: 520, type: 'triangle', d: 0.3, g: 0.14 }) }, axe: (v) => { for (let i = 0; i < 4; i++) whoosh(v, 1200, 0.08, 1 - i * 0.2, 2, i * 0.09) },
  fire: (v) => { v.hiss({ a: 0.01, d: 0.26, f: 500, f2: 1900, q: 0.8, g: 1.1 }); v.osc({ f: 180, f2: 90, d: 0.18, g: 0.5 }); rattle(v, 3, 0.2, 0.25) }, ice: (v) => { v.osc({ f: 2700, f2: 3500, type: 'triangle', d: 0.08, g: 0.3 }); v.hiss({ d: 0.07, f: 5200, q: 1.4, g: 0.7 }) },
  storm: (v) => { v.osc({ f: 240, f2: 760, type: 'sawtooth', lp: 2500, d: 0.24, g: 0.3, am: 55 }); v.hiss({ d: 0.1, f: 4200, q: 1, g: 0.5, am: 60 }) }, rune: (v) => { v.osc({ f: 294, type: 'triangle', fm: [1.41, 330], d: 0.42, g: 0.45 }); v.hiss({ a: 0.05, d: 0.2, f: 1600, q: 3, g: 0.5 }) },
  bow: (v, n) => { v.pluck(57 + n * 2, { d: 0.18, g: 0.9 }); whoosh(v, 2700 + n * 500, 0.16 + n * 0.06, 0.8 + n * 0.25, 2); if (n) thump(v, 70, 0.5 * n, 0.16); if (n === 2) v.osc({ f: 1175, type: 'triangle', d: 0.35, g: 0.2 }) },
  crossbow: (v) => { v.hiss({ d: 0.045, f: 1700, q: 1.4, g: 1.3, a: 0.001 }); thump(v, 120, 0.7, 0.08); whoosh(v, 3000, 0.1, 0.5, 2, 0.02) }, dagger: (v, n) => { for (let i = 0; i < clamp(n, 1, 3); i++) whoosh(v, 3300 + i * 400, 0.09, 0.9, 2.4, i * 0.035) },
  trap: (v) => { thump(v, 105, 0.8, 0.14); v.hiss({ d: 0.05, f: 900, q: 1.2, g: 0.9 }) }, lantern: (v) => { v.osc({ f: 392, f2: 587, wob: [8, 22], d: 0.36, g: 0.42 }); v.hiss({ a: 0.05, d: 0.26, f: 2000, f2: 3200, q: 4, g: 0.6 }) }, bone: (v) => { whoosh(v, 2100, 0.14, 0.8, 2); rattle(v, 3, 0.05, 0.8) },
}
const EXPLODE: Record<Family, (v: Voice, k: number) => void> = { // k: 1 for a blast about as wide as the hero is tall
  blade: (v, k) => boom(v, k, 0.6), heavy: (v, k) => boom(v, k, 0.9), axe: (v, k) => boom(v, k, 0.7), bow: (v, k) => boom(v, k, 0.6), dagger: (v, k) => boom(v, k, 0.5),
  hammer: (v, k) => { boom(v, k * 1.15, 1.1); v.hiss({ at: 0.05, d: 0.5 * k, f: 210, q: 1.2, g: 0.8 }); rattle(v, 4, 0.4, 0.3, 0.08) }, // ground cracks after it
  fire: (v, k) => { boom(v, k, 0.9); v.hiss({ a: 0.03, d: 0.5 * k, f: 1500, f2: 350, q: 0.7, g: 0.7 }); rattle(v, 6, 0.5, 0.3) }, ice: (v, k) => { boom(v, k * 0.6, 0.5); for (let i = 0; i < 6; i++) v.osc({ at: i * 0.022, f: 2000 + v.m.rng() * 2800, type: 'triangle', d: 0.18 * k, g: 0.15 }); v.hiss({ d: 0.3 * k, f: 5500, f2: 2800, q: 0.9, g: 0.6 }) },
  storm: (v, k) => { v.hiss({ d: 0.05, f: 5000, q: 0.5, g: 1, a: 0.001 }); v.osc({ f: 1500, f2: 70, type: 'sawtooth', lp: 4000, d: 0.24 * k, g: 0.45, am: 65 }); boom(v, k, 0.7) }, rune: (v, k) => { v.osc({ f: 196, f2: 98, type: 'triangle', fm: [1.41, 380], d: 0.6 * k, g: 0.6 }); boom(v, k * 0.8, 0.7) },
  crossbow: (v, k) => { boom(v, k * 0.8, 1); rattle(v, 5, 0.2, 0.4) }, trap: (v, k) => { clank(v, 480, 0.25, 0.2); boom(v, k * 0.9, 0.9) }, scythe: (v, k) => { boom(v, k * 0.7, 0.7); v.hiss({ d: 0.4, f: 2400, f2: 700, q: 3, g: 0.6 }) },
  lantern: (v, k) => { v.osc({ f: 587, f2: 294, wob: [9, 25], d: 0.6 * k, g: 0.4 }); boom(v, k * 0.7, 0.5) }, bell: (v, k) => { v.bell(110, 0.5, 1.6 * k); boom(v, k * 0.7, 0.5) },
  blood: (v, k) => { boom(v, k * 0.7, 0.7); v.hiss({ d: 0.28 * k, f: 500, f2: 1500, q: 1.6, g: 1 }); for (let i = 0; i < 5; i++) v.osc({ at: 0.03 + v.m.rng() * 0.25, f: 170 + v.m.rng() * 160, f2: 480, d: 0.07, g: 0.25 }) }, bone: (v, k) => { boom(v, k * 0.8, 0.9); rattle(v, 12, 0.35 * k, 0.6) },
  shield: (v) => { clank(v, 220, 0.4, 0.7); thump(v, 80, 0.7, 0.25) },
}
// A skill's own flourish, over what it does: one colour for each class, one interval for each skill.
const SKILL = 'whirl leap warcry charge groundsplit bulwark meteor blizzard lightning blink ward rift volley trapfield shadowstep mark piercer hawk raise detonate command boneprison drain plague'.split(' ')
const scale = [50, 53, 57, 58, 62, 65]
function flourish(v: Voice, e: Ev, s: Scene) {
  const i = Math.max(0, SKILL.indexOf(e.kind ?? '')) % 6, a = scale[i], b = a + 7
  if (s.cls === 'warrior') for (const n of [a - 12, a - 5, a]) v.osc({ a: 0.03, hold: 0.08, f: D(v, n), type: 'sawtooth', lp: 1500, lp2: 300, d: 0.4, g: 0.3 })
  else if (s.cls === 'mage') for (const [j, n] of [a + 12, b + 12, a + 24, b + 24].entries()) v.osc({ at: j * 0.035, f: D(v, n), type: 'triangle', d: 0.45, g: 0.26 })
  else if (s.cls === 'archer') { v.pluck(b + v.m.key, { d: 0.5, g: 0.7 }); v.pluck(a + 12 + v.m.key, { at: 0.05, d: 0.6, g: 0.7 }); v.osc({ a: 0.02, f: D(v, a + 24), f2: D(v, b + 24), d: 0.2, g: 0.12 }) }
  else for (const n of [a, a + 3, b]) v.sing(D(v, n), 0.32, { a: 0.09, hold: 0.12, d: 0.6, mouth: [520, 980] })
  if (e.kind === 'warcry') { v.sing(150, 1, { a: 0.03, hold: 0.25, d: 0.4, f2: 115, mouth: [650, 1200], am: 20 }) }
  if (e.kind === 'hawk') v.osc({ a: 0.02, f: 2400, f2: 1500, wob: [16, 160], d: 0.5, g: 0.3 })
}
const chime = (v: Voice, notes: number[], gap: number, d: number, g: number, at = 0) => notes.forEach((n, i) => { v.osc({ at: at + i * gap, f: D(v, n), type: 'triangle', d, g }); v.osc({ at: at + i * gap, f: D(v, n + 12), d: d * 0.6, g: g * 0.4 }) })
const choir = (v: Voice, notes: number[], at: number, hold: number, g: number) => { for (const n of notes) v.sing(D(v, n), g, { at, a: 0.25, hold, d: 1.2, mouth: [620, 1080] }) }
const EARTH: Record<string, [number, number]> = { village: [900, 0.6], graveyard: [700, 0.7], marsh: [420, 1.2], wood: [1500, 0.9], crypt: [1900, 2.2], moor: [600, 0.7], court: [2300, 2.6] } // steps: colour, hardness

export const SFX: Record<EventName, Patch> = {
  // moving
  step: { level: 0.81, max: 2, gap: 0.14, vary: 2, play(v, _e, s) { const [f, q] = EARTH[s.biome] ?? EARTH.graveyard; v.hiss({ d: 0.06, f, q, g: 0.8 }); thump(v, 75, 0.35, 0.05); if (s.biome === 'marsh') v.osc({ at: 0.03, f: 210, f2: 380, d: 0.05, g: 0.25 }) } },
  roll: { level: 0.82, max: 2, gap: 0.1, vary: 1, play(v) { whoosh(v, 850, 0.32, 1.1, 0.9); thump(v, 62, 0.5, 0.12, 0.2) } },
  dodge: { level: 1.03, max: 2, gap: 0.12, top: true, play(v) { v.hiss({ a: 0.05, d: 0.22, f: 5200, f2: 1600, q: 2.5, g: 0.8 }); chime(v, [81, 86], 0.05, 0.25, 0.22) } },
  swap: { level: 0.90, max: 2, gap: 0.08, vary: 0.5, play(v, e, s) { v.hiss({ d: 0.1, f: 2600, f2: 4400, q: 2, g: 0.8 }); SWING[family(e.kind, s)](v, 0); clank(v, 700, 0.12, 0.14, 0.07) } },
  nofuel: { level: 0.93, max: 1, gap: 0.2, play(v) { for (const at of [0, 0.1]) v.osc({ at, f: D(v, at ? 44 : 45), type: 'square', lp: 700, d: 0.1, g: 0.6 }) } },
  // attacking
  swing: { level: 0.62, max: 4, gap: 0.04, vary: 1.2, play(v, e, s) { SWING[family(e.kind, s)](v, e.n ?? 0) } },
  shoot: { level: 0.62, max: 5, gap: 0.035, vary: 1, play(v, e, s) {
    if (e.kind === 'wisp') { v.osc({ a: 0.03, f: 880, f2: 520, wob: [13, 40], d: 0.4, g: 0.6 }); return }
    if (e.kind === 'scale') { v.hiss({ a: 0.02, d: 0.25, f: 6000, f2: 3000, q: 2, g: 1, am: 26 }); return }
    SHOOT[family(e.kind, s)](v, e.n ?? 0)
  } },
  skill: { level: 0.70, max: 2, gap: 0.08, wet: 0.35, play: flourish },
  trap: { level: 1.19, max: 3, gap: 0.05, vary: 1, play(v) { thump(v, 90, 0.6, 0.09); for (const at of [0.04, 0.1]) v.hiss({ at, d: 0.03, f: 2300, q: 4, g: 1 }); clank(v, 560, 0.15, 0.12, 0.1) } },
  hit: { level: 0.89, max: 5, gap: 0.028, vary: 1.5, play(v, e, s) { land(v, e, s, 1) } },
  heavy: { level: 0.65, max: 4, gap: 0.04, vary: 1, wet: 0.2, duck: [0.75, 1, 0.1], play(v, e, s) { land(v, e, s, 1.9); v.osc({ f: 58, f2: 34, d: 0.42, g: 0.7 }) } },
  crit: { level: 0.67, max: 4, gap: 0.04, vary: 1, wet: 0.25, duck: [0.7, 1, 0.12], play(v, e, s) { land(v, e, s, 2.1); v.osc({ f: 64, f2: 36, d: 0.5, g: 0.6 }); v.hiss({ d: 0.05, f: 6500, q: 0.8, g: 0.7, a: 0.001 }); v.osc({ at: 0.01, f: 1760, f2: 1320, type: 'triangle', d: 0.22, g: 0.18 }) } },
  chain: { level: 1.50, max: 3, gap: 0.05, vary: 2, play(v) { v.osc({ f: 1300, f2: 320, type: 'sawtooth', lp: 5000, d: 0.13, g: 0.4, am: 80 }); v.hiss({ d: 0.08, f: 5200, q: 1, g: 0.6, am: 70 }) } },
  burn: { level: 0.89, max: 2, gap: 0.16, vary: 2, play(v) { v.hiss({ a: 0.01, d: 0.16, f: 3000, f2: 1700, q: 1, g: 0.6 }); rattle(v, 2, 0.1, 0.4) } },
  explode: { level: 0.72, max: 4, gap: 0.05, vary: 1, wet: 0.3, play(v, e, s) { EXPLODE[family(e.kind, s)](v, clamp((e.n ?? 42) / 42, 0.5, 1.6)) } },
  shotwall: { level: 1.02, max: 2, gap: 0.07, vary: 2, play(v) { v.hiss({ d: 0.05, f: 1500, q: 2.4, g: 1 }); thump(v, 130, 0.5, 0.06) } },
  // being attacked. warn is information: dry, short, in a band nothing else holds, and not softened much by distance
  warn: { level: 1.05, max: 3, gap: 0.07, top: true, reach: 3, play(v, e) { const low = GREAT_BLOWS.has(e.kind ?? '') ? 0.75 : 1; for (let i = 0; i < 3; i++) { v.osc({ at: i * 0.075, f: 1480 * low * 1.19 ** i, type: 'square', lp: 5200, d: 0.05, g: 0.42 + i * 0.12, a: 0.001 }); v.hiss({ at: i * 0.075, d: 0.012, f: 4200, q: 1, g: 0.4, a: 0.001 }) } } },
  blow: { level: 0.71, max: 4, gap: 0.045, vary: 1.2, wet: 0.2, play(v, e, s) {
    if (!s.foe) { v.hiss({ d: 0.09, f: 700, q: 0.8, g: 0.35 }); return } // the hero's own already sounded as a swing
    const k = clamp((e.n ?? 30) / 60, 0.45, 1.5); whoosh(v, 1100 / k, 0.12 * k, 0.7); boom(v, k, 0.6 + k * 0.35); if (GREAT_BLOWS.has(e.kind ?? '')) v.hiss({ at: 0.03, d: 0.4 * k, f: 240, q: 1, g: 0.7 })
  } },
  block: { level: 1.05, max: 3, gap: 0.05, vary: 1, play(v) { clank(v, 330, 0.32, 0.16); thump(v, 110, 0.8, 0.1); v.hiss({ d: 0.05, f: 1800, q: 1, g: 0.7 }) } },
  parry: { level: 0.48, max: 1, gap: 0.1, top: true, wet: 0.5, duck: [0.18, 0.3, 0.45], play(v) { for (const [f, g, d] of [[1175, 0.4, 1.3], [1760, 0.3, 1.1], [2637, 0.24, 0.8], [3951, 0.14, 0.5], [5290, 0.08, 0.3]]) { v.osc({ f, g, d, a: 0.001 }); v.osc({ f: f * 1.004, g: g * 0.6, d, a: 0.001 }) } v.hiss({ d: 0.04, f: 5000, q: 0.6, g: 1, a: 0.001 }); thump(v, 80, 0.7, 0.16) } },
  hurt: { level: 0.69, max: 2, gap: 0.12, vary: 0.5, top: true, duck: [0.45, 0.6, 0.18], play(v, e) { const k = 1 + clamp((e.n ?? 12) / 40, 0, 1) * 0.6; thump(v, 58, 1.1, 0.26 * k); v.hiss({ d: 0.11, f: 1200, f2: 380, q: 0.7, g: 1 }); for (const f of [233, 247]) v.osc({ f, f2: f * 0.55, type: 'sawtooth', lp: 1800, lp2: 350, d: 0.32 * k, g: 0.42 }) } }, // two notes that grind on each other
  die: { level: 0.47, max: 1, gap: 1, top: true, wet: 0.7, duck: [0.02, 0.25, 1.6], play(v) { thump(v, 46, 1.1, 0.5); v.osc({ at: 0.35, a: 0.05, f: D(v, 26), g: 0.6, hold: 0.6, d: 2.4 }); v.osc({ at: 0.35, a: 0.05, f: D(v, 38), type: 'sawtooth', lp: 900, lp2: 160, g: 0.9, hold: 0.4, d: 2.2 }); v.bell(D(v, 38), 0.24, 3, 0.35) } },
  // monsters and the raised
  notice: { level: 0.62, max: 3, gap: 0.09, vary: 1.5, wet: 0.25, play(v, e) { speak(v, e.kind, 1, 1.1) } },
  kill: { level: 0.75, max: 4, gap: 0.05, vary: 1.2, wet: 0.2, play(v, e) { speak(v, e.kind, 1.15, 0.6); thump(v, 74, 0.8, 0.2, 0.03); v.hiss({ at: 0.04, d: 0.25, f: 620, f2: 240, q: 0.8, g: 0.7 }) } },
  raise: { level: 0.96, max: 2, gap: 0.1, vary: 0.6, wet: 0.4, play(v, e) { v.hiss({ a: 0.2, d: 0.35, f: 240, f2: 700, q: 1.2, g: 1 }); rattle(v, 7, 0.45, 0.5); const n = e.kind === 'raise' || e.kind === 'boneprison' ? 50 : 44; for (const k of [n, n + 6]) v.sing(D(v, k), 0.4, { a: 0.18, hold: 0.15, d: 0.5, f2: D(v, k + 3), mouth: [430, 900] }) } },
  allyhit: { level: 0.98, max: 2, gap: 0.08, vary: 2, play(v) { thump(v, 125, 0.6, 0.08); rattle(v, 2, 0.05, 0.8) } },
  allydie: { level: 1.06, max: 2, gap: 0.1, vary: 1, wet: 0.2, play(v) { speak(v, 'thrall', 1, 0.6); rattle(v, 8, 0.35, 0.6, 0.05) } },
  bossroar: { level: 1.00, max: 1, gap: 0.5, wet: 0.6, top: true, reach: 4, duck: [0.35, 0.7, 1.3], play(v, e) { (ROAR[e.kind ?? ''] ?? ROAR.miller)(v) } },
  bossphase: { level: 0.49, max: 1, gap: 0.5, wet: 0.6, top: true, reach: 4, duck: [0.25, 0.5, 1.2], play(v, e) { v.p *= 0.82; (ROAR[e.kind ?? ''] ?? ROAR.miller)(v); v.p = 1; boom(v, 1.8, 0.9); v.bell(D(v, 32), 0.3, 2.4) } },
  bossdie: { level: 0.46, max: 1, gap: 1, wet: 0.7, top: true, reach: 4, duck: [0.08, 0.3, 3], play(v, e) { v.p *= 0.66; (ROAR[e.kind ?? ''] ?? ROAR.miller)(v); v.p = 1; boom(v, 2, 0.9); v.osc({ at: 1.1, f: 60, f2: 25, d: 1.8, g: 0.9 }); v.hiss({ at: 1.1, d: 1.6, f: 900, f2: 90, kind: 'lowpass', g: 0.8 }); v.bell(D(v, 38), 0.4, 4, 1.7); choir(v, [50, 57, 62], 1.8, 0.8, 0.22) } },
  // rewards, each bigger than the one before
  pickup: { level: 0.50, max: 3, gap: 0.05, top: true, play(v, e) {
    if (e.kind === 'ore') { clank(v, 880, 0.3, 0.2); clank(v, 1175, 0.25, 0.25, 0.07) } else if (e.kind === 'heart') chime(v, [62, 65, 69], 0.07, 0.4, 0.45)
    else if (e.kind === 'weapon') { v.hiss({ d: 0.25, f: 3000, f2: 6000, q: 3, g: 0.6 }); clank(v, 620, 0.2, 0.5); chime(v, [62, 69, 74], 0.08, 0.5, 0.35, 0.08) }
    else if (e.kind === 'relic') { v.bell(D(v, 62), 0.35, 1.8); chime(v, [62, 65, 69, 74, 77], 0.1, 0.8, 0.38, 0.05); choir(v, [50, 57], 0.1, 0.4, 0.2) } else chime(v, [86, 93], 0.05, 0.16, 0.42)
  } },
  use: { level: 0.70, max: 2, gap: 0.1, wet: 0.3, play(v, e) {
    if (e.kind === 'chest') { for (let i = 0; i < 4; i++) v.hiss({ at: i * 0.05, d: 0.06, f: 500 + i * 110, q: 8, g: 1.4 }); thump(v, 80, 0.7, 0.14, 0.22); chime(v, [74, 77, 81], 0.06, 0.4, 0.28, 0.26) }
    else if (e.kind === 'smith') { for (const at of [0, 0.24]) { clank(v, 590, 0.35, 0.4, at); thump(v, 100, 0.6, 0.08, at) } }
    else if (e.kind === 'captive') { clank(v, 420, 0.25, 0.2); chime(v, [65, 69, 72], 0.1, 0.6, 0.35, 0.12) } else if (e.kind === 'shrine') { v.bell(D(v, 62), 0.35, 1.5); choir(v, [50, 57], 0.05, 0.2, 0.2) }
    else { v.hiss({ a: 0.05, d: 0.4, f: 330, f2: 210, q: 5, g: 1.3 }); thump(v, 62, 0.8, 0.25, 0.3) } // a gate
  } },
  clear: { level: 0.58, max: 1, gap: 0.5, top: true, wet: 0.4, play(v) { v.pluck(50 + v.m.key, { d: 1.4, g: 0.8 }); v.pluck(57 + v.m.key, { at: 0.12, d: 1.4, g: 0.7 }); v.pluck(62 + v.m.key, { at: 0.24, d: 1.6, g: 0.8 }) } },
  choose: { level: 0.48, max: 1, gap: 0.05, top: true, wet: 0.2, play(v) { v.pluck(62 + v.m.key, { d: 0.5, g: 0.8 }); v.pluck(69 + v.m.key, { at: 0.05, d: 0.7, g: 0.8 }); thump(v, 90, 0.4, 0.1) } },
  levelup: { level: 0.75, max: 1, gap: 0.2, top: true, wet: 0.4, duck: [0.5, 0.7, 0.6], play(v) { chime(v, [62, 69, 74, 77, 81], 0.075, 0.6, 0.42); v.hiss({ a: 0.3, d: 0.4, f: 3000, f2: 7000, q: 2, g: 0.25 }) } },
  forge: { level: 0.82, max: 1, gap: 0.2, top: true, wet: 0.4, duck: [0.5, 1, 0.8], play(v) { for (const [i, at] of [0, 0.22, 0.44].entries()) { clank(v, 520 + i * 60, 0.35, 0.4, at); thump(v, 82, 0.8, 0.12, at) } v.hiss({ at: 0.62, d: 0.6, f: 4500, f2: 1800, q: 0.7, g: 0.5 }); chime(v, [62, 69, 74], 0.08, 0.6, 0.25, 0.6) } },
  soul: { level: 0.71, max: 1, gap: 0.5, top: true, wet: 0.7, duck: [0.2, 0.5, 2.2], play(v) { choir(v, [50, 57, 62], 0, 1, 0.24); choir(v, [65, 69], 0.7, 0.9, 0.24); chime(v, [74, 77, 81, 86], 0.16, 1.2, 0.26, 0.5); v.bell(D(v, 50), 0.32, 3) } },
  great: { level: 0.68, max: 1, gap: 0.5, top: true, wet: 0.7, duck: [0.12, 0.4, 3], play(v) { boom(v, 1.6, 0.7); for (const [i, at] of [0, 0.28, 0.56].entries()) clank(v, 440 + i * 80, 0.3, 0.6, at); choir(v, [50, 57, 62, 66], 0.8, 1.6, 0.24); chime(v, [62, 66, 69, 74, 78, 81, 86], 0.09, 1.4, 0.3, 0.8); v.bell(D(v, 50), 0.4, 4, 0.8) } }, // turns to major: the only bright chord before the end
  // the clock
  dawn: { level: 0.56, max: 1, gap: 1, top: true, wet: 0.7, duck: [0.4, 1, 1.4], play(v) { v.bell(D(v, 62), 0.4, 2.8); chime(v, [69, 74], 0.4, 1.2, 0.14, 0.5) } },
  dusk: { level: 0.41, max: 1, gap: 1, top: true, wet: 0.8, duck: [0.25, 0.8, 1.8], play(v) { v.bell(D(v, 38), 0.75, 5.5); v.hiss({ d: 0.05, f: 900, q: 0.8, g: 0.5 }) } },
  night: { level: 0.64, max: 1, gap: 1, top: true, wet: 0.8, duck: [0.15, 0.6, 2.4], play(v) { for (const at of [0, 0.9, 1.8]) v.bell(D(v, 33), 0.5, 3, at); v.hiss({ a: 0.8, d: 1.8, f: 300, f2: 120, q: 1, g: 0.6 }) } },
  won: { level: 0.60, max: 1, gap: 1, top: true, wet: 0.8, duck: [0.1, 0.5, 3.2], play(v) { v.bell(D(v, 50), 0.4, 5); choir(v, [50, 57, 62, 66], 0.1, 2, 0.26); choir(v, [69, 74], 1, 1.6, 0.26); chime(v, [62, 66, 69, 74, 78, 81, 86, 90], 0.13, 1.8, 0.28, 0.4) } },
  lost: { level: 0.54, max: 1, gap: 1, top: true, wet: 0.8, duck: [0.06, 0.3, 3.5], play(v) { for (const at of [0, 1.3, 2.6]) v.bell(D(v, 26), 0.6, 3.5, at); choir(v, [38, 44, 50], 0.2, 2, 0.3); v.osc({ a: 0.5, f: D(v, 26), f2: D(v, 21), hold: 1, d: 3, g: 0.6 }) } },
}
// What measuring the renders said each needs, in dB, so no weapon or monster is louder than its brothers for no reason.
const EVEN: Record<string, number> = {
  'bossroar drowned': -3.6, 'bossroar hollowking': -2.3, 'bossroar miller': 3.1, 'bossroar ossuary': -0.9, 'bossroar stag': -1.6, 'bossroar twins': 2.2,
  'explode bell': -4.0, 'explode blood': 1.9, 'explode crossbow': -1.3, 'explode bone': -0.4, 'explode fire': -1.6, 'explode ice': 1.7, 'explode hammer': -3.2, 'explode rune': -1.1,
  'kill bloat': -0.0, 'kill bowbones': 1.1, 'kill cultist': -4.1, 'kill knight': -1.0, 'kill wisp': -0.3,
  'notice bloat': 2.3, 'notice bowbones': 9.8, 'notice crawler': 3.7, 'notice cultist': -3.3, 'notice ghoul': 3.8, 'notice hound': 3.5, 'notice knight': 2.2, 'notice shieldbones': 5.8, 'notice stalker': 3.3, 'notice wisp': 1.9,
  'pickup gold': 2.5, 'pickup heart': 2.4, 'pickup ore': 5.8, 'pickup relic': 2.4, 'pickup weapon': 4.1,
  'raise cultist': 0.9,
  'shoot axe': 13.6, 'shoot bone': 9.7, 'shoot crossbow': 4.7, 'shoot fire': 4.1, 'shoot dagger': 8.6, 'shoot lantern': 3.4, 'shoot bow': 2.4, 'shoot rune': 4.2, 'shoot scale': 7.4, 'shoot ice': 8.0, 'shoot storm': 11.6, 'shoot trap': 2.6, 'shoot wisp': -1.1,
  'skill hawk': -2.1, 'skill warcry': -2.7, 'skill warrior': -1.6, 'skill mage': 3.7, 'skill archer': -0.9, 'skill necromancer': 3.1,
  'swing axe': 9.7, 'swing blood': 6.1, 'swing shield': 6.9, 'swing crossbow': 10.2, 'swing dagger': 6.0, 'swing fire': 4.3, 'swing ice': 5.9, 'swing heavy': 0.6, 'swing hammer': -0.9, 'swing lantern': 0.7, 'swing bow': 13.8, 'swing bone': 8.6, 'swing scythe': 6.2, 'swing storm': 18.4, 'swing blade': 5.8, 'swing rune': 7.5, 'swing trap': 10.9,
  'use captive': 2.4, 'use chest': 1.0, 'use exit': -1.0, 'use shrine': -0.6, 'use smith': 0.8,
}
export function even(type: string, kind: string | undefined, s: Scene) {
  const t = type.replace(/^boss.*/, 'bossroar') // a great monster has one voice for its roar, its second half and its end
  return 10 ** ((EVEN[`${t} ${kind}`] ?? EVEN[`${t} ${family(kind, s)}`] ?? EVEN[`${t} ${s.cls}`] ?? 0) / 20)
}
const GREAT_BLOWS = new Set('slam sweep crack millstone drag grind lash geyser waterring undertow pool crush heave spike spray shatter ribs swoop dust buffet gale flare eye axe chain fall lances swordline lunge antler charge rootring night'.split(' '))

export const UI: Record<'move' | 'press' | 'back', (v: Voice) => void> = {
  move: (v) => { v.osc({ f: D(v, 74), type: 'triangle', d: 0.06, g: 0.2 }) }, press: (v) => { v.pluck(62 + v.m.key, { d: 0.35, g: 0.5 }); v.pluck(69 + v.m.key, { at: 0.03, d: 0.4, g: 0.45 }) }, back: (v) => { v.pluck(57 + v.m.key, { d: 0.3, g: 0.5 }); v.pluck(50 + v.m.key, { at: 0.04, d: 0.4, g: 0.5 }) },
}
