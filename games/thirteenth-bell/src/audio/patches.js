// The answer of every event of design/feel.md. Each takes the desk and the event; times are seconds from now.
// What the fight must say to the ear, on any speaker: windLight is TEETH that climb, windHeavy is BREATH over a drone that sinks,
// `now` light is a thin RING, `now` heavy is a SKIN. Nothing else in the game may use those four.
import { say } from "./speech.js";

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// What a Drowned says when nobody wrote it a line; only the vowels are ever heard.
const UNWRITTEN = { noticed: "La llum. Torna-la.", kneel: "Prou. Prou.", spare: "Gràcies, petita." };

/** A Drowned speaks from where it stands. e.clear: night 4 on, when the words can be understood. */
function speaks(d, e, kind, o) {
  const text = e.text ?? UNWRITTEN[kind];
  if (text) say(d, e.who ?? "drowned", text, e.text ? e.lang : "ca", { moan: !e.clear, at: e, ...o });
}
const wade = (d, s, depth, g) => { s.noise({ f: 420, f2: 1000, q: 0.8, a: 0.09, d: 0.3, g: 0.5 * g }); s.play("bubbles", { g: 0.2 * g * clamp(depth), t: 0.05, cut: 0.18, d: 0.2, offset: d.rnd() * 3 }); };
const foot = (d, depth, g) => {
  const s = d.shot({ gain: g, wet: 0.22, rank: 0 }); if (!s) return;
  const v = d.range(0.88, 1.12);
  if (depth > 0.3) return wade(d, s, depth, 0.8 + 0.3 * depth);
  s.noise({ f: 900 * v, f2: 420, q: 0.9, a: 0.003, d: 0.07, g: 0.5 }); s.tone({ f: 128 * v, f2: 70, d: 0.08, g: 0.3 });
  s.noise({ f: 2600 * v, f2: 3600, q: 1.1, t: 0.03, a: 0.012, d: 0.09, g: 0.13 + depth * 0.5 });
};
/** The breath of an ember: up when it is taken, down when it is given or goes out. */
const breath = (s, up, g, len = 0.6) => { s.noise({ f: up ? 420 : 2300, f2: up ? 2500 : 380, q: 0.9, a: up ? len * 0.5 : len * 0.15, d: len, g }); s.play("fire", { g: g * 0.9, a: 0.05, cut: len * 0.8, d: len, offset: 1 }); };
const strike = (d, e, late) => {
  const n = clamp(e.stroke ?? (late ? 9 : 1), 1, 13), k = (n - 1) / 12, crack = clamp((n - 8) / 5);
  // The same bell each time. What changes is how much sea and stone there is between you and it.
  const s = d.shot({ gain: 0.36 + 0.34 * k + 0.14 * crack, wet: 0.12, deep: 0.8 - 0.3 * k, rank: 2 });
  const open = s.filter("lowpass", 1300 + 1500 * k + 2700 * crack, 0.5);
  s.play("bell", { g: 0.75, a: late ? 0.002 : 0.012, to: open });
  if (crack) {
    s.play("cracked", { g: 0.16 + 0.34 * crack, to: open });
    s.noise({ from: "sea", type: "lowpass", f: 170, f2: 240 + 420 * crack, f3: 150, q: 0.5, t: 0.15, a: 1.5, hold: 0.4 + crack, d: 3 + 1.5 * crack, g: 0.35 + 0.4 * crack });
    s.noise({ from: "sea", f: 330, f2: 620 + 300 * crack, f3: 330, q: 0.7, t: 0.3, a: 1.6, hold: 0.4 + crack, d: 2.6 + 1.5 * crack, g: 0.1 + 0.3 * crack });
  }
  d.dip(late ? 0.4 : 0.55, 1.6);
};

export const PATCHES = {
  stroke: (d, e) => strike(d, e, false),
  strokeLate: (d, e) => strike(d, e, true),
  step: (d, e) => foot(d, e.depth ?? 0, 0.2),
  run: (d, e) => foot(d, e.depth ?? 0, 0.32),
  foeStep(d, e) {
    const s = d.shot({ at: e, near: 3.5, gain: 0.5, wet: 0.3, rank: 0 }); if (!s) return;
    const v = d.range(0.9, 1.1);
    s.tone({ f: 105 * v, f2: 48, d: 0.16, g: 0.4 }); s.play("dull", { g: 0.4, rate: 1.1 * v }); s.noise({ f: 820, f2: 380, q: 0.8, d: 0.15, g: 1.1 });
    s.play("scrape", { t: 0.1, g: 0.14, rate: 0.42 * v, a: 0.04, cut: 0.12, d: 0.12, offset: d.rnd() }); // the coral settles, slower and lower than a blow's
  },
  stirs(d, e) {
    const s = d.shot({ at: e, gain: 0.5, wet: 0.35 }); if (!s) return;
    s.noise({ f: 480, f2: 700, f3: 380, q: 1.6, a: 0.3, d: 0.6, g: 0.55 }); s.play("bubbles", { g: 0.22, a: 0.15, cut: 0.5, d: 0.3, rate: 0.8, offset: d.rnd() * 3 });
  },
  behind(d, e) { // two wet breaths, close, on the side where he stands
    const s = d.shot({ at: e, near: 5, gain: 0.75, wet: 0.18 }); if (!s) return;
    for (const [t, g] of [[0, 0.7], [0.62, 0.95]]) { s.noise({ t, f: 420, f2: 760, f3: 330, q: 1.9, a: 0.16, d: 0.38, g }); s.play("bubbles", { t: t + 0.12, g: 0.24, a: 0.06, cut: 0.25, d: 0.2, rate: 0.7, offset: d.rnd() * 3 }); }
  },
  noticed(d, e) {
    speaks(d, e, "noticed", { rise: 3.5, level: 1.5 });
    const s = d.shot({ at: e, near: 6, gain: 0.42, wet: 0.4 }); if (!s) return;
    s.tone({ type: "sawtooth", f: 58, f2: 98, a: 0.5, hold: 0.2, d: 0.7, g: 0.4, lp: 620 }); s.tone({ type: "sawtooth", f: 61, f2: 104, a: 0.5, hold: 0.2, d: 0.7, g: 0.4, lp: 520 });
  },
  lost(d, e) { const s = d.shot({ at: e, gain: 0.5, wet: 0.35 }); s?.noise({ f: 760, f2: 260, q: 1.3, a: 0.14, d: 1.1, g: 0.6 }); },

  windLight(d, e) {
    const s = d.shot({ at: e, near: 6, gain: 0.95, wet: 0.12, rank: 2 });
    s.play("scrape", { g: 0.95, rate: 0.72, rate2: 1.85, a: 0.03, cut: 0.42, d: 0.07, offset: d.rnd() * 0.5 });
    s.noise({ f: 640, f2: 2100, q: 2.2, a: 0.16, hold: 0.24, d: 0.09, g: 0.6 }); s.tone({ type: "sawtooth", f: 300, f2: 760, a: 0.12, hold: 0.27, d: 0.09, g: 0.13, lp: 2400 }); // the body of it: teeth alone are thin
    if (e.text) speaks(d, e, "", { level: 0.4, late: 0.1 });
  },
  windHeavy(d, e) {
    const s = d.shot({ at: e, near: 6, gain: 0.95, wet: 0.25, rank: 2 });
    s.noise({ f: 330, f2: 760, q: 1.5, a: 0.62, d: 0.32, g: 1.15 }); // the breath goes in
    for (const f of [98, 99.3, 147]) s.tone({ type: "sawtooth", f, f2: f * 0.84, a: 0.3, hold: 0.45, d: 0.35, g: 0.17, lp: 900 }); // the drone sinks
    s.noise({ from: "sea", f: 1500, q: 0.6, t: 0.25, a: 0.2, d: 0.5, g: 0.12 }); // water runs off the blade
    if (e.text) speaks(d, e, "", { level: 0.4, late: 0.2 });
  },
  now(d, e) {
    const s = d.shot({ at: e, near: 7, gain: 1, wet: 0.12, rank: 2 });
    if (e.kind === "heavy") s.play("drum", { g: 0.95 }); else { s.play("glint", { g: 0.95 }); s.play("glint", { t: 0.09, g: 0.5, rate: 1.5 }); }
  },
  blow(d, e) {
    const s = d.shot({ at: e, near: 5, gain: 0.8, wet: 0.2 }); if (!s) return;
    if (e.kind === "heavy") { s.noise({ f: 900, f2: 260, q: 0.7, a: 0.03, d: 0.16, g: 1 }); s.tone({ f: 120, f2: 40, t: 0.05, d: 0.35, g: 0.8 }); s.play("splash", { t: 0.06, g: 0.75, rate: 0.8 }); s.play("dull", { t: 0.05, g: 0.4, rate: 0.7 }); }
    else s.noise({ f: 700, f2: 2900, f3: 1100, q: 1.1, a: 0.045, d: 0.13, g: 1.1 });
  },

  swing(d) { d.shot({ gain: 0.42, wet: 0.08 })?.noise({ f: 900, f2: 2300, f3: 1300, q: 1.6, a: 0.04, d: 0.1, g: 1.3 }); },
  guard(d) { const s = d.shot({ gain: 0.36, wet: 0.08 }); if (!s) return; s.noise({ f: 520, f2: 380, q: 1, a: 0.008, d: 0.08, g: 0.8 }); s.play("iron", { t: 0.03, g: 0.22, rate: 1.7, cut: 0.05, d: 0.08 }); },
  parry(d, e) {
    // Four things at once: the bite, the weight, the coral giving, and then the steel, which stays singing in the street.
    const s = d.shot({ gain: 1, wet: 0.5, deep: 0.3, rank: 2 });
    s.noise({ type: "highpass", f: 1800, q: 0.6, a: 0.001, d: 0.045, g: 0.75 }); s.tone({ f: 210, f2: 62, a: 0.002, d: 0.16, g: 0.5 });
    s.play("crack", { g: 0.4, rate: 1.25 });
    s.play("steel", { g: 0.95, rate: d.range(0.995, 1.005) });
    s.play("steel", { t: 0.085, g: 0.32, rate: 1.498, a: 0.02 }); // and a fifth over it, late: the blade answers
    d.dip(0.3, 0.9, 0.35);
  },
  block(d) { const s = d.shot({ gain: 0.85, wet: 0.14 }); if (!s) return; s.play("dull", { g: 0.9 }); s.noise({ type: "lowpass", f: 1100, f2: 260, a: 0.002, d: 0.13, g: 0.7 }); s.play("iron", { g: 0.16, rate: 0.62, cut: 0.05, d: 0.08 }); },
  guardBroken(d) {
    const s = d.shot({ gain: 0.95, wet: 0.16, rank: 2 });
    s.play("dull", { g: 0.95, rate: 0.78 }); s.play("iron", { g: 0.3, rate: 0.55 }); s.noise({ type: "lowpass", f: 1500, f2: 200, a: 0.002, d: 0.2, g: 0.7 });
    s.noise({ f: 900, f2: 1500, q: 1.8, t: 0.2, a: 0.16, d: 0.12, g: 0.65 }); s.noise({ f: 2300, q: 3, t: 0.2, a: 0.16, d: 0.1, g: 0.2 }); // her gasp
  },
  clang(d, e) { const s = d.shot({ gain: 0.75, wet: 0.14 }); if (!s) return; s.play("coral", { g: 0.95 }); s.play("dull", { g: 0.4, rate: 1.3, cut: 0.04, d: 0.06 }); s.noise({ f: 1500, d: 0.025, g: 0.6 }); },
  break(d, e) {
    const s = d.shot({ at: e, near: 6, gain: 0.95, wet: 0.35, rank: 2 }), last = e.need && e.breaks >= e.need;
    s.play("crack", { g: 0.95, rate: last ? 0.82 : 1 }); s.tone({ f: 150, f2: 45, d: 0.3, g: 0.8 }); s.play("splash", { t: 0.05, g: 0.5 });
    for (let i = 0; i < (last ? 6 : 3); i++) s.play("coral", { t: 0.16 + 0.07 * i + d.range(0, 0.05), g: 0.24 - 0.025 * i, rate: d.range(0.9, 1.7) }); // plates fall in the water
    d.dip(0.45, 0.6, 0.6);
  },
  kneel(d, e) {
    const s = d.shot({ at: e, near: 6, gain: 0.9, wet: 0.35, rank: 2 });
    s.tone({ f: 95, f2: 38, a: 0.004, d: 0.5, g: 0.9 }); s.play("dull", { g: 0.7, rate: 0.6 }); s.play("splash", { t: 0.03, g: 0.9, rate: 0.72 }); s.play("iron", { t: 0.12, g: 0.18, rate: 0.6 }); s.play("coral", { t: 0.3, g: 0.2, rate: 0.7 });
    speaks(d, e, "kneel", { late: 1.1, level: 1.1 });
    d.dip(0.3, 3.4, 0.16); // and the street holds its breath
  },
  finish(d, e) {
    const s = d.shot({ at: e, near: 6, gain: 0.9, wet: 0.4, rank: 2 });
    s.noise({ f: 1400, f2: 3600, f3: 900, q: 1, a: 0.02, d: 0.13, g: 0.9 }); s.play("crack", { t: 0.09, g: 0.7, rate: 1.15 }); s.tone({ f: 130, f2: 48, t: 0.09, d: 0.25, g: 0.6 });
    s.noise({ f: 820, f2: 300, q: 1.4, t: 0.5, a: 0.25, d: 1.6, g: 0.55 }); s.play("bubbles", { t: 0.8, g: 0.16, a: 0.3, cut: 0.7, d: 0.6, rate: 0.75, offset: 1 }); // the last breath, long
    d.dip(0.3, 1.8, 0.3);
  },
  spare(d, e) {
    const s = d.shot({ at: e, near: 9, gain: 0.8, wet: 0.5, deep: 0.35, rank: 2 });
    // One warm low note, D and its fifth, as if many hummed it. Nothing else below is in tune.
    for (const [f, g] of [[146.8, 0.4], [147.4, 0.3], [220.2, 0.2], [293.7, 0.2], [440.4, 0.13]]) s.tone({ type: "triangle", f, a: 0.7, hold: 1.1, d: 2.2, g });
    s.noise({ f: 440, q: 9, a: 0.8, hold: 0.8, d: 1.8, g: 0.35 });
    speaks(d, e, "spare", { late: 1.5, level: 1 });
    d.dip(0.4, 2.8, 0.3);
  },
  rises(d, e) { const s = d.shot({ at: e, gain: 0.7, wet: 0.3 }); if (!s) return; s.play("scrape", { g: 0.6, rate: 0.3, rate2: 0.46, a: 0.2, cut: 0.85, d: 0.3, to: s.filter("lowpass", 950, 0.6) }); s.play("splash", { t: 0.35, g: 0.35, rate: 0.7, a: 0.1 }); },
  surfaces(d, e) {
    const s = d.shot({ at: e, near: 14, gain: 1, wet: 0.45, rank: 2 }); if (!s) return;
    s.play("bubbles", { g: 0.7, a: 0.1, cut: 1, d: 0.6, rate: 0.55 }); s.noise({ type: "lowpass", f: 140, f2: 420, a: 0.9, hold: 0.5, d: 1.2, g: 0.8 });
    s.play("splash", { t: 1.1, g: 0.7, rate: 0.6, a: 0.1 }); s.play("scrape", { t: 1.4, g: 0.4, rate: 0.3, rate2: 0.42, a: 0.2, cut: 0.9, d: 0.4 });
  },
  shove(d) { const s = d.shot({ gain: 0.8, wet: 0.08 }); if (!s) return; s.play("dull", { g: 0.6, rate: 0.8 }); s.noise({ type: "lowpass", f: 700, f2: 200, a: 0.004, d: 0.18, g: 0.7 }); s.play("splash", { t: 0.12, g: 0.5, rate: 0.9 }); },
  bump(d, e) { d.shot({ at: e, near: 3, gain: 0.45, wet: 0.05 })?.noise({ type: "lowpass", f: 520, f2: 180, a: 0.006, d: 0.12, g: 0.8 }); },
  yields(d, e) { const s = d.shot({ at: e, near: 8, gain: 0.8, wet: 0.35, rank: 2 }); if (!s) return; s.play("scrape", { g: 0.5, rate: 0.6, rate2: 0.35, a: 0.1, cut: 0.7, d: 0.3 }); s.play("dull", { t: 0.7, g: 0.4, rate: 0.6 }); s.noise({ f: 420, f2: 240, q: 1.4, t: 0.5, a: 0.5, d: 0.7, g: 0.8 }); },
  spill(d) { const s = d.shot({ gain: 1.1, wet: 0.2, rank: 2 }); if (!s) return; s.play("splash", { t: 0.25, g: 0.35, rate: 1.5 }); s.noise({ f: 5200, f2: 1300, q: 0.8, t: 0.3, a: 0.01, d: 0.7, g: 0.55 }); s.tone({ type: "triangle", f: 587, f2: 392, t: 0.3, a: 0.02, d: 0.9, g: 0.14 }); },
  passes(d, e) { const s = d.shot({ at: e, near: 8, gain: 0.55, wet: 0.35, rank: 1 }); if (!s) return; s.play("dull", { g: 0.35, rate: 0.6 }); s.noise({ f: 420, f2: 240, q: 1.4, t: 0.15, a: 0.5, d: 0.7, g: 0.7 }); },
  whiff(d, e) { d.shot({ at: e, near: 6, gain: 0.55, wet: 0.08 })?.noise({ f: 1000, f2: 320, q: 1.2, a: 0.05, d: 0.24, g: 0.85 }); },
  slip(d, e) { const s = d.shot({ at: e, near: 6, gain: 0.7, wet: 0.05 }); if (!s) return; s.noise({ f: 1500, f2: e.kind === "heavy" ? 240 : 420, q: 1.1, a: 0.03, d: 0.3, g: 1 }); s.noise({ from: "sea", f: 200, d: 0.2, a: 0.04, g: 0.5 }); },
  dodge(d) { const s = d.shot({ gain: 0.42, wet: 0.12 }); if (!s) return; s.noise({ f: 700, f2: 1700, f3: 600, q: 0.7, a: 0.07, d: 0.16, g: 0.6 }); s.play("splash", { t: 0.12, g: 0.55, rate: 1.15 }); },
  wound(d, e) {
    const s = d.shot({ gain: 1, wet: 0.05, rank: 2, to: d.over });
    s.tone({ f: 130, f2: 38, a: 0.002, d: 0.34, g: 0.9 }); s.play("dull", { g: 0.75, rate: e.kind === "heavy" ? 0.7 : 0.9 }); s.noise({ type: "lowpass", f: 900, f2: 180, a: 0.002, d: 0.16, g: 0.75 }); s.noise({ f: 620, f2: 420, q: 0.9, a: 0.002, d: 0.12, g: 1.3 });
    s.play("bubbles", { t: 0.12, g: 0.25, a: 0.08, cut: 0.4, d: 0.4, rate: 0.7, offset: 2 }); s.noise({ f: 1000, f2: 600, q: 2, t: 0.1, a: 0.04, d: 0.2, g: 0.4 });
    d.under(420, 0.35, 0.22); d.dip(0.4, 0.8); // short: the next blow has to be heard
  },
  winded(d) { const s = d.shot({ gain: 0.45, wet: 0.04 }); if (!s) return; for (const t of [0, 0.36]) { s.noise({ f: 1050, f2: 1500, q: 1.8, t, a: 0.11, d: 0.09, g: 0.75 }); s.noise({ f: 700, f2: 480, q: 1.6, t: t + 0.18, a: 0.04, d: 0.13, g: 0.4 }); } },

  reach(d) { const s = d.shot({ gain: 0.24, wet: 0.06 }); if (!s) return; s.noise({ f: 1100, f2: 1600, q: 0.7, a: 0.09, d: 0.14, g: 0.5 }); s.noise({ f: 800, q: 0.7, t: 0.15, a: 0.05, d: 0.12, g: 0.35 }); },
  take(d) {
    const s = d.shot({ gain: 0.85, wet: 0.3, rank: 2 });
    breath(s, true, 0.6, 0.5);
    for (const [f, t] of [[587.3, 0.18], [880, 0.26], [1174.7, 0.34]]) s.tone({ f, t, a: 0.05, d: 0.8, g: 0.11 });
    d.dip(0.2, 2.2, 0.06); // then the room has nobody in it
  },
  dark(d, e) {
    const s = d.shot({ at: e, near: 7, gain: 0.55, wet: 0.35, rank: 2 }), soft = s.filter("lowpass", 1100, 0.5);
    s.play("scrape", { t: 0.35, g: 0.2, rate: 0.36, rate2: 0.28, a: 0.05, cut: 0.22, d: 0.12, to: soft }); s.play("wood", { t: 0.62, g: 0.3, rate: 1.3, to: soft }); // a chair
    s.play("wood", { t: 1.5, g: 0.65, to: soft }); s.play("iron", { t: 1.58, g: 0.06, to: soft }); // a door
  },
  give(d) {
    const s = d.shot({ gain: 0.85, wet: 0.35, rank: 2 });
    breath(s, false, 0.5, 0.75);
    for (const [f, t] of [[587.3, 0], [440, 0.22], [293.7, 0.46], [220, 0.5]]) s.tone({ type: "triangle", f, t, a: 0.12, d: 1.5, g: 0.15 });
    s.play("fire", { t: 0.7, g: 0.3, a: 0.6, cut: 1, d: 0.9 });
  },
  full(d) { const s = d.shot({ gain: 0.4, wet: 0.1 }); if (!s) return; [0, 0.1, 0.21].forEach((t, i) => s.play("iron", { t, g: 0.5 - 0.12 * i, rate: [0.8, 0.9, 0.76][i], cut: 0.05, d: 0.12 })); },
  tale(d) { const s = d.shot({ gain: 0.5, wet: 0.5, room: d.hall }); if (!s) return; s.play("string", { g: 0.9, rate: 1.498 }); s.play("string", { g: 0.4, rate: 1.498 }); },
  // The lantern: iron comes up with the arm; a head scrapes and bursts; a small flame takes the oil; put out, a breath and iron again.
  lampUp(d, e) { const s = d.shot({ gain: 0.42, wet: 0.08 }); if (!s) return; s.noise({ f: 480, f2: 1500, q: 0.7, a: 0.1, d: 0.16, g: 0.6 }); s.play("iron", { t: e.full ? 0.3 : 0.08, g: 0.26, rate: 0.95, cut: 0.05, d: 0.1 }); if (e.full) s.play("iron", { t: 0.52, g: 0.12, rate: 1.08, cut: 0.04, d: 0.08 }); },
  match(d) { const s = d.shot({ gain: 0.6, wet: 0.14 }); if (!s) return; s.noise({ f: 2400, f2: 4200, q: 1.1, a: 0.012, d: 0.09, g: 0.75 }); s.noise({ type: "highpass", f: 3000, q: 0.6, t: 0.07, a: 0.015, d: 0.3, g: 0.55 }); s.noise({ f: 900, f2: 420, q: 0.7, t: 0.08, a: 0.03, d: 0.34, g: 0.5 }); s.play("fire", { t: 0.12, g: 0.3, a: 0.08, cut: 0.7, d: 0.4, offset: 0.4 }); },
  lampLit(d, e) { const s = d.shot({ gain: 0.7, wet: 0.3 }); if (!s) return; breath(s, true, 0.34, e.full ? 0.8 : 0.35); s.play("fire", { t: 0.1, g: 0.32, a: 0.1, cut: e.full ? 1.5 : 0.5, d: 0.6, offset: 2 }); if (e.full) for (const [f, t] of [[293.7, 0.12], [440, 0.3]]) s.tone({ type: "triangle", f, t, a: 0.25, d: 1.3, g: 0.09 }); },
  lampDown(d) { const s = d.shot({ gain: 0.5, wet: 0.12 }); if (!s) return; s.noise({ f: 1900, f2: 420, q: 0.8, a: 0.03, d: 0.22, g: 0.8 }); s.play("iron", { t: 0.24, g: 0.28, rate: 0.74, cut: 0.04, d: 0.09 }); s.noise({ f: 700, f2: 380, q: 0.8, t: 0.16, a: 0.08, d: 0.2, g: 0.4 }); },
  lampNo(d) { const s = d.shot({ gain: 0.45, wet: 0.1 }); if (!s) return; s.noise({ f: 2300, f2: 3600, q: 1.2, a: 0.012, d: 0.07, g: 0.7 }); s.noise({ f: 1500, f2: 500, q: 0.9, t: 0.14, a: 0.03, d: 0.2, g: 0.5 }); },

  // captain and captainStops: the lullaby itself starts and breaks off in index.js; here is what surrounds it.
  captain(d, e) { const s = d.shot({ at: e, near: 10, gain: 0.5, wet: 0.5, deep: 0.4 }); if (!s) return; s.tone({ type: "triangle", f: 73.4, a: 1.2, hold: 0.6, d: 2, g: 0.2 }); s.noise({ f: 440, f2: 330, q: 3, a: 1.1, d: 1.8, g: 0.35 }); d.dip(1, 0, 0.45); },
  captainStops(d, e) {
    const s = d.shot({ at: e, near: 9, gain: 0.7, wet: 0.4, rank: 2 });
    s.noise({ f: 620, f2: 900, q: 1.6, a: 0.12, d: 0.1, g: 0.5 }); // a breath caught
    s.noise({ f: 700, f2: 300, q: 1.4, t: 0.9, a: 0.2, d: 1, g: 0.35 }); s.play("iron", { t: 1.1, g: 0.24, rate: 0.6 }); s.play("dull", { t: 1.1, g: 0.3, rate: 0.8 }); // the sword goes down
    d.dip(0.1, 3, 0.15);
  },
  out(d) {
    const s = d.shot({ gain: 0.9, wet: 0.2, deep: 0.4, rank: 2 }), back = s.filter("lowpass", 1500, 0.5);
    s.noise({ from: "sea", type: "lowpass", f: 200, f2: 900, f3: 130, q: 0.5, a: 1.1, hold: 0.3, d: 2.8, g: 1, to: back }); s.noise({ from: "sea", f: 420, f2: 1000, f3: 300, q: 0.6, a: 1, hold: 0.2, d: 2.4, g: 0.8, to: back });
    s.tone({ f: 70, f2: 34, t: 1.35, a: 0.01, d: 0.9, g: 0.8 }); s.play("splash", { t: 1.35, g: 0.6, rate: 0.55, to: back });
    d.dip(0.4, 2);
  },
  drowned(d) {
    const s = d.shot({ gain: 1, wet: 0.1, deep: 0.3, rank: 2, to: d.over });
    s.play("splash", { g: 0.9, rate: 0.6 }); s.noise({ from: "sea", type: "lowpass", f: 3200, f2: 480, f3: 150, q: 0.7, a: 0.12, hold: 0.8, d: 4, g: 1.25 });
    s.noise({ from: "sea", f: 1000, f2: 460, f3: 300, q: 0.8, a: 0.1, hold: 0.5, d: 3, g: 0.8 });
    s.play("bubbles", { t: 0.25, g: 0.6, a: 0.3, cut: 2.2, d: 1.8, rate: 0.9, rate2: 0.5 }); s.tone({ f: 64, f2: 30, a: 0.3, hold: 1.5, d: 2.6, g: 0.6 });
    d.under(240, 3.2, 0.9); d.dip(0.12, 4, 0.4);
  },
  fallen(d) {
    const s = d.shot({ gain: 1, wet: 0.12, deep: 0.3, rank: 2, to: d.over });
    s.play("dull", { g: 0.9, rate: 0.6 }); s.tone({ f: 120, f2: 32, a: 0.002, d: 0.6, g: 0.9 }); s.play("splash", { t: 0.35, g: 0.7, rate: 0.6 });
    [[0.9, 1], [1.15, 0.6], [2, 0.7], [2.28, 0.4], [3.4, 0.45]].forEach(([t, g]) => { s.tone({ f: 82, f2: 44, t, a: 0.008, d: 0.24, g: 0.7 * g }); s.tone({ type: "triangle", f: 330, f2: 170, t, a: 0.006, d: 0.09, g: 0.16 * g }); }); // a heart that thinks about it
    s.noise({ f: 640, f2: 260, q: 1.4, t: 0.7, a: 0.4, d: 2.2, g: 0.4 });
    d.under(260, 3, 0.9); d.dip(0.12, 4, 0.3);
  },
  nilKneels(d) {
    const s = d.shot({ gain: 0.9, wet: 0.2, deep: 0.8, rank: 2 });
    // The bell with no blow at its beginning: it swells out of nothing, whole again, and then it is over.
    s.play("bell", { g: 0.85, a: 1.5, offset: 0.06 }); s.play("bell", { t: 0.5, g: 0.35, a: 1.8, offset: 0.06, rate: 0.5 });
    d.dip(0.04, 7, 0.12);
  },
  /** The sea leaves a street, or comes back over it: a long low fall that opens, and what it leaves dripping. */
  seaParts(d) { const s = d.shot({ gain: 0.9, wet: 0.5, deep: 0.6, rank: 2 }); if (!s) return; s.noise({ from: "sea", type: "lowpass", f: 260, f2: 1500, f3: 240, q: 0.6, a: 1.1, hold: 0.9, d: 3.4, g: 1.1 }); s.tone({ f: 46, f2: 30, a: 0.6, d: 2.8, g: 0.5 }); s.play("splash", { t: 1.6, g: 0.5, rate: 0.5, a: 0.2 }); s.play("bubbles", { t: 2.4, g: 0.14, a: 0.4, cut: 1.2, d: 1.0, rate: 0.7 }); },
  bellBreaks(d) {
    // Two blows of its own voice, each more cracked, then the bronze comes down in pieces and the sea falls as rain.
    const s = d.shot({ gain: 0.8, wet: 0.25, deep: 0.5, rank: 2 });
    s.play("bell", { g: 0.55, a: 0.002, cut: 1.5, d: 0.25 }); s.play("cracked", { g: 0.4, cut: 1.5, d: 0.2 });
    s.play("bell", { t: 1.6, g: 0.4, rate: 0.92, a: 0.002, cut: 1.4, d: 0.25 }); s.play("cracked", { t: 1.6, g: 0.65, rate: 0.9, cut: 1.5, d: 0.2 }); s.play("dull", { t: 1.62, g: 0.5, rate: 0.8 });
    s.play("cracked", { t: 3.2, g: 0.8, rate: 0.8 }); s.play("dull", { t: 3.2, g: 0.8, rate: 0.55 }); s.tone({ f: 92, f2: 28, t: 3.2, d: 1, g: 0.85 }); // the third bursts it
    [[1.95, 0.35, 1.3], [2.3, 0.25, 1.6], [3.5, 0.6, 0.8], [3.72, 0.5, 1.25], [3.95, 0.5, 0.66], [4.3, 0.3, 1.5]].forEach(([t, g, rate]) => { s.play("iron", { t, g: g * 0.6, rate }); s.play("dull", { t, g, rate }); });
    s.noise({ from: "sea", f: 1900, f2: 3400, f3: 2600, q: 0.5, t: 1.8, a: 1.6, hold: 1.2, d: 1.6, g: 0.5 });
    d.dip(0.15, 4.5, 0.2);
  },
  placed(d, e) { const s = d.shot({ gain: 0.6, wet: 0.35, room: d.hall }); if (!s) return; breath(s, true, 0.4, 0.3); s.play("small", { t: 0.16, g: 0.2, rate: quarter(e.district) * 0.75, a: 0.02 }); },
  unplaced(d, e) { const s = d.shot({ gain: 0.6, wet: 0.3, room: d.hall }); if (!s) return; breath(s, false, 0.4, 0.34); s.tone({ f: 440 * quarter(e.district), f2: 330 * quarter(e.district), a: 0.04, d: 0.4, g: 0.09 }); },
  emptied(d) {
    const s = d.shot({ gain: 0.75, wet: 0.5, deep: 0.8, rank: 2 }), away = s.filter("lowpass", 1000, 0.5);
    s.play("wood", { t: 0.05, g: 0.8, to: away }); s.play("wood", { t: 0.1, g: 0.4, rate: 1.4, to: away }); s.play("iron", { t: 0.14, g: 0.1, rate: 0.9, to: away });
    d.dip(0.35, 2, 0.35);
  },
  hover(d) { d.shot({ gain: 0.3, wet: 0.12, rank: 0, to: d.over })?.tone({ f: 620, f2: 1010, a: 0.003, d: 0.07, g: 0.45 }); },
  press(d) { const s = d.shot({ gain: 0.5, wet: 0.2, to: d.over }); if (!s) return; s.play("small", { g: 0.6, cut: 0.1, d: 0.09 }); s.noise({ f: 420, t: 0.1, a: 0.01, d: 0.05, g: 0.3 }); },
  back(d) { d.shot({ gain: 0.3, wet: 0.12, to: d.over })?.tone({ f: 1010, f2: 560, a: 0.07, d: 0.05, g: 0.45 }); },
};
/** Each quarter of the city has its own note of the lullaby's scale. */
const quarter = (id) => 2 ** ([0, 3, 5, 7, 10][["forge", "infirmary", "ropewalk", "archive", "harbour"].indexOf(id)] / 12) || 1;
