// The voices. A line is read as its vowels and nothing else (../vowels.js); commas and stops are its silences.
// A throat and a breath go through three formant filters. Nobody here is meant to be cute: low, slow, close to breathing.
import { vowels } from "../vowels.js";

const FORMS = { a: [740, 1220, 2450], e: [500, 1650, 2450], i: [330, 1950, 2700], o: [500, 880, 2350], u: [350, 720, 2200], m: [270, 950, 2050] };

/** text, lang → [{ v, stress, last }] and [{ gap }] in the order they are said. */
export function read(text, lang) {
  const out = [];
  for (const [token] of String(text).matchAll(/…|\.{3}|[,;:.!?]+|[\p{L}’'·]+|\p{N}/gu)) {
    if (/^[^\p{L}\p{N}]/u.test(token)) { const last = out.findLast((b) => b.v); if (last && !/^[,;:]/.test(token)) last.last = true; out.push({ gap: /^(…|\.{3})/.test(token) ? 3 : /^[,;:]/.test(token) ? 1.1 : 2 }); continue; }
    const said = vowels(token, lang), strong = Math.max(0, said.length - (/[aeiou]s?$/i.test(token) ? 2 : 1));
    if (!said.length) said.push("m");
    said.forEach((v, i) => out.push({ v, stress: i === strong && token.length > 2, ends: i === said.length - 1 }));
  }
  while (out.length && out.at(-1).gap) out.pop();
  const last = out.findLast((b) => b.v); if (last) last.last = true;
  return out.length ? out : [{ v: "m", stress: false, last: true }];
}

// pitch in Hz; size: of the mouth, under 1 is a bigger body; breath: air beside the voice; slot: seconds a vowel would like;
// dark: where the low-pass sits; span: semitones a stressed vowel climbs; fall: how far the line sinks.
const WHO = {
  drowned: { pitch: 74, size: 0.84, breath: 0.5, slot: 0.25, dark: 2300, span: 1.2, fall: 3, slur: 0.05, level: 0.62, wet: 0.35 },
  nil: { pitch: 104, size: 0.95, breath: 0.9, slot: 0.17, dark: 1150, span: 1, fall: 2.2, slur: 0.045, level: 0.29, wet: 0.16 },
  oda: { pitch: 138, size: 1.02, breath: 1.1, slot: 0.185, dark: 1150, span: 0.9, fall: 2.6, slur: 0.05, level: 0.29, wet: 0.16 },
  corb: { pitch: 86, size: 0.9, breath: 1, slot: 0.18, dark: 1050, span: 0.7, fall: 1.8, slur: 0.05, level: 0.32, wet: 0.16 },
  elna: { pitch: 158, size: 1.08, breath: 1.2, slot: 0.17, dark: 1200, span: 1, fall: 2.4, slur: 0.05, level: 0.27, wet: 0.16 },
  iria: { pitch: 174, size: 1.1, breath: 1.2, slot: 0.16, dark: 1250, span: 1.1, fall: 2.4, slur: 0.045, level: 0.26, wet: 0.16 },
  child: { pitch: 208, size: 1.2, breath: 1.6, slot: 0.185, dark: 1200, span: 0.8, fall: 2, slur: 0.055, level: 0.23, wet: 0.22 },
};
export const SPEAKERS = Object.keys(WHO);

const waves = new WeakMap();
/** A tired throat: a buzz that gives up towards the top. */
function throat(ctx) {
  if (!waves.has(ctx)) { const n = 36, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) im[i] = (i % 2 ? 1 : 0.85) / i ** 1.15; waves.set(ctx, ctx.createPeriodicWave(re, im)); }
  return waves.get(ctx);
}

/** The throat, the breath and the three filters; returns what the reading moves. */
function mouth(d, s, { pitch, size, breath, voices = [1], at, dest }) {
  const amp = s.gain(0, dest), mix = s.gain(1), pitches = [];
  mix.disconnect();
  const forms = [1, 0.8, 0.35].map((k, i) => { const b = s.filter("bandpass", 500 * (i + 1) * size, [3, 5, 6][i], s.gain(k, amp)); mix.connect(b); return b; });
  mix.connect(s.filter("lowpass", pitch * 2.4, 0.5, s.gain(0.16, amp))); // the chest
  const oscs = voices.map((k) => { const o = d.ctx.createOscillator(); o.setPeriodicWave(throat(d.ctx)); o.connect(s.gain(0.8 / voices.length, mix)); pitches.push([o.frequency, k]); return o; });
  const air = d.ctx.createBufferSource(); air.buffer = d.buffer("white"); air.loop = true; air.connect(s.gain(breath * 0.55, mix));
  const slow = d.ctx.createOscillator(), depth = s.gain(9, null); slow.frequency.value = 4.3; slow.connect(depth); for (const o of oscs) depth.connect(o.detune);
  return {
    amp: amp.gain, forms, slow,
    pitch(hz, t, glide) { for (const [p, k] of pitches) p.setTargetAtTime(hz * k, t, glide); },
    first(hz) { for (const [p, k] of pitches) p.setValueAtTime(hz * k, at); },
    run(end) { for (const o of [...oscs, slow]) s.add(o, at, end); s.add(air, at, end, d.rnd() * 1.5); },
  };
}

/**
 * Says a line. moan: still under water, at most a few seconds, only its shape is left. at: where, for the Drowned of a street.
 * Returns the shot; its `ends` is the time it ends.
 */
export function say(d, who, text, lang, { moan = false, at = null, level = 1, late = 0, rise = 0 } = {}) {
  const w = WHO[who] ?? WHO.iria, deep = who === "drowned" || !WHO[who]; let bits = read(text, lang);
  if (moan) bits = bits.slice(0, 13); // a long line would still be moaning when the blow comes
  const s = d.shot({ at, near: 5, gain: 1, wet: w.wet, deep: deep ? 0.12 : 0, rank: moan ? 1 : 3 });
  if (!s) return null; // too much is sounding for one more moan
  const start = d.now + 0.02 + late, count = bits.filter((b) => b.v).length, r = () => d.rnd() * 2 - 1;
  const gap = deep ? 0.13 : 0.12;
  let slot = w.slot * (moan ? 1.15 : 1);
  if (moan) slot = Math.min(slot, 3.4 / count);
  else if (!deep) slot = Math.max(slot, Math.min(slot * 1.35, (String(text).length * 0.058) / count)); // about as long as it takes to read

  // Out of the mouth and into the water.
  const out = s.gain(w.level * level * (moan ? 1.25 : 1)), dark = s.filter("lowpass", moan ? 680 : w.dark, moan ? 1.1 : 0.6, out);
  const m = mouth(d, s, { pitch: w.pitch, size: w.size, breath: w.breath * (moan ? 0.55 : 1), voices: deep ? [1, 0.988, 0.5] : [1], at: start, dest: dark });
  if (moan) { const swell = s.gain(210, null); m.slow.connect(swell); swell.connect(dark.frequency); }

  let t = start, n = 0;
  m.first(w.pitch * 2 ** (1.5 / 12)); m.amp.setValueAtTime(0, start);
  for (const b of bits) {
    if (b.gap) { m.amp.setTargetAtTime(0, t, moan ? 0.12 : 0.07); t += b.gap * gap; continue; }
    const len = slot * (b.stress ? 1.15 : 0.92) * (b.last ? 1.7 : 1) * (1 + r() * 0.06), k = count > 1 ? n / (count - 1) : 0.5, slur = w.slur * (moan ? 1.9 : 1);
    const up = (0.5 - k) * w.fall + (b.stress ? w.span : 0) + r() * 0.25 + rise * k - (b.last ? 1 : 0);
    m.pitch(w.pitch * 2 ** (up / 12), t, slur * 1.3);
    m.forms.forEach((f, i) => f.frequency.setTargetAtTime(FORMS[b.v][i] * w.size, t, slur));
    m.amp.setTargetAtTime((b.stress ? 1 : 0.78) * (b.v === "m" ? 0.6 : 1), t, moan ? 0.09 : 0.045);
    if (b.ends && !b.last) m.amp.setTargetAtTime(0.42, t + len * 0.8, 0.05); // words lean on one another
    if (b.last) m.amp.setTargetAtTime(0, t + len * 0.55, moan ? 0.2 : 0.12);
    t += len; n++;
  }
  s.ends = t + (moan ? 1 : 0.6);
  m.run(s.ends);
  if (deep) s.play("bubbles", { t: start - d.now, g: (moan ? 0.2 : 0.1) * level, rate: 0.8, a: 0.4, loop: true, cut: t - start, d: 0.5, offset: d.rnd() * 3, to: s.filter("lowpass", moan ? 900 : 1600, 0.6) });
  return s;
}

/** A tune with the mouth shut. notes: [{ hz, t, len }], seconds from now. */
export function hum(d, notes, { size = 1, breath = 0.8, level = 0.3, dark = 1300, wet = 0.4, at = null, to, room, near = 6, deep = 0 } = {}) {
  const s = d.shot({ at, near, wet, deep, rank: 3, to, room }), start = d.now + 0.01, end = notes.at(-1).t + notes.at(-1).len;
  const m = mouth(d, s, { pitch: notes[0].hz, size, breath, at: start, dest: s.filter("lowpass", dark, 0.6, s.gain(level)) });
  m.first(notes[0].hz * 0.97); m.amp.setValueAtTime(0, start);
  FORMS.m.forEach((f, i) => m.forms[i].frequency.setValueAtTime(f * size * [1.25, 0.9, 1][i], start));
  notes.forEach(({ hz, t, len }, i) => {
    const on = start + t;
    m.pitch(hz, on, i ? 0.055 : 0.03); m.amp.setTargetAtTime(len > 1.5 ? 1 : 0.85, on, 0.09); m.amp.setTargetAtTime(0.35, on + len * 0.78, 0.12); // each note sinks before the next
    m.forms[0].frequency.setTargetAtTime((i % 2 ? 330 : 390) * size, on, 0.12);
  });
  m.amp.setTargetAtTime(0, start + end - 0.25, 0.12);
  m.run(start + end + 0.7);
  return s;
}
