// Nobody says a word: each rival mumbles through a throat of their own. One buzz through two moving resonances, syllable by syllable.
import type { RivalId } from '../sim/rivals.ts'
import type { Mixer } from './synth.ts'

type Vowel = 'a' | 'o' | 'u' | 'e' | 'i' | 'm'
const MOUTH: Record<Vowel, [number, number]> = { a: [760, 1250], o: [480, 880], u: [330, 740], e: [500, 1800], i: [310, 2250], m: [250, 950] }
type Throat = {
  f: number; rate: number; range: number; vowels: Vowel[]; g: number // pitch; syllables a second; semitones it wanders; loudness
  gate: number; size?: number; lp?: number; wob?: [number, number]; breath?: number; fall?: number; slide?: number; crack?: number // gate: how much of a syllable sounds; size: of the mouth; fall: semitones down each syllable; slide: seconds to reach the next note
}
const THROATS: Record<RivalId, Throat> = {
  pim: { f: 330, rate: 7.4, range: 4, vowels: ['i', 'e', 'a', 'i', 'u'], g: 0.38, gate: 0.6, size: 1.2, crack: 0.3, slide: 0.012 }, // his voice is breaking
  odile: { f: 236, rate: 3.6, range: 5, vowels: ['o', 'u', 'a', 'o', 'e'], g: 0.55, gate: 0.92, wob: [5.6, 13], slide: 0.09, breath: 0.12 },
  anselm: { f: 112, rate: 9.6, range: 1.6, vowels: ['e', 'o', 'u', 'm', 'a', 'i'], g: 0.79, gate: 0.72, breath: 0.6, lp: 2100, slide: 0.015 }, // he has a vow to break before anyone notices
  dolores: { f: 142, rate: 4.8, range: 3, vowels: ['a', 'o', 'a', 'a'], g: 0.85, gate: 0.66, size: 0.9, fall: 4, breath: 0.1, slide: 0.02 }, // every line is half a laugh
  quill: { f: 124, rate: 4.6, range: 2.4, vowels: ['m', 'u', 'm', 'o', 'm'], g: 0.5, gate: 0.85, lp: 620, slide: 0.05 }, // there is a die in there
  bray: { f: 128, rate: 6.2, range: 0.9, vowels: ['a', 'e', 'a', 'o'], g: 1.05, gate: 0.42, slide: 0.006, fall: 1 },
  nana: { f: 262, rate: 3.1, range: 3.4, vowels: ['o', 'a', 'u', 'e', 'o'], g: 0.56, gate: 0.88, wob: [4.8, 5], slide: 0.07, breath: 0.16, lp: 2600 },
}
/** Mumbles for about `seconds` (0.4 to 1.2) and returns the way to hush it. */
export function mumble(m: Mixer, id: RivalId, seconds: number, at = m.ctx.currentTime + 0.01) {
  const { ctx, rng } = m, h = THROATS[id], total = Math.min(1.2, Math.max(0.4, seconds || 0.7)) * (0.94 + rng() * 0.06), n = Math.max(2, Math.round(total * h.rate)), each = total / n
  const buzz = ctx.createOscillator(), air = ctx.createBufferSource(), into = ctx.createGain(), say = ctx.createGain(), hush = ctx.createGain(), pan = ctx.createStereoPanner(), wet = ctx.createGain()
  buzz.type = 'sawtooth'; air.buffer = m.noise; air.loop = true; const puff = ctx.createGain(); puff.gain.value = (h.breath ?? 0.04) * 0.8; buzz.connect(into); air.connect(puff).connect(into)
  const bands = [0, 1].map((i) => { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.Q.value = i ? 5 : 3.2; g.gain.value = i ? 0.5 : 1; into.connect(b).connect(g).connect(say); return b })
  const chest = ctx.createBiquadFilter(); chest.type = 'lowpass'; chest.frequency.value = 260; const cg = ctx.createGain(); cg.gain.value = 0.16; into.connect(chest).connect(cg).connect(say)
  const lid = ctx.createBiquadFilter(); lid.frequency.value = h.lp ?? 3600; lid.Q.value = 0.3; say.gain.value = 0
  say.connect(lid).connect(hush).connect(pan); pan.pan.value = (rng() - 0.5) * 0.16; pan.connect(m.fx); wet.gain.value = 0.2; pan.connect(wet).connect(m.cellar)
  const asks = rng() < 0.35, start = Math.floor(rng() * h.vowels.length); let t = at
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), last = i === n - 1, long = each * (last ? 1.15 : 0.85 + rng() * 0.25), tone = (rng() * 2 - 1) * h.range * 0.5 + (asks ? k * k * 3 : -k * 2) + (rng() < (h.crack ?? 0) ? 6 : 0), f = h.f * 2 ** (tone / 12)
    const v = MOUTH[h.vowels[(start + i + (rng() < 0.3 ? 1 : 0)) % h.vowels.length]], slide = h.slide ?? 0.02, on = long * h.gate, g = h.g * 0.5 * (0.75 + rng() * 0.35) * (i ? 1 : 0.85)
    if (i) buzz.frequency.setTargetAtTime(f, t, slide); else buzz.frequency.setValueAtTime(f, t)
    if (h.fall) buzz.frequency.setTargetAtTime(f * 2 ** (-h.fall / 12), t + slide * 3, on * 0.5)
    for (const [j, b] of bands.entries()) { const to = v[j] * (h.size ?? 1); if (i) b.frequency.setTargetAtTime(to, t, 0.022); else b.frequency.setValueAtTime(to, t) }
    say.gain.setTargetAtTime(g, t, 0.01); say.gain.setTargetAtTime(h.gate > 0.8 && !last ? g * 0.25 : 0, t + on, 0.016); t += long
  }
  const end = t + 0.12; if (h.wob) { const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = h.wob[0]; g.gain.value = h.wob[1]; l.connect(g).connect(buzz.frequency); l.start(at); l.stop(end) }
  buzz.start(at); buzz.stop(end); air.start(at, rng() * 2); air.stop(end); buzz.onended = () => { hush.disconnect(); pan.disconnect(); wet.disconnect(); into.disconnect() }
  return { end, hush: (now = ctx.currentTime) => { hush.gain.setTargetAtTime(0, now, 0.02) } }
}
