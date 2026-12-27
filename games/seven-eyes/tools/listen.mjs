// The ears of whoever cannot hear: renders every sound of the game offline, measures it and fails what is silent, clipped, harsh or mistaken for another.
//   npx vite --port 5207 --strictPort &   then   node tools/listen.mjs [folder for the wav files]
import { chromium } from '@playwright/test'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const out = process.argv[2], url = process.env.GAME_URL ?? 'http://localhost:5207/', SR = 44100, bad = []
const b = await quiet(chromium).launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message)); await p.routeWebSocket(/./, () => {}); /* somebody else saving a file must not reload the page */ await p.goto(url); await p.waitForFunction(() => window.__game)
const events = await p.evaluate(async () => { window.A = await import('/src/audio.ts'); return { names: (await import('/src/events.ts')).EVENTS, effects: A.demo.effects, carol: A.demo.carol } })
if (out) mkdirSync(out, { recursive: true })
async function render(name, seconds = 0, seed = 7) {
  const s = await p.evaluate(async ([n, l, k]) => { const x = (await A.renderDemo(n, l, k)).getChannelData(0), u = new Uint8Array(x.buffer, x.byteOffset, x.byteLength); let r = ''; for (let i = 0; i < u.length; i += 32768) r += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(r) }, [name, seconds, seed])
  const buf = Buffer.from(s, 'base64'), x = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)); if (out && seed === 7) wav(`${out}/${name.replace(/[^\w-]+/g, '_').slice(0, 60)}.wav`, x); return x
}
function wav(path, x) { const h = Buffer.alloc(44 + x.length * 2); h.write('RIFF', 0); h.writeUInt32LE(36 + x.length * 2, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) h.writeInt16LE(Math.max(-1, Math.min(1, x[i])) * 32767, 44 + i * 2); writeFileSync(path, h) }
const dB = (v) => 20 * Math.log10(Math.max(v, 1e-6)), N = 2048
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let k = n >> 1; for (; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]] } } for (let l = 2; l <= n; l <<= 1) for (let i = 0; i < n; i += l) for (let k = 0; k < l / 2; k++) { const a = -2 * Math.PI * k / l, c = Math.cos(a), s = Math.sin(a), q = i + k + l / 2, r = re[q] * c - im[q] * s, m = re[q] * s + im[q] * c; re[q] = re[i + k] - r; im[q] = im[i + k] - m; re[i + k] += r; im[i + k] += m } }
/** Peak, loudness of the part that sounds, length, centre of the spectrum, share in the band a phone plays, share above 6 kHz. */
function measure(x) {
  let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v)); const F = 441, fr = []; for (let i = 0; i + F <= x.length; i += F) { let s = 0; for (let k = 0; k < F; k++) s += x[i + k] ** 2; fr.push(s / F) }
  const top = Math.max(...fr), on = fr.map((v) => v > top * 1e-3), a = on.indexOf(true), z = on.lastIndexOf(true), act = fr.filter((_, i) => on[i]), rms = Math.sqrt(act.reduce((s, v) => s + v, 0) / act.length)
  const pow = new Float64Array(N / 2); for (let i = 0; i + N <= x.length; i += N / 2) { const re = new Float64Array(N), im = new Float64Array(N); for (let k = 0; k < N; k++) re[k] = x[i + k] * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / N)); fft(re, im); for (let k = 0; k < N / 2; k++) pow[k] += re[k] ** 2 + im[k] ** 2 }
  const f = (k) => k * SR / N, sum = (lo, hi) => pow.reduce((s, v, k) => s + (f(k) >= lo && f(k) < hi ? v : 0), 0), all = sum(0, SR)
  const mel = Array.from({ length: 16 }, (_, i) => 200 * 1.24 ** i).map((lo) => 10 * Math.log10(sum(lo, lo * 1.24) / all + 1e-5))
  return { peak: dB(peak), rms: dB(rms), len: (z - a + 1) / 100, start: a / 100, centre: pow.reduce((s, v, k) => s + v * f(k), 0) / all, phone: sum(300, 3000) / all, phoneDb: dB(rms) + 10 * Math.log10(sum(300, 3000) / all), high: sum(6000, SR) / all, mel }
}
/** Pitch by autocorrelation, between lo and hi. */
function pitch(x, at, lo, hi, W = 1536) { let best = 0, bl = 0, e0 = 0; const r = []; for (let k = 0; k < W; k++) e0 += (x[at + k] ?? 0) ** 2; if (e0 / W < 1e-5) return null; const a = Math.floor(SR / hi), z = Math.ceil(SR / lo); for (let l = a - 1; l <= z + 1; l++) { let s = 0, e = 0; for (let k = 0; k < W; k++) { const y = x[at + k + l] ?? 0; s += (x[at + k] ?? 0) * y; e += y * y } r[l] = s / Math.sqrt(e0 * e + 1e-12) } for (let l = a; l <= z; l++) best = Math.max(best, r[l]); for (let l = a; l <= z; l++) if (r[l] > best * 0.93 && r[l] >= r[l - 1] && r[l] >= r[l + 1]) { bl = l; break } if (!bl || best < 0.45) return null; const d = (r[bl - 1] - r[bl + 1]) / (2 * (r[bl - 1] - 2 * r[bl] + r[bl + 1])); return SR / (bl + d) }
const n1 = (v) => v.toFixed(1), rows = [], row = (name, m, extra = '') => { rows.push(`| ${name} | ${n1(m.peak)} | ${n1(m.rms)} | ${m.len.toFixed(2)} | ${Math.round(m.centre)} | ${Math.round(m.phone * 100)} % | ${(m.high * 100).toFixed(1)} % |${extra}`) }, HEAD = '| Sound | Peak dBFS | Loudness dB (RMS while it sounds) | Length s | Centre Hz | 300-3000 Hz | Over 6 kHz |', LINE = '|---|---|---|---|---|---|---|'
const check = (ok, what) => { if (!ok) bad.push(what) }, basic = (name, m) => { check(m.peak < -0.4, `${name} clips (${n1(m.peak)})`); check(m.peak > -34, `${name} is silent`); check(m.high < 0.05, `${name} is harsh`); check(m.phoneDb > -40, `${name} cannot be heard on a phone`) }

// ---- Voices
const people = ['martina', 'marti', 'nil', 'pol', 'queralt', 'jan', 'bruna', 'biel', 'aina', 'remei', 'page', 'melcior', 'gaspar', 'baltasar', 'dad', 'mum', 'nassos', 'fumera', 'off'], V = {}
rows.push('## Voices', '', 'One same line for everybody. Pitch: the median of what was measured.', '', HEAD + ' Pitch Hz | Noise |', LINE + '---|---|')
for (const w of people) {
  const xs = []; for (const s of [7, 8, 9]) xs.push(await render(`voice:${w}`, 0, s)); const ms = xs.map(measure), m = { ...ms[0], rms: ms.reduce((s, q) => s + q.rms, 0) / 3, peak: Math.max(...ms.map((q) => q.peak)), centre: ms.reduce((s, q) => s + q.centre, 0) / 3, mel: ms[0].mel.map((_, i) => ms.reduce((s, q) => s + q.mel[i], 0) / 3) }
  const f = []; let frames = 0; for (const x of xs) for (let i = 2205; i < x.length - 4000; i += 662) { let e = 0; for (let k = 0; k < 600; k++) e += x[i + k] ** 2; if (e / 600 < 1e-4) continue; frames++; const q = pitch(x, i, 65, 800, 1024); if (q) f.push(q) } f.sort((a, z) => a - z)
  m.f0 = f[f.length >> 1] ?? 0; m.noise = 1 - f.length / frames; V[w] = m; basic(`voice ${w}`, m); row(w, m, ` ${Math.round(m.f0)} | ${Math.round(m.noise * 100)} % |`)
}
rows.push('', 'Nearest neighbours: semitones between pitches and dB between average spectra (16 bands). The two add up: asked, 3 semitones, or 4 dB, or some of each.', '')
const pairs = []; people.forEach((a, i) => people.slice(i + 1).forEach((c) => { const st = Math.abs(12 * Math.log2(V[a].f0 / V[c].f0)), t = Math.sqrt(V[a].mel.reduce((s, v, k) => s + (v - V[c].mel[k]) ** 2, 0) / 16); pairs.push({ a, c, st, t, d: Math.hypot(st / 3, t / 4) }); check(Math.hypot(st / 3, t / 4) >= 1, `${a} and ${c} sound alike (${n1(st)} st, ${n1(t)} dB)`) }))
for (const q of pairs.sort((a, z) => a.d - z.d).slice(0, 8)) rows.push(`- ${q.a} / ${q.c}: ${n1(q.st)} semitones, ${n1(q.t)} dB`)
rows.push('', '### Moods, on Martina', '', HEAD + ' Pitch Hz |', LINE + '---|')
for (const mood of ['calm', 'smile', 'smug', 'swear', 'nervous', 'shock', 'collapse', 'think', 'excuse', 'proud', 'sulk', 'sweet', 'sleepy', 'whisper', 'shout', 'eat', 'weep']) { const x = await render(`voice:martina:${mood}`), m = measure(x), f = []; for (let i = 2205; i < x.length - 4000; i += 662) { const q = pitch(x, i, 120, 900, 1024); if (q) f.push(q) } f.sort((a, z) => a - z); basic(`mood ${mood}`, m); row(mood, m, ` ${mood === 'whisper' ? '-' : Math.round(f[f.length >> 1] ?? 0)} |`) }
for (const [who, text] of [['martina', 'Eh!'], ['jan', '…'], ['pol', 'Bee.'], ['off', 'Hey! Swear on your own!'], ['queralt', '¿Y qué? 3']]) { const m = measure(await render(`voice:${who}::${text}`)); basic(`line "${text}"`, m) }

// What the punctuation and the moods promise, heard in the pitch.
const line = async (n) => { const x = await render(n), f = []; for (let i = 2205; i < x.length - 4000; i += 441) { const q = pitch(x, i, 100, 1100, 1024); if (q) f.push(12 * Math.log2(q / 440)) } const mid = (l) => [...l].sort((a, z) => a - z)[l.length >> 1], k = Math.ceil(f.length / 4); let jump = 0; for (let i = 1; i < f.length; i++) jump += Math.abs(f[i] - f[i - 1]); return { mid: mid(f), rise: mid(f.slice(-6)) - mid(f.slice(0, k)), run: mid(f.slice(-k)) - mid(f.slice(0, k)), restless: jump / f.length } }
{
  const say = (w, m, t) => line(`voice:${w}:${m}:${t}`), base = 'I tu què en saps de tot això', a = await say('bruna', 'calm', base + '.'), q = await say('bruna', 'calm', base + '?'), s = await say('bruna', 'calm', base + '!'), c = await say('bruna', 'collapse', base + '.'), v = await say('bruna', 'nervous', base + '.')
  rows.push('', '### What bends it, on Bruna', '', `- "?" ends ${n1(q.rise)} semitones over its start; "." ends ${n1(a.rise)}.`, `- "!" sits ${n1(s.mid - a.mid)} semitones higher.`, `- Collapse sinks ${n1(c.run)} semitones along the line; calm ${n1(a.run)}.`, `- Nervous moves ${n1(v.restless)} semitones every 10 ms; calm ${n1(a.restless)}.`)
  check(q.rise > a.rise + 3, '"?" does not rise'); check(s.mid > a.mid + 1, '"!" does not jump'); check(c.run < a.run - 3, 'collapse does not sink'); check(v.restless > a.restless * 1.15, 'nervous does not wobble')
}
// ---- Effects
rows.push('', '## Effects', '', HEAD, LINE); const E = {}
for (const e of events.effects) { const m = measure(await render(`sfx:${e}`)); E[e] = m; basic(e, m); row(e, m); check(m.start < 0.12, `${e} answers late (${m.start - 0.05} s)`) }
for (const [v, n] of [[1, 'silver'], [2, 'gold']]) { const m = measure(await render(`sfx:seal:${v}`)); basic(`seal ${n}`, m); row(`seal, ${n}`, m) }
for (const v of [2, 12, -12]) { const m = measure(await render(`sfx:scrub:${v}`, 1)); basic(`scrub ${v}`, m); row(`scrub at ${v} s/s`, m) }
const by = { press: 'ratchet', talk: 'voices' }; for (const e of events.names) check(E[by[e] ?? e] || e === 'talk', `event ${e} has no sound`)

for (const e of ['point', 'lever', 'coal', 'present', 'breaks', 'nothing', 'shut', 'wash', 'right', 'wrong', 'page', 'seal', 'eyeopen']) check(E[e].phone > 0.4, `${e} is lost on a phone (${Math.round(E[e].phone * 100)} %)`)
// ---- Music
rows.push('', '## Music', '', 'With the fire and the wind.', '', HEAD, LINE); const M = {}
for (const q of ['title', 'case', 'case:1', 'thinking', 'morning', 'kings']) { const m = measure(await render(`music:${q}`)); M[q] = m; basic(`music ${q}`, m); row(q === 'case' ? 'case, four players' : q === 'case:1' ? 'case, one player left' : q, m) }
{ const m = measure(await render('mix')); basic('mix', m); row('a whole scene (mix)', m) }
// The tune, note by note, against the printed score (Els Fassers), typed here on its own: do re mi in C, an octave from do to do'.
const SHEET = { a: 'mi re do sol do’ la sol mi do fa mi re do', b: 'do’ do’ si si la la sol do’ do’ si si la la sol mi fa sol la sol mi fa sol la sol mi fa sol mi fa sol mi fa sol sol la sol mi do fa mi re do' }, SOL = { do: 60, re: 62, mi: 64, fa: 65, sol: 67, la: 69, si: 71, 'do’': 72 }
for (const lead of ['strings', 'flabiol', 'reed']) {
  const x = await render(`melody:${lead}`), up = lead === 'flabiol' ? 14 : 2; let t = 0.1, ok = 0, n = 0, worst = 0
  for (const part of ['a', 'a', 'b']) { const want = SHEET[part].split(' '); check(want.length === events.carol[part].length, `carol ${part}: number of notes`); events.carol[part].forEach(([, len], i) => { const f = pitch(x, Math.floor((t + 0.045) * SR), 130, 1500, 1400), midi = f ? 69 + 12 * Math.log2(f / 440) : 0, off = (midi - SOL[want[i]] - up) * 100; n++; worst = Math.max(worst, Math.abs(off)); if (Math.abs(off) < 35) ok++; else bad.push(`carol by ${lead}, ${part}${i + 1}: wanted ${SOL[want[i]] + up}, heard ${midi.toFixed(2)}`); t += len * 0.25 }) }
  rows.push(lead === 'strings' ? '' : null, `- The carol by the ${lead}: ${ok} of ${n} notes right, the worst ${Math.round(worst)} cents away.`)
}
const mean = (l) => l.reduce((s, v) => s + v, 0) / l.length, vs = mean(people.slice(0, 14).map((w) => V[w].rms)), fx = mean(['lever', 'coal', 'present', 'breaks', 'point', 'nothing', 'right', 'wrong', 'page', 'seal'].map((e) => E[e].rms)), mu = mean(Object.values(M).map((m) => m.rms))
rows.push('', '## Balance', '', `Voices ${n1(vs)} dB, the big effects ${n1(fx)} dB, music ${n1(mu)} dB: ${n1(vs - mu)} dB under the voices, and 7 dB more while somebody talks.`); check(vs - mu > 9 && vs - mu < 18, `music is ${n1(vs - mu)} dB under the voices`)
console.log(rows.filter((r) => r !== null).join('\n')); console.log(bad.length ? `\nFAILED\n- ${bad.join('\n- ')}` : '\nEverything passes.'); await b.close(); process.exitCode = bad.length ? 1 : 0
