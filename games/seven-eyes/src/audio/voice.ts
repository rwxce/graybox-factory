// The babble. The line itself is read: its vowels choose the formants, its consonants the way in, its commas the silences.
// One buzzing source and one breath go through three formant filters; who it is lies in the numbers of WHO.
import type { HeadId, Mood } from '../types.ts'
import { HEADS } from '../scene/heads.ts'
import type { Desk } from './kit.ts'

type Vowel = 'a' | 'e' | 'i' | 'o' | 'u' | '@' | 'm'
type Way = 'none' | 'stop' | 'hiss' | 'nose' | 'soft'
interface Syl { v: Vowel; way: Way; stress: boolean; first: boolean; last: boolean; end: '' | '.' | '?' | '!' }
type Bit = Syl | { gap: number }
const VOWELS: Record<Vowel, readonly [number, number, number]> = { a: [780, 1300, 2500], e: [480, 1900, 2550], i: [310, 2250, 2950], o: [500, 900, 2450], u: [340, 760, 2300], '@': [520, 1480, 2450], m: [280, 1000, 2100] }
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export function read(text: string, lang: string): Bit[] {
  const out: Bit[] = []; let start = out.length
  const close = (end: Syl['end']) => { let last: Syl | null = null; for (let i = start; i < out.length; i++) { const b = out[i]; if ('v' in b) { b.end = end; last = b } } if (last) last.last = true; start = out.length }
  for (const [tok] of text.matchAll(/…|\.{3}|[,;:.!?]+|[\p{L}’'·]+|\p{N}/gu)) {
    if (tok === '…' || tok === '...') { close('.'); out.push({ gap: 2.2 }); continue }
    if (/^[,;:]/.test(tok)) { out.push({ gap: 0.7 }); continue }
    if (/^[.!?]/.test(tok)) { close(tok.includes('?') ? '?' : tok.includes('!') ? '!' : '.'); out.push({ gap: 1.1 }); continue }
    const raw = tok.toLowerCase().normalize('NFC'), parts = [...raw.matchAll(/([^aeiouyàáèéíïòóúü]*)([aeiouyàáèéíïòóúü]+)/g)], first = !out.slice(start).some((b) => 'v' in b)
    if (!parts.length) { out.push({ v: /[mnh]/.test(raw) ? 'm' : 'e', way: 'nose', stress: true, first, last: false, end: '' }); continue }
    const marked = parts.findIndex((p) => /[àáèéíòóú]/.test(p[2])), beat = marked >= 0 ? marked : parts.length === 1 ? (raw.length > 2 ? 0 : -1) : /([aeiouy]|[aeiou]s|en|in)$/.test(raw) ? parts.length - 2 : parts.length - 1
    parts.forEach((p, i) => {
      const c = plain(p[1]).at(-1) ?? '', vs = plain(p[2]).replace('y', 'i'), stress = i === beat; let v = (/[aeo]/.exec(vs)?.[0] ?? vs[0]) as Vowel
      if (!stress && lang !== 'es') v = v === 'o' ? 'u' : v === 'a' && i ? '@' : v
      out.push({ v, way: !c ? 'none' : /[ptkbdgcq]/.test(c) ? 'stop' : /[szxfjh]/.test(c) || p[1].endsWith('ç') ? 'hiss' : /[mn]/.test(c) ? 'nose' : 'soft', stress, first: first && !i, last: false, end: '' })
    })
  }
  close('.'); while (out.length && 'gap' in out[out.length - 1]) out.pop(); return out
}

/** Which tune each one sings when talking. */
type Habit = 'sure' | 'yawn' | 'lisp' | 'clip' | 'break' | 'slip' | 'weary' | 'creak' | 'round' | 'plain'
interface Who {
  habit: Habit; tune: number /* times the pitch of the head */; form: number /* size of the mouth */; buzz: number; bright: number /* how open the upper formants */; breath: number; span: number /* semitones */; fall: number
  shake: number /* semitones, by chance */; vib: readonly [number, number]; creak: number; nose: number; slide: number /* seconds between notes */; gate: number
}
const W = (o: Partial<Who>): Who => ({ habit: 'plain', tune: 1, form: 1.2, buzz: 1, bright: 1, breath: 0.1, span: 3, fall: 2, shake: 0.7, vib: [5, 12], creak: 0, nose: 0, slide: 0.03, gate: 0.82, ...o })
const WHO: Record<HeadId | 'off', Who> = {
  martina: W({ habit: 'sure', tune: 0.94, form: 1.22, bright: 2.4, span: 4.5, fall: -1.5, breath: 0.05 }),
  marti: W({ habit: 'slip', form: 0.92, bright: 0.45, span: 2, breath: 0.12, shake: 1 }), // Martina doing a man's voice
  nil: W({ habit: 'yawn', form: 1.45, bright: 0.7, span: 2.5, fall: 5, breath: 0.3, slide: 0.09, gate: 0.95, buzz: 0.45 }),
  pol: W({ habit: 'lisp', form: 1.32, bright: 1.4, breath: 1.3, buzz: 0.55, span: 3.5 }),
  queralt: W({ habit: 'clip', form: 1.12, bright: 1.6, span: 2, fall: 1, gate: 0.5, slide: 0.006, shake: 0.4, breath: 0.03 }),
  jan: W({ habit: 'break', form: 1.02, bright: 1.3, span: 2.5, breath: 0.25, nose: 0.3 }),
  bruna: W({ form: 1.3, bright: 0.45, span: 3, shake: 0.2, fall: 2.5, nose: 1.1 }),
  biel: W({ form: 1.28, bright: 0.45, span: 3, shake: 0.2, fall: 2.5, nose: 1.1, tune: 340 / 325 / 2 ** (4 / 12) }), // a major third under Bruna
  aina: W({ form: 1.18, buzz: 0.16, bright: 1.2, breath: 2.4, span: 1.6, fall: 2, slide: 0.05 }),
  remei: W({ habit: 'creak', form: 1.1, bright: 2, vib: [5.6, 55], creak: 0.75, breath: 0.35, shake: 1.2, span: 3.5 }),
  page: W({ habit: 'weary', form: 1.02, bright: 1.4, nose: 1.2, span: 1.4, fall: 4.5, shake: 0.3 }),
  melcior: W({ habit: 'round', tune: 1.08, form: 1, bright: 1.3, creak: 0.35, vib: [4.6, 40], span: 2, buzz: 0.75, breath: 0.45 }),
  gaspar: W({ habit: 'round', form: 0.96, bright: 1, span: 4, fall: 0 }),
  baltasar: W({ habit: 'round', tune: 0.8, form: 0.8, bright: 0.5, span: 2.4, buzz: 0.8, slide: 0.08, gate: 0.95 }),
  dad: W({ form: 0.86, bright: 0.45, span: 2.5, tune: 1.05, breath: 0.2 }), mum: W({ form: 1.16, bright: 1.9, breath: 0.5, span: 4, slide: 0.06, gate: 0.95 }), nassos: W({ tune: 0.9, form: 0.82, bright: 0.6, nose: 1.8, span: 3.4 }), fumera: W({ tune: 0.8, form: 0.74, bright: 0.9, creak: 0.9, breath: 0.5, span: 2, fall: 3 }),
  off: W({ form: 1.2, span: 4, breath: 0.1 }),
}
interface Bend { up: number; span: number; slide: number; pace: number; loud: number; breath: number; voiced: number; air: number; shake: number; tremble: number; dark: number }
const B = (o: Partial<Bend>): Bend => ({ up: 0, span: 1, slide: 0, pace: 1, loud: 1, breath: 1, voiced: 1, air: 0, shake: 1, tremble: 0, dark: 1, ...o })
const MOOD: Record<Mood, Bend> = {
  calm: B({}), smile: B({ up: 0.7, span: 1.2 }), smug: B({ up: -1, pace: 0.85, span: 1.4 }), swear: B({ up: 1.5, span: 1.35, loud: 1.1 }), nervous: B({ up: 1.6, shake: 2, tremble: 85, pace: 1.12, breath: 1.4 }), shock: B({ up: 5, span: 1.5, breath: 1.6 }),
  collapse: B({ up: -0.5, slide: -7, pace: 0.8, loud: 0.8, breath: 1.8, tremble: 45 }), think: B({ up: -1, pace: 0.75, span: 0.7, loud: 0.85 }), excuse: B({ up: 1.2, span: 1.5, shake: 1.6, tremble: 25, pace: 1.1 }), proud: B({ up: 1, span: 1.3, loud: 1.1 }), sulk: B({ up: -2.5, span: 0.5, loud: 0.8, slide: -2, dark: 0.8 }),
  sweet: B({ up: 2, span: 1.2, breath: 1.6, loud: 0.85 }), sleepy: B({ up: -2, slide: -3, pace: 0.7, breath: 1.7, loud: 0.8, dark: 0.8 }), whisper: B({ loud: 0.45, air: 3.5, voiced: 0.06, span: 0.6 }), shout: B({ up: 4, span: 1.4, loud: 1.35 }), eat: B({ dark: 0.42, up: -1, pace: 0.85, loud: 1.1 }), weep: B({ up: 2, slide: -4, tremble: 120, breath: 1.7, pace: 0.85 }),
}

/** Fewer syllables than letters allow: keep the ones that carry the line. */
function thin(bits: Bit[], max: number) {
  const syl = bits.filter((b): b is Syl => 'v' in b); if (syl.length <= max) return bits
  const rank = (s: Syl, i: number) => (s.last ? 8 : 0) + (s.first ? 4 : 0) + (s.stress ? 2 : 0) + ((i * 0.618) % 1), keep = new Set([...syl.entries()].sort((a, b) => rank(b[1], b[0]) - rank(a[1], a[0])).slice(0, max).map(([, s]) => s))
  return bits.filter((b) => 'gap' in b || keep.has(b))
}
export interface Said { end: number; stop: (at: number) => void }
const waves = new WeakMap<BaseAudioContext, PeriodicWave>()
/** A throat rather than a synthesiser: a saw that tires towards the top. */
function throat(ctx: BaseAudioContext) { let w = waves.get(ctx); if (!w) { const n = 40, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) im[i] = (i % 2 ? 1 : 0.8) / i ** 1.05; w = ctx.createPeriodicWave(re, im); waves.set(ctx, w) } return w }

export function say(d: Desk, who: HeadId | 'off', text: string, mood: Mood | undefined, lang: string, letter: number, at = d.ctx.currentTime + 0.01): Said {
  const c = d.ctx, w = WHO[who] ?? WHO.off, m = MOOD[mood ?? 'calm'] ?? MOOD.calm, head = who === 'off' ? { pitch: 290, pace: 1.15 } : HEADS[who], r = () => d.rnd() * 2 - 1, st = (n: number) => 2 ** (n / 12)
  const slot = 0.118 / (head.pace * m.pace) // fixed: seconds a syllable needs to be heard as one
  let bits = read(text, lang); const all = bits.filter((b) => 'v' in b).length, typed = text.length * letter
  const total = Math.max(typed, Math.min(0.7, all * slot), 0.16), gaps = Math.min(total * 0.35, bits.reduce((s, b) => s + ('gap' in b ? b.gap * 0.085 : 0), 0)), gapSum = bits.reduce((s, b) => s + ('gap' in b ? b.gap : 0), 0)
  if (!all) bits = [{ v: 'm', way: 'nose', stress: false, first: true, last: true, end: '.' }] // only "…": a small breath out
  bits = thin(bits, Math.max(1, Math.round((total - gaps) / slot)))
  const size = (s: Syl) => (s.stress ? 1.15 : 0.9) * (s.last ? 1.35 : 1), sum = bits.reduce((s, b) => s + ('v' in b ? size(b) : 0), 0), unit = Math.min(slot * 1.3, (total - gaps) / sum)

  const g = (v: number, to?: AudioNode) => { const n = c.createGain(); n.gain.value = v; if (to) n.connect(to); return n }
  const f = (type: BiquadFilterType, hz: number, q: number, to: AudioNode, gain = 0) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; n.gain.value = gain; n.connect(to); return n }
  const last = g(1, d.voice), dark = f('lowpass', who === 'off' ? 1500 : 6200 * m.dark, 0.6, last), nose = f('peaking', 1150 * w.form, 1.4, f('peaking', 2700, 2, dark, w.nose * 6), w.nose * 9), amp = g(0, nose)
  { const send = g(who === 'off' ? 0.5 : 0.07, d.room); last.connect(send) }
  const src = c.createOscillator(), voiced = g(m.voiced * w.buzz), air = c.createBufferSource(), airGain = g((Math.min(3, w.breath * m.breath) + m.air) * 0.5), way = g(0, dark), wayF = f('bandpass', 3000, 0.9, way), mix = g(1)
  src.setPeriodicWave(throat(c)); src.connect(voiced).connect(mix); air.buffer = d.white; air.loop = true; air.connect(airGain).connect(mix); air.connect(wayF); voiced.connect(f('lowpass', head.pitch * 2.2, 0.5, g(0.1, amp)))
  const forms = [1, 0.95 * w.bright, 0.7 * w.bright].map((k, i) => { const b = f('bandpass', 500 * (i + 1), [3.4, 6, 7][i], g(k, amp)); mix.connect(b); return b })
  const lfo = (rate: number, depth: number, to: AudioParam) => { const o = c.createOscillator(); o.frequency.value = rate; o.connect(g(depth)).connect(to); return o }
  const wob = [lfo(w.vib[0], w.vib[1], src.detune)]; if (m.tremble) wob.push(lfo(8.3, m.tremble, src.detune), lfo(8.3, 0.12, last.gain))
  if (w.creak) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 27; o.connect(g(w.creak * 0.42)).connect(voiced.gain); wob.push(o) }

  let t = at, n = 0; const count = bits.filter((b) => 'v' in b).length, base = head.pitch * w.tune * st(m.up), P = src.frequency; P.setValueAtTime(base, at); amp.gain.setValueAtTime(0, at)
  for (const b of bits) {
    if ('gap' in b) { t += (b.gap / gapSum) * gaps; continue }
    const len = size(b) * unit * (1 + r() * 0.05), k = count > 1 ? n / (count - 1) : 0.5, form = VOWELS[b.v]
    let up = (0.5 - k) * w.fall + (b.stress ? w.span * 0.55 : -w.span * 0.3) * m.span + r() * w.shake * m.shake + m.slide * k
    if (b.first) up += 0.8; if (b.end === '?' && b.last) up += 2; if (b.end === '!') up += b.stress ? 3.5 : 1
    if (w.habit === 'sure') up += n % 2 ? 1.6 : -1.2; if (w.habit === 'weary' && b.last) up -= 2; if (w.habit === 'round') up += b.stress ? 0.8 : 0
    const p = base * st(up), glide = Math.min(w.slide, len * 0.5), open = b.way === 'stop' ? 0.018 : b.way === 'hiss' ? Math.min(0.045, len * 0.4) : 0.006, on = t + open, off = Math.max(on + 0.03, t + len * w.gate)
    P.setTargetAtTime(p, t, Math.max(0.003, glide / 2)); if (b.end === '?' && b.last) P.setTargetAtTime(p * st(5), t + len * 0.35, 0.05)
    else if (b.last && w.habit === 'yawn') P.setTargetAtTime(p * st(-5), t + len * 0.4, 0.09); else if (b.last && w.habit === 'sure') P.setTargetAtTime(p * st(2), t + len * 0.4, 0.05)
    // Growing up happens in the middle of a word; so does forgetting to be a cousin.
    if (w.habit === 'break' && (n === 1 || (b.stress && d.rnd() < 0.3))) { P.setValueAtTime(p * 1.75, t + len * 0.3); P.setValueAtTime(p * 0.94, t + len * 0.68) }
    if (w.habit === 'slip' && b.last && count > 2) P.setTargetAtTime(p * 1.55, t + len * 0.4, 0.03)
    forms.forEach((q, i) => { const v = form[i] * w.form * (1 + r() * 0.03), near = VOWELS[b.way === 'nose' ? 'm' : b.way === 'soft' ? 'i' : b.v][i] * w.form; q.frequency.setTargetAtTime(near, Math.max(at, t - 0.01), 0.008); q.frequency.setTargetAtTime(v, on + 0.008, w.habit === 'clip' ? 0.006 : 0.016) })
    const loud = (b.stress ? 1 : 0.72) * (b.end === '!' ? 1.15 : 1) * (1 + r() * 0.08) * (b.v === 'i' || b.v === 'u' ? 1.15 : b.v === 'm' ? 0.6 : 1), rest = b.last || w.habit === 'clip' ? 0 : 0.16
    amp.gain.setTargetAtTime(b.way === 'nose' ? loud * 0.45 : b.way === 'none' ? loud * 0.5 : 0.02, t, 0.006); amp.gain.setTargetAtTime(loud, on, w.habit === 'clip' ? 0.004 : 0.011); amp.gain.setTargetAtTime(loud * rest, off, w.habit === 'clip' ? 0.008 : 0.02)
    if (b.way === 'stop' || b.way === 'hiss') {
      const lisp = w.habit === 'lisp', long = b.way === 'hiss', top = (long ? (lisp ? 0.34 : 0.2) : 0.26) * (0.6 + 0.4 * m.loud)
      wayF.frequency.setValueAtTime(long ? (lisp ? 1900 : 3900) : 1500 + 900 * d.rnd(), t); way.gain.setTargetAtTime(top, t, long ? 0.008 : 0.001); way.gain.setTargetAtTime(0, t + (long ? open * (lisp ? 1.5 : 1) : 0.008), 0.008)
    }
    t += len; n++
  }
  const end = t + 0.09, level = TRIM[who] * m.loud; last.gain.setValueAtTime(level, at); amp.gain.setTargetAtTime(0, t, 0.02)
  for (const s of [src, air, ...wob]) { if (s === air) air.start(at, d.rnd() * 3); else s.start(at); s.stop(end) }
  return { end, stop: (when) => { last.gain.cancelScheduledValues(when); last.gain.setTargetAtTime(0, when, 0.012); for (const s of [src, air, ...wob]) try { s.stop(when + 0.08) } catch { /* it had finished */ } } }
}
/** Measured with tools/listen.mjs so that everybody speaks equally loud (Aina a little less: she is hiding). */
const TRIM: Record<HeadId | 'off', number> = { martina: 0.44, marti: 0.77, nil: 1.01, pol: 0.69, queralt: 0.51, jan: 0.53, bruna: 0.53, biel: 0.64, aina: 0.68, remei: 0.6, page: 0.5, melcior: 1.15, gaspar: 0.86, baltasar: 1.21, dad: 0.92, mum: 0.59, nassos: 0.63, fumera: 1.03, off: 0.39 }
