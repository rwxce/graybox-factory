// All sound is made here with Web Audio: wind, static, the generator, steps, doors, and the voices.
// A voice is a buzzing source pushed through three formant filters that follow the vowels of the line, so it
// speaks in the rhythm of the words without being words; the radio chain then crushes it. Subtitles carry meaning.
import { tune } from './tuning.js'
import type { Who } from './lines'

type Bus = 'desk' | 'hand' | 'room' | 'whisper' | 'far'
const VOICES: Record<string, { f0: number; form: number; wave: OscillatorType; wobble: number; rough: number }> = {
  jan: { f0: 132, form: 1.0, wave: 'sawtooth', wobble: 0.09, rough: 0.2 },
  bruno: { f0: 88, form: 0.9, wave: 'sawtooth', wobble: 0.07, rough: 0.5 },
  pau: { f0: 240, form: 1.28, wave: 'sawtooth', wobble: 0.12, rough: 0.1 },
  v7: { f0: 64, form: 0.84, wave: 'sawtooth', wobble: 0.03, rough: 0.6 },
  guide: { f0: 102, form: 0.94, wave: 'sawtooth', wobble: 0.04, rough: 0.3 },
  ona: { f0: 210, form: 1.18, wave: 'sawtooth', wobble: 0.1, rough: 0.15 },
  patrol: { f0: 118, form: 1.0, wave: 'sawtooth', wobble: 0.06, rough: 0.3 },
  beacon: { f0: 150, form: 1.02, wave: 'square', wobble: 0, rough: 0 },
  relief: { f0: 128, form: 1.02, wave: 'sawtooth', wobble: 0.09, rough: 0.2 },
  grid: { f0: 190, form: 1.12, wave: 'sawtooth', wobble: 0.05, rough: 0.2 },
  marc: { f0: 96, form: 0.92, wave: 'sawtooth', wobble: 0.08, rough: 0.4 },
  whisper: { f0: 0, form: 1.0, wave: 'sawtooth', wobble: 0, rough: 0 },
}
const VOWEL: Record<string, [number, number, number]> = {
  a: [800, 1250, 2600], e: [500, 1850, 2550], i: [300, 2250, 2950], o: [500, 900, 2450], u: [330, 800, 2300], y: [300, 2100, 2800],
}

export class Sound {
  ctx: AudioContext | null = null
  enabled = true
  quiet = false // the fast-forwarded playtest runs silent
  private master!: GainNode
  private noise!: AudioBuffer
  private buses: Record<Bus, GainNode> = {} as any
  private deskVoice!: GainNode; private handVoice!: GainNode
  private deskStatic!: GainNode; private handStatic!: GainNode
  private wind!: GainNode; private windFilter!: BiquadFilterNode
  private hum!: GainNode; private room!: GainNode; private whisperGain!: GainNode; private engine!: GainNode; private engineOsc!: OscillatorNode
  private dread!: GainNode; private nextBeat = 0; private dreadLevel = 0
  private verb!: GainNode; private scare!: GainNode
  private tuningTail = 0; private drop = 0; private nextTick = 0

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return }
    const AC = window.AudioContext || (window as any).webkitAudioContext
    if (!AC) return
    const ctx = this.ctx = new AC()
    this.master = ctx.createGain(); this.master.gain.value = tune.volume; this.master.connect(ctx.destination)
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    this.noise = buf
    const shaper = (k: number) => { const s = ctx.createWaveShaper(), c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k) } s.curve = c; return s }
    const radioChain = (out: GainNode, lo: number, hi: number, drive: number) => {
      const inG = ctx.createGain(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), sh = shaper(drive)
      hp.type = 'highpass'; hp.frequency.value = lo; lp.type = 'lowpass'; lp.frequency.value = hi
      inG.connect(hp).connect(sh).connect(lp).connect(out); return inG
    }
    // desk radio and handheld: voice gain follows the signal, static fills the rest
    this.deskVoice = ctx.createGain(); this.deskVoice.connect(this.master)
    this.handVoice = ctx.createGain(); this.handVoice.connect(this.master)
    this.buses.desk = radioChain(this.deskVoice, 380, 2700, 3.2)
    this.buses.hand = radioChain(this.handVoice, 520, 2300, 4.5)
    this.whisperGain = ctx.createGain(); this.whisperGain.gain.value = 0; this.whisperGain.connect(this.master)
    this.buses.whisper = radioChain(this.whisperGain, 700, 3400, 2)
    this.buses.room = ctx.createGain(); this.buses.room.connect(this.master)
    const farLp = ctx.createBiquadFilter(); farLp.type = 'lowpass'; farLp.frequency.value = 700; farLp.connect(this.master)
    this.buses.far = ctx.createGain(); this.buses.far.gain.value = 0.7; this.buses.far.connect(farLp)
    const staticChain = (gain: GainNode, f: number) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 0.6
      src.connect(bp).connect(gain).connect(this.master); src.start()
    }
    this.deskStatic = ctx.createGain(); this.deskStatic.gain.value = 0; staticChain(this.deskStatic, 1080)
    this.handStatic = ctx.createGain(); this.handStatic.gain.value = 0; staticChain(this.handStatic, 1270)
    // wind
    this.wind = ctx.createGain(); this.wind.gain.value = 0
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'lowpass'; this.windFilter.frequency.value = 400; this.windFilter.Q.value = 3
    const ws = ctx.createBufferSource(); ws.buffer = buf; ws.loop = true; ws.playbackRate.value = 0.5; ws.connect(this.windFilter).connect(this.wind).connect(this.master); ws.start()
    // generator hum and the room tone
    this.hum = ctx.createGain(); this.hum.gain.value = 0
    const humLp = ctx.createBiquadFilter(); humLp.type = 'lowpass'; humLp.frequency.value = 154
    for (const [f, t] of [[50, 'sine'], [100.7, 'triangle']] as const) { const o = ctx.createOscillator(); o.type = t; o.frequency.value = f; o.connect(humLp); o.start() }
    humLp.connect(this.hum).connect(this.master)
    this.room = ctx.createGain(); this.room.gain.value = 0
    const ro = ctx.createOscillator(); ro.frequency.value = 60; const rg = ctx.createGain(); rg.gain.value = 0.15; ro.connect(rg).connect(this.room).connect(this.master); ro.start()
    this.engine = ctx.createGain(); this.engine.gain.value = 0
    this.engineOsc = ctx.createOscillator(); this.engineOsc.type = 'sawtooth'; this.engineOsc.frequency.value = 38
    const el = ctx.createBiquadFilter(); el.type = 'lowpass'; el.frequency.value = 160
    this.engineOsc.connect(el).connect(this.engine).connect(this.master); this.engineOsc.start()
    // a cold, long room for the scares: a convolver fed with three seconds of decaying noise
    const ir = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) { const d2 = ir.getChannelData(ch); for (let i = 0; i < d2.length; i++) d2[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d2.length, 2.6) }
    const conv = ctx.createConvolver(); conv.buffer = ir
    this.verb = ctx.createGain(); this.verb.gain.value = 0.55; this.verb.connect(conv).connect(this.master)
    // the scares go through a hard limiter so they can be loud without breaking up the speakers
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 4; comp.ratio.value = 12; comp.attack.value = 0.002; comp.release.value = 0.25
    this.scare = ctx.createGain(); this.scare.connect(comp).connect(this.master); comp.connect(this.verb)
    // the presence: a low drone that rises with it, under a heartbeat
    this.dread = ctx.createGain(); this.dread.gain.value = 0
    const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 120
    for (const f of [41, 43.5, 61]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(dl); o.start() }
    dl.connect(this.dread).connect(this.master)
  }

  setEnabled(on: boolean) { this.enabled = on; if (this.master) this.master.gain.value = on ? tune.volume : 0 }
  pause(p: boolean) { if (!this.ctx) return; if (p) this.ctx.suspend(); else if (this.enabled) this.ctx.resume() }
  private get live() { return !!this.ctx && this.enabled && !this.quiet }

  // Called every frame with what the world sounds like right now.
  update(dt: number, s: { desk: boolean; deskSignal: number; tuning: boolean; receiving: boolean; hand: boolean; handSignal: number; outside: number; humNear: number; inside: boolean; whisper: number; engine: number; dread?: number }) {
    if (!this.ctx) return
    const t = this.ctx.currentTime, k = Math.min(1, dt * 6)
    const set = (p: AudioParam, v: number) => p.setTargetAtTime(this.live ? v : 0, t, 0.06)
    this.master.gain.value = this.enabled && !this.quiet ? tune.volume : 0
    this.drop -= dt
    if (s.desk && s.deskSignal < 0.75 && Math.random() < dt * (1 - s.deskSignal) * 3) this.drop = 0.05 + Math.random() * 0.15
    const dropped = this.drop > 0 ? 0.08 : 1
    set(this.deskVoice.gain, s.desk ? Math.pow(s.deskSignal, 1.4) * dropped * 1.1 : 0)
    // Squelch between calls, with a short release after moving the dial.
    this.tuningTail = s.tuning ? .32 : Math.max(0, this.tuningTail-dt)
    const search = Math.min(1, this.tuningTail/.24)
    set(this.deskStatic.gain, s.desk ? tune.staticLevel * .095 * search * (1-s.deskSignal)**2 : 0)
    set(this.handVoice.gain, s.hand ? s.handSignal : 0)
    set(this.handStatic.gain, s.hand && s.receiving ? tune.staticLevel * .036 * (1-s.handSignal) : 0)
    const gust = 0.5 + 0.5 * Math.sin(t * 0.21) * Math.sin(t * 0.13 + 1)
    set(this.wind.gain, (s.inside ? 0.05 : 0.16 + 0.12 * gust) * (0.3 + 0.7 * s.outside))
    this.windFilter.frequency.setTargetAtTime(s.inside ? 220 : 300 + gust * 500, t, 0.3)
    set(this.hum.gain, s.humNear * 0.044)
    set(this.room.gain, s.inside ? 0.05 : 0)
    set(this.whisperGain.gain, s.whisper * 1.4)
    set(this.engine.gain, s.engine * 0.25)
    const dr = this.dreadLevel = Math.max(0, Math.min(1, s.dread ?? 0))
    set(this.dread.gain, dr > 0.15 ? (dr - 0.15) * 0.22 : 0)
    // the heartbeat: lub-dub, felt more than heard, louder and faster as it comes
    if (dr > 0.25 && this.live && t > this.nextBeat) { this.nextBeat = t + 1.1 - dr * 0.55; this.beat(t, 0.25 + 0.55 * dr); this.beat(t + 0.24, 0.16 + 0.4 * dr) }
    void k
    // the clock in the cabin ticks
    if (s.inside && this.live && t > this.nextTick) { this.nextTick = t + 1; this.click(0.035, 3200, 0.012) }
    if (!s.inside) this.nextTick = t + 0.5
  }

  private env(g: GainNode, at: number, peak: number, a: number, hold: number, r: number) {
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + a); g.gain.setValueAtTime(peak, at + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, at + a + hold + r)
  }
  private burst(at: number, dur: number, peak: number, type: BiquadFilterType, f: number, q: number, out: AudioNode = this.master, rate = 1) {
    const ctx = this.ctx!, src = ctx.createBufferSource(), bf = ctx.createBiquadFilter(), g = ctx.createGain()
    src.buffer = this.noise; src.playbackRate.value = rate; bf.type = type; bf.frequency.value = f; bf.Q.value = q
    src.connect(bf).connect(g).connect(out); this.env(g, at, peak, Math.min(0.01, dur / 4), dur * 0.3, dur * 0.7)
    src.start(at, Math.random() * 1.5); src.stop(at + dur + 0.1)
  }
  private shaper(k: number) { const s = this.ctx!.createWaveShaper(), c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k) } s.curve = c; return s }
  private osc(type: OscillatorType, f: number, at: number, dur: number) { const o = this.ctx!.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); o.start(at); o.stop(at + dur + 0.05); return o }
  private beat(at: number, peak: number) {
    const o = this.osc('sine', 62, at, 0.3), g = this.ctx!.createGain(); o.frequency.exponentialRampToValueAtTime(38, at + 0.16)
    o.connect(g).connect(this.master); this.env(g, at, peak, 0.006, 0.03, 0.2)
  }
  // a wooden creak: stick-slip clicks (a slow sawtooth whose rate wanders) rung through two narrow wood resonances
  private creakAt(at: number, dur: number, peak: number, out: AudioNode) {
    const ctx = this.ctx!, o = this.osc('sawtooth', 38, at, dur), g = ctx.createGain()
    for (let i = 0, n = Math.ceil(dur * 4); i <= n; i++) o.frequency.linearRampToValueAtTime(26 + Math.random() * 34 + (i / n) * 22, at + (i / n) * dur)
    for (const [f, q, a] of [[620, 12, 1], [1450, 14, 0.6], [2700, 10, 0.25]]) { const b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f * (0.9 + Math.random() * 0.2); b.Q.value = q; bg.gain.value = a * 3; o.connect(b).connect(bg).connect(g) }
    g.connect(out); g.connect(this.verb); this.env(g, at, peak, dur * 0.25, dur * 0.4, dur * 0.35)
  }
  private click(peak: number, f: number, dur: number) { if (!this.live) return; this.burst(this.ctx!.currentTime, dur, peak, 'highpass', f, 0.7) }

  // Speak `text` over `seconds`. The rhythm follows the syllables, the colour follows the vowels.
  speak(text: string, who: Who, bus: Bus, seconds: number) {
    if (!this.live || who === 'me') return
    const ctx = this.ctx!, v = VOICES[who] ?? VOICES.jan, out = this.buses[bus], t0 = ctx.currentTime + 0.05
    const words = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/).filter(Boolean)
    const syl: { v: string; c: string; gap: number }[] = []
    for (const w of words) {
      const groups = w.match(/[^aeiouy]*[aeiouy]+/g) ?? [w]
      groups.forEach((g, i) => syl.push({ v: g.replace(/[^aeiouy]/g, '')[0] ?? 'e', c: g.replace(/[aeiouy]/g, ''), gap: i === groups.length - 1 ? (/[.,?!…]$/.test(w) ? 0.28 : 0.06) : 0 }))
    }
    const total = syl.reduce((s, x) => s + 1 + x.gap * 6, 0), unit = (seconds * 0.92) / Math.max(1, total)
    const whisper = who === 'whisper' || v.f0 === 0
    let src: AudioScheduledSourceNode, freq: AudioParam | null = null
    if (whisper) { const n = ctx.createBufferSource(); n.buffer = this.noise; n.loop = true; src = n }
    else { const o = ctx.createOscillator(); o.type = v.wave; o.frequency.value = v.f0; freq = o.frequency; src = o }
    const amp = ctx.createGain(); amp.gain.value = 0
    const filters = [0, 1, 2].map((i) => { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = whisper ? 4 : [7, 9, 10][i]; return f })
    const fg = [1, 0.6, 0.25].map((g) => { const n = ctx.createGain(); n.gain.value = g * (whisper ? 6 : 1); return n })
    filters.forEach((f, i) => { src.connect(f); f.connect(fg[i]).connect(amp) })
    amp.connect(out)
    if (v.rough > 0 && freq) { // a slow wobble makes the voice less mechanical
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5 + v.rough * 3; lg.gain.value = v.f0 * 0.02 * v.rough; lfo.connect(lg).connect(freq); lfo.start(t0); lfo.stop(t0 + seconds + 0.5)
    }
    let t = t0
    syl.forEach((s, i) => {
      const d = unit * (0.75 + Math.random() * 0.5), [f1, f2, f3] = VOWEL[s.v] ?? VOWEL.e
      filters[0].frequency.setTargetAtTime(f1 * v.form, t, 0.02); filters[1].frequency.setTargetAtTime(f2 * v.form, t, 0.02); filters[2].frequency.setTargetAtTime(f3 * v.form, t, 0.03)
      if (freq) { const decl = 1 - 0.18 * (i / syl.length), q = /\?$/.test(text.trim()) && i > syl.length - 3 ? 1.25 : 1; freq.setTargetAtTime(v.f0 * decl * q * (1 + (Math.random() - 0.5) * v.wobble * 2), t, 0.03) }
      const peak = whisper ? 0.5 : 0.5 + Math.random() * 0.2
      amp.gain.setTargetAtTime(peak, t, 0.015); amp.gain.setTargetAtTime(0.02, t + d * 0.7, 0.03)
      if (/[sfxzc]/.test(s.c)) this.burst(t, d * 0.35, 0.12, 'highpass', 3800, 0.8, out)
      else if (/[tkpbdg]/.test(s.c)) this.burst(t, 0.03, 0.18, 'bandpass', 1800, 1, out)
      t += d + s.gap * unit * 6
    })
    amp.gain.setTargetAtTime(0, t, 0.05)
    src.start(t0); src.stop(t + 0.4)
  }

  // A breath on the channel when you press talk. It is not yours.
  breath(bus: Bus = 'desk') {
    if (!this.live) return
    const t = this.ctx!.currentTime
    this.burst(t, 1.1, 0.25, 'bandpass', 700, 1.4, this.buses[bus], 0.6)
    this.burst(t + 1.4, 1.4, 0.2, 'bandpass', 520, 1.2, this.buses[bus], 0.5)
  }

  sfx(name: 'step' | 'stepWood' | 'door' | 'click' | 'pull' | 'start' | 'buzz' | 'knock' | 'static' | 'rewind' | 'page' | 'pour' | 'thud' | 'off' | 'creak' | 'stepBehind' | 'sting', level = 1) {
    if (!this.live) return
    const ctx = this.ctx!, t = ctx.currentTime
    switch (name) {
      case 'step':
        this.burst(t, .21, .116, 'lowpass', 205 + Math.random()*45, 1)
        this.burst(t+.048, .17, .034, 'bandpass', 540 + Math.random()*120, .82)
        break
      case 'stepBehind': // a step in the snow behind you, heavier than yours
        // a heavy foot going into crust: a low thump, then the snow crunching in grains under its weight
        this.beat(t, .35 * level)
        this.burst(t, .3, .22 * level, 'lowpass', 150 + Math.random()*30, 1.2)
        for (let i = 0; i < 7; i++) this.burst(t + .02 + i * (.022 + Math.random() * .02), .03, (.05 + Math.random() * .05) * level, 'bandpass', 1800 + Math.random() * 2200, 1.4)
        this.burst(t + .05, .35, .04 * level, 'bandpass', 500, .7, this.verb)
        break
      case 'sting': { // it has you: a body blow, a tearing cluster that climbs, a scream through the tape, a long cold tail
        const out = this.scare
        // the hit: a sub drop pushed into distortion, and a slam of noise
        { const o = this.osc('sine', 78, t, 0.9), sh = this.shaper(4), g = ctx.createGain(); o.frequency.exponentialRampToValueAtTime(26, t + 0.7); o.connect(sh).connect(g).connect(out); this.env(g, t, 1.0 * level, 0.004, 0.12, 0.7) }
        this.burst(t, 0.45, 1.0 * level, 'lowpass', 240, 0.9, out)
        // the cluster: six detuned saws a semitone apart, climbing, driven hard
        { const sh = this.shaper(7), hp = ctx.createBiquadFilter(), g = ctx.createGain(); hp.type = 'highpass'; hp.frequency.value = 180; sh.connect(hp).connect(g).connect(out); this.env(g, t, 0.55 * level, 0.006, 0.7, 1.3)
          for (const f of [311, 329.6, 349, 466, 493.9, 739]) { const o = this.osc('sawtooth', f * (1 + (Math.random() - 0.5) * 0.02), t, 2.1); o.frequency.exponentialRampToValueAtTime(f * 1.7, t + 1.8); const og = ctx.createGain(); og.gain.value = 0.18; o.connect(og).connect(sh) } }
        // the scream: a high voice on the vowel "a", shaking and rising, crushed like the radio
        { const o = this.osc('sawtooth', 560, t + 0.05, 1.6), lfo = this.osc('sine', 9, t, 1.7), lg = ctx.createGain(), sh = this.shaper(3), g = ctx.createGain()
          lg.gain.value = 45; lfo.connect(lg).connect(o.frequency); o.frequency.linearRampToValueAtTime(820, t + 0.5); o.frequency.exponentialRampToValueAtTime(380, t + 1.6)
          for (const [f, q, a] of [[1150, 6, 1], [1700, 8, 0.7], [3200, 9, 0.35]]) { const b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; bg.gain.value = a * 4; o.connect(b).connect(bg).connect(sh) }
          sh.connect(g).connect(out); this.env(g, t + 0.05, 0.35 * level, 0.03, 0.8, 0.7) }
        // static tearing across the tape
        this.burst(t, 1.4, 0.45 * level, 'bandpass', 2600, 0.5, out, 1.4)
        break
      }
      case 'stepWood':
        // weight on an old board: a dull thump in the floor and the board complaining under it
        this.beat(t, .3 * level)
        this.burst(t, .22, .26 * level, 'lowpass', 130 + Math.random()*27, 1.6)
        this.burst(t+.03, .12, .05 * level, 'bandpass', 315, 1.4)
        this.creakAt(t + .04, .32 + Math.random() * .2, .09 * level, this.master)
        break
      case 'click': case 'off': this.burst(t, 0.03, 0.4, 'highpass', 1500, 1); break
      case 'page': this.burst(t, 0.25, 0.12, 'highpass', 2500, 0.5, this.master, 0.7); break
      case 'pull': this.burst(t, 0.5, 0.3, 'bandpass', 600, 2, this.master, 1.6); break
      case 'thud': case 'knock': for (let i = 0; i < (name === 'knock' ? 3 : 1); i++) this.burst(t + i * 0.28, 0.12, 0.7, 'lowpass', 180, 2); break
      case 'static': this.burst(t, .31, .074, 'bandpass', 1190, .8); break
      case 'pour': this.burst(t, 2.5, 0.08, 'bandpass', 1300, 3, this.master, 0.8); break
      case 'buzz': for (let i = 0; i < 2; i++) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 170; o.connect(g).connect(this.master); this.env(g, t + i * 0.32, 0.05, 0.01, 0.18, 0.04); o.start(t + i * 0.32); o.stop(t + i * 0.32 + 0.3) } break
      case 'creak': this.creakAt(t, 2.2 + Math.random() * 0.8, 0.16 * level, this.master); break
      case 'door': { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.9); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 6; o.connect(f).connect(g).connect(this.master); this.env(g, t, 0.07, 0.1, 0.5, 0.4); o.start(t); o.stop(t + 1.1); break }
      case 'start': { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(20, t); o.frequency.exponentialRampToValueAtTime(50, t + 1.2); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; o.connect(f).connect(g).connect(this.master); this.env(g, t, 0.3, 0.3, 0.6, 0.6); o.start(t); o.stop(t + 1.6); break }
      case 'rewind': { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(2400, t + 1.6); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; o.connect(f).connect(g).connect(this.master); this.env(g, t, 0.05, 0.1, 1.4, 0.3); o.start(t); o.stop(t + 1.9); this.burst(t, 1.8, 0.12, 'highpass', 2000, 0.5); break }
    }
  }
}
