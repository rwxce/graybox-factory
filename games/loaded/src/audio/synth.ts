// The desk and the instruments, grown from SEVEN DAYS OWED. Works the same on a live context and on an OfflineAudioContext, so what is measured is what plays.
export type Mixer = {
  ctx: BaseAudioContext; rng: () => number; key: number // key: semitones the cellar has sunk, so the stings stay in tune with the waltz
  music: GainNode; amb: GainNode; fx: GainNode; top: GainNode; dice: GainNode // where sounds go in. top: never ducked
  musicBus: GainNode; ambBus: GainNode; fxBus: GainNode; sum: AudioNode; end: AudioNode // where they can be measured
  cellar: GainNode; hall: GainNode // reverb sends: one for effects, one for music, so each follows its own slider
  noise: AudioBuffer; string: AudioBuffer; low: AudioBuffer; waves: Record<Wave, PeriodicWave>
  levels(music: number, fx: number, muted: boolean, at?: number): void
  duck(at: number, depth: number, hold: number, back?: number): void
}
export type Wave = 'clarinet' | 'reed' | 'brass'
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
export const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647 }

const STRING = 62, LOW = 38 // fixed: the notes the two plucked strings are made at (D4, D2)
// A plucked string (Karplus-Strong), worked out once and played at other speeds for other notes.
function pluckBuffer(ctx: BaseAudioContext, rng: () => number, midi: number, seconds: number, damp: number) {
  const n = Math.round(ctx.sampleRate / hz(midi)), b = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate), d = b.getChannelData(0)
  for (let i = 0; i < n; i++) { const k = i / n; d[i] = (k < 0.2 ? k * 5 : (1 - k) * 1.25) * 2 - 1 + (rng() - 0.5) * 0.35 }
  for (let i = n; i < d.length; i++) d[i] = (d[i - n] * 0.5 + d[i - n + 1] * 0.5) * damp
  let peak = 0; for (const x of d) peak = Math.max(peak, Math.abs(x))
  const tail = d.length * 0.2
  for (let i = 0; i < d.length; i++) d[i] *= Math.min(1, (d.length - i) / tail) / peak
  return b
}
// A low stone room: a few hard early echoes from the walls and the vault, then a short dark tail.
function room(ctx: BaseAudioContext, rng: () => number, seconds: number, bright: number, echoes: number) {
  const rate = ctx.sampleRate, n = Math.round(rate * seconds), b = ctx.createBuffer(2, n, rate)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let low = 0
    for (let i = 0; i < n; i++) { const k = i / n; low += (rng() * 2 - 1 - low) * (bright * (1 - k) + 0.05); d[i] = low * (1 - k) ** 4 * Math.min(1, i / (rate * 0.012)) }
    for (let e = 0; e < echoes; e++) { const at = Math.round(rate * (0.007 + e * 0.0063 + rng() * 0.004)), g = 0.9 * 0.74 ** e * (rng() < 0.5 ? -1 : 1); for (let i = 0; i < 24; i++) d[at + i] += g * Math.sin((Math.PI * (i + 0.5)) / 24) ** 2 * 0.25 }
  }
  const c = ctx.createConvolver(); c.buffer = b; return c
}

const MUSIC = 0.62, FX = 0.95, AMB = 0.3, TRIM = 1.05 // fixed: the mix, set by measuring renders with tools/hear.mjs
const LIMIT = 0.88 // fixed: the ceiling, just under -1 dBFS
// Straight up to 0.6, then bends, and never passes the ceiling.
function ceiling(ctx: BaseAudioContext) {
  const s = ctx.createWaveShaper(), n = 4097, c = new Float32Array(n), knee = 0.6
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < knee ? a : knee + (LIMIT - knee) * Math.tanh((a - knee) / (LIMIT - knee))) }
  s.curve = c; return s
}
const harmonics = (ctx: BaseAudioContext, amps: number[]) => ctx.createPeriodicWave(new Float32Array(amps.length + 1), new Float32Array([0, ...amps]))

export function createMixer(ctx: BaseAudioContext, seed = 1 + Math.floor(Math.random() * 1e9), out: AudioNode = ctx.destination): Mixer {
  const rng = seeded(seed), gain = (v: number, to?: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g }
  const shaper = ceiling(ctx); shaper.connect(out)
  const mute = gain(1, shaper), trim = gain(TRIM, mute), comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.14; comp.connect(trim)
  const sum = gain(1, comp), musicBus = gain(0, sum), ambBus = gain(0, sum), fxBus = gain(0, sum)
  const music = gain(1, musicBus), amb = gain(1, ambBus), fx = gain(1, fxBus), top = gain(1, fxBus)
  // The dice have a channel of their own: a slow hand on the fader keeps the first knock whole and only leans on a pile of them.
  const press = ctx.createDynamicsCompressor(); press.threshold.value = -16; press.knee.value = 10; press.ratio.value = 3; press.attack.value = 0.012; press.release.value = 0.09; press.connect(gain(0.8, fxBus))
  const rumble = ctx.createBiquadFilter(); rumble.type = 'highpass'; rumble.frequency.value = 70; rumble.connect(press) // below this a pile is only mud
  const cellar = room(ctx, rng, 1.1, 0.4, 7), chamber = room(ctx, rng, 1.8, 0.3, 4)
  cellar.connect(gain(0.8, fxBus)); chamber.connect(gain(0.8, music))
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = rng() * 2 - 1
  const held = { until: 0, depth: 1 }
  return {
    ctx, rng, key: 0, music, amb, fx, top, dice: gain(1, rumble), musicBus, ambBus, fxBus, sum: trim, end: shaper, cellar: gain(1, cellar), hall: gain(1, chamber),
    noise, string: pluckBuffer(ctx, rng, STRING, 2, 0.996), low: pluckBuffer(ctx, rng, LOW, 2, 0.997),
    waves: {
      clarinet: harmonics(ctx, [1, 0.03, 0.62, 0.05, 0.36, 0.08, 0.15, 0.08, 0.08, 0.04, 0.03]), // hollow: the even ones are nearly missing
      reed: harmonics(ctx, [0.8, 0.62, 0.7, 0.42, 0.46, 0.3, 0.2, 0.2, 0.13, 0.1, 0.07, 0.05, 0.04]), brass: harmonics(ctx, [0.7, 0.9, 0.75, 0.6, 0.42, 0.3, 0.2, 0.12, 0.08, 0.05]),
    },
    levels(mu, fxv, muted, at = ctx.currentTime) { // the sliders are squared: the ear hears that as even
      musicBus.gain.setTargetAtTime(MUSIC * mu * mu, at, 0.03); ambBus.gain.setTargetAtTime(AMB * fxv * fxv, at, 0.03)
      fxBus.gain.setTargetAtTime(FX * fxv * fxv, at, 0.03); mute.gain.setTargetAtTime(muted ? 0 : 1, at, 0.02)
    },
    duck(at, depth, hold, back = 0.35) {
      if (at < held.until && depth > held.depth) return // something bigger already holds it down
      held.until = at + hold; held.depth = depth
      for (const g of [music, amb]) { g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime(depth, at, 0.02); g.gain.setTargetAtTime(1, at + hold, back) }
    },
  }
}

type Env = { at?: number; a?: number; hold?: number; d: number; g: number }
export type Tone = Env & { f: number; f2?: number; type?: OscillatorType; wave?: Wave; lp?: number; lp2?: number; wob?: [number, number]; fm?: [number, number]; am?: number; det?: number } // wob: [per second, Hz]; fm: [ratio, depth in Hz]; am: tremble per second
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
    const { ctx, waves } = this.m, src = ctx.createOscillator(), f = o.f * this.p; let from: AudioNode = src
    if (o.wave) src.setPeriodicWave(waves[o.wave]); else src.type = o.type ?? 'sine'
    if (o.det) src.detune.value = o.det
    if (o.lp) { const l = ctx.createBiquadFilter(); l.frequency.setValueAtTime(o.lp, this.t + (o.at ?? 0)); if (o.lp2) l.frequency.exponentialRampToValueAtTime(o.lp2, this.t + (o.at ?? 0) + (o.a ?? 0.003) + (o.hold ?? 0) + o.d); src.connect(l); from = l }
    const { t, stop } = this.shape(o, src, from, o.am)
    src.frequency.setValueAtTime(f, t); if (o.f2) src.frequency.exponentialRampToValueAtTime(o.f2 * this.p, t + (o.a ?? 0.003) + (o.hold ?? 0) + o.d)
    for (const w of [o.wob, o.fm && [o.fm[0] * f, o.fm[1]]]) if (w) { const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = w[0]; g.gain.value = w[1]; l.connect(g).connect(src.frequency); l.start(t); l.stop(stop) }
    src.start(t); src.stop(stop); return this
  }
  hiss(o: Hiss) {
    const { ctx, noise, rng } = this.m, src = ctx.createBufferSource(), b = ctx.createBiquadFilter()
    src.buffer = noise; src.loop = true; b.type = o.kind ?? 'bandpass'; b.Q.value = o.q ?? 1; src.connect(b)
    const { t, stop } = this.shape(o, src, b, o.am), top = ctx.sampleRate * 0.45
    b.frequency.setValueAtTime(Math.min(top, o.f * this.p), t); if (o.f2) b.frequency.exponentialRampToValueAtTime(Math.min(top, o.f2 * this.p), t + (o.a ?? 0.003) + (o.hold ?? 0) + o.d)
    src.start(t, rng() * 2.5); src.stop(stop); return this
  }
  pluck(midi: number, o: Env, low = false) {
    const { ctx, string, low: deep } = this.m, src = ctx.createBufferSource()
    src.buffer = low ? deep : string; src.playbackRate.value = 2 ** ((midi - (low ? LOW : STRING)) / 12) * this.p
    const { t, stop } = this.shape(o, src, src); src.start(t); src.stop(stop); return this
  }
  // Something hard and small that was struck: partials that do not agree, gone at once.
  knock(f: number, g: number, d: number, at = 0) { for (const [k, v, l] of [[1, 1, 1], [2.71, 0.45, 0.5], [5.1, 0.2, 0.25]]) this.osc({ at, a: 0.001, f: f * k, g: g * v, d: d * l }); return this }
  clank(f: number, g: number, d: number, at = 0) { for (const [k, l] of [[1, 1], [2.32, 0.7], [3.71, 0.5], [5.4, 0.3]]) this.osc({ at, a: 0.001, f: f * k, type: 'triangle', g: g * l, d: d * l }); return this }
  thump(f: number, g: number, d: number, at = 0) { return this.osc({ at, a: 0.002, f: f * 2.1, f2: f * 0.8, d, g }).hiss({ at, d: 0.05, f: f * 6, kind: 'lowpass', g: g * 0.4 }) }
  box(midi: number, g: number, d = 1.3, at = 0) { return this.osc({ at, f: hz(midi), a: 0.002, d, g }).osc({ at, f: hz(midi) * 3.01, a: 0.001, d: d * 0.25, g: g * 0.22 }).osc({ at, f: hz(midi) * 6.2, a: 0.001, d: 0.05, g: g * 0.1 }) } // a comb of steel teeth
}
