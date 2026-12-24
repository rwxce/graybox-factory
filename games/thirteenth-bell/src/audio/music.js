// The lullaby of Iria and Nil, eight bars of three, and what the title, Vesper, the duel and the endings make of it.
// The notes, written out for people, are in design/sound.md.
import { hum } from "./speech.js";

const hz = (n) => 440 * 2 ** ((n - 69) / 12);
// [midi, beats] bar by bar. D minor, with no leading note: it never quite comes home.
export const TUNE = [[[62, 2], [65, 1]], [[69, 2], [67, 1]], [[65, 1], [64, 1], [62, 1]], [[64, 3]], [[65, 2], [69, 1]], [[72, 2], [70, 1]], [[69, 1], [67, 1], [64, 1]], [[62, 3]]];
// The two bowed notes under each bar, and the string that walks through it.
const PAD = [[50, 57], [53, 60], [46, 53], [45, 52], [50, 57], [53, 57], [43, 50], [50, 57]];
const WALK = [[50, 57, 65], [53, 60, 65], [46, 53, 62], [45, 52, 64], [50, 57, 65], [53, 60, 69], [43, 55, 62], [50, 57, 62]];

/** The tune as notes for a mouth, in seconds. */
export const sung = (beat, shift = 0, from = 0, to = 8) => { const out = []; let t = 0; TUNE.forEach((bar, i) => { for (const [n, b] of bar) { if (i >= from && i < to) out.push({ hz: hz(n + shift), t: t * beat, len: b * beat }); if (i >= from) t += b; } }); return out; };

// Every eight bars is a verse. What each verse brings: walk (string underneath), lead (string on the tune), hum, pulse.
const PIECES = {
  title: { beat: 1.12, level: 1, verses: [{ walk: 0.5 }, { walk: 0.6, lead: 1 }, { walk: 0.5, hum: 1 }], bell: true },
  vesper: { beat: 1.02, level: 0.62, verses: [{ walk: 0.7, lead: 0.8 }, { walk: 0.6 }, { walk: 0.5, hum: 0.8 }, { walk: 0.4 }] },
  duel: { beat: 0.8, level: 0.85, verses: [{ walk: 0.7, pulse: 0.8 }, { walk: 0.7, lead: 1, pulse: 1 }, { walk: 0.8, lead: 0.7, pulse: 1, hum: 0.55 }], bell: true },
  end: { beat: 1.2, level: 1, verses: [{ hum: 1 }, { walk: 0.6, lead: 0.7 }, { walk: 0.6, hum: 0.9 }] },
};

export function createMusic(d, kind) {
  const p = PIECES[kind], out = d.gain(0, d.music), mine = new Set(), start = d.now + 0.4;
  let beat = 0, over = false;
  out.gain.setTargetAtTime(p.level, d.now, 0.8);
  const shot = (o) => { const s = d.shot({ to: out, room: d.hall, rank: 3, wet: 0.4, ...o }); mine.add(s); s.done = () => mine.delete(s); return s; };
  const string = (n, t, g) => { const high = n >= 60, base = high ? 24000 / 81.5 : 24000 / 163.5; shot().play(high ? "stringHigh" : "string", { t, g, rate: hz(n) / base }); };
  function play(i, t) {
    const verse = p.verses[Math.floor(i / 24) % p.verses.length], bar = Math.floor(i / 3) % 8, k = i % 3, len = p.beat;
    if (k === 0) PAD[bar].forEach((n, j) => {
      const s = shot({ wet: 0.5 }), dark = s.filter("lowpass", kind === "duel" ? 760 : 620, 0.5);
      s.play("bow", { t, g: (j ? 0.075 : 0.1) * (0.9 + 0.2 * d.rnd()), rate: hz(n) / 147, a: len * 0.9, loop: true, cut: len * 2.7, d: len * 1.6, offset: d.rnd() * 1.9, to: dark });
    });
    if (verse.walk) string(WALK[bar][k], t + d.rnd() * 0.015, 0.3 * verse.walk * (k ? 0.75 : 1));
    if (verse.lead) { let at = 0; for (const [n, b] of TUNE[bar]) { if (at === k) string(n + (kind === "duel" ? 0 : 12), t + 0.012, 0.42 * verse.lead); at += b; } }
    if (verse.hum && i % 24 === 0) { const s = hum(d, sung(p.beat).map((n) => ({ ...n, t: n.t + t })), { size: 1.05, level: 0.2 * verse.hum, wet: 0.6, to: out, room: d.hall }); mine.add(s); s.done = () => mine.delete(s); }
    if (verse.pulse) for (const [w, g] of k === 0 ? [[0, 1], [0.34, 0.6]] : k === 2 ? [[0.5, 0.45]] : []) shot({ wet: 0.12 }).play("drum", { t: t + w * len, g: 0.34 * g * verse.pulse, rate: 0.74 }); // a heart
    if (p.bell && i % 24 === 0) shot({ wet: 0.2, deep: 0.3 }).play("bell", { t, g: kind === "duel" ? 0.2 : 0.09 });
  }
  return {
    kind,
    tick() { while (!over && start + beat * p.beat < d.now + 0.9) { play(beat, Math.max(0, start + beat * p.beat - d.now)); beat++; } },
    stop(fade = 1.6) {
      over = true;
      out.gain.cancelScheduledValues(d.now); out.gain.setTargetAtTime(0, d.now, fade / 4);
      for (const s of mine) s.stop(fade * 1.4);
      return () => out.disconnect();
    },
  };
}
