// Sounds worked out once, sample by sample, and then played as one source each: a bell of sixteen partials costs one voice, not sixteen.
// Each returns its channels at 24 kHz. They are made in memory when the game starts to sound; nothing is a file.
const RATE = 24000; // fixed: nothing here has anything to say above 12 kHz
const TAU = Math.PI * 2;
const make = (seconds) => new Float32Array(Math.floor(seconds * RATE));
const peak = (x, to = 1) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= to / m; return x; };
/** The end becomes the beginning, so that a loop has no seam. */
function loop(x, seconds) {
  const n = Math.floor(seconds * RATE), out = x.slice(0, x.length - n);
  for (let i = 0; i < n; i++) { const k = i / n; out[i] = x[i] * Math.sqrt(k) + x[out.length + i] * Math.sqrt(1 - k); }
  return out;
}
/** Adds a partial that dies away: frequency, level, seconds to die (to a thousandth), and where it starts. */
function ring(x, f, g, dies, phase = 0, from = 0, attack = 0.0008) {
  const w = (TAU * f) / RATE, c = Math.cos(w), s = Math.sin(w), k = Math.exp(-6.9 / (dies * RATE)), up = attack * RATE;
  let a = Math.sin(phase) * g, b = Math.cos(phase) * g;
  const end = Math.min(x.length, from + Math.floor(dies * RATE * 1.4));
  for (let i = from; i < end; i++) { x[i] += a * Math.min(1, (i - from) / up); const n = (a * c + b * s) * k; b = (b * c - a * s) * k; a = n; }
}
/** A struck body: a list of [frequency, level, seconds]. */
const struck = (seconds, list, attack) => (rnd) => { const x = make(seconds); for (const [f, g, dies] of list) ring(x, f, g, dies, rnd() * TAU, 0, attack); fade(x); return [peak(x)]; };
const fade = (x, seconds = 0.03) => { const n = Math.floor(seconds * RATE); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; };
/** Noise through one resonance, added to x. */
function grain(x, from, f, q, g, dies, rnd) {
  const w = (TAU * f) / RATE, r = Math.exp(-w / (2 * q)), a1 = 2 * r * Math.cos(w), a2 = -r * r, end = Math.min(x.length, from + Math.floor(dies * RATE * 2)), k = Math.exp(-4.6 / (dies * RATE));
  let y1 = 0, y2 = 0, e = g * (1 - r) * 2;
  for (let i = from; i < end; i++) { const y = (rnd() * 2 - 1) * e + a1 * y1 + a2 * y2; y2 = y1; y1 = y; x[i] += y; e *= k; }
}
function bubble(x, from, f, up, g, dies) {
  const n = Math.min(x.length - from, Math.floor(dies * RATE)); let p = 0;
  for (let i = 0; i < n; i++) { const k = i / n; p += (TAU * f * (1 + up * k * k)) / RATE; x[from + i] += Math.sin(p) * g * Math.min(1, k * 12) * (1 - k) ** 2; }
}

// The great bell, on D: hum, prime, a minor third, fifth and octave, then the upper partials that let a phone hear it.
// Every partial is a pair a hair apart, which is why it breathes. Out of tune with a piano, in tune with itself.
const BELL = [[73.4, 0.4, 11], [146.2, 0.5, 8], [175.4, 0.6, 7.2], [221.5, 0.35, 5], [294.6, 0.9, 5.4], [371, 0.45, 4], [440.8, 0.85, 4], [592, 0.8, 3.3], [736, 0.36, 2.3], [787, 0.5, 2.3], [1003, 0.26, 1.4], [1236, 0.2, 1], [1489, 0.14, 0.75], [1962, 0.1, 0.5]];

export const bakes = {
  white: (rnd) => { const x = make(3); for (let i = 0; i < x.length; i++) x[i] = rnd() * 2 - 1; return [loop(x, 0.1)]; },
  // The sea held back and the wind: noise that weighs more the lower it is, two sides that do not agree.
  sea: (rnd) => [0, 1].map(() => { const x = make(9); let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const w = rnd() * 2 - 1; a += 0.012 * (w - a); b += 0.12 * (w - b); x[i] = a * 5 + b * 1.1 + w * 0.07; } return peak(loop(x, 1.5), 0.9); }),
  bell: (rnd) => { const x = make(9); for (const [f, g, dies] of BELL) { ring(x, f, g * 0.6, dies, rnd() * TAU); ring(x, f * (1 + 0.35 / f), g * 0.4, dies * 0.9, rnd() * TAU); } grain(x, 0, 700, 1.2, 1.2, 0.05, rnd); return [peak(fade(x, 1.2))]; },
  // The same bell with its crack: the partials shiver against the lip of the crack, sixty times a second and less and less.
  cracked: (rnd) => {
    const x = make(4), y = make(4);
    for (const [f, g, dies] of BELL.slice(3)) { ring(x, f * 1.012, g, dies * 0.55, rnd() * TAU); ring(x, f * 0.976, g * 0.6, dies * 0.4, rnd() * TAU); }
    let p = 0;
    for (let i = 0; i < x.length; i++) { const t = i / RATE; p += (62 - 9 * t + 3 * Math.sin(t * 17)) / RATE; const shiver = (1 - (p % 1)) ** 3; y[i] = x[i] * shiver * Math.exp(-1.1 * t) + (rnd() * 2 - 1) * shiver * 0.35 * Math.exp(-4 * t); }
    return [peak(fade(y, 0.4))];
  },
  // Steel meeting coral: an open fifth over A, each partial doubled so that it sings instead of pinging.
  steel: (rnd) => {
    const x = make(2.6), parts = [[440, 0.3, 0.7], [881, 0.8, 2.1], [1322, 1, 2.4], [1771, 0.6, 1.8], [2217, 0.35, 1.3], [2649, 0.7, 1.7], [3561, 0.42, 1.1], [4730, 0.34, 0.8], [6120, 0.26, 0.45], [7940, 0.2, 0.28]];
    for (const [f, g, dies] of parts) { ring(x, f, g * 0.55, dies, rnd() * TAU); ring(x, f * (1 + 2.6 / f), g * 0.45, dies * 0.85, rnd() * TAU); }
    grain(x, 0, 3200, 0.8, 2.2, 0.03, rnd);
    return [peak(fade(x, 0.3))];
  },
  // `now`, light: thin, clear, high, gone before the blow.
  glint: struck(0.42, [[1976, 1, 0.36], [2003, 0.6, 0.3], [3140, 0.6, 0.22], [4710, 0.3, 0.12]], 0.002),
  // `now`, heavy: a skin as big as a door. The modes above 300 Hz are what a phone can play of it.
  drum: (rnd) => { const x = make(0.7); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / RATE; p += (TAU * (58 + 62 * Math.exp(-t * 26))) / RATE; x[i] += Math.sin(p) * Math.exp(-t * 9) * Math.min(1, t * 900); } for (const [f, g, dies] of [[171, 0.5, 0.4], [318, 0.75, 0.32], [391, 0.55, 0.27], [507, 0.4, 0.2], [664, 0.22, 0.12]]) ring(x, f, g, dies, rnd() * TAU, 0, 0.002); grain(x, 0, 480, 0.9, 1, 0.05, rnd); return [peak(fade(x))]; },
  dull: struck(0.4, [[128, 1, 0.3], [226, 0.8, 0.22], [347, 0.7, 0.17], [523, 0.5, 0.12], [918, 0.25, 0.07]]),
  coral: struck(0.22, [[402, 0.8, 0.12], [633, 1, 0.1], [987, 0.7, 0.07], [1510, 0.5, 0.05], [2280, 0.25, 0.03]]),
  iron: struck(0.5, [[702, 0.8, 0.35], [1133, 1, 0.3], [1794, 0.6, 0.2], [2571, 0.35, 0.13]]),
  wood: struck(0.4, [[112, 1, 0.3], [198, 0.8, 0.22], [331, 0.65, 0.15], [462, 0.4, 0.1], [840, 0.15, 0.05]]),
  small: struck(1.2, [[587, 1, 1], [591, 0.4, 0.9], [702, 0.35, 0.7], [1180, 0.4, 0.5], [1764, 0.18, 0.25]], 0.002),
  // Coral or rope dragged over an edge: it sticks and slips. Played faster it is higher AND its teeth come quicker.
  scrape: (rnd) => { const x = make(2.4); let t = 0.002; while (t < 2.3) { const i = Math.floor(t * RATE), g = 0.55 + 0.45 * rnd(); grain(x, i, 760 + 90 * rnd(), 7, g, 0.016, rnd); grain(x, i, 1240 + 160 * rnd(), 6, g * 0.9, 0.012, rnd); grain(x, i, 2100 + 300 * rnd(), 4, g * 0.4, 0.006, rnd); t += (0.8 + 0.4 * rnd()) / 31; } return [peak(fade(x))]; },
  // A branch, wet: a few dry snaps, one of them the big one.
  crack: (rnd) => { const x = make(0.55); [[0, 0.5], [0.021, 0.35], [0.05, 1], [0.068, 0.5], [0.11, 0.4], [0.17, 0.25], [0.26, 0.15]].forEach(([t, g]) => { const i = Math.floor(t * RATE); grain(x, i, 520 + 300 * rnd(), 2.2, g * 1.6, 0.05, rnd); grain(x, i, 1700 + 900 * rnd(), 1.5, g * 1.5, 0.014, rnd); }); return [peak(fade(x))]; },
  splash: (rnd) => { const x = make(1.1); let low = 0; for (let i = 0; i < x.length; i++) { const t = i / RATE, w = rnd() * 2 - 1; low += (0.5 * Math.exp(-t * 5) + 0.04) * (w - low); x[i] = low * Math.min(1, t * 70) * Math.exp(-t * 5.5); } for (let i = 0; i < 16; i++) bubble(x, Math.floor((0.06 + 0.7 * rnd() ** 1.5) * RATE), 380 + 800 * rnd(), 0.7, 0.16 * rnd(), 0.05 + 0.05 * rnd()); return [peak(fade(x))]; },
  bubbles: (rnd) => { const x = make(4.4); for (let i = 0; i < 62; i++) bubble(x, Math.floor(rnd() * 4.2 * RATE), 210 + 520 * rnd() ** 2, 0.5 + rnd() * 0.7, 0.2 + 0.5 * rnd(), 0.05 + 0.1 * rnd()); return [peak(loop(x, 0.3))]; },
  fire: (rnd) => { const x = make(4.3); let a = 0; for (let i = 0; i < x.length; i++) { a += 0.09 * (rnd() * 2 - 1 - a); x[i] = a * 0.16; } for (let i = 0; i < 46; i++) grain(x, Math.floor(rnd() * 4.2 * RATE), 900 + 1500 * rnd(), 2.5, 0.2 + rnd() ** 3, 0.006 + 0.008 * rnd(), rnd); return [peak(loop(x, 0.3))]; },
  // A plucked string on D3 and one on D4: a burst of noise going round a loop that wears it down.
  string: (rnd) => pluck(163, 0.9972, 4.5, rnd), stringHigh: (rnd) => pluck(81, 0.9965, 3, rnd),
  // Three low strings bowed on D3, a quarter of a hertz from agreeing. Two seconds that go round for ever.
  bow: (rnd) => { const x = make(2); for (const f of [146.5, 147, 147.5]) for (let h = 1; h <= 15; h++) { const w = (TAU * f * h) / RATE, g = (1 / h ** 1.15) * (h === 2 || h === 3 ? 1.5 : 1) * (0.8 + 0.4 * rnd()), c = Math.cos(w), s = Math.sin(w), p = rnd() * TAU; let a = Math.sin(p) * g, b = Math.cos(p) * g; for (let i = 0; i < x.length; i++) { x[i] += a; const n = a * c + b * s; b = b * c - a * s; a = n; } } return [peak(x)]; },
  // A quay at evening, heard from the next street: fourteen throats that talk, stop and listen. No word can be made out.
  crowd: (rnd) => [0, 1].map(() => {
    const x = make(9.5);
    for (let v = 0; v < 7; v++) {
      const f0 = v % 3 ? 95 + 50 * rnd() : 165 + 45 * rnd(), g = 0.4 + 0.6 * rnd(); let t = rnd() * 2, p = 0;
      while (t < 9) {
        const says = 3 + Math.floor(rnd() * 8), line = f0 * (0.95 + 0.15 * rnd());
        for (let s = 0; s < says && t < 9.2; s++) {
          const len = 0.13 + 0.12 * rnd(), F = 330 + 420 * rnd(), w = (TAU * F) / RATE, r = Math.exp(-w / 9), n = Math.floor(len * RATE), from = Math.floor(t * RATE), hz = line * (1.06 - 0.02 * s); let y1 = 0, y2 = 0;
          for (let i = 0; i < n && from + i < x.length; i++) { p = (p + hz / RATE) % 1; const y = ((0.5 - p) * 0.8 + (rnd() - 0.5) * 0.3) * (1 - r) + 2 * r * Math.cos(w) * y1 - r * r * y2; y2 = y1; y1 = y; x[from + i] += y * g * Math.sin((Math.PI * i) / n); }
          t += len * 0.92;
        }
        t += 0.5 + 2.2 * rnd();
      }
    }
    return peak(loop(x, 0.5), 0.9);
  }),
};
function pluck(n, wear, seconds, rnd) {
  const x = make(seconds), line = new Float32Array(n); let low = 0;
  for (let i = 0; i < n; i++) { low += 0.45 * (rnd() * 2 - 1 - low); line[i] = low; } // a thumb, not a plectrum
  const mean = line.reduce((s, v) => s + v, 0) / n; for (let i = 0; i < n; i++) line[i] -= mean;
  for (let i = 0; i < x.length; i++) { const k = i % n, v = line[k]; x[i] = v * Math.min(1, i / 40); line[k] = wear * 0.5 * (v + line[(k + 1) % n]); }
  return [peak(fade(x, 0.4))];
}
