// The score: one tune in D minor for the whole game. A deck plays one arrangement of it bar by bar; decks change on bar lines and fade over each other.
import { Voice, hz, type Mixer } from './synth.ts'

export type Mode = 'title' | 'calm' | 'walk' | 'battle' | 'boss' | 'won' | 'lost'
export type Mood = { mode: Mode; day: number; rage: boolean; dusk: boolean } // rage: the great monster is in its second half
type Note = [step: number, midi: number, length: number] // sixteenths

// Sixteen bars. The first eight are the tune: it climbs from A, falls back, and on the second try gets one step higher.
const TUNE: Note[][] = [
  [[0, 69, 4], [4, 74, 6], [10, 76, 2], [12, 77, 4]], [[0, 77, 6], [6, 76, 2], [8, 74, 4], [12, 70, 4]], [[0, 67, 4], [4, 70, 6], [10, 72, 2], [12, 74, 4]], [[0, 73, 6], [6, 74, 2], [8, 76, 8]],
  [[0, 69, 4], [4, 74, 6], [10, 76, 2], [12, 77, 4]], [[0, 81, 6], [6, 79, 2], [8, 77, 4], [12, 76, 4]], [[0, 77, 6], [6, 74, 2], [8, 76, 4], [12, 73, 4]], [[0, 74, 14]],
  // the answer, built on the four notes churches sang for the dead (F E F D)
  [[0, 77, 4], [4, 76, 4], [8, 77, 4], [12, 74, 4]], [[0, 76, 4], [4, 72, 4], [8, 67, 8]], [[0, 74, 6], [6, 72, 2], [8, 70, 8]], [[0, 69, 8], [8, 73, 8]],
  [[0, 70, 4], [4, 74, 4], [8, 79, 6], [14, 77, 2]], [[0, 77, 6], [6, 76, 2], [8, 74, 8]], [[0, 74, 4], [4, 72, 4], [8, 70, 4], [12, 67, 4]], [[0, 69, 8], [8, 73, 8]],
]
const UNDER: [number, number][] = [[65, 62], [62, 65], [62, 67], [64, 69], [65, 69], [72, 69], [69, 67], [65, 62], [69, 65], [67, 64], [65, 62], [64, 61], [62, 70], [69, 65], [65, 62], [64, 67]] // the counter melody, in halves
const Dm = [38, 53, 57, 62], Bb = [34, 53, 58, 62], Gm = [31, 55, 58, 62], A = [33, 52, 57, 61], F = [41, 53, 57, 60], C = [36, 52, 55, 60], DmA = [33, 53, 57, 62] // bass first
const CHORDS: [number[], number[]][] = [[Dm, Dm], [Bb, Bb], [Gm, Gm], [A, A], [Dm, Dm], [F, F], [DmA, A], [Dm, Dm], [Dm, Dm], [C, C], [Bb, Bb], [A, A], [Gm, Gm], [Dm, Dm], [Bb, Gm], [A, A]]
const TEMPO: Record<Mode, number> = { title: 72, calm: 72, walk: 84, battle: 126, boss: 138, won: 76, lost: 60 }
const LEVEL: Record<Mode, number> = { title: 1, calm: 0.9, walk: 1, battle: 0.95, boss: 0.95, won: 1, lost: 1 } // fixed: set by measuring renders
const FADE = 1.3 // fixed: seconds the old arrangement takes to leave
const SINK = [0, 0, 0, -1, -1, -2, -2, -3] // semitones, by day: the whole game goes down as the week does
export const sink = (day: number) => SINK[Math.min(7, Math.max(1, day))]
const major = (n: number) => { const k = (n - 62 + 120) % 12; return k === 3 || k === 8 || k === 10 ? n + 1 : n } // the same tune, forgiven

export class Deck {
  m: Mixer; mood: Mood; out: GainNode; dark: BiquadFilterNode; mouth: GainNode; next: number; step = 0; stop = Infinity; key = 0
  constructor(m: Mixer, mood: Mood, at: number, fadeIn: number) {
    const c = m.ctx
    this.m = m; this.mood = mood; this.next = at
    this.out = c.createGain(); this.out.gain.value = 0; this.out.gain.setValueAtTime(fadeIn ? 0 : LEVEL[mood.mode], at); if (fadeIn) this.out.gain.linearRampToValueAtTime(LEVEL[mood.mode], at + fadeIn)
    this.dark = c.createBiquadFilter(); this.dark.frequency.value = 5000; this.dark.Q.value = 0.3; this.dark.connect(this.out)
    this.out.connect(m.music); const send = c.createGain(); send.gain.value = 0.3; this.out.connect(send).connect(m.hall)
    this.mouth = c.createGain() // what the choir sings through: an "o" that never opens
    for (const [f, q, g] of [[430, 2.2, 1.5], [820, 3, 0.9], [2500, 4, 0.18]]) { const b = c.createBiquadFilter(), l = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; l.gain.value = g; this.mouth.connect(b).connect(l).connect(this.dark) }
  }
  get beat() { return 60 / TEMPO[this.mood.mode] }
  leave(at: number, over = FADE) { this.stop = at + over; this.out.gain.cancelScheduledValues(at); this.out.gain.setValueAtTime(LEVEL[this.mood.mode], at); this.out.gain.linearRampToValueAtTime(0, at + over) }
  dispose() { this.out.disconnect(); this.dark.disconnect(); this.mouth.disconnect() }

  // Plays the sixteenth at this.next and moves on.
  tick() {
    const { mood, step } = this, s16 = this.beat / 4, bar = Math.floor(step / 16) % 16, s = step % 16, t = this.next
    if (!s) { this.key = sink(mood.day); this.dark.frequency.setTargetAtTime(mood.mode === 'walk' ? (mood.dusk ? 1500 : 5200 - mood.day * 380) : 6000, t, 0.4) } // the arrangement only changes here, on the bar
    const v = new Voice(this.m, this.dark, t), len = (n: number) => n * s16
    const n = (midi: number) => (mood.mode === 'won' ? major(midi) : midi) + this.key
    const chord = CHORDS[bar][s < 8 ? 0 : 1].map(n), turn = s === 0 || (s === 8 && CHORDS[bar][0] !== CHORDS[bar][1]), span = CHORDS[bar][0] === CHORDS[bar][1] ? 16 : 8
    const tune = TUNE[bar].filter((x) => x[0] === s)
    // ---------- the players ----------
    const string = (midi: number, g: number, d = 2, at = 0) => v.pluck(n(midi), { at, d, g })
    const drone = (g: number) => { if (s) return; const f = hz(n(38)); v.osc({ f, type: 'sawtooth', lp: 150, a: 0.8, hold: len(16) - 0.6, d: 1.4, g }); v.osc({ f: f * 1.004, type: 'sawtooth', lp: 130, a: 0.9, hold: len(16) - 0.7, d: 1.4, g: g * 0.8 }); v.osc({ f: f * 1.5, a: 1, hold: len(16) - 0.8, d: 1.4, g: g * 0.25 }) }
    const choir = (g: number, up = 0) => { if (!turn) return; v.out = this.mouth; for (const c of chord.slice(1)) for (const det of [-9, 8]) v.osc({ f: hz(c + up), type: 'sawtooth', det, a: 0.45, hold: Math.max(0, len(span) - 0.45), d: 0.8, g, wob: [4.6 + det * 0.05, 1.3] }); v.out = this.dark }
    const cello = (midi: number, l: number, g: number, lp = 1100) => { for (const det of [-5, 5]) v.osc({ f: hz(n(midi)), type: 'sawtooth', det, lp, a: 0.09, hold: Math.max(0, len(l) - 0.12), d: 0.3, g, wob: [5.2, hz(midi) * 0.004] }) }
    const horn = (midi: number, l: number, g: number) => { for (const det of [-6, 6]) v.osc({ f: hz(n(midi)), type: 'sawtooth', det, lp: 1900, lp2: 600, a: 0.03, hold: Math.max(0, len(l) - 0.1), d: 0.2, g }) }
    const chop = (midi: number, g: number) => { for (const det of [-7, 7]) v.osc({ f: hz(midi), type: 'sawtooth', det, lp: 1700, lp2: 500, a: 0.006, d: 0.16, g }) }
    const drum = (f: number, g: number, d = 0.35) => { v.osc({ f: f * 1.9, f2: f * 0.75, a: 0.002, d, g }); v.hiss({ d: 0.05, f: 420, q: 0.8, g: g * 0.5 }) }
    const box = (midi: number, g: number) => { v.osc({ f: hz(n(midi)), d: 1.6, g }); v.osc({ f: hz(n(midi)) * 3.01, d: 0.4, g: g * 0.18 }) }

    // ---------- the arrangements ----------
    const d = mood.day, second = bar >= 8
    if (mood.mode === 'walk') { // one more player each day
      drone(0.16 + d * 0.01)
      for (const [, midi, l] of tune) { const m = midi - (second && d < 5 ? 12 : 0); string(m, 0.42, 1.2 + len(l)); box(m, 0.07) }
      if (d >= 2 && s % 4 === 2) string(chord[1 + ((s >> 2) % 3)] - this.key, 0.2, 1)
      if (d >= 3 && (s === 0 || (s === 10 && bar % 2 === 1))) drum(49, s ? 0.3 : 0.48, 0.5)
      if (d >= 4) choir(0.05)
      if (d >= 5 && s % 8 === 0) cello(UNDER[bar][s >> 3], 8, 0.055)
      if (d >= 6 && s % 4 === 0) chop(chord[0] + 12, 0.1)
      if (d >= 7) { if (s === 0 && bar % 4 === 0) v.bell(hz(n(50)), 0.13, 4.5); if (s % 2 === 0) v.osc({ f: hz(n(s % 4 ? 81 : 82)), type: 'triangle', a: 0.02, d: 0.2, g: 0.02 }) } // a bell, and two notes that never settle
    } else if (mood.mode === 'calm') {
      drone(0.13); if (s === 0) v.pluck(chord[0], { d: 3, g: 0.3 }, true)
      for (const [, midi] of tune) box(midi, 0.17)
      if (d >= 4) choir(0.03)
    } else if (mood.mode === 'title') {
      drone(0.15); choir(second ? 0.05 : 0.035)
      for (const [, midi, l] of tune) { string(midi, 0.4, 1.4 + len(l)); box(midi, 0.07); if (second) string(midi - 12, 0.2, 1.4 + len(l)) }
      if (s % 4 === 2) string(chord[1 + ((s >> 2) % 3)] - this.key, 0.17, 1.2)
      if (s % 8 === 0) cello(UNDER[bar][s >> 3], 8, second ? 0.055 : 0.035)
      if (s === 0 && bar % 8 === 0) v.bell(hz(n(50)), 0.14, 5)
    } else if (mood.mode === 'battle') {
      if (s % 2 === 0) v.pluck(chord[0] + (s % 8 === 6 ? 12 : 0), { d: 0.35, g: s % 4 ? 0.42 : 0.6 }, true)
      if (s % 4 === 0 || s === 14) drum(s % 8 === 4 ? 78 : 52, s === 14 ? 0.35 : 0.58, 0.28)
      if (s % 4 === 2 || (d >= 3 && s % 8 === 7)) for (const c of chord.slice(1)) chop(c, 0.06)
      if (d >= 2 && s % 2 === 0) v.hiss({ d: 0.035, f: 6500, kind: 'highpass', g: s % 4 ? 0.035 : 0.06 })
      for (const [, midi, l] of tune) { horn(midi - 12, l, 0.1); if (d >= 4) string(midi, 0.22, 0.5 + len(l)) }
      if (d >= 5) choir(0.035); if (d >= 6 && s % 8 === 0) cello(UNDER[bar][s >> 3], 8, 0.04, 1500)
    } else if (mood.mode === 'boss') {
      const low = [0, 0, 12, 0, 1, 0, 12, 0, 0, 0, 12, 0, 6, 5, 3, 1][s] // the half steps are what gnaws
      v.osc({ f: hz(chord[0] + low), type: 'sawtooth', lp: 800, lp2: 180, a: 0.004, d: 0.17, g: s % 4 ? 0.2 : 0.34 })
      if ([0, 3, 6, 8, 11, 14].includes(s)) drum([0, 8].includes(s) ? 44 : 70, s % 8 ? 0.42 : 0.72, 0.32)
      choir(0.05); if (s === 0 && bar % 4 === 0) v.bell(hz(n(38)), 0.22, 3)
      for (const [, midi, l] of TUNE[(bar + 8) % 16].filter((x) => x[0] === s)) { horn(midi - 24, l, 0.09); horn(midi - 12, l, 0.12); if (mood.rage) cello(midi, l, 0.05, 2600) } // the answer comes first here
      if (mood.rage) { // second half: everything doubles
        v.osc({ f: hz(chord[1 + (s % 3)] + (s % 6 < 3 ? 12 : 24)), type: 'square', lp: 2400, d: 0.1, g: 0.035 })
        if (s % 2 === 0) v.hiss({ d: 0.04, f: 5500, kind: 'highpass', g: s % 4 ? 0.06 : 0.1 }); if (s % 8 === 4) { v.hiss({ d: 0.18, f: 1500, q: 0.6, g: 0.3 }); drum(95, 0.4, 0.2) }
        choir(0.03, 12)
      }
    } else if (mood.mode === 'won') {
      drone(0.12); choir(0.06); for (const [, midi, l] of tune) { string(midi, 0.4, 1.5 + len(l)); box(midi + 12, 0.05) }
      if (s % 4 === 2) string(chord[1 + ((s >> 2) % 3)] - this.key, 0.2, 1.3); if (s % 8 === 0) cello(UNDER[bar][s >> 3], 8, 0.05)
    } else {
      drone(0.2); if (s === 0 && bar % 2 === 0) v.bell(hz(n(38)), 0.22, 5)
      for (const [, midi, l] of tune) string(midi - 12, 0.4, 1.6 + len(l))
    }
    this.step++; this.next += s16
  }
}

// Looks a little ahead and hands notes to the audio clock, so a slow frame never bends the beat.
const AHEAD = 0.3 // fixed: longer than any hitch, shorter than the ear's patience
export class Score {
  m: Mixer; decks: Deck[] = []; silent = 0
  constructor(m: Mixer) { this.m = m }
  update(mood: Mood) {
    const now = this.m.ctx.currentTime
    this.decks = this.decks.filter((d) => { const live = now < d.stop + 0.1; if (!live) d.dispose(); return live })
    let main = this.decks.find((d) => d.stop === Infinity)
    if (!main) { if (now < this.silent) return; main = new Deck(this.m, mood, now + 0.08, 0.8); this.decks.push(main) }
    for (const d of [...this.decks]) {
      if (d.next < now) d.next += Math.ceil((now - d.next) / (d.beat / 4)) * (d.beat / 4) // the tab slept: stay on the grid, drop what is past
      while (d.next < now + AHEAD && d.next < d.stop) {
        if (d === main && d.step % 16 === 0 && d.step) {
          if (mood.mode !== d.mood.mode) { d.leave(d.next); const fast = mood.mode === 'battle' || mood.mode === 'boss'; this.decks.push(new Deck(this.m, mood, d.next, fast ? 0 : 1)); main = undefined }
          else d.mood = mood
        }
        d.tick()
      }
    }
    this.m.key = sink(mood.day)
  }
  // Death: it all stops, and for a while nothing starts.
  halt(seconds: number) { const now = this.m.ctx.currentTime; for (const d of this.decks) if (d.stop === Infinity) d.leave(now, 0.12); this.silent = now + seconds }
}
