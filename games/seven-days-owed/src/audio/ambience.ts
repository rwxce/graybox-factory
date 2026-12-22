// The place itself, quiet under everything: a wind that changes with the biome, and small sounds that belong to it.
import { Voice, type Mixer } from './synth.ts'

type Air = { f: number; q: number; g: number; gust: number; low: number; every: number; stone?: boolean; say: (v: Voice) => void } // gust: how much the wind swells; every: seconds between small sounds
const frog = (v: Voice) => { const f = 150 + v.m.rng() * 170, n = 2 + Math.floor(v.m.rng() * 4); for (let i = 0; i < n; i++) v.osc({ at: i * 0.17, a: 0.02, hold: 0.05, f, f2: f * 1.2, type: 'sawtooth', lp: 1100, am: 34, d: 0.08, g: 0.3 }) }
const drip = (v: Voice) => { const f = 900 + v.m.rng() * 900; v.osc({ f, f2: f * 1.9, d: 0.05, g: 0.35 }); v.osc({ at: 0.09, f: f * 1.3, f2: f * 2.1, d: 0.04, g: 0.12 }) }
const owl = (v: Voice) => { const f = 330 + v.m.rng() * 40; for (const [at, d] of [[0, 0.2], [0.42, 0.12], [0.6, 0.4]]) v.osc({ at, a: 0.05, f, f2: f * 0.93, d, g: 0.3 }) }
const creak = (v: Voice) => { const f = 260 + v.m.rng() * 200; for (let i = 0; i < 7; i++) v.hiss({ at: i * (0.05 + v.m.rng() * 0.02), d: 0.04, f: f + i * 22, q: 14, g: 0.9 }) }
const crow = (v: Voice) => { for (let i = 0; i < 2 + Math.floor(v.m.rng() * 2); i++) v.sing(520, 0.35, { at: i * 0.36, a: 0.02, hold: 0.08, d: 0.16, f2: 430, mouth: [1100, 1900], am: 48 }) }
const howl = (v: Voice) => { v.hiss({ a: 1.4, d: 1.8, f: 420, f2: 760, q: 7, g: 1.6 }) }
const moan = (v: Voice) => { v.sing(98, 0.3, { a: 0.7, hold: 0.4, d: 1.4, f2: 87, mouth: [360, 760] }) }
export const AIR: Record<string, Air> = {
  village: { f: 420, q: 0.8, g: 0.2, gust: 0.5, low: 0.05, every: 7, say: creak }, graveyard: { f: 340, q: 1, g: 0.22, gust: 0.6, low: 0.06, every: 8, say: crow }, marsh: { f: 260, q: 0.7, g: 0.14, gust: 0.3, low: 0.08, every: 2.2, say: frog },
  wood: { f: 700, q: 0.6, g: 0.16, gust: 0.7, low: 0.04, every: 9, say: owl }, crypt: { f: 160, q: 1.4, g: 0.2, gust: 0.2, low: 0.12, every: 1.7, stone: true, say: drip }, moor: { f: 520, q: 1.8, g: 0.34, gust: 0.95, low: 0.07, every: 6, say: howl }, court: { f: 200, q: 2, g: 0.18, gust: 0.35, low: 0.14, every: 8, stone: true, say: moan },
}
export class Ambience {
  m: Mixer; wind: GainNode; band: BiquadFilterNode; hum: GainNode; bed: GainNode; biome = ''; wait = 3; time = 0; gust = 0
  constructor(m: Mixer) {
    const c = m.ctx, src = c.createBufferSource(); this.m = m
    this.bed = c.createGain(); this.bed.gain.value = 0; this.bed.connect(m.amb)
    this.band = c.createBiquadFilter(); this.band.type = 'bandpass'; this.wind = c.createGain(); this.wind.gain.value = 0; src.buffer = m.noise; src.loop = true; src.connect(this.band).connect(this.wind).connect(this.bed); src.start()
    this.hum = c.createGain(); this.hum.gain.value = 0; this.hum.connect(this.bed); for (const f of [55, 82.7]) { const o = c.createOscillator(); o.frequency.value = f; o.connect(this.hum); o.start() }
  }
  update(biome: string, near: number, real: number) { // near: 1 out in it, less on the map and in menus
    const a = AIR[biome] ?? AIR.graveyard, now = this.m.ctx.currentTime
    if (biome !== this.biome) { this.biome = biome; this.m.place(!!a.stone); this.band.Q.setTargetAtTime(a.q, now, 0.8); this.hum.gain.setTargetAtTime(a.low, now, 0.8) }
    this.time += real; this.bed.gain.setTargetAtTime(near, now, 0.4)
    this.gust = 0.5 + 0.3 * Math.sin(this.time * 0.61) + 0.2 * Math.sin(this.time * 1.43 + 1)
    this.wind.gain.setTargetAtTime(a.g * (1 - a.gust + a.gust * this.gust * 1.5), now, 0.3); this.band.frequency.setTargetAtTime(a.f * (0.75 + 0.6 * this.gust), now, 0.3)
    if ((this.wait -= real) <= 0) { this.wait = a.every * (0.5 + this.m.rng()); this.say(a, now + 0.02) }
  }
  say(a: Air, at: number) {
    const c = this.m.ctx, pan = c.createStereoPanner(), g = c.createGain(); pan.pan.value = this.m.rng() * 1.6 - 0.8; g.gain.value = 0.16 + this.m.rng() * 0.14
    g.connect(pan).connect(this.bed); a.say(new Voice(this.m, g, at, 0.92 + this.m.rng() * 0.16))
  }
}
