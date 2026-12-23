// The mixing desk and the few ways of making a sound: a tone, a breath of noise, a plucked string, a bell.
// Everything takes a desk and a time, so the same code plays live and renders offline to be measured.
export interface Desk {
  ctx: BaseAudioContext; rnd: () => number
  voice: GainNode; fx: GainNode; music: GainNode; bed: GainNode; room: GainNode
  /** Music under a voice, music held down by the game, and the hole a joke needs. */
  under: GainNode; held: GainNode; hole: GainNode
  voiceVol: GainNode; fxVol: GainNode; musicVol: GainNode; white: AudioBuffer; brown: AudioBuffer
}
const LOUD = 0.62 // fixed: takes back the make-up gain browsers add to the compressor
export function levels(d: Desk, s: { music: number; sfx: number; muted: boolean }, at = d.ctx.currentTime, ease = 0.06) {
  // At the values the game starts with (0.5 and 0.8) the voices read 1 and the music sits 12 dB under them.
  const m = s.muted ? 0 : 0.78 * (s.music / 0.5) ** 1.4, f = s.muted ? 0 : (s.sfx / 0.8) ** 1.4
  for (const [g, v] of [[d.musicVol, m], [d.voiceVol, f], [d.fxVol, f]] as const) if (ease) g.gain.setTargetAtTime(v, at, ease); else g.gain.value = v
}
export function desk(ctx: BaseAudioContext, rnd: () => number = Math.random): Desk {
  const gain = (v: number, to?: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g }
  const filter = (type: BiquadFilterType, f: number, g = 0) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = g; b.Q.value = 0.6; return b }
  const sum = gain(1), low = filter('highpass', 55), shelf = filter('highshelf', 5200, -8), top = filter('lowpass', 9000), lim = ctx.createDynamicsCompressor(), after = gain(LOUD), clip = ctx.createWaveShaper()
  lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.16
  // Whatever slips past the compressor is rounded, never cut.
  const curve = new Float32Array(2049); for (let i = 0; i < curve.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.3 * Math.tanh((a - 0.6) / 0.3)) } clip.curve = curve
  sum.connect(low).connect(shelf).connect(top).connect(lim).connect(after).connect(clip).connect(ctx.destination)
  const voiceVol = gain(1, sum), fxVol = gain(1, sum), musicVol = gain(1, sum), held = gain(1, musicVol), hole = gain(1, held), under = gain(1, hole)
  // A small brick room: a handful of near walls and a short dark tail.
  const n = Math.floor(ctx.sampleRate * 0.9), imp = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let c = 0; c < 2; c++) { const x = imp.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { l += 0.32 * ((rnd() * 2 - 1) - l); x[i] = l * (1 - i / n) ** 4 } for (const ms of [11, 19, 31, 43]) x[Math.floor((ms + c * 2.3) * ctx.sampleRate / 1000)] += 0.5 }
  const conv = ctx.createConvolver(); conv.buffer = imp; const room = gain(1); room.connect(conv).connect(gain(0.5, fxVol))
  const noise = (seconds: number, brown: boolean) => { const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), x = b.getChannelData(0); let l = 0; for (let i = 0; i < x.length; i++) { const w = rnd() * 2 - 1; x[i] = brown ? (l = (l + 0.03 * w) / 1.03) * 4 : w } return b }
  return { ctx, rnd, voiceVol, fxVol, musicVol, held, hole, under, room, voice: gain(1, voiceVol), fx: gain(1, fxVol), music: gain(1, under), bed: gain(1, under), white: noise(4, false), brown: noise(7, true) }
}

export const spread = (d: Desk, v: number, by = 0.06) => v * (1 + (d.rnd() * 2 - 1) * by)
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
/** A node's way out: its bus and a little of the room. */
function out(d: Desk, g: AudioNode, bus: AudioNode, room: number) { g.connect(bus); if (room) { const r = d.ctx.createGain(); r.gain.value = room; g.connect(r).connect(d.room) } }
function shape(d: Desk, at: number, gain: number, attack: number, hold: number, len: number) {
  const g = d.ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + attack); if (hold) g.gain.setValueAtTime(gain, at + attack + hold)
  g.gain.exponentialRampToValueAtTime(gain * 0.001, at + Math.max(len, attack + hold + 0.01)); g.gain.linearRampToValueAtTime(0, at + Math.max(len, attack + hold + 0.01) + 0.01); return g
}
export interface Tone { at: number; f: number; to?: number; bend?: number; type?: OscillatorType; len: number; gain: number; attack?: number; hold?: number; vib?: [number, number]; cut?: number; bus?: AudioNode; room?: number }
export function tone(d: Desk, o: Tone) {
  const c = d.ctx, s = c.createOscillator(), g = shape(d, o.at, o.gain, o.attack ?? 0.004, o.hold ?? 0, o.len), end = o.at + o.len + 0.03
  s.type = o.type ?? 'sine'; s.frequency.setValueAtTime(o.f, o.at); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, o.at + (o.bend ?? o.len))
  if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg).connect(s.detune); l.start(o.at); l.stop(end) }
  if (o.cut) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = o.cut; s.connect(b).connect(g) } else s.connect(g)
  out(d, g, o.bus ?? d.fx, o.room ?? 0.15); s.start(o.at); s.stop(end)
}
export interface Hiss { at: number; f: number; to?: number; q?: number; kind?: BiquadFilterType; len: number; gain: number; attack?: number; hold?: number; brown?: boolean; bus?: AudioNode; room?: number }
export function hiss(d: Desk, o: Hiss) {
  const c = d.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = shape(d, o.at, o.gain, o.attack ?? 0.002, o.hold ?? 0, o.len)
  s.buffer = o.brown ? d.brown : d.white; s.loop = true; b.type = o.kind ?? 'bandpass'; b.Q.value = o.q ?? 1; b.frequency.setValueAtTime(o.f, o.at); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, o.at + o.len)
  s.connect(b).connect(g); out(d, g, o.bus ?? d.fx, o.room ?? 0.12); s.start(o.at, d.rnd() * 3); s.stop(o.at + o.len + 0.03)
}
/** A plucked gut string (Karplus-Strong), worked out once per note and kept. */
const strings = new Map<string, { buffer: AudioBuffer; f: number }>()
export function pluck(d: Desk, o: { at: number; note: number; gain: number; ring?: number; soft?: number; bus?: AudioNode; room?: number; bend?: number }) {
  const sr = d.ctx.sampleRate, f = hz(o.note), ring = o.ring ?? 1.1, soft = o.soft ?? 0.5, key = [sr, o.note, ring, soft].join(); let k = strings.get(key)
  if (!k) {
    const p = Math.max(2, Math.round(sr / f - 0.5)), n = Math.floor(sr * ring), buffer = new AudioBuffer({ length: n, sampleRate: sr, numberOfChannels: 1 }), x = buffer.getChannelData(0), keep = 10 ** (-3 / (f * ring)); let l = 0, mean = 0
    for (let i = 0; i < p; i++) { l += (1 - soft * 0.85) * ((Math.random() * 2 - 1) - l); x[i] = l; mean += l / p } let top = 0; for (let i = 0; i < p; i++) { x[i] -= mean; top = Math.max(top, Math.abs(x[i])) } for (let i = 0; i < p; i++) x[i] /= top
    // Plucked near the middle: the comb takes out the wire and leaves the gut.
    const back = Math.floor(p * 0.38), first = x.slice(0, p); for (let i = 0; i < p; i++) x[i] = (first[i] - 0.7 * first[(i - back + p) % p]) * 0.7
    for (let i = p; i < n; i++) x[i] = keep * 0.5 * (x[i - p] + x[i - p - 1 < 0 ? 0 : i - p - 1]); for (let i = 0; i < 400; i++) x[n - 1 - i] *= i / 400
    k = { buffer, f: sr / (p + 0.5) }; strings.set(key, k)
  }
  const s = d.ctx.createBufferSource(), g = d.ctx.createGain(); s.buffer = k.buffer; s.playbackRate.setValueAtTime(f / k.f, o.at); if (o.bend) s.playbackRate.exponentialRampToValueAtTime((f / k.f) * o.bend, o.at + ring)
  g.gain.value = o.gain; s.connect(g); out(d, g, o.bus ?? d.fx, o.room ?? 0.25); s.start(o.at)
}
export function bell(d: Desk, o: { at: number; f: number; len: number; gain: number; bus?: AudioNode; room?: number }) {
  for (const [r, g, l] of [[1, 1, 1], [2.02, 0.5, 0.6], [2.98, 0.28, 0.4], [4.17, 0.14, 0.22]]) if (o.f * r < 5200) tone(d, { at: o.at, f: spread(d, o.f * r, 0.002), len: o.len * l, gain: o.gain * g, attack: 0.002, bus: o.bus, room: o.room ?? 0.4 })
}
/** Small hard things knocking: a grain with a pitch and a body. */
export function knock(d: Desk, o: { at: number; f: number; gain: number; len?: number; bus?: AudioNode; room?: number }) {
  const len = o.len ?? 0.07; tone(d, { at: o.at, f: spread(d, o.f * 1.3), to: o.f, bend: 0.015, len, gain: o.gain, attack: 0.001, bus: o.bus, room: o.room }); hiss(d, { at: o.at, f: spread(d, o.f * 2.6), q: 1.6, len: len * 0.45, gain: o.gain * 0.9, bus: o.bus, room: o.room })
}
