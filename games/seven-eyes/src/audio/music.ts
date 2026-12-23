// The band in the chimney: gut strings, a flabiol, a small reed, a soft drum, over fire and wind. It is made up as it goes, a phrase at a time.
import { hiss, hz, knock, pluck, spread, tone, type Desk } from './kit.ts'

export type Place = 'title' | 'case' | 'thinking' | 'morning' | 'kings' | 'none'
/** "El desembre congelat", traditional. Note and length in eighths, written in C (C4 = 60); 0 is a rest. It starts on the second beat. */
export const CAROL: { a: readonly (readonly [number, number])[]; b: readonly (readonly [number, number])[] } = {
  a: [[64, 1.5], [62, 0.5], [60, 1], [67, 1], [72, 1], [69, 1], [67, 2], [64, 1], [60, 1], [65, 1], [64, 1], [62, 2], [60, 2]],
  b: [[72, 1], [72, 1], [71, 1], [71, 1], [69, 1], [69, 1], [67, 2], [72, 1], [72, 1], [71, 1], [71, 1], [69, 1], [69, 1],
    [67, 1], [64, 0.5], [65, 0.5], [67, 1], [69, 1], [67, 1], [64, 0.5], [65, 0.5], [67, 1], [69, 1], [67, 1], [64, 0.5], [65, 0.5], [67, 1], [64, 0.5], [65, 0.5], [67, 1], [64, 0.5], [65, 0.5], [67, 1], [67, 1], [69, 2], [67, 2], [64, 1], [60, 1], [65, 1], [64, 1], [62, 2], [60, 2]],
}
// My harmony, a chord per beat: root and whether it is minor.
const C = [48, 0], G = [43, 0], F = [41, 0], Am = [45, 1], Dm = [50, 1], Em = [52, 1]
const UNDER = { a: [C, C, F, C, Am, Dm, G, C], b: [C, Em, F, C, C, G, F, C, G, C, G, C, Am, C, C, F, C, Am, Dm, G, C] }
const SCALE = [0, 2, 4, 5, 7, 9, 11]
const third = (n: number) => { const o = Math.floor(n / 12) * 12, i = SCALE.indexOf(n - o); return i < 0 ? n - 3 : SCALE[(i + 5) % 7] + o - (i < 2 ? 12 : 0) }

export interface Band { place: Place; next: number; layers: number; bus: GainNode | null; bar: number; last: string; bed: { gain: GainNode; wind: BiquadFilterNode; stop: () => void } | null; pop: number; motif: number[] }
export const band = (): Band => ({ place: 'none', next: 0, layers: 4, bus: null, bar: 0, last: '', bed: null, pop: 0, motif: [] })
const BED: Record<Place, number> = { title: 1, case: 0.75, thinking: 0.55, morning: 0.6, kings: 0.8, none: 0 }

export function moveTo(d: Desk, b: Band, place: Place, at = d.ctx.currentTime) {
  if (place === b.place) return
  if (b.bus) { const old = b.bus; old.gain.setTargetAtTime(0, at, 0.25) }
  b.place = place; b.layers = 4; b.bar = 0; b.next = at + 0.35; b.motif = []; b.last = ''
  b.bus = null; if (place !== 'none') { b.bus = d.ctx.createGain(); b.bus.gain.value = LEVEL[place]; b.bus.connect(d.music) }
  if (!b.bed && place !== 'none') {
    const c = d.ctx, gain = c.createGain(), wind = c.createBiquadFilter(), low = c.createBiquadFilter(), wg = c.createGain(), lg = c.createGain(), src = c.createBufferSource(), air = c.createBufferSource(), sway = c.createOscillator(), sg = c.createGain()
    gain.gain.value = 0; gain.connect(d.bed); src.buffer = d.brown; src.loop = true; low.type = 'bandpass'; low.frequency.value = 260; low.Q.value = 0.5; lg.gain.value = 0.16; src.connect(low).connect(lg).connect(gain)
    air.buffer = d.white; air.loop = true; air.playbackRate.value = 0.7; wind.type = 'bandpass'; wind.frequency.value = 420; wind.Q.value = 5; wg.gain.value = 0.035; air.connect(wind).connect(wg).connect(gain); sway.frequency.value = 0.083; sg.gain.value = 0.018; sway.connect(sg).connect(wg.gain)
    for (const s of [src, air, sway]) s.start(at); b.bed = { gain, wind, stop: () => { for (const s of [src, air, sway]) s.stop() } }; b.pop = at
  }
  b.bed?.gain.gain.setTargetAtTime(BED[place], at, 0.5)
}
/** Writes everything up to `until`. Called often, with a little in hand. */
export function play(d: Desk, b: Band, until: number, now = d.ctx.currentTime) {
  if (b.place === 'none' || !b.bed || !b.bus) return
  if (b.pop < now) b.pop = now; if (b.next < now) b.next = now + 0.05
  while (b.pop < until) { fire(d, b.pop, b.bed.gain); if (d.rnd() < 0.12) b.bed.wind.frequency.setTargetAtTime(300 + d.rnd() * 420, b.pop, 1.4); b.pop += -Math.log(1 - d.rnd() * 0.98) * 0.24 }
  while (b.next < until) b.next += SONGS[b.place](d, b, b.next)
}
/** Dry wood: mostly dust, now and then a knot. */
function fire(d: Desk, at: number, bus: AudioNode) { const big = d.rnd() ** 7, f = 900 + d.rnd() * 1900; hiss(d, { at, f, q: 1.5, len: 0.012 + big * 0.05, gain: 0.05 + big * 0.35, attack: 0.001, bus, room: big * 0.15 }); if (big > 0.35) knock(d, { at, f: 420 + d.rnd() * 250, gain: big * 0.12, len: 0.05, bus, room: 0.1 }) }

// ---- The players
const flabiol = (d: Desk, at: number, note: number, len: number, gain: number, bus: AudioNode, grace = false) => {
  if (grace) tone(d, { at: at - 0.05, f: hz(note + 2), len: 0.055, gain: gain * 0.6, attack: 0.008, bus, room: 0.2 })
  const f = hz(note), hold = Math.max(0, len - 0.09); tone(d, { at, f: f * 0.985, to: f, bend: 0.03, len: len + 0.04, hold: hold * 0.7, gain, attack: 0.022, vib: len > 0.4 ? [5.4, 16] : undefined, bus, room: 0.35 }); tone(d, { at, f: f * 2, len, hold: hold * 0.5, gain: gain * 0.16, attack: 0.03, bus, room: 0.2 }); hiss(d, { at, f: Math.min(4200, f * 2), q: 2, len: 0.05, gain: gain * 0.5, attack: 0.008, bus, room: 0 })
}
const reed = (d: Desk, at: number, note: number, len: number, gain: number, bus: AudioNode, slow = 0.05) => { for (const [k, c] of [[0.9985, 0.6], [1.0015, 0.6]]) tone(d, { at, f: hz(note) * k, type: 'sawtooth', cut: Math.min(1500, hz(note) * 3.2), len: len + 0.12, hold: Math.max(0, len - slow - 0.05), gain: gain * c, attack: slow, vib: [4.8, 9], bus, room: 0.3 }) }
const drum = (d: Desk, at: number, gain: number, bus: AudioNode, high = false) => { tone(d, { at, f: high ? 260 : 170, to: high ? 190 : 92, bend: 0.06, len: high ? 0.09 : 0.2, gain, attack: 0.002, bus, room: 0.25 }); hiss(d, { at, f: high ? 1300 : 620, q: 0.8, len: 0.045, gain: gain * 0.5, bus }) }
const hum = (d: Desk) => (d.rnd() - 0.5) * 0.016 // nobody in a chimney plays exactly on the beat
const pick = <T,>(d: Desk, l: readonly T[]) => l[Math.floor(d.rnd() * l.length)]

type Lead = 'strings' | 'flabiol' | 'reed' | 'thirds'
/** One strain of the carol. Returns its length in seconds. `bare` gives the tune alone, for the check. */
export function strain(d: Desk, bus: AudioNode, at: number, part: 'a' | 'b', beat: number, up: number, lead: Lead, back: { bass: boolean; chop: boolean; drum: boolean; drone: boolean }, bare = false) {
  const e = beat / 2; let k = 0
  for (const [n, len] of CAROL[part]) {
    const t = at + k * e + (bare ? 0 : hum(d)), s = len * e, strong = k % 4 === 2, v = strong ? 1 : 0.8, note = n + up
    if (lead === 'strings' || lead === 'thirds') pluck(d, { at: t, note, gain: 0.42 * v, ring: bare ? 0.3 : 1.3, soft: 0.45, bus })
    if (lead === 'thirds' && len >= 1) pluck(d, { at: t + 0.012, note: third(n) + up, gain: 0.24 * v, ring: 1, bus })
    if (lead === 'flabiol') flabiol(d, t, note + 12, s * 0.92, 0.13 * v, bus, !bare && len >= 2 && d.rnd() < 0.6)
    if (lead === 'reed') { reed(d, t, note, s * 0.9, 0.12 * v, bus, 0.03); if (strong) pluck(d, { at: t, note: note + 12, gain: 0.14, ring: 0.8, bus }) }
    k += len
  }
  if (!bare) UNDER[part].forEach(([root, minor], i) => {
    const t = at + i * beat, first = i % 2 === 1, r = root + up, three = r + 12 + (minor ? 3 : 4)
    if (back.bass && (first || d.rnd() < 0.55)) pluck(d, { at: t + hum(d), note: first ? r : r + 7, gain: 0.4, ring: 1.4, soft: 0.7, bus })
    if (back.chop && i) { const l = [three, r + 19]; l.forEach((n) => pluck(d, { at: t + e + hum(d), note: n, gain: 0.13, ring: 0.45, soft: 0.6, bus })) }
    if (back.drum && i) { if (first) drum(d, t + hum(d), 0.3, bus); else drum(d, t + hum(d), 0.12, bus, true); if (d.rnd() < 0.3) drum(d, t + e, 0.07, bus, true) }
    if (back.drone && first) reed(d, t, 48 + up, beat * 2, 0.05, bus, 0.12)
  })
  return k * e
}
/** One whole verse with its own dress, then the fire alone for a while. */
function carol(d: Desk, b: Band, at: number, quarter: number, up: number, bright: boolean) {
  const bus = b.bus!, verse = b.bar++, beat = spread(d, 60 / quarter, 0.03), leads: Lead[] = verse === 0 ? ['strings'] : (['flabiol', 'thirds', 'reed', 'strings'] as const).filter((l) => l !== b.last)
  const a = pick(d, leads), b2 = pick(d, (['flabiol', 'thirds', 'strings'] as const).filter((l) => l !== a)), big = bright || d.rnd() < 0.6, full = { bass: true, chop: big, drum: bright || verse % 3 === 2, drone: a === 'flabiol' || d.rnd() < 0.3 }
  let t = at + beat; b.last = b2
  t += strain(d, bus, t, 'a', beat, up, a, verse === 0 && !bright ? { bass: false, chop: false, drum: false, drone: true } : full)
  t += strain(d, bus, t, 'a', beat, up, a === 'strings' ? 'thirds' : a, { ...full, chop: true })
  t += strain(d, bus, t, 'b', beat, up, b2, { ...full, drum: full.drum || d.rnd() < 0.5 })
  // Between verses somebody tunes, somebody forgets.
  const rest = Math.floor((bright ? 4 : 8) + d.rnd() * 6); for (let i = 1; i < rest; i++) if (d.rnd() < 0.42) pluck(d, { at: t + i * beat + hum(d), note: up + pick(d, [48, 55, 60, 64, 67]), gain: 0.2, ring: 1.6, soft: 0.6, bus })
  return t + rest * beat - at
}
const SONGS: Record<Exclude<Place, 'none'>, (d: Desk, b: Band, at: number) => number> = {
  title: (d, b, at) => carol(d, b, at, 80, 2, false),
  morning: (d, b, at) => carol(d, b, at, 104, 5, true),
  // On tiptoe, in D minor. Each excuse that falls takes a player away (layers 4 to 1).
  case: (d, b, at) => {
    const bus = b.bus!, beat = 60 / 88, n = b.bar++, L = b.layers, walk = pick(d, [[50, 53], [50, 57], [45, 52], [48, 55], [46, 53]])
    if (n % 6 === 5 || (n > 1 && d.rnd() < 0.18)) return beat * 4 // somebody holds their breath
    pluck(d, { at: at + hum(d), note: walk[0], gain: 0.42, ring: 0.5, soft: 0.75, bus }); if (d.rnd() < L * 0.22) pluck(d, { at: at + beat * 2 + hum(d), note: walk[1], gain: 0.32, ring: 0.4, soft: 0.75, bus })
    if (L > 1 && n % 2) { if (!b.motif.length || d.rnd() < 0.3) { let p = pick(d, [2, 3, 4]); b.motif = [0, 1, 2].map(() => { p = Math.max(0, Math.min(6, p + pick(d, [-2, -1, -1, 1, 1, 2]))); return p }) } const steps = [62, 64, 65, 67, 69, 70, 73]; b.motif.forEach((p, i) => pluck(d, { at: at + beat * (2.5 + i * 0.5) + hum(d), note: steps[p], gain: 0.22 - i * 0.03, ring: 0.32, soft: 0.6, bus })) }
    if (L > 2 && d.rnd() < 0.5) drum(d, at + beat * pick(d, [1, 3, 3.5]), 0.1, bus, d.rnd() < 0.5)
    if (L > 3 && n % 4 === 2) flabiol(d, at + beat * 1.5, pick(d, [74, 77, 81]), 0.14, 0.05, bus)
    return beat * 4
  },
  thinking: (d, b, at) => {
    const bus = b.bus!, beat = 60 / 63, n = b.bar++, root = [50, 50, 46, 48][Math.floor(n / 2) % 4]
    drum(d, at, 0.24, bus); drum(d, at + beat * 0.3, 0.11, bus); drum(d, at + beat * 2, 0.2, bus); drum(d, at + beat * 2.3, 0.09, bus)
    for (const i of [0, 1, 2, 3]) if (i === 0 || d.rnd() < 0.65) pluck(d, { at: at + beat * (i + 0.5) + hum(d), note: root + pick(d, [12, 12, 19, 15]), gain: 0.2, ring: 0.7, soft: 0.65, bus })
    if (n % 2 === 0) reed(d, at, root + 7, beat * 7, 0.035, bus, 1.2); return beat * 4
  },
  // Three old men who have ridden a long way. In three, over a step of camels.
  kings: (d, b, at) => {
    const bus = b.bus!, beat = 60 / 58, n = b.bar++, [root, minor] = [[50, 0], [55, 0], [47, 1], [57, 0], [50, 0], [52, 1], [55, 0], [57, 0]][n % 8], notes = [0, 7, 12, minor ? 15 : 16, 19]
    notes.forEach((k, i) => { if (i < 3 || d.rnd() < 0.7) pluck(d, { at: at + (i < 2 ? i * 0.03 : beat * (0.5 + (i - 2) * 0.75)) + hum(d), note: root + k, gain: i ? 0.2 : 0.34, ring: 1.9, soft: 0.6, bus }) })
    if (n % 2 === 0) { drum(d, at, 0.16, bus); drum(d, at + beat * 2, 0.08, bus) }
    if (n % 4 < 3) { if (n % 8 === 0) b.motif = [pick(d, [0, 1]), pick(d, [2, 1]), pick(d, [1, 2]), pick(d, [2, 0])]; const line = [root + 12 + (minor ? 3 : 4), root + 19, root + 24], m = b.motif, one = line[m[n % 4] ?? 0], two = line[m[(n + 1) % 4] ?? 1], who = n % 8 < 4 ? (t: number, k: number, s: number) => reed(d, t, k, s, 0.075, bus, 0.16) : (t: number, k: number, s: number) => flabiol(d, t, k, s, 0.07, bus); who(at, one, beat * 1.9); who(at + beat * 2, two, beat * 0.95) }
    return beat * 3
  },
}
const LEVEL: Record<Place, number> = { title: 0.66, case: 0.95, thinking: 0.9, morning: 0.64, kings: 0.75, none: 0 }
