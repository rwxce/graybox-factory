// The cellar itself, quiet under everything: a hum in the stone, a lamp that flutters, water somewhere.
import { Voice, type Mixer } from './synth.ts'

const drip = (v: Voice) => { const f = 850 + v.m.rng() * 800; v.osc({ f, f2: f * 1.9, d: 0.05, g: 0.35 }); v.osc({ at: 0.09, f: f * 1.3, f2: f * 2.1, d: 0.04, g: 0.12 }) }
const creak = (v: Voice) => { const f = 210 + v.m.rng() * 160; for (let i = 0; i < 6; i++) v.hiss({ at: i * (0.06 + v.m.rng() * 0.02), d: 0.05, f: f + i * 18, q: 14, g: 0.7 }) }
const spit = (v: Voice) => { for (let i = 0; i < 3; i++) v.hiss({ at: v.m.rng() * 0.2, d: 0.012, f: 2600 + v.m.rng() * 2500, q: 3, g: 0.5 }) } // the wick
export type Place = 'title' | 'duel' | 'bench' | 'end' | 'none'
const EVERY: Record<Place, number> = { title: 3.6, duel: 4.2, bench: 2.6, end: 5, none: 1e9 }, NEAR: Record<Place, number> = { title: 0.9, duel: 0.8, bench: 1, end: 0.6, none: 0 }
export class Ambience {
  m: Mixer; bed: GainNode; flame: GainNode; tones: OscillatorNode[]; place: Place = 'none'; depth = 0; next = 0; nod = 0
  constructor(m: Mixer) {
    const c = m.ctx, src = c.createBufferSource(), band = c.createBiquadFilter(), hum = c.createGain(); this.m = m
    this.bed = c.createGain(); this.bed.gain.value = 0; this.bed.connect(m.amb); hum.gain.value = 0.16; hum.connect(this.bed)
    this.tones = [55, 110.4, 164.6].map((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = [1, 0.45, 0.14][i]; o.connect(g).connect(hum); o.start(); return o })
    band.type = 'bandpass'; band.frequency.value = 420; band.Q.value = 0.6; this.flame = c.createGain(); this.flame.gain.value = 0.05; src.buffer = m.noise; src.loop = true; src.connect(band).connect(this.flame).connect(this.bed); src.start()
  }
  set(place: Place, table = 0, at = this.m.ctx.currentTime) {
    this.place = place; this.depth = place === 'duel' ? table : 0; this.bed.gain.setTargetAtTime(NEAR[place], at, 0.5)
    this.tones.forEach((o, i) => o.frequency.setTargetAtTime([55, 110.4, 164.6][i] * 2 ** (-this.depth / 12), at, 1)); this.next = at + 1.5
  }
  // Called often; plans what falls before `until`.
  update(until: number) {
    if (this.place === 'none') return
    const { rng } = this.m, now = this.m.ctx.currentTime; if (this.nod < now) this.nod = now
    while (this.nod < until) { this.flame.gain.setTargetAtTime(0.05 + rng() ** 3 * 0.2, this.nod, 0.05); this.nod += 0.08 + rng() * 0.3 }
    if (this.next < now) this.next = now + 0.05
    while (this.next < until) {
      const c = this.m.ctx, pan = c.createStereoPanner(), g = c.createGain(), what = rng(), v = new Voice(this.m, g, this.next, (0.9 + rng() * 0.2) * 2 ** (-this.depth / 24)); pan.pan.value = rng() * 1.6 - 0.8; g.gain.value = 0.3 + rng() * 0.3
      g.connect(pan).connect(this.bed); if (this.place === 'bench' || what > 0.72) spit(v); else if (what > 0.12) drip(v); else creak(v)
      this.next += EVERY[this.place] * (0.4 + rng() * 1.2) * (1 - this.depth * 0.06)
    }
  }
}
