// The score: one limping waltz in G minor for the whole game. The second beat comes late, the third hurries after it, and every eighth bar
// forgets where it was. A deck plays one arrangement step by step; suspicion pushes the tempo, winds a clock and sours the notes.
import type { Place } from './ambience.ts'
import { Voice, hz, type Mixer, type Wave } from './synth.ts'

export type Mode = Exclude<Place, 'none'>
export type Mood = { mode: Mode; table: number; suspicion: number }
type Note = [step: number, midi: number, length: number] // eighths, six to the bar
type Chord = [bass: number, a: number, b: number, c: number]

const Gm: Chord = [43, 58, 62, 67], D7: Chord = [38, 57, 60, 66], Eb: Chord = [39, 58, 63, 67], Cm: Chord = [36, 60, 63, 67], Bb: Chord = [46, 58, 62, 65], F7: Chord = [41, 57, 60, 63], A7: Chord = [45, 57, 61, 67]
const GmF: Chord = [42, 58, 62, 66], GmN: Chord = [41, 58, 62, 67], C7: Chord = [40, 58, 60, 64]
// Four strains of eight bars.
const STRAINS: Record<string, { tune: Note[][]; chords: Chord[] }> = {
  A: { chords: [Gm, Gm, D7, D7, Eb, Cm, D7, Gm], tune: [ // someone comes down the stairs on tiptoe, and trips
    [[1, 62, 1], [2, 67, 1], [3, 66, 1], [4, 67, 1], [5, 70, 1]], [[0, 74, 3], [4, 73, 1], [5, 74, 1]], [[1, 62, 1], [2, 66, 1], [3, 65, 1], [4, 66, 1], [5, 69, 1]], [[0, 72, 3], [4, 71, 1], [5, 72, 1]],
    [[0, 70, 2], [2, 67, 1], [4, 67, 1], [5, 70, 1]], [[0, 75, 2], [2, 72, 1], [4, 72, 1], [5, 75, 1]], [[0, 74, 1], [1, 73, 1], [2, 74, 1], [3, 69, 1], [4, 66, 1], [5, 62, 1]], [[0, 67, 2], [4, 62, 1]]] },
  B: { chords: [Bb, Bb, F7, F7, Eb, Bb, A7, D7], tune: [ // the public dance, chest out
    [[0, 74, 2], [2, 77, 2], [4, 74, 2]], [[0, 70, 3], [3, 69, 1], [4, 70, 2]], [[0, 72, 2], [2, 75, 2], [4, 72, 2]], [[0, 69, 3], [3, 68, 1], [4, 69, 2]],
    [[0, 67, 1], [1, 70, 1], [2, 75, 2], [4, 79, 2]], [[0, 77, 3], [3, 74, 1], [4, 70, 2]], [[0, 73, 2], [2, 76, 1], [3, 73, 1], [4, 69, 2]], [[0, 74, 3], [4, 72, 1], [5, 69, 1]]] },
  C: { chords: [Gm, GmF, GmN, C7, Eb, Cm, D7, D7], tune: [ // the bass goes down one stair at a time
    [[0, 79, 1], [2, 74, 1], [4, 70, 1]], [[0, 78, 1], [2, 74, 1], [4, 70, 1]], [[0, 77, 1], [2, 74, 1], [4, 70, 1]], [[0, 76, 1], [2, 72, 1], [4, 70, 1]],
    [[0, 75, 1], [1, 74, 1], [2, 75, 1], [3, 79, 1], [4, 75, 2]], [[0, 72, 1], [1, 71, 1], [2, 72, 1], [3, 75, 1], [4, 72, 2]], [[0, 69, 1], [1, 70, 1], [2, 69, 1], [3, 66, 1], [4, 62, 2]], [[0, 62, 1], [2, 64, 1], [4, 66, 1]]] },
  D: { chords: [Cm, Cm, Gm, Gm, A7, A7, D7, D7], tune: [ // the confession: long notes, nobody believes them
    [[0, 75, 5]], [[0, 74, 1], [1, 72, 1], [2, 70, 1], [3, 72, 3]], [[0, 70, 5]], [[0, 69, 1], [1, 67, 1], [2, 66, 1], [3, 67, 3]],
    [[0, 73, 3], [3, 76, 3]], [[0, 79, 3], [3, 76, 1], [4, 73, 2]], [[0, 74, 4], [4, 75, 1], [5, 74, 1]], [[0, 72, 2], [2, 69, 2], [4, 66, 2]]] },
}
const FORM: Record<Mode, string> = { duel: 'AABCADBC', title: 'ABAD', bench: 'DBAC', end: 'ADAB' }
type Lead = 'clarinet' | 'reed' | 'pluck' | 'box' | 'saw' | 'organ' | 'tuba' | 'mute'
// Who carries the tune, strain by strain; three or five against a form of eight, so it takes long to come round. sour: how badly the accordion is kept. gain: set by measuring.
const TABLES: { bpm: number; sour: number; leads: Lead[]; dark: number; gain: number }[] = [
  { bpm: 124, sour: 0, leads: ['clarinet', 'pluck', 'reed', 'clarinet', 'box'], dark: 6500, gain: 1.1 }, { bpm: 116, sour: 3, leads: ['saw', 'clarinet', 'box', 'saw', 'reed'], dark: 5600, gain: 0.8 }, { bpm: 112, sour: 5, leads: ['organ', 'clarinet', 'pluck', 'organ', 'reed'], dark: 4600, gain: 1.1 },
  { bpm: 122, sour: 7, leads: ['tuba', 'reed', 'clarinet', 'tuba', 'pluck'], dark: 4800, gain: 1.35 }, { bpm: 108, sour: 10, leads: ['mute', 'pluck', 'clarinet', 'mute', 'saw'], dark: 3600, gain: 0.85 }, { bpm: 118, sour: 9, leads: ['pluck', 'mute', 'pluck', 'tuba', 'reed'], dark: 4200, gain: 1 }, { bpm: 104, sour: 14, leads: ['box', 'clarinet', 'saw', 'box', 'organ'], dark: 4000, gain: 1.2 },
]
const LEADS: Record<Exclude<Mode, 'duel'>, Lead[]> = { title: ['reed', 'clarinet', 'pluck', 'saw', 'clarinet'], bench: ['box'], end: ['clarinet', 'reed', 'saw'] }
const TEMPO: Record<Exclude<Mode, 'duel'>, number> = { title: 104, bench: 84, end: 112 }
const LEVEL: Record<Mode, number> = { title: 1, duel: 0.85, bench: 1.15, end: 1 } // fixed: set by measuring renders
const LIMP = [0, 0.54, 1.09, 1.56, 2.02, 2.52], STUMBLE = 0.34 // fixed: where the six eighths fall, in beats; how long the eighth bar hesitates
const FADE = 0.9 // fixed: seconds the old arrangement takes to leave
export const sink = (mode: Place, table: number) => (mode === 'duel' ? -Math.min(6, table) : 0) // semitones: each cellar is lower
const major = (n: number) => { const k = (n - 55 + 120) % 12; return k === 3 || k === 8 || k === 10 ? n + 1 : n } // the same tune, forgiven
const past = (x: number, from: number, to: number) => Math.min(1, Math.max(0, (x - from) / (to - from)))

export class Deck {
  m: Mixer; mood: Mood; out: GainNode; dark: BiquadFilterNode; step = 0; bar: number; beat: number; stop = Infinity
  constructor(m: Mixer, mood: Mood, at: number, fadeIn: number) {
    const c = m.ctx, l = LEVEL[mood.mode] * (mood.mode === 'duel' ? TABLES[mood.table].gain : 1); this.m = m; this.mood = mood; this.bar = at; this.beat = this.pace()
    this.out = c.createGain(); this.out.gain.setValueAtTime(0, at); this.out.gain.linearRampToValueAtTime(l, at + Math.max(0.01, fadeIn))
    this.dark = c.createBiquadFilter(); this.dark.frequency.value = mood.mode === 'duel' ? TABLES[mood.table].dark : mood.mode === 'bench' ? 4200 : 6000; this.dark.Q.value = 0.3; this.dark.connect(this.out)
    this.out.connect(m.music); const send = c.createGain(); send.gain.value = mood.mode === 'bench' ? 0.35 : 0.2; this.out.connect(send).connect(m.hall)
  }
  pace() { const { mode, table, suspicion } = this.mood; return 60 / (mode === 'duel' ? TABLES[table].bpm * (1 + 0.42 * (suspicion / 100) ** 1.3) : TEMPO[mode]) }
  get next() { return this.bar + LIMP[this.step % 6] * this.beat }
  leave(at: number, over = FADE) { this.stop = at + over; this.out.gain.cancelScheduledValues(at); this.out.gain.setTargetAtTime(0, at, over / 4) }
  dispose() { this.out.disconnect(); this.dark.disconnect() }

  // Plays the eighth at this.next and moves on.
  tick() {
    const { mood, step, beat } = this, s = step % 6, bar = Math.floor(step / 6), b = bar % 8, part = Math.floor(bar / 8), t = this.next, { mode } = mood
    const table = TABLES[mood.table], key = sink(mode, mood.table), { tune, chords } = STRAINS[FORM[mode][part % FORM[mode].length]], heat = mode === 'duel' ? mood.suspicion : 0, sour = (mode === 'duel' ? table.sour : 0) + heat * 0.22
    const v = new Voice(this.m, this.dark, t + this.m.rng() * 0.006), n = (midi: number) => (mode === 'end' ? major(midi) : midi) + key, len = (l: number) => l * beat * 0.5, chord = chords[b]
    const leads = mode === 'duel' ? table.leads : LEADS[mode], lead = leads[(part * 3) % leads.length], round = Math.floor(part / FORM[mode].length), rest = mode === 'duel' && part % 5 === 4 && b < 4 // now and then the tune sits out half a strain
    // ---------- the players ----------
    const blow = (wave: Wave, midi: number, l: number, g: number, lp = 5000, vib = 0.005) => v.osc({ f: hz(n(midi)), wave, lp, a: 0.022, hold: Math.max(0.02, len(l) * 0.82 - 0.05), d: 0.09, g, wob: l > 2 ? [5.1, hz(midi) * vib] : undefined })
    const box = (midi: number, g: number, d = 1.3) => v.box(n(midi), g, d)
    const PLAY: Record<Lead, (midi: number, l: number, g: number) => void> = {
      clarinet: (midi, l, g) => { blow('clarinet', midi, l, 0.21 * g) }, pluck: (midi, l, g) => { v.pluck(n(midi), { d: 0.35 + len(l) * 0.6, g: 0.5 * g }) }, box: (midi, _l, g) => { box(midi + 12, 0.24 * g) },
      reed: (midi, l, g) => { for (const det of [-6 - sour * 0.5, 6 + sour * 0.5]) v.osc({ f: hz(n(midi)), wave: 'reed', det, lp: 3600, a: 0.025, hold: Math.max(0.02, len(l) * 0.8 - 0.05), d: 0.09, g: 0.11 * g }) },
      saw: (midi, l, g) => { const f = hz(n(midi)); v.osc({ f: f * 0.94, f2: f, a: 0.05, d: 0.05, g: 0.05 * g }); v.osc({ f, a: 0.07, hold: len(l) * 0.8, d: 0.3, g: 0.26 * g, wob: [5.7, f * 0.013] }) }, // a carpenter's saw and a bow
      organ: (midi, l, g) => { blow('clarinet', midi - 12, l, 0.17 * g, 1500); blow('reed', midi, l, 0.07 * g, 1900) }, tuba: (midi, l, g) => { blow('brass', midi - 24, l, 0.27 * g, 1500); if (l > 1) blow('brass', midi - 12, l, 0.07 * g, 1800) },
      mute: (midi, l, g) => { blow('clarinet', midi - 12, l, 0.32 * g, 760, 0.012) },
    }
    const squeeze = (midi: number, g: number, hold: number) => { for (const det of [-5 - sour, 5 + sour]) v.osc({ f: hz(midi), wave: 'reed', det, lp: 2300, a: 0.014, hold, d: 0.08, g }) }
    const brush = (g: number) => v.hiss({ a: 0.012, d: 0.09, f: 3300, q: 0.6, g })

    // ---------- everybody together ----------
    const quiet = mode === 'bench', bass = s === 0 ? chord[0] : 0, second = round % 2 === 1 || part % 4 === 1
    if (bass) { v.pluck(n(b % 2 && chords[b - 1] === chord ? chord[0] - 5 : chord[0]), { d: quiet ? 1.1 : 0.6, g: quiet ? 0.42 : 0.72 }, true); if (!quiet) v.osc({ f: hz(n(chord[0])), a: 0.006, d: 0.22, g: 0.17 }) }
    if (s === 2 || s === 4) { // the pah-pah
      const plucked = quiet || (part % 3 === 2 && mode !== 'end'), soft = s === 4 ? 0.8 : 1
      for (const c of chord.slice(1)) if (plucked) v.pluck(n(c), { d: 0.25, g: (quiet ? 0.13 : 0.22) * soft }); else squeeze(n(c), 0.042 * soft, 0.03)
      if (heat > 45 && s === 2) squeeze(n(chord[1]) + 13, 0.05 * past(heat, 45, 90), 0.05) // one wrong finger
      if (!quiet) brush(0.075 * soft)
    }
    if (!quiet && s === 0 && b % 2 === 0) v.knock(290, 0.13, 0.05)
    if (!quiet && b === 7 && s === 5) { v.knock(520, 0.13, 0.04); v.knock(390, 0.15, 0.05, 0.09) } // it trips over the last bar

    // ---------- the tune ----------
    if (!rest) for (const [at, midi, l] of tune[b]) if (at === s) {
      PLAY[lead](midi, l, 1)
      if (second && l > 1 && mode !== 'bench') blow('clarinet', chord[1 + ((b + at) % 2)] , l, 0.07, 1800) // a second voice under the long ones
      if (heat > 50) v.osc({ f: hz(n(midi) + 1), wave: 'clarinet', a: 0.03, hold: len(l) * 0.5, d: 0.08, g: 0.075 * past(heat, 50, 100) }) // and somebody plays it a semitone off
    }
    if (mode === 'end') { if (s === 0) for (const c of chord.slice(1)) squeeze(n(c), 0.02, len(5)); if (part % 2 && s % 2 === 0) box(chord[1 + s / 2] + 24, 0.05, 0.8) }
    if (mode === 'duel' && mood.table === 1 && s === 0 && b % 4 === 3) box(chord[2] + 24, 0.07, 2) // her crystal ball
    if (mode === 'duel' && mood.table === 5 && (s === 3 || s === 5)) v.hiss({ d: 0.03, f: 2600, q: 0.8, g: 0.09 }) // the inspector marches, even to a waltz
    if (mode === 'duel' && mood.table === 6 && s === 1 && b % 2) box(chord[3] + 25, 0.045, 1.4)

    // ---------- nerves ----------
    if (heat > 18) { const g = 0.05 + 0.15 * past(heat, 18, 90); v.knock(s % 2 ? 1500 : 1960, g, 0.03); if (heat > 78) v.knock(1960, g * 0.6, 0.025, beat * 0.25) }
    if (heat > 62 && s % 3 === 0) { const g = 0.045 * past(heat, 62, 100); for (const c of [chord[1] + 24, chord[1] + 30]) v.osc({ f: hz(n(c)), type: 'triangle', a: 0.05, hold: beat, d: 0.3, g, am: 13 }) }

    // ---------- the workshop ----------
    if (quiet) { if (s === 4 && b % 2) v.clank(1180, 0.03, 0.09); if (b % 4 === 2 && s < 4) v.hiss({ a: 0.04, d: 0.08, f: s % 2 ? 2400 : 3100, q: 2.4, g: 0.05, am: 80 }); if (b === 7 && s === 4) v.knock(820, 0.1, 0.05) }
    this.step++; if (s === 5) { this.bar += beat * (3 + (b === 7 ? STUMBLE : 0)); this.beat = this.pace() }
  }
}

// Looks a little ahead and hands notes to the audio clock, so a slow frame never bends the beat.
export const AHEAD = 0.3 // fixed: longer than any hitch, shorter than the ear's patience
export class Score {
  m: Mixer; decks: Deck[] = []; mood: Mood | null = null; halted = false; silent = 0; shown = 0
  constructor(m: Mixer) { this.m = m }
  scene(mode: Place, table: number) {
    if (mode === 'none') { this.halt(0); this.mood = null; return }
    if (this.mood?.mode === mode && this.mood.table === table) return
    const now = this.m.ctx.currentTime; for (const d of this.decks) if (d.stop === Infinity) d.leave(now)
    this.mood = { mode, table, suspicion: 0 }; this.halted = false; this.silent = now + 0.35; this.shown = 0
  }
  update(suspicion: number, dt: number) {
    const now = this.m.ctx.currentTime, { mood } = this
    this.decks = this.decks.filter((d) => { const live = now < d.stop + 0.1; if (!live) d.dispose(); return live })
    if (!mood) return
    this.shown += (suspicion - this.shown) * Math.min(1, dt * 2.5); mood.suspicion = this.shown; this.m.key = sink(mood.mode, mood.table) // nerves rise, they do not jump
    if (this.halted || now < this.silent) return
    let main = this.decks.find((d) => d.stop === Infinity); if (!main) { main = new Deck(this.m, mood, now + 0.08, 0.4); this.decks.push(main) }
    if (main.next < now) main.bar += now + 0.03 - main.next // the tab slept: go on from where it was
    while (main.next < now + AHEAD) main.tick()
  }
  /** It all stops, and stays stopped until `play`. */
  halt(delay = 0) { const at = this.m.ctx.currentTime + delay; for (const d of this.decks) if (d.stop === Infinity) d.leave(at, 0.15); this.halted = true }
  play(after = 0) { if (this.halted) { this.halted = false; this.silent = this.m.ctx.currentTime + after } }
}
