// Bone on leather, bone on bone, and lead. Each part of a knock is worked out once as a sum of dying tones (what a struck solid does),
// and every hit mixes two or three of them at its own speed, brightness and weight: cheap enough for a pile, never twice the same.
import type { Mixer } from './synth.ts'

type Mode = [f: number, amp: number, ms: number]
const BONE: Mode[] = [[1180, 0.7, 9], [2050, 0.8, 7.5], [3170, 0.5, 5], [4430, 0.3, 3.5], [6100, 0.16, 2.4]] // against leather: short, a little hollow
const CLACK: Mode[] = [[1420, 0.35, 10], [2480, 0.9, 13], [3890, 0.7, 9], [5350, 0.42, 6], [7600, 0.22, 3.5]] // against another die: higher, and it rings a hair longer
const BOARD: Mode[] = [[118, 0.8, 44], [187, 1, 36], [296, 0.6, 24], [455, 0.35, 14], [720, 0.16, 8]] // the table under the leather
const LEAD: Mode[] = [[148, 1, 58], [262, 0.7, 40], [417, 0.55, 26], [810, 0.3, 11]] // the 'tok' of something heavier than it looks
const KINDS = 6 // fixed: castings of each part; speed and tone do the rest

function cast(m: Mixer, modes: Mode[], seconds: number, attack: number, dust: number, dustMs: number) {
  const { ctx, rng } = m, rate = ctx.sampleRate, n = Math.round(rate * seconds), b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0), skew = 0.94 + rng() * 0.12
  for (const [f, amp, ms] of modes) {
    const w = (2 * Math.PI * f * skew * (0.97 + rng() * 0.06)) / rate, k = Math.exp(-1 / ((ms / 1000) * rate)), c = 2 * k * Math.cos(w); let a = 0, y = Math.sin(w) * k * amp * (0.7 + rng() * 0.6)
    for (let i = 1; i < n; i++) { d[i] += y; const next = c * y - k * k * a; a = y; y = next }
  }
  let low = 0, peak = 0
  for (let i = 0; i < n; i++) { low += (rng() * 2 - 1 - low) * 0.45; d[i] += low * dust * Math.exp(-i / ((dustMs / 1000) * rate)); d[i] *= Math.min(1, i / (attack * rate)) * Math.min(1, (n - 1 - i) / (0.01 * rate)); peak = Math.max(peak, Math.abs(d[i])) }
  for (let i = 0; i < n; i++) d[i] /= peak
  return b
}

export class Dice {
  m: Mixer; parts: Record<'bone' | 'clack' | 'board' | 'lead', AudioBuffer[]>; heat = 0; last = 0; turn = 0
  constructor(m: Mixer) {
    const set = (modes: Mode[], s: number, a: number, dust: number, ms: number) => Array.from({ length: KINDS }, () => cast(m, modes, s, a, dust, ms))
    this.m = m; this.parts = { bone: set(BONE, 0.08, 0.0004, 0.9, 2.5), clack: set(CLACK, 0.11, 0.0003, 0.6, 1.2), board: set(BOARD, 0.3, 0.0015, 0.5, 9), lead: set(LEAD, 0.36, 0.001, 0.35, 5) }
  }
  // force: 0 to 1. far: across the table, so quieter, duller and more of the room.
  hit(force: number, on: 'table' | 'die', heavy: boolean, far = false, x?: number, at = this.m.ctx.currentTime + 0.003) {
    const { m } = this, { ctx, rng } = m, f = Math.min(1, Math.max(0, force || 0)); if (f < 0.004) return
    const t = at + rng() * 0.007 // several come from one frame: apart by a hair they are dice, together they are one loud click
    this.heat = this.heat * Math.exp(-Math.max(0, t - this.last) / 0.11) + f; this.last = Math.max(this.last, t)
    const crowd = 1 / (1 + Math.max(0, this.heat - f) * 0.55), out = ctx.createGain(), pan = ctx.createStereoPanner(), tone = ctx.createBiquadFilter(), wet = ctx.createGain()
    // The harder, the brighter; a die tapping itself to rest is a small dry tick that still has to be heard.
    tone.frequency.value = (900 + 11000 * f ** 0.8) * (0.8 + rng() * 0.4) * (heavy ? 0.36 : 1) * (far ? 0.5 : 1); tone.Q.value = 0.4
    out.gain.value = far ? 0.55 : 1; pan.pan.value = Math.max(-0.6, Math.min(0.6, (x === undefined ? (rng() * 2 - 1) * 0.38 : (x / 3.1) * 0.5) * (far ? 0.6 : 1))); wet.gain.value = (far ? 0.34 : 0.13) * (0.6 + 0.4 * f)
    out.connect(pan); pan.connect(m.dice); pan.connect(wet).connect(m.cellar)
    const speed = 2 ** (((rng() * 2 - 1) * 2.4) / 12), size = heavy ? 0.74 : far ? 1.18 : 1, live: AudioBufferSourceNode[] = []
    const part = (kind: AudioBuffer[], g: number, rate: number, to: AudioNode, late = 0) => {
      const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = kind[(this.turn + Math.floor(rng() * (KINDS - 1))) % KINDS]; s.playbackRate.value = rate; v.gain.value = g; s.connect(v).connect(to); s.start(t + late); live.push(s)
    }
    this.turn++
    tone.connect(out)
    const skin = 0.62 * f ** 0.72 * (0.8 + rng() * 0.4) * (heavy ? 0.7 : 1), body = f ** 1.15 * crowd
    if (on === 'die') { part(this.parts.clack, skin * 1.05, speed * size, tone); if (f > 0.25) part(this.parts.bone, skin * 0.4, speed * size * 1.2, tone, 0.002 + rng() * 0.004); if (heavy) part(this.parts.lead, 0.5 * body, speed * 1.25, out) }
    else { part(this.parts.bone, skin, speed * size, tone); part(this.parts.board, (heavy ? 0.6 : 0.78) * body, (1.22 - 0.24 * f) * (0.94 + rng() * 0.12) * (heavy ? 0.86 : 1), out); if (heavy) part(this.parts.lead, 0.85 * Math.max(body, 0.3 * f), (1.06 - 0.1 * f) * (0.95 + rng() * 0.1), out, 0.0015) }
    let left = live.length; for (const s of live) s.onended = () => { s.disconnect(); if (!--left) { out.disconnect(); pan.disconnect(); wet.disconnect(); tone.disconnect() } }
  }
}
