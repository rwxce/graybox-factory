// All sound is synthesised: the building's hum, footsteps on marble, the heartbeat when a guard is near,
// whispering hexes, cracks, screams, the cat, and a soft sneaking score underneath.
import type { World, Ev } from './sim.ts'

class Sound {
  ctx: AudioContext | null = null; master!: GainNode; on = true; hum!: GainNode; heart = 0; step = 0; ducked = false
  music!: GainNode; beat = 0; nextBeat = 0
  start() {
    try { this.on = localStorage.getItem('nighthex.sound') !== 'off' } catch {}
    if (this.ctx) { this.ctx.resume(); return }
    const AC = window.AudioContext || (window as any).webkitAudioContext
    if (!AC) return
    const c = this.ctx = new AC()
    this.master = c.createGain(); this.master.gain.value = this.on ? 0.8 : 0; this.master.connect(c.destination)
    // the hum of a building at night: two low sines and filtered noise
    this.hum = c.createGain(); this.hum.gain.value = 0.05; this.hum.connect(this.master)
    for (const f of [50, 100.5]) { const o = c.createOscillator(); o.frequency.value = f; const g = c.createGain(); g.gain.value = f < 60 ? 0.6 : 0.2; o.connect(g).connect(this.hum); o.start() }
    this.music = c.createGain(); this.music.gain.value = 0.9; this.music.connect(this.master)
    const n = this.noise(4, true); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; const ng = c.createGain(); ng.gain.value = 0.25; n.connect(lp).connect(ng).connect(this.hum); n.start()
  }
  toggle() { this.on = !this.on; try { localStorage.setItem('nighthex.sound', this.on ? 'on' : 'off') } catch {}; if (this.master) this.master.gain.value = this.on ? 0.8 : 0 }
  duck(d: boolean) { this.ducked = d; if (this.master && this.on) this.master.gain.setTargetAtTime(d ? 0.15 : 0.8, this.ctx!.currentTime, 0.1) }
  noise(sec: number, loop = false) {
    const c = this.ctx!, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const s = c.createBufferSource(); s.buffer = b; s.loop = loop; return s
  }
  env(node: AudioNode, at: number, peak: number, attack: number, release: number, out: AudioNode = this.master) {
    const g = this.ctx!.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + attack + release)
    node.connect(g).connect(out); return g
  }
  tone(f: number, dur: number, vol: number, type: OscillatorType = 'sine', slide = 0) {
    if (!this.ctx) return
    const c = this.ctx, o = c.createOscillator(), at = c.currentTime
    o.type = type; o.frequency.setValueAtTime(f, at); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), at + dur)
    this.env(o, at, vol, 0.01, dur); o.start(at); o.stop(at + dur + 0.05)
  }
  burst(dur: number, vol: number, freq: number, q = 1, type: BiquadFilterType = 'bandpass') {
    if (!this.ctx) return
    const c = this.ctx, n = this.noise(dur + 0.1), f = c.createBiquadFilter(), at = c.currentTime
    f.type = type; f.frequency.value = freq; f.Q.value = q; n.connect(f); this.env(f, at, vol, 0.005, dur); n.start(at)
  }
  whisper() { this.burst(0.9, 0.18, 2400, 3); this.burst(0.7, 0.12, 1200, 4) }
  scream() {
    if (!this.ctx) return
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), at = c.currentTime
    o.type = 'sawtooth'; o2.type = 'square'
    o.frequency.setValueAtTime(420, at); o.frequency.linearRampToValueAtTime(980, at + 0.25); o.frequency.linearRampToValueAtTime(700, at + 1.1)
    o2.frequency.setValueAtTime(426, at); o2.frequency.linearRampToValueAtTime(990, at + 0.25); o2.frequency.linearRampToValueAtTime(690, at + 1.1)
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 2
    const lfo = c.createOscillator(); lfo.frequency.value = 7; const lg = c.createGain(); lg.gain.value = 30; lfo.connect(lg).connect(o.frequency); lfo.start(at); lfo.stop(at + 1.3)
    o.connect(f); o2.connect(f); this.env(f, at, 0.22, 0.03, 1.2); o.start(at); o2.start(at); o.stop(at + 1.3); o2.stop(at + 1.3)
  }
  event(w: World, e: Ev) {
    if (!this.ctx) return
    switch (e.type) {
      case 'castStart': this.whisper(); break
      case 'castTick': this.tone(660 + Math.random() * 300, 0.18, 0.08, 'triangle'); break
      case 'castMiss': this.tone(160, 0.25, 0.12, 'square', 0.6); break
      case 'hexed': this.whisper(); this.tone(220, 1.2, 0.1, 'sine', 0.5); break
      case 'botch': this.burst(0.5, 0.6, 900, 0.7); this.tone(90, 0.6, 0.25, 'sawtooth', 0.4); break
      case 'scare': this.scream(); this.tone(70, 1.5, 0.2, 'sine', 0.6); break
      case 'shrug': this.tone(300, 0.3, 0.06, 'triangle', 0.8); break
      case 'spotted': this.tone(880, 0.15, 0.15, 'square'); setTimeout(() => this.tone(880, 0.3, 0.15, 'square'), 180); break
      case 'lightsOut': this.tone(120, 2, 0.3, 'sawtooth', 0.3); this.burst(1.5, 0.3, 200, 0.5, 'lowpass'); break
      case 'lockdown': for (let i = 0; i < 4; i++) setTimeout(() => this.tone(520, 0.4, 0.15, 'square'), i * 600); break
      case 'meow': this.tone(700, 0.5, 0.15, 'sawtooth', 1.4); break
      case 'hiss': this.burst(0.8, 0.25, 4500, 1); break
      case 'lifted': this.burst(0.3, 0.2, 400, 1); break
      case 'delivered': this.tone(330, 0.6, 0.1, 'triangle'); this.tone(495, 0.8, 0.08, 'triangle'); break
      case 'book': this.whisper(); this.tone(440, 1, 0.08, 'sine', 2); break
      case 'cloak': this.burst(1, 0.12, 600, 2); break
      case 'caught': this.tone(60, 2, 0.4, 'sawtooth', 0.5); this.burst(0.4, 0.4, 300, 1); break
      case 'won': this.tone(392, 1.5, 0.1); this.tone(587, 1.8, 0.08); break
      case 'hide': this.burst(0.6, 0.14, 500, 0.8, 'lowpass'); this.burst(0.35, 0.05, 2200, 2); break
      case 'unhide': this.burst(0.45, 0.12, 600, 0.8, 'lowpass'); break
      case 'hint': this.burst(1.2, 0.1, 1800, 4); break
    }
  }
  // One note of the score, scheduled ahead on the audio clock.
  note(f: number, at: number, vol: number, dur: number, type: OscillatorType, cutoff: number) {
    const c = this.ctx!, o = c.createOscillator(), lp = c.createBiquadFilter()
    o.type = type; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = cutoff
    o.connect(lp); this.env(lp, at, vol, 0.008, dur, this.music); o.start(at); o.stop(at + dur + 0.05)
  }
  brush(at: number, vol: number) {
    const n = this.noise(0.12), f = this.ctx!.createBiquadFilter()
    f.type = 'highpass'; f.frequency.value = 5000; n.connect(f); this.env(f, at, vol, 0.004, 0.08, this.music); n.start(at)
  }
  // Tiptoe music: a plucked walking bass in D minor (Dm, Bb, Gm, A), a brushed off-beat and a few music-box
  // notes on top. It thins out when a guard is close, so the heartbeat carries the fear.
  score(w: World) {
    const c = this.ctx!, eighth = 60 / 92 / 2
    if (this.nextBeat < c.currentTime) this.nextBeat = c.currentTime + 0.05
    const BASS = [[73.4, 73.4, 87.3, 110], [58.3, 58.3, 73.4, 87.3], [49, 49, 58.3, 73.4], [55, 55, 69.3, 82.4]]
    const BELL = [[587.3, 698.5, 880], [466.2, 587.3, 698.5], [392, 466.2, 587.3], [440, 554.4, 659.3]]
    const calm = 1 - Math.min(1, w.warn * 1.4)
    while (this.nextBeat < c.currentTime + 0.25) {
      const at = this.nextBeat, b = this.beat, bar = Math.floor(b / 8) % 4, pos = b % 8
      if (pos % 2 === 0) this.note(BASS[bar][pos / 2], at, 0.16, 0.32, 'triangle', 700)
      else if (Math.random() < 0.18) this.note(BASS[bar][(pos + 1) / 2 % 4] * 2, at, 0.06, 0.18, 'triangle', 900)
      if (pos === 2 || pos === 6) this.brush(at, 0.025)
      if (calm > 0.2 && pos % 2 === 1 && Math.random() < 0.22) this.note(BELL[bar][Math.floor(Math.random() * 3)], at, 0.035 * calm, 1.4, 'sine', 3000)
      this.beat++; this.nextBeat += eighth
    }
  }
  update(w: World, dt: number) {
    if (!this.ctx) return
    if (w.phase === 'play' && this.ctx.state === 'running') this.score(w)
    // heartbeat: faster and louder the closer a guard is
    if (w.warn > 0.05) {
      this.heart -= dt
      if (this.heart <= 0) { this.heart = 1.1 - w.warn * 0.65; this.tone(55, 0.14, 0.12 + w.warn * 0.25, 'sine', 0.7); setTimeout(() => this.tone(50, 0.12, 0.08 + w.warn * 0.2, 'sine', 0.7), 140) }
    }
    // footsteps on marble, kept quiet: the guards' are the ones to listen for
    const p = w.player
    if (p.moving && p.hidden < 0 && !w.cast) {
      this.step -= dt
      if (this.step <= 0) { this.step = p.carrying ? 0.7 : 0.5; this.burst(0.05, 0.016, 1300 + Math.random() * 300, 1.4) } // soft-soled, barely there
    }
  }
}
export const sound = new Sound()
