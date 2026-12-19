// Every sound is synthesised here with Web Audio: a sneaky pizzicato loop that swells while a chain runs,
// and comic yelps, crashes and clanks. No files, no voices.
import type { Ev, Sim } from './sim.ts'
import { tune } from './tuning.ts'

let ac: AudioContext | null = null
let master: GainNode, music: GainNode, sfx: GainNode, pad: GainNode, padFilter: BiquadFilterNode
let noiseBuf: AudioBuffer
let muted = false
try { muted = localStorage.getItem('spook-heist:muted') === '1' } catch {}

const BPM = 104 // fixed: the loop is written at this tempo
const SIXTEENTH = 60 / BPM / 4 // fixed: from the tempo
let nextStep = 0, stepIndex = 0, intensity = 0, alarm = 0

// D minor, sneaking: bass on eighths, a pizzicato tune, all as semitones from D3.
const BASS = [0, null, 7, null, 0, null, 3, null, 5, null, 3, null, 2, null, -1, null, 0, null, 7, null, 0, null, 3, null, 5, null, 8, null, 7, null, 6, null] // fixed: the bass line
const TUNE = [12, null, null, 15, null, null, 14, null, 12, null, null, null, 10, null, 9, null, 12, null, null, 15, null, null, 17, null, 15, null, 14, null, 12, null, null, null] // fixed: the tune
const HIGH = [24, 22, 24, 27, 26, 24, 22, 21] // fixed: the counter-melody when a chain runs
const hz = (semi: number) => 146.83 * Math.pow(2, semi / 12)

function ensure() {
  if (ac) return ac
  const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!C) return null
  ac = new C()
  master = ac.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ac.destination)
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(master)
  music = ac.createGain(); music.connect(comp)
  sfx = ac.createGain(); sfx.connect(comp)
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
  const d = noiseBuf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  // a string pad, held all the time, opened up by a running chain
  padFilter = ac.createBiquadFilter(); padFilter.type = 'lowpass'; padFilter.frequency.value = 300
  pad = ac.createGain(); pad.gain.value = 0
  padFilter.connect(pad); pad.connect(music)
  for (const semi of [0, 3, 7, 12]) {
    for (const det of [-7, 7]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(semi - 12); o.detune.value = det
      const g = ac.createGain(); g.gain.value = 0.05
      const lfo = ac.createOscillator(); lfo.frequency.value = 5.5 + Math.random(); const lg = ac.createGain(); lg.gain.value = 0.025
      lfo.connect(lg); lg.connect(g.gain); lfo.start()
      o.connect(g); g.connect(padFilter); o.start()
    }
  }
  nextStep = ac.currentTime + 0.1
  return ac
}

function env(g: GainNode, t: number, a: number, peak: number, d: number) {
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + a)
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d)
}

function pluck(freq: number, t: number, vol: number, dest: AudioNode, decay = 0.22, bright = 2400) {
  const a = ac!
  const o = a.createOscillator(); o.type = 'triangle'; o.frequency.value = freq
  const o2 = a.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = freq * 1.002
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(bright, t); f.frequency.exponentialRampToValueAtTime(300, t + decay)
  const g = a.createGain(); env(g, t, 0.003, vol, decay)
  const g2 = a.createGain(); g2.gain.value = 0.35
  o.connect(g); o2.connect(g2); g2.connect(g); g.connect(f); f.connect(dest)
  o.start(t); o2.start(t); o.stop(t + decay + 0.05); o2.stop(t + decay + 0.05)
}

function noise(t: number, dur: number, vol: number, type: BiquadFilterType, freq: number, endFreq = freq, q = 1, dest: AudioNode = sfx) {
  const a = ac!
  const s = a.createBufferSource(); s.buffer = noiseBuf; s.loop = true
  const f = a.createBiquadFilter(); f.type = type; f.Q.value = q
  f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur)
  const g = a.createGain(); env(g, t, 0.005, vol, dur)
  s.connect(f); f.connect(g); g.connect(dest)
  s.start(t, Math.random()); s.stop(t + dur + 0.05)
}

function tone(type: OscillatorType, t: number, f0: number, f1: number, dur: number, vol: number, dest: AudioNode = sfx, attack = 0.01) {
  const a = ac!
  const o = a.createOscillator(); o.type = type
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
  const g = a.createGain(); env(g, t, attack, vol, dur)
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + attack + 0.05)
  return o
}

// A cartoon yelp: a voice-like squeal that leaps up, wobbles and falls. Pitch varies by guard.
function yelp(pitch: number, big = false) {
  const a = ac!, t = a.currentTime
  const o = a.createOscillator(); o.type = 'sawtooth'
  const base = 260 * pitch
  o.frequency.setValueAtTime(base, t)
  o.frequency.exponentialRampToValueAtTime(base * (big ? 3.2 : 2.6), t + 0.09)
  o.frequency.setValueAtTime(base * (big ? 3.2 : 2.6), t + 0.09)
  o.frequency.exponentialRampToValueAtTime(base * 1.4, t + (big ? 0.7 : 0.4))
  const vib = a.createOscillator(); vib.frequency.value = 11; const vg = a.createGain(); vg.gain.value = base * 0.12
  vib.connect(vg); vg.connect(o.frequency)
  const f1 = a.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 900 * pitch; f1.Q.value = 3
  const f2 = a.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 2300 * pitch; f2.Q.value = 4
  const g = a.createGain(); env(g, t, 0.02, big ? 0.9 : 0.6, big ? 0.75 : 0.45)
  o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(sfx)
  o.start(t); vib.start(t); o.stop(t + 1); vib.stop(t + 1)
}

const PITCH: Record<string, number> = { normal: 1, brave: 0.75, headphones: 1.2, torch: 0.9, dog: 1 }

function trapSound(kind: string) {
  const t = ac!.currentTime
  switch (kind) {
    case 'painting': case 'canvas': case 'banner':
      noise(t, 0.12, 0.5, 'bandpass', 1800, 900, 1); noise(t + 0.18, 0.5, 0.8, 'lowpass', 2500, 200, 0.7); tone('sine', t + 0.18, 120, 50, 0.3, 0.8); break
    case 'armour': case 'shields':
      for (const [i, f] of [[0, 523], [1, 1270], [2, 2113], [3, 3340]]) tone('square', t + i * 0.01, f, f * 0.98, 0.5 - i * 0.08, 0.12)
      for (let k = 1; k < 4; k++) for (const f of [700, 1830]) tone('square', t + k * 0.13, f * (1 + k * 0.03), f, 0.18, 0.07)
      break
    case 'toy': case 'balloon':
      for (let k = 0; k < 10; k++) noise(t + k * 0.05, 0.02, 0.35, 'highpass', 3000)
      ;[0, 4, 7, 12, 7, 4].forEach((s, k) => tone('sine', t + 0.5 + k * 0.12, hz(s + 24), hz(s + 24), 0.25, 0.25))
      break
    case 'bulb':
      noise(t, 0.04, 0.9, 'highpass', 2000); tone('square', t, 2400, 120, 0.25, 0.15)
      for (let k = 0; k < 6; k++) noise(t + 0.08 + k * 0.07 * Math.random(), 0.03, 0.4, 'bandpass', 4000)
      break
    case 'footprints':
      noise(t, 0.18, 0.5, 'lowpass', 700, 200, 6); noise(t + 0.25, 0.18, 0.45, 'lowpass', 600, 180, 6); break
    case 'jars': case 'cubes':
      ;[620, 480, 390, 300].forEach((f, k) => { tone('sine', t + k * 0.11, f, f * 0.8, 0.18, 0.5); noise(t + k * 0.11, 0.05, 0.3, 'bandpass', f * 2) })
      noise(t + 0.5, 0.4, 0.6, 'bandpass', 2600, 800, 0.8)
      break
    case 'mummy': case 'mobile': case 'owl':
      noise(t, 0.7, 0.5, 'bandpass', 300, 2500, 3); tone('sine', t, 180, 90, 0.9, 0.25); break
    case 'sarcophagus': case 'bear': case 'plinth':
      tone('sawtooth', t, 70, 55, 0.6, 0.35); noise(t, 0.5, 0.4, 'bandpass', 400, 200, 5); tone('sine', t + 0.1, 900, 400, 0.4, 0.15); break
    case 'whale':
      tone('sine', t, 60, 40, 1.2, 0.8); tone('triangle', t + 0.1, 330, 250, 0.9, 0.2); break
    case 'tv':
      noise(t, 0.9, 0.5, 'highpass', 900); tone('square', t, 60, 60, 0.9, 0.08); break
    case 'dino':
      tone('sine', t, 55, 30, 1.6, 1); noise(t, 1.4, 0.7, 'lowpass', 900, 80, 1)
      for (let k = 0; k < 24; k++) { const f = 900 + Math.random() * 1800; tone('triangle', t + 0.2 + k * 0.045, f, f * 0.7, 0.08, 0.18) }
      break
  }
}

export const sound = {
  get muted() { return muted },
  unlock() { const a = ensure(); if (a && a.state === 'suspended') a.resume() },
  toggle() {
    muted = !muted
    try { localStorage.setItem('spook-heist:muted', muted ? '1' : '0') } catch {}
    if (ac) master.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.05)
  },
  click() { if (ac) pluck(hz(19), ac.currentTime, 0.3, sfx, 0.12) },
  won() {
    if (!ac) return
    const t = ac.currentTime
    ;[0, 4, 7, 12, 16, 19, 24].forEach((s, i) => pluck(hz(s + 12), t + i * 0.07, 0.5, sfx, 0.4, 3500))
  },
  event(e: Ev, sim: Sim) {
    if (!ac || ac.state !== 'running') return
    const t = ac.currentTime
    const guard = (id?: string) => sim.guards.find((g) => g.id === id)
    switch (e.type) {
      case 'fire': trapSound(sim.traps.find((q) => q.id === e.id)?.kind ?? ''); break
      case 'scare': { const g = guard(e.id); if (g) setTimeout(() => yelp(PITCH[g.type] * (1 + (e.n ?? 1) * 0.06)), 60) } break
      case 'flee': { const g = guard(e.id); if (g) { yelp(PITCH[g.type] * 1.2, true); noise(t + 0.2, 0.7, 0.35, 'bandpass', 500, 1500, 2); tone('sine', t + 0.9, 1800, 300, 0.35, 0.25) } } break
      case 'call': noise(t, 0.25, 0.4, 'bandpass', 1500, 1500, 6); tone('square', t + 0.05, 900, 1400, 0.12, 0.06); tone('square', t + 0.25, 1400, 900, 0.12, 0.06); break
      case 'dog-toy': tone('sawtooth', t, 500, 700, 0.08, 0.2); tone('sawtooth', t + 0.15, 520, 760, 0.08, 0.2); break
      case 'seen': {
        const g = guard(e.id)
        if (g?.type === 'dog') { for (const k of [0, 0.22]) { noise(t + k, 0.1, 0.8, 'bandpass', 900, 600, 2); tone('sawtooth', t + k, 420, 260, 0.1, 0.25) } }
        else { tone('square', t, 220, 220, 0.25, 0.2); tone('square', t + 0.26, 330, 330, 0.5, 0.2) }
        noise(t + 0.1, 1.2, 0.15, 'lowpass', 120, 120, 1)
        alarm = 1.5
        break
      }
      case 'armed': pluck(hz(14), t, 0.35, sfx, 0.18); pluck(hz(19), t + 0.07, 0.3, sfx, 0.18); break
      case 'prep': noise(t, 0.12, 0.12, 'bandpass', 1200, 2000, 3); break
      case 'lamp-off': tone('sine', t, 1200, 400, 0.08, 0.2); break
      case 'keys': for (let k = 0; k < 5; k++) tone('sine', t + k * 0.05, 2600 + k * 300, 2500, 0.15, 0.12); break
      case 'piece': [0, 7, 12, 19, 24].forEach((s, i) => tone('sine', t + i * 0.08, hz(s + 24), hz(s + 24), 0.4, 0.2)); break
      case 'empty': tone('triangle', t, 200, 150, 0.1, 0.15); break
      case 'leave': noise(t, 0.15, 0.2, 'bandpass', 600, 300, 2); break
    }
  },
  update(dt: number, sim: Sim, active: boolean) {
    if (!ac || ac.state !== 'running') return
    music.gain.setTargetAtTime(active ? tune.music * 0.55 : tune.music * 0.3, ac.currentTime, 0.3)
    sfx.gain.setTargetAtTime(tune.sfx, ac.currentTime, 0.1)
    alarm = Math.max(0, alarm - dt)
    const alertNow = sim.guards.some((g) => g.state === 'alert' || g.state === 'investigate' || g.state === 'called')
    const want = sim.chain.length > 0 ? Math.min(1, 0.45 + sim.chain.length * 0.12) : alertNow ? 0.2 : 0
    intensity += (want - intensity) * Math.min(1, dt * (want > intensity ? 6 : 0.8))
    pad.gain.setTargetAtTime(intensity * 0.5, ac.currentTime, 0.15)
    padFilter.frequency.setTargetAtTime(300 + intensity * 2600, ac.currentTime, 0.15)
    // schedule the loop a little ahead
    while (nextStep < ac.currentTime + 0.15) {
      const t = nextStep, i = stepIndex % 32
      const quiet = alarm > 0 ? 0.15 : 1
      const b = BASS[i]
      if (b !== null) pluck(hz(b - 12), t, 0.55 * quiet, music, 0.25, 900)
      const m = TUNE[i]
      if (m !== null && (stepIndex % 64 >= 32 || intensity > 0.3)) pluck(hz(m), t, 0.32 * quiet, music, 0.2, 3000)
      if (intensity > 0.4 && i % 2 === 1) noise(t, 0.04, 0.12 * intensity * quiet, 'highpass', 7000, 7000, 1, music)
      if (intensity > 0.5 && i % 4 === 0) pluck(hz(HIGH[(i / 4) % 8]), t, 0.22 * intensity * quiet, music, 0.15, 4000)
      if (i % 8 === 4) noise(t, 0.03, 0.06 * quiet, 'bandpass', 2500, 2500, 2, music)
      nextStep += SIXTEENTH * (intensity > 0.5 ? 0.85 : 1)
      stepIndex++
    }
  },
}

document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume() })
