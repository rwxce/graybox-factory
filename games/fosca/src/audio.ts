// All sound is synthesised: water, engine, sonar, a slow generative score that darkens with depth.
let ctx: AudioContext | null = null
let master: GainNode, wet: GainNode, waterFilter: BiquadFilterNode, waterGain: GainNode, drone: GainNode, engine: OscillatorNode, engineGain: GainNode, engineFilter: BiquadFilterNode
let muted = false, nextNote = 0, nextCreak = 20, nextBeat = 0
try { muted = localStorage.getItem('fosca:mute') === '1' } catch {}

const SCALES = [
  [261.6, 293.7, 329.6, 392.0, 440.0, 523.3], // reef: bright pentatonic
  [220.0, 261.6, 293.7, 329.6, 392.0, 440.0], // twilight
  [174.6, 207.7, 233.1, 261.6, 311.1, 349.2], // midnight: minor, lower
  [130.8, 155.6, 174.6, 196.0, 233.1, 261.6], // abyss
]

function noise(seconds: number, colour: 'white' | 'brown') {
  const buffer = ctx!.createBuffer(2, ctx!.sampleRate * seconds, ctx!.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = buffer.getChannelData(c)
    let last = 0
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1
      d[i] = colour === 'white' ? w : (last = (last + 0.02 * w) / 1.02) * 3.5
    }
  }
  return buffer
}

export function startAudio() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return }
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = muted ? 0 : 0.9
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -14; limiter.ratio.value = 6
  master.connect(limiter).connect(ctx.destination)
  // a long, dark reverb: decaying noise as the impulse
  const convolver = ctx.createConvolver(), impulse = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate)
  for (let c = 0; c < 2; c++) { const d = impulse.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6) }
  convolver.buffer = impulse
  wet = ctx.createGain(); wet.gain.value = 0.55
  wet.connect(convolver).connect(master)

  const water = ctx.createBufferSource()
  water.buffer = noise(6, 'brown'); water.loop = true
  waterFilter = ctx.createBiquadFilter(); waterFilter.type = 'lowpass'; waterFilter.frequency.value = 700
  waterGain = ctx.createGain(); waterGain.gain.value = 0.5
  water.connect(waterFilter).connect(waterGain).connect(master)
  water.start()

  drone = ctx.createGain(); drone.gain.value = 0
  for (const [f, detune] of [[55, 0], [55.4, 0], [82.4, 4], [110, -6]]) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = detune
    const g = ctx.createGain(); g.gain.value = f > 100 ? 0.12 : 0.3
    o.connect(g).connect(drone); o.start()
  }
  drone.connect(master); drone.connect(wet)

  engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 44
  engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 180; engineFilter.Q.value = 3
  engineGain = ctx.createGain(); engineGain.gain.value = 0
  engine.connect(engineFilter).connect(engineGain).connect(master); engine.start()

}

export const isMuted = () => muted
export function setMuted(m: boolean) {
  muted = m
  try { localStorage.setItem('fosca:mute', m ? '1' : '0') } catch {}
  if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05)
}
export function pauseAudio(paused: boolean) { if (ctx) void (paused ? ctx.suspend() : ctx.resume()) }

type Tone = { f: number; to?: number; type?: OscillatorType; at?: number; len: number; gain: number; attack?: number; reverb?: number; vibrato?: number }
function tone({ f, to, type = 'sine', at = 0, len, gain, attack = 0.01, reverb = 0.3, vibrato = 0 }: Tone) {
  if (!ctx) return
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, t)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len)
  if (vibrato) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 4.6; lg.gain.value = vibrato; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + len + 0.1) }
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g)
  g.connect(master)
  if (reverb) { const r = ctx.createGain(); r.gain.value = reverb; g.connect(r).connect(wet) }
  o.start(t); o.stop(t + len + 0.05)
}
function thump(gain: number, cutoff: number, len: number, at = 0) {
  if (!ctx) return
  const t = ctx.currentTime + at, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  src.buffer = noise(len, 'white')
  f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t); f.frequency.exponentialRampToValueAtTime(60, t + len)
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  src.connect(f).connect(g).connect(master)
  src.start(t)
}

export const sfx = {
  pearl(combo: number) {
    const scale = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5, 1568, 1760]
    const f = scale[Math.min(combo, scale.length - 1)]
    tone({ f, len: 0.5, gain: 0.16, type: 'triangle', reverb: 0.5 })
    tone({ f: f * 2, len: 0.3, gain: 0.05, reverb: 0.5 })
  },
  capsule() { [659.3, 784, 987.8, 1318.5].forEach((f, i) => tone({ f, at: i * 0.09, len: 0.9, gain: 0.14, type: 'triangle', reverb: 0.7 })) },
  ping() { tone({ f: 1480, to: 1320, len: 1.6, gain: 0.2, reverb: 1 }); tone({ f: 1480, to: 1320, at: 0.55, len: 1.2, gain: 0.05, reverb: 1 }) },
  echo() { tone({ f: 1975, len: 0.25, gain: 0.07, reverb: 0.9 }) },
  scanTick(progress: number) { tone({ f: 700 + progress * 700, len: 0.07, gain: 0.05, type: 'square', reverb: 0.1 }) },
  scanned() { [784, 987.8, 1174.7, 1568].forEach((f, i) => tone({ f, at: i * 0.07, len: 0.6, gain: 0.11, reverb: 0.6 })) },
  hit(force: number) { thump(Math.min(0.9, 0.25 + force * 0.05), 500 + force * 60, 0.45); tone({ f: 90, to: 45, len: 0.4, gain: 0.3, reverb: 0.2 }) },
  sting() { tone({ f: 1900, to: 240, len: 0.35, gain: 0.14, type: 'sawtooth' }); thump(0.3, 3000, 0.2) },
  bite() { thump(0.9, 900, 0.7); tone({ f: 140, to: 38, len: 0.9, gain: 0.5, type: 'sawtooth', reverb: 0.5 }) },
  growl() { tone({ f: 62, to: 44, len: 1.8, gain: 0.3, type: 'sawtooth', reverb: 0.8, vibrato: 7 }) },
  flare() { thump(0.4, 5000, 0.5); tone({ f: 300, to: 1400, len: 0.5, gain: 0.08 }) },
  lamp(on: boolean) { tone({ f: on ? 880 : 520, len: 0.08, gain: 0.07, type: 'square', reverb: 0.1 }) },
  warn() { tone({ f: 440, len: 0.14, gain: 0.12, type: 'square', reverb: 0.1 }); tone({ f: 440, at: 0.2, len: 0.14, gain: 0.12, type: 'square', reverb: 0.1 }) },
  deny() { tone({ f: 196, len: 0.18, gain: 0.12, type: 'square', reverb: 0.1 }); tone({ f: 155.6, at: 0.14, len: 0.26, gain: 0.12, type: 'square', reverb: 0.1 }) },
  ring(i: number) { tone({ f: 523.3 * Math.pow(2, (i % 8) / 6), len: 1.1, gain: 0.18, type: 'triangle', reverb: 1 }) },
  beacon() {
    thump(0.6, 400, 1.6)
    ;[130.8, 196, 261.6, 329.6, 392, 493.9, 587.3].forEach((f, i) => tone({ f, at: i * 0.16, len: 5 - i * 0.3, gain: 0.13, attack: 0.5, type: i < 3 ? 'triangle' : 'sine', reverb: 1 }))
  },
  // the leviathan: long falling and rising calls
  song(deep = false) {
    const k = deep ? 0.5 : 1
    tone({ f: 190 * k, to: 96 * k, len: 4.2, gain: 0.34, attack: 0.8, reverb: 1.4, vibrato: 3 })
    tone({ f: 96 * k, to: 148 * k, at: 3.6, len: 3.6, gain: 0.28, attack: 0.6, reverb: 1.4, vibrato: 4 })
    tone({ f: 380 * k, to: 250 * k, at: 6.6, len: 3, gain: 0.12, attack: 0.5, reverb: 1.6, vibrato: 5 })
    tone({ f: 48, to: 40, len: 8, gain: 0.3, attack: 2, reverb: 0.5 })
  },
  surface() { thump(0.7, 6000, 2.4); [261.6, 329.6, 392, 523.3, 659.3, 784, 1046.5].forEach((f, i) => tone({ f, at: 0.3 + i * 0.22, len: 6, gain: 0.12, attack: 0.6, type: 'triangle', reverb: 1 })) },
}

// Called every frame: tracks depth, thrust and danger; plays the score.
export function updateAudio(depth01: number, zone: number, thrust: number, boost: boolean, danger: number, time: number) {
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime
  waterFilter.frequency.setTargetAtTime(900 - 650 * depth01, t, 0.5)
  waterGain.gain.setTargetAtTime(0.5 - 0.2 * depth01, t, 0.5)
  drone.gain.setTargetAtTime(0.04 + 0.2 * depth01, t, 1)
  engineGain.gain.setTargetAtTime(0.02 + Math.abs(thrust) * (boost ? 0.1 : 0.06), t, 0.12)
  engine.frequency.setTargetAtTime(40 + Math.abs(thrust) * (boost ? 44 : 22), t, 0.2)
  engineFilter.frequency.setTargetAtTime(140 + Math.abs(thrust) * (boost ? 520 : 240), t, 0.2)
  if (time > nextNote) {
    const scale = SCALES[zone], f = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.3 ? 0.5 : 1)
    tone({ f, len: 7, gain: 0.05, attack: 2.2, reverb: 1.2, type: 'sine' })
    if (Math.random() < 0.55) tone({ f: f * 1.5, at: 1.4, len: 6, gain: 0.03, attack: 2, reverb: 1.2, type: 'triangle' })
    nextNote = time + 3.5 + Math.random() * 4.5
  }
  if (depth01 > 0.3 && time > nextCreak) {
    tone({ f: 70 + Math.random() * 50, to: 48, len: 1.6, gain: 0.1 * depth01, type: 'sawtooth', reverb: 0.9, vibrato: 9 })
    nextCreak = time + 14 + Math.random() * 22
  }
  // heartbeat when hunted
  if (danger > 0.05 && time > nextBeat) {
    tone({ f: 58, to: 40, len: 0.22, gain: 0.5 * danger, reverb: 0.1 }); tone({ f: 54, to: 38, at: 0.17, len: 0.2, gain: 0.35 * danger, reverb: 0.1 })
    nextBeat = time + 0.95 - danger * 0.45
  }
}
