// What every event sounds like. The Record makes TypeScript refuse an event with no sound.
import type { Ev, EventName } from '../events.ts'
import { hz, type Voice } from './synth.ts'

export type Patch = {
  level: number; size: 'tiny' | 'small' | 'mid' | 'big' // size: how loud it should measure; level gets it there (tools/hear.mjs checks)
  gap?: number; vary?: number; wet?: number; top?: boolean // seconds between two; semitones of chance; of the room; never ducked
  trim?: (e: Ev) => number // when one event has several sounds: how loud each is
  duck?: [depth: number, hold: number]; after?: Partial<Record<EventName, number>> // after: the rules say several things in one tick; this one waits its turn behind those
  play: (v: Voice, e: Ev) => void
}
const D = (v: Voice, midi: number) => hz(midi + v.m.key) // a note in this cellar's key: G minor, sunk
const some = (v: Voice, a: number, b: number) => a + v.m.rng() * (b - a)

// ---------- things that come back ----------
const tick = (v: Voice, f: number, g: number, at = 0) => v.knock(f, g, 0.035, at)
const claws = (v: Voice, n: number, over: number, g: number, at = 0) => { for (let i = 0; i < n; i++) v.hiss({ at: at + (i + v.m.rng() * 0.5) * (over / n), d: 0.016, f: some(v, 2600, 4200), q: 4, g: g * some(v, 0.6, 1.1) }) }
const squeak = (v: Voice, f: number, g: number, at = 0) => { v.osc({ at, a: 0.012, f: f * 0.8, f2: f * 1.25, type: 'triangle', d: 0.07, g }); v.osc({ at: at + 0.075, a: 0.006, f: f * 1.3, f2: f * 0.85, type: 'triangle', d: 0.06, g: g * 0.8 }) }
const cloth = (v: Voice, f: number, g: number, d: number, at = 0) => v.hiss({ at, a: d * 0.35, d, f, f2: f * 1.7, q: 0.9, g })
const fist = (v: Voice, g: number, at = 0) => { v.thump(62, g, 0.28, at); v.hiss({ at, d: 0.05, f: 380, kind: 'lowpass', g: g * 0.8 }); v.osc({ at, a: 0.001, f: 196, f2: 150, d: 0.13, g: g * 0.4 }) }
const rattle = (v: Voice, n: number, over: number, g: number, at = 0) => { for (let i = 0; i < n; i++) { const k = i / n; v.knock(some(v, 1250, 2300), g * (1 - k * 0.7), 0.03, at + over * k ** 0.8) } } // small bones in something
const horn = (v: Voice, midi: number, at: number, hold: number, g: number, bend = 0) => { for (const det of [-7, 6]) v.osc({ at, a: 0.025, hold, d: 0.11, f: D(v, midi), f2: bend ? D(v, midi + bend) : undefined, wave: 'brass', lp: 2600, det, g }) }
const squeeze = (v: Voice, midi: number, at: number, hold: number, g: number, bend = 0) => { for (const det of [-11, 10]) v.osc({ at, a: 0.03, hold, d: 0.12, f: D(v, midi), f2: bend ? D(v, midi + bend) : undefined, wave: 'reed', lp: 3200, det, g }) }
const strum = (v: Voice, notes: number[], at: number, step: number, g: number, d = 0.5) => notes.forEach((n, i) => v.pluck(n + v.m.key, { at: at + i * step, d, g }))
const nail = (v: Voice, at: number, g: number, f: number) => { v.clank(f, g * 0.4, 0.22, at); v.hiss({ at, d: 0.02, f: 3200, q: 0.8, g }); v.thump(120, g * 0.9, 0.12, at) } // each blow drives it deeper, so it rings higher
const strike = (v: Voice, at = 0) => { v.hiss({ at, a: 0.03, d: 0.09, f: 2600, f2: 4600, q: 1.2, g: 0.7, am: 70 }); v.hiss({ at: at + 0.1, a: 0.03, d: 0.5, f: 2400, f2: 700, q: 0.6, g: 0.9 }); claws(v, 4, 0.3, 0.3, at + 0.18) }
const snap = (v: Voice, at = 0) => { v.hiss({ at, a: 0.001, d: 0.03, f: 2300, q: 0.8, g: 1.3 }); v.knock(760, 0.7, 0.05, at); v.knock(1130, 0.4, 0.04, at + 0.022) }
const gulp = (v: Voice, at = 0) => { v.osc({ at, a: 0.03, f: 240, f2: 120, d: 0.09, g: 0.7 }); v.osc({ at: at + 0.13, a: 0.02, f: 150, f2: 430, d: 0.1, g: 0.8 }); v.hiss({ at: at + 0.12, a: 0.02, d: 0.06, f: 500, f2: 1100, q: 5, g: 0.5 }) }
export const hic = (v: Voice, at = 0) => { v.osc({ at, a: 0.008, f: 300, f2: 720, wave: 'clarinet', lp: 1700, d: 0.075, g: 0.5 }); v.hiss({ at: at + 0.06, d: 0.03, f: 1300, q: 3, g: 0.35 }) }

// ---------- how a rival cheats: heard by who listens, missed by who does not ----------
const TELL: Record<string, number> = { thump: 0.27, mouth: 0.26, evidence: 0.75, sum: 0.82, fourth: 0.78 } // fixed: set by measuring, so none shouts and none hides
const CHEAT: Record<string, (v: Voice) => void> = {
  thump(v) { fist(v, 1.5); rattle(v, 5, 0.22, 0.4, 0.07) },
  mouth(v) { for (let i = 0; i < 4; i++) { const at = i * 0.12; v.osc({ at, a: 0.03, hold: 0.03, f: some(v, 105, 135), f2: 98, wave: 'reed', lp: 420, lp2: 760, d: 0.07, g: 0.9 }); v.hiss({ at: at + 0.05, a: 0.015, d: 0.05, f: some(v, 700, 1100), f2: 1700, q: 6, g: 0.55 }) } v.knock(1500, 0.28, 0.03, 0.5) }, // and it clicks on a tooth
  evidence(v) { v.hiss({ a: 0.05, d: 0.05, f: 1800, f2: 3400, q: 0.8, g: 0.4 }); v.hiss({ at: 0.13, a: 0.001, d: 0.045, f: 1500, q: 0.6, g: 1.5 }); v.thump(150, 0.8, 0.07, 0.13) },
  sum(v) { for (let i = 0; i < 5; i++) v.hiss({ at: i * 0.085, a: 0.018, d: 0.04, f: i % 2 ? 3300 : 2500, q: 2.4, g: 0.65 }); tick(v, 1900, 0.3, 0.46) }, // a pencil adding a little too fast
  fourth(v) { cloth(v, 900, 0.7, 0.14); v.osc({ at: 0.2, a: 0.02, f: 170, f2: 135, wave: 'reed', lp: 700, d: 0.07, g: 0.45 }); v.osc({ at: 0.31, a: 0.02, f: 180, f2: 140, wave: 'reed', lp: 700, d: 0.08, g: 0.4 }) }, // a sleeve, and an innocent cough
}

export const SFX: Record<EventName, Patch> = {
  // ---------- the dice and the hand ----------
  hand: { level: 0.5, size: 'small', vary: 0.5, wet: 0.2, after: { winHand: 0.9, loseHand: 0.9, tie: 0.6, sorry: 1, right: 0.9, fold: 0.7 }, play: (v) => { cloth(v, 500, 0.5, 0.18); rattle(v, 5, 0.16, 0.45, 0.13) } },
  throw: { level: 0.49, size: 'small', vary: 1, wet: 0.1, play: (v, e) => { const him = e.who === 'him', g = him ? 0.6 : 1; rattle(v, Math.min(5, e.dice?.length ?? 5) + 1, 0.13, 0.42 * g); v.hiss({ at: 0.09, a: 0.06, d: 0.14, f: 500, f2: 1500, q: 0.9, g: 0.7 * g }) } },
  hisThrow: { level: 0.3, size: 'tiny', vary: 1, wet: 0.3, play: (v) => { cloth(v, 700, 0.8, 0.14) } },
  land: { level: 0.23, size: 'tiny', wet: 0.15, vary: 0.5, play: (v) => { v.thump(98, 0.7, 0.11); v.hiss({ a: 0.02, d: 0.1, f: 420, kind: 'lowpass', g: 0.5 }) } }, // the leather takes them; the knocks were hit()'s
  hisLand: { level: 0.28, size: 'tiny', wet: 0.3, vary: 0.5, play: (v) => { v.thump(116, 0.7, 0.09); v.hiss({ a: 0.02, d: 0.08, f: 500, kind: 'lowpass', g: 0.5 }) } },
  rat: { level: 0.45, size: 'small', vary: 1.5, wet: 0.12, gap: 0.13, play: (v, e) => { squeak(v, e.who === 'him' ? 2300 : 2600, 0.35); claws(v, 3, 0.09, 0.4, 0.14) } },
  bust: { level: 0.54, size: 'mid', wet: 0.2, duck: [0.35, 0.8], after: { land: 0.42, hisLand: 0.1 }, play: (v) => { [2350, 2800, 2050].forEach((f, i) => { squeak(v, f, 0.32, i * 0.13); claws(v, 11, 0.6, 0.55, 0.12 + i * 0.12) }); [62, 60, 57, 54].forEach((n, i) => v.pluck(n + v.m.key, { at: 0.08 + i * 0.13, d: 0.3, g: 0.5 })) } },
  keep: { level: 0.3, size: 'tiny', vary: 0.7, play: (v) => { tick(v, 640, 0.6); tick(v, 980, 0.3, 0.035) } },
  free: { level: 0.3, size: 'tiny', vary: 0.7, play: (v) => { tick(v, 820, 0.45); tick(v, 560, 0.5, 0.04) } },
  stop: { level: 0.42, size: 'small', wet: 0.15, play: (v) => { v.thump(130, 0.8, 0.1); tick(v, 480, 0.4) } }, // a palm on the table: enough
  hisStop: { level: 0.4, size: 'small', wet: 0.25, play: (v) => { tick(v, 420, 0.5); tick(v, 420, 0.6, 0.12) } }, // two knuckles
  // ---------- tricks ----------
  push: { level: 0.4, size: 'tiny', vary: 1, play: (v, e) => { if (e.i === -1) { cloth(v, 750, 0.8, 0.4); return } for (let i = 0; i < 5; i++) v.hiss({ at: i * 0.075 + v.m.rng() * 0.02, a: 0.03, d: 0.06, f: 900 + i * 90, q: 3, g: 0.7 }); v.osc({ a: 0.1, hold: 0.15, f: 190, f2: 230, type: 'triangle', d: 0.15, g: 0.07, am: 38 }) } },
  tip: { level: 0.5, size: 'mid', vary: 0.4, wet: 0.14, play: (v) => { v.knock(1450, 0.8, 0.05); v.knock(2300, 0.4, 0.035, 0.003); v.thump(135, 1, 0.13); for (const [n, at, d] of [[74, 0.1, 0.09], [79, 0.2, 0.2]]) { v.osc({ at, a: 0.008, hold: 0.03, f: D(v, n), wave: 'clarinet', d, g: 0.24 }); v.pluck(n + v.m.key, { at, d: 0.4, g: 0.3 }) } } },
  letgo: { level: 0.32, size: 'tiny', vary: 1, play: (v) => { v.osc({ a: 0.02, f: 300, f2: 210, type: 'triangle', d: 0.08, g: 0.3 }); tick(v, 700, 0.4, 0.05) } },
  sleeve: { level: 0.47, size: 'mid', vary: 0.5, wet: 0.12, play: (v) => { cloth(v, 900, 0.9, 0.16); v.knock(1250, 0.6, 0.05, 0.16); v.thump(140, 0.7, 0.1, 0.16); strum(v, [67, 70, 74, 79], 0.2, 0.055, 0.36, 0.5) } },
  nearly: { level: 0.7, size: 'mid', wet: 0.15, duck: [0.4, 0.4], play: (v) => { horn(v, 68, 0, 0.03, 0.2); horn(v, 74, 0, 0.03, 0.16); v.osc({ at: 0.14, a: 0.05, f: 420, f2: 250, wave: 'clarinet', lp: 1100, d: 0.25, g: 0.28 }); v.hiss({ at: 0.16, a: 0.06, d: 0.24, f: 1300, f2: 700, q: 1.2, g: 0.5 }) } }, // phew
  seen: { level: 0.59, size: 'big', wet: 0.28, duck: [0.12, 0.9], play: (v) => { for (const n of [43, 55, 61, 64, 70]) horn(v, n, 0, 0.07, 0.17); v.thump(70, 1.1, 0.4); v.hiss({ d: 0.35, f: 5200, q: 0.5, g: 0.35 }); strum(v, [73, 76], 0, 0.01, 0.4); v.osc({ at: 0.3, a: 0.05, hold: 0.12, f: D(v, 62), f2: D(v, 51), wave: 'brass', lp: 700, lp2: 1500, d: 0.42, g: 0.42, wob: [6, 7] }) } }, // the whole pit, and then one trombone
  // ---------- the eyes: a rising pair warns, a low knock is watching, a falling pair is free ----------
  look: { level: 0.3, size: 'tiny', play: (v) => { v.knock(392, 0.7, 0.06) } },
  away: { level: 0.3, size: 'tiny', play: (v) => { tick(v, 1175, 0.4); tick(v, 784, 0.45, 0.08) } },
  flick: { level: 0.41, size: 'small', top: true, play: (v) => { v.knock(1175, 0.55, 0.05); v.knock(1760, 0.7, 0.06, 0.08); v.osc({ at: 0.02, a: 0.06, f: 1175, f2: 1760, d: 0.05, g: 0.1 }) } },
  turn: { level: 0.5, size: 'small', top: true, wet: 0.12, play: (v) => { v.osc({ a: 0.02, f: 330, f2: 560, wave: 'clarinet', lp: 1500, d: 0.09, g: 0.4 }); v.knock(392, 0.6, 0.06, 0.1) } }, // "hm?", and the knock of being watched
  distract: { level: 0.75, size: 'mid', vary: 0.5, wet: 0.45, duck: [0.5, 0.5], play: (v) => { v.osc({ a: 0.03, f: 700, f2: 1500, type: 'triangle', d: 0.17, g: 0.35 }); v.osc({ at: 0.22, a: 0.02, f: 1500, f2: 1050, type: 'triangle', d: 0.2, g: 0.35 }); v.clank(610, 0.22, 0.35, 0.42); v.hiss({ at: 0.42, d: 0.2, f: 1900, q: 1, g: 0.35 }) } }, // a whistle, and a bucket falls somewhere
  cheat: { level: 0.75, size: 'small', vary: 0.4, wet: 0.2, top: true, duck: [0.55, 0.5], after: { hisLand: 0.15 }, trim: (e) => TELL[e.kind ?? ''] ?? TELL.fourth, play: (v, e) => (CHEAT[e.kind ?? ''] ?? CHEAT.fourth)(v) },
  // ---------- scores ----------
  count: { level: 0.31, size: 'small', after: { stop: 0.15, hisStop: 0.25, seen: 1 }, play: (v, e) => { const n = Math.min(14, 4 + Math.round((e.n ?? 30) / 9)); for (let i = 0; i < n; i++) { const at = i * (0.075 - i * 0.0012); v.knock(D(v, 67) * 2 ** ([0, 2, 3, 5, 7, 8, 11, 12, 14, 15, 17, 19, 20, 23][i] / 12), 0.35 + i * 0.03, 0.05, at) } } },
  winHand: { level: 0.4, size: 'mid', wet: 0.2, duck: [0.45, 0.6], play: (v) => { horn(v, 43, 0, 0.06, 0.2); strum(v, [67, 71, 74, 79], 0, 0.07, 0.42, 0.7); squeeze(v, 71, 0.28, 0.1, 0.09); squeeze(v, 74, 0.28, 0.1, 0.09); squeeze(v, 79, 0.28, 0.1, 0.1) } },
  loseHand: { level: 0.6, size: 'mid', wet: 0.2, duck: [0.45, 0.6], play: (v) => { horn(v, 58, 0, 0.09, 0.2); horn(v, 57, 0.2, 0.09, 0.2); horn(v, 55, 0.4, 0.14, 0.22, -1) } },
  tie: { level: 0.66, size: 'mid', wet: 0.2, play: (v) => { squeeze(v, 67, 0, 0.09, 0.14); squeeze(v, 67, 0.22, 0.09, 0.14); tick(v, 700, 0.5, 0.45) } }, // shrug
  match: { level: 0.62, size: 'mid', vary: 0.5, wet: 0.14, gap: 0.3, after: { winHand: 0.5, loseHand: 0.62, sorry: 0.75, right: 0.6, wrong: 0.6, fold: 0.45 }, play: (v, e) => { for (let i = 0; i < Math.min(2, e.n ?? 1); i++) if (e.who === 'him') strike(v, i * 0.3); else snap(v, i * 0.24) } },
  smell: { level: 0.4, size: 'small', after: { winHand: 0.3 }, play: (v, e) => { const n = Math.min(3, 1 + Math.floor((e.n ?? 3) / 7)); for (let i = 0; i < n + 1; i++) v.hiss({ at: i * 0.15, a: 0.07, d: 0.05, f: 1300, f2: 2600, q: 2, g: 0.6 }) } }, // sniff, sniff
  calm: { level: 0.3, size: 'tiny', after: { winHand: 0.2, loseHand: 0.8, right: 0.5, pleased: 0.35, fold: 0.5 }, play: (v) => { v.hiss({ a: 0.12, d: 0.35, f: 900, f2: 350, q: 1, g: 0.6 }); v.osc({ a: 0.05, f: D(v, 62), f2: D(v, 55), d: 0.35, g: 0.18 }) } },
  // ---------- hands on the table ----------
  handsUp: { level: 0.4, size: 'big', wet: 0.4, top: true, duck: [0.02, 1.2], after: { winHand: 0.75, offended: 0.3, nearly: 0.4, wrong: 0.6, seen: 0.35 }, play: (v) => { fist(v, 1.2); v.osc({ a: 0.004, f: 130, f2: 33, d: 1.3, g: 1 }); v.hiss({ d: 1.1, f: 1800, f2: 90, kind: 'lowpass', g: 0.7 }); for (const n of [43, 49, 55]) horn(v, n, 0, 0.12, 0.16, -5) } },
  swallow: { level: 0.51, size: 'mid', wet: 0.12, top: true, play: (v) => { gulp(v); for (let i = 0; i < 8; i++) { const at = 0.36 + i * 0.085 + i * i * 0.004; v.knock(1500 * 0.88 ** i, 0.6 - i * 0.045, 0.045, at); v.osc({ at, a: 0.004, f: 210 * 0.92 ** i, d: 0.07, g: 0.3 }) } v.thump(80, 0.7, 0.18, 1.3); hic(v, 1.62) } }, // down the pipes, one rib at a time
  sorry: { level: 0.6, size: 'mid', wet: 0.2, play: (v) => { squeeze(v, 74, 0, 0.12, 0.13, -1); squeeze(v, 70, 0.26, 0.12, 0.13, -1); squeeze(v, 67, 0.52, 0.2, 0.12); squeeze(v, 71, 0.52, 0.2, 0.1) } },
  caught: { level: 0.77, size: 'big', wet: 0.4, top: true, duck: [0.05, 1.4], play: (v) => { nail(v, 0, 0.9, 520); nail(v, 0.32, 1, 580); nail(v, 0.62, 1.15, 660); v.thump(58, 0.9, 0.4, 0.62); v.osc({ at: 0.7, a: 0.004, f: 88, type: 'triangle', d: 0.5, g: 0.25, wob: [15, 9] }) } }, // and it hums in the wall
  // ---------- talk ----------
  talk: { level: 0.29, size: 'small', wet: 0.15, after: { winHand: 0.9, loseHand: 0.9, tie: 0.6 }, play: (v) => { v.osc({ a: 0.02, hold: 0.03, f: D(v, 67), wave: 'clarinet', d: 0.08, g: 0.3 }); v.osc({ at: 0.13, a: 0.02, hold: 0.05, f: D(v, 72), wave: 'clarinet', d: 0.14, g: 0.3 }) } },
  pleased: { level: 0.24, size: 'small', wet: 0.2, play: (v) => { v.box(79 + v.m.key, 0.3, 0.7); v.box(83 + v.m.key, 0.3, 0.7, 0.09); v.box(86 + v.m.key, 0.32, 0.9, 0.18) } },
  offended: { level: 0.55, size: 'mid', wet: 0.15, duck: [0.5, 0.4], play: (v) => { v.osc({ a: 0.02, hold: 0.06, f: D(v, 55), wave: 'reed', lp: 900, d: 0.1, g: 0.35, am: 32 }); v.osc({ at: 0.2, a: 0.02, hold: 0.14, f: D(v, 49), wave: 'reed', lp: 800, d: 0.16, g: 0.4, am: 28 }) } },
  // ---------- accusing ----------
  accuse: { level: 0.48, size: 'mid', wet: 0.25, duck: [0.3, 0.8], play: (v) => { fist(v, 0.8); v.hiss({ at: 0.02, a: 0.1, d: 0.12, f: 700, f2: 2400, q: 1, g: 0.6 }); for (const n of [55, 61]) v.osc({ at: 0.1, a: 0.05, hold: 0.5, f: D(v, n), wave: 'reed', lp: 1500, d: 0.35, g: 0.13, am: 13 }) } },
  right: { level: 0.52, size: 'big', wet: 0.25, duck: [0.2, 0.9], play: (v) => { v.thump(82, 0.8, 0.2); [[67, 0], [71, 0.09], [74, 0.18], [79, 0.29]].forEach(([n, at], i) => { horn(v, n, at, i === 3 ? 0.28 : 0.03, 0.2); if (i === 3) { horn(v, 71, at, 0.28, 0.13); horn(v, 62, at, 0.28, 0.13) } }); v.hiss({ at: 0.29, d: 0.6, f: 6200, q: 0.5, g: 0.28 }) } },
  wrong: { level: 0.5, size: 'mid', wet: 0.22, duck: [0.25, 0.8], play: (v) => { horn(v, 55, 0, 0.1, 0.2); horn(v, 56, 0, 0.1, 0.18); horn(v, 49, 0.24, 0.24, 0.22, -2); horn(v, 50, 0.24, 0.24, 0.2, -2); tick(v, 500, 0.4, 0.62) } },
  // ---------- odds and ends ----------
  double: { level: 0.36, size: 'mid', wet: 0.22, duck: [0.35, 0.7], play: (v, e) => { const up = e.who === 'him' ? -5 : 0; fist(v, 0.7); fist(v, 0.8, 0.17); horn(v, 62 + up, 0.17, 0.08, 0.18); horn(v, 66 + up, 0.17, 0.08, 0.16); horn(v, 72 + up, 0.17, 0.16, 0.18) } },
  fold: { level: 0.5, size: 'small', wet: 0.15, after: { double: 0.55 }, play: (v) => { v.hiss({ a: 0.05, d: 0.18, f: 1500, f2: 500, q: 0.8, g: 0.8 }); rattle(v, 3, 0.12, 0.45, 0.12); v.osc({ at: 0.1, a: 0.04, f: D(v, 60), f2: D(v, 55), wave: 'clarinet', d: 0.2, g: 0.2 }) } },
  gift: { level: 0.3, size: 'mid', wet: 0.3, duck: [0.35, 1], after: { winHand: 1, loseHand: 1, tie: 0.7 }, play: (v) => { cloth(v, 700, 0.6, 0.25); [74, 79, 83, 86, 91].forEach((n, i) => v.box(n + v.m.key, 0.3, 1.1, 0.18 + i * 0.085)); v.knock(1300, 0.4, 0.05, 0.16) } },
  egg: { level: 0.65, size: 'mid', vary: 0.8, wet: 0.1, play: (v) => { v.knock(880, 0.6, 0.06); v.osc({ at: 0.02, a: 0.01, f: 260, f2: 520, d: 0.12, g: 0.5, wob: [19, 60] }); for (let i = 0; i < 3; i++) v.hiss({ at: 0.09 + i * 0.035, d: 0.014, f: 3000 + i * 500, q: 2, g: 0.7 }) } },
  hop: { level: 0.6, size: 'small', vary: 1, wet: 0.1, gap: 0.12, play: (v) => { hic(v); v.osc({ at: 0.05, a: 0.01, f: 190, f2: 460, type: 'triangle', d: 0.13, g: 0.4 }); v.knock(1500, 0.5, 0.045, 0.24) } },
  melt: { level: 0.55, size: 'small', vary: 1, wet: 0.25, after: { winHand: 0.7, loseHand: 0.7, tie: 0.4 }, play: (v) => { v.osc({ a: 0.05, f: 1900, f2: 500, d: 0.4, g: 0.2, wob: [9, 40] }); for (let i = 0; i < 4; i++) { const f = some(v, 800, 1300); v.osc({ at: 0.2 + i * 0.1, f, f2: f * 1.8, d: 0.05, g: 0.4 }) } } },
  // ---------- the end of a table ----------
  win: {
    level: 0.5, size: 'big', wet: 0.3, duck: [0.03, 3.4], after: { winHand: 1.1, match: 0.9, right: 1.2, sorry: 1.2 }, play: (v) => { // two bars of oom-pah and a bow, in the major at last
      const b = 0.27; [43, 0, 0, 38, 0, 0, 43].forEach((n, i) => { const at = i * b * (i % 3 === 1 ? 1.03 : 1); if (n) { horn(v, n, at, 0.1, 0.24); v.thump(66, 0.6, 0.15, at) } else for (const c of i < 3 ? [59, 62, 67] : [60, 62, 66]) squeeze(v, c, at, 0.04, 0.1) });
      [[79, 0], [78, 0.5], [79, 1], [83, 2], [81, 3], [79, 3.5], [78, 4], [74, 5], [79, 6]].forEach(([n, at]) => v.osc({ at: at * b, a: 0.015, hold: at === 6 ? 0.5 : 0.07, f: D(v, n), wave: 'clarinet', d: 0.13, g: 0.22, wob: [5, 5] }))
      for (const c of [59, 62, 67, 71]) squeeze(v, c, 6 * b, 0.5, 0.09); v.hiss({ at: 6 * b, d: 1.1, f: 5600, q: 0.5, g: 0.35 }); strum(v, [55, 62, 67, 71, 74], 6 * b, 0.02, 0.3, 1.1)
    },
  },
  lose: { level: 0.7, size: 'big', wet: 0.3, duck: [0.03, 3], after: { loseHand: 1.1, match: 0.8, caught: 1.35, wrong: 1.2, fold: 0.9 }, play: (v) => { // an accordion with a hole in it
    [[70, 0], [69, 0.32], [68, 0.64]].forEach(([n, at]) => { squeeze(v, n, at, 0.13, 0.15); squeeze(v, n - 8, at, 0.13, 0.1) }); squeeze(v, 67, 0.98, 0.3, 0.17, -9); squeeze(v, 58, 0.98, 0.3, 0.13, -11); v.hiss({ at: 1.05, a: 0.3, d: 0.9, f: 1100, f2: 320, q: 0.8, g: 0.5 }); v.thump(75, 0.8, 0.2, 2.1)
  } },
}

export type UiKind = 'over' | 'press' | 'back' | 'work-paint' | 'work-lead' | 'work-file' | 'part' | 'stairs' | 'prize'
export const UI: Record<UiKind, Patch> = {
  over: { level: 0.2, size: 'tiny', gap: 0.04, vary: 0.4, play: (v) => { tick(v, 900, 0.5) } },
  press: { level: 0.42, size: 'small', vary: 0.3, wet: 0.06, play: (v) => { v.thump(170, 0.7, 0.06); tick(v, 620, 0.6); tick(v, 930, 0.35, 0.05) } },
  back: { level: 0.4, size: 'small', vary: 0.3, wet: 0.06, play: (v) => { tick(v, 700, 0.5); tick(v, 460, 0.6, 0.06) } },
  'work-paint': { level: 0.5, size: 'small', vary: 1, play: (v) => { for (let i = 0; i < 3; i++) v.hiss({ at: i * 0.17, a: 0.05, d: 0.09, f: i % 2 ? 1500 : 1900, f2: 2500, q: 1.6, g: 0.8 }); v.osc({ at: 0.55, f: 900, f2: 1500, d: 0.05, g: 0.3 }) } },
  'work-lead': { level: 0.41, size: 'mid', vary: 0.6, wet: 0.12, play: (v) => { v.hiss({ a: 0.06, d: 0.35, f: 3600, f2: 1200, q: 0.8, g: 0.4 }); v.osc({ at: 0.08, a: 0.05, f: 160, f2: 90, d: 0.25, g: 0.4 }); v.thump(88, 1, 0.16, 0.42); v.knock(255, 0.7, 0.12, 0.42) } }, // it hisses, and then it is heavy
  'work-file': { level: 0.55, size: 'small', vary: 1, play: (v) => { for (let i = 0; i < 4; i++) v.hiss({ at: i * 0.15, a: 0.035, d: 0.07, f: i % 2 ? 2500 : 3300, q: 2.6, g: 0.9, am: 95 }); tick(v, 1300, 0.5, 0.64) } },
  part: { level: 0.29, size: 'mid', wet: 0.3, duck: [0.5, 0.7], play: (v) => { v.knock(1250, 0.6, 0.06); [67, 70, 73, 76, 79].forEach((n, i) => v.box(n + 12 + v.m.key, 0.28, 0.9, 0.06 + i * 0.07)) } }, // a stairway of minor thirds: something odd
  stairs: { level: 0.51, size: 'mid', wet: 0.5, play: (v) => { for (let i = 0; i < 5; i++) { v.thump(105 - i * 7, 0.8, 0.12, i * 0.27); v.hiss({ at: i * 0.27, d: 0.05, f: 700, q: 1, g: 0.5 }); if (i % 2) v.hiss({ at: i * 0.27 + 0.04, a: 0.04, d: 0.08, f: 330 + i * 20, q: 14, g: 1.5 }) } } },
  prize: { level: 0.6, size: 'big', wet: 0.35, duck: [0.2, 1.8], play: (v) => { [67, 71, 74, 79].forEach((n, i) => { horn(v, n, i * 0.11, i === 3 ? 0.4 : 0.05, 0.17); v.box(n + 12 + v.m.key, 0.22, 1.2, i * 0.11) }); for (const n of [62, 71]) horn(v, n, 0.33, 0.4, 0.11); v.hiss({ at: 0.33, d: 0.9, f: 6000, q: 0.5, g: 0.3 }) } },
}
