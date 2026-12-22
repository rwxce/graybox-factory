// The desk and the instruments. Works the same on a live context and on an OfflineAudioContext, so what is measured is what plays.
export type Mixer = {
  ctx: BaseAudioContext; rng: () => number; key: number // key: semitones the whole game has sunk today, so rewards stay in tune with the music
  music: GainNode; amb: GainNode; fx: GainNode; top: GainNode; ui: GainNode // where sounds go in. top: what must be heard over the rest
  musicBus: GainNode; ambBus: GainNode; fxBus: GainNode; sum: AudioNode; end: AudioNode // where they can be measured
  open: GainNode; stone: GainNode; hall: GainNode // reverb sends: outdoors and indoors for effects, one for music
  noise: AudioBuffer; string: AudioBuffer; low: AudioBuffer
  levels(music: number, fx: number, muted: boolean, at?: number): void
  place(stone: boolean, at?: number): void
  duck(what: 'music' | 'fx', at: number, depth: number, hold: number, back?: number): void
  talk(on: boolean): void
}
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
export const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647 }

const STRING = 62, LOW = 38 // fixed: the notes the two plucked strings are made at (D4, D2)
// A plucked string (Karplus-Strong), worked out once and played at other speeds for other notes.
function pluckBuffer(ctx: BaseAudioContext, rng: () => number, midi: number, seconds: number, damp: number) {
  const n = Math.round(ctx.sampleRate / hz(midi)), b = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate), d = b.getChannelData(0)
  for (let i = 0; i < n; i++) { const k = i / n; d[i] = (k < 0.2 ? k * 5 : (1 - k) * 1.25) * 2 - 1 + (rng() - 0.5) * 0.35 } // a string pulled a fifth of the way along, and a little nail
  for (let i = n; i < d.length; i++) d[i] = (d[i - n] * 0.5 + d[i - n + 1] * 0.5) * damp
  let peak = 0; for (const x of d) peak = Math.max(peak, Math.abs(x))
  const tail = d.length * 0.2
  for (let i = 0; i < d.length; i++) d[i] *= Math.min(1, (d.length - i) / tail) / peak
  return b
}
function room(ctx: BaseAudioContext, rng: () => number, seconds: number, bright: number) {
  const n = Math.round(ctx.sampleRate * seconds), b = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let low = 0
    for (let i = 0; i < n; i++) { const k = i / n; low += (rng() * 2 - 1 - low) * (bright * (1 - k) + 0.05); d[i] = low * (1 - k) ** 3 * Math.min(1, i / 200) }
  }
  const c = ctx.createConvolver(); c.buffer = b; return c
}

const MUSIC = 0.42, FX = 0.7, AMB = 0.15, TRIM = 1.08 // fixed: the mix, set by measuring renders. TRIM takes back what the compressor adds by itself
const LIMIT = 0.88 // fixed: the ceiling, just under -1 dBFS
// Straight up to 0.6, then bends, and never passes the ceiling.
function ceiling(ctx: BaseAudioContext) {
  const s = ctx.createWaveShaper(), n = 4097, c = new Float32Array(n), knee = 0.6
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < knee ? a : knee + (LIMIT - knee) * Math.tanh((a - knee) / (LIMIT - knee))) }
  s.curve = c; return s
}

export function createMixer(ctx: BaseAudioContext, seed = 1 + Math.floor(Math.random() * 1e9), out: AudioNode = ctx.destination): Mixer {
  const rng = seeded(seed), gain = (v: number, to?: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g }
  const shaper = ceiling(ctx); shaper.connect(out)
  const mute = gain(1, shaper), trim = gain(TRIM, mute), comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.16; comp.connect(trim)
  const sum = gain(1, comp)
  const musicBus = gain(0, sum), ambBus = gain(0, sum), fxBus = gain(0, sum)
  const talk = gain(1, musicBus), music = gain(1, talk), amb = gain(1, ambBus), fx = gain(1, fxBus), top = gain(1, fxBus), ui = gain(1, fxBus)
  const outdoors = room(ctx, rng, 0.8, 0.35), indoors = room(ctx, rng, 2.1, 0.5), chamber = room(ctx, rng, 2.6, 0.3)
  outdoors.connect(gain(0.7, fxBus)); indoors.connect(gain(0.9, fxBus)); chamber.connect(gain(0.9, music))
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = rng() * 2 - 1
  const ducks = { music: { until: 0, depth: 1 }, fx: { until: 0, depth: 1 } }
  const m: Mixer = {
    ctx, rng, key: 0, music, amb, fx, top, ui, musicBus, ambBus, fxBus, sum: trim, end: shaper,
    open: gain(1, outdoors), stone: gain(0, indoors), hall: gain(1, chamber), noise, string: pluckBuffer(ctx, rng, STRING, 3, 0.9975), low: pluckBuffer(ctx, rng, LOW, 3, 0.998),
    levels(mu, fxv, muted, at = ctx.currentTime) { // the sliders are squared: the ear hears that as even
      musicBus.gain.setTargetAtTime(MUSIC * mu * mu, at, 0.03); ambBus.gain.setTargetAtTime(AMB * fxv * fxv, at, 0.03)
      fxBus.gain.setTargetAtTime(FX * fxv * fxv, at, 0.03); mute.gain.setTargetAtTime(muted ? 0 : 1, at, 0.02)
    },
    place(stone, at = ctx.currentTime) { m.open.gain.setTargetAtTime(stone ? 0 : 1, at, 0.3); m.stone.gain.setTargetAtTime(stone ? 1 : 0, at, 0.3) },
    duck(what, at, depth, hold, back = 0.3) {
      const k = ducks[what]; if (at < k.until && depth > k.depth) return // something bigger already holds it down
      k.until = at + hold; k.depth = depth
      for (const g of what === 'music' ? [music, amb] : [fx]) { g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime(depth, at, 0.015); g.gain.setTargetAtTime(1, at + hold, back) }
    },
    talk(on) { talk.gain.setTargetAtTime(on ? 0.5 : 1, ctx.currentTime, 0.25) },
  }
  return m
}

type Env = { at?: number; a?: number; hold?: number; d: number; g: number }
export type Tone = Env & { f: number; f2?: number; type?: OscillatorType; lp?: number; lp2?: number; wob?: [number, number]; fm?: [number, number]; am?: number; det?: number } // wob: [per second, Hz]; fm: [ratio, depth in Hz]; am: tremble per second
export type Hiss = Env & { f: number; f2?: number; q?: number; kind?: BiquadFilterType; am?: number }

// One sound: everything it is made of goes to `out`; p shifts its pitch.
export class Voice {
  m: Mixer; out: AudioNode; t: number; p: number; end = 0
  constructor(m: Mixer, out: AudioNode, t: number, p = 1) { this.m = m; this.out = out; this.t = t; this.p = p }
  private shape(e: Env, src: AudioScheduledSourceNode, from: AudioNode, am = 0) {
    const { ctx } = this.m, t = this.t + (e.at ?? 0), a = e.a ?? 0.003, h = e.hold ?? 0, g = ctx.createGain(), stop = t + a + h + e.d
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(e.g, t + a); if (h) g.gain.setValueAtTime(e.g, t + a + h)
    g.gain.exponentialRampToValueAtTime(e.g * 0.001, stop); g.gain.linearRampToValueAtTime(0, stop + 0.01)
    let last: AudioNode = g
    if (am) { const k = ctx.createGain(), l = ctx.createOscillator(), depth = ctx.createGain(); k.gain.value = 0.55; depth.gain.value = 0.45; l.frequency.value = am; l.connect(depth).connect(k.gain); l.start(t); l.stop(stop + 0.02); g.connect(k); last = k }
    from.connect(g); last.connect(this.out)
    src.onended = () => { last.disconnect(); src.disconnect() }
    this.end = Math.max(this.end, stop)
    return { t, stop: stop + 0.02 }
  }
  osc(o: Tone) {
    const { ctx } = this.m, src = ctx.createOscillator(), f = o.f * this.p; let from: AudioNode = src
    src.type = o.type ?? 'sine'; if (o.det) src.detune.value = o.det
    if (o.lp) { const l = ctx.createBiquadFilter(); l.frequency.setValueAtTime(o.lp, this.t + (o.at ?? 0)); if (o.lp2) l.frequency.exponentialRampToValueAtTime(o.lp2, this.t + (o.at ?? 0) + (o.a ?? 0) + (o.hold ?? 0) + o.d); src.connect(l); from = l }
    const { t, stop } = this.shape(o, src, from, o.am)
    src.frequency.setValueAtTime(f, t); if (o.f2) src.frequency.exponentialRampToValueAtTime(o.f2 * this.p, t + (o.a ?? 0) + (o.hold ?? 0) + o.d)
    for (const w of [o.wob, o.fm && [o.fm[0] * f, o.fm[1]]]) if (w) { const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = w[0]; g.gain.value = w[1]; l.connect(g).connect(src.frequency); l.start(t); l.stop(stop) }
    src.start(t); src.stop(stop); return this
  }
  hiss(o: Hiss) {
    const { ctx, noise, rng } = this.m, src = ctx.createBufferSource(), b = ctx.createBiquadFilter()
    src.buffer = noise; src.loop = true; b.type = o.kind ?? 'bandpass'; b.Q.value = o.q ?? 1; src.connect(b)
    const { t, stop } = this.shape(o, src, b, o.am), top = ctx.sampleRate * 0.45
    b.frequency.setValueAtTime(Math.min(top, o.f * this.p), t); if (o.f2) b.frequency.exponentialRampToValueAtTime(Math.min(top, o.f2 * this.p), t + (o.a ?? 0) + (o.hold ?? 0) + o.d)
    src.start(t, rng() * 2.5); src.stop(stop); return this
  }
  pluck(midi: number, o: Env, low = false) {
    const { ctx, m } = { ctx: this.m.ctx, m: this.m }, src = ctx.createBufferSource()
    src.buffer = low ? m.low : m.string; src.playbackRate.value = 2 ** ((midi - (low ? LOW : STRING)) / 12) * this.p
    const { t, stop } = this.shape(o, src, src); src.start(t); src.stop(stop); return this
  }
  // Struck bronze: partials that do not agree, the low ones ringing longest.
  bell(f: number, g: number, d: number, at = 0) {
    const low = f < 120 // small speakers cannot say the bottom of a great bell: its upper partials carry it
    for (const [k, v, l] of [[0.5, low ? 0 : 0.5, 1], [1, 0.8, 0.8], [1.19, 0.4, 0.6], [1.5, 0.25, 0.5], [2, low ? 0.8 : 0.5, low ? 0.9 : 0.4], [2.74, low ? 0.5 : 0.25, low ? 0.5 : 0.22], [4.1, low ? 0.35 : 0.12, low ? 0.35 : 0.1]]) if (v) this.osc({ at, f: f * k, g: g * v, d: d * l, a: 0.002 })
    return this
  }
  // Voices of the dead: two sawtooths through the shape of a mouth. mouth: the two resonances.
  sing(f: number, g: number, o: { at?: number; a?: number; hold?: number; d: number; f2?: number; mouth: [number, number]; am?: number; wob?: [number, number]; fm?: [number, number] }) {
    const { ctx } = this.m, to = this.out, into = ctx.createGain()
    for (const [i, k] of o.mouth.entries()) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = k * this.p; b.Q.value = 3; into.connect(b); const l = ctx.createGain(); l.gain.value = i ? 0.7 : 1.4; b.connect(l).connect(to) }
    this.out = into
    this.osc({ ...o, f, type: 'sawtooth', g }); this.osc({ ...o, f: f * 1.007, f2: o.f2 && o.f2 * 0.993, type: 'sawtooth', g: g * 0.8 })
    this.out = to; return this
  }
}
