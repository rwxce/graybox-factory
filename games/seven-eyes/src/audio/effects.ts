// One recipe per thing that happens. Each has an attack (what touches), a body (what it is made of) and a tail (the room).
// Everything lives between 300 Hz and 3 kHz first, so that a phone can say it, and only then gets its low end.
import { bell, hiss, knock, pluck, spread, tone, type Desk } from './kit.ts'

type Recipe = (d: Desk, t: number, x: number) => void
const many = (n: number, f: (i: number, k: number) => void) => { for (let i = 0; i < n; i++) f(i, n > 1 ? i / (n - 1) : 0) }

/** A lid, wet: two lips of water parting, and the ball turning behind it. */
const moist = (d: Desk, t: number, open: boolean, g = 1) => {
  const a = spread(d, open ? 420 : 900, 0.1), b = spread(d, open ? 1350 : 330, 0.1)
  tone(d, { at: t, f: a, to: b, len: 0.085, gain: 0.3 * g, attack: 0.006 }); hiss(d, { at: t, f: a * 2.2, to: b * 2, q: 5, len: 0.1, gain: 0.7 * g, attack: 0.01 })
  tone(d, { at: t + 0.075, f: b * 0.9, to: b * (open ? 1.5 : 0.7), len: 0.05, gain: 0.2 * g }); hiss(d, { at: t + 0.07, f: 1800, q: 3, len: 0.03, gain: 0.35 * g })
}
/** Soot coming down the flue and landing on a lid. */
const soot = (d: Desk, t: number, g = 1) => {
  hiss(d, { at: t, f: 2400, to: 500, q: 0.8, len: 0.42, gain: 0.32 * g, attack: 0.12 }); many(7, () => knock(d, { at: t + 0.08 + d.rnd() * 0.3, f: 500 + d.rnd() * 900, gain: 0.05 * g, len: 0.02 }))
  hiss(d, { at: t + 0.3, f: 560, q: 0.8, len: 0.2, gain: 0.95 * g, attack: 0.006 }); tone(d, { at: t + 0.3, f: 290, to: 160, len: 0.14, gain: 0.2 * g })
}
const smoke = (d: Desk, t: number, up: boolean, g = 1) => { hiss(d, { at: t, f: up ? 380 : 1500, to: up ? 1700 : 340, q: 0.9, len: 0.75, gain: 0.6 * g, attack: up ? 0.2 : 0.08, room: 0.4 }); hiss(d, { at: t + 0.04, f: up ? 260 : 700, to: up ? 700 : 260, q: 2.5, len: 0.6, gain: 0.55 * g, attack: 0.15, room: 0.3 }) }
const steps = (d: Desk, t: number, n: number, gap: number, g = 1) => many(n, (i, k) => knock(d, { at: t + i * gap + d.rnd() * 0.012, f: i % 2 ? 340 : 400, gain: (0.12 + 0.1 * k) * g, len: 0.05 }))
/** The page's horn: too small for its own importance. */
const horn = (d: Desk, t: number, notes: readonly [number, number, number][], g = 1) => { for (const [at, f, len] of notes) { tone(d, { at: t + at, f: f * 0.93, to: f, bend: 0.03, type: 'sawtooth', cut: 1900, len, gain: 0.24 * g, attack: 0.014, hold: len * 0.55, vib: [6.5, 14], room: 0.3 }); tone(d, { at: t + at, f: f * 1.5, type: 'triangle', len: len * 0.8, gain: 0.05 * g, attack: 0.02 }); hiss(d, { at: t + at, f: 1400, q: 2, len: 0.04, gain: 0.16 * g }) } }
const paper = (d: Desk, t: number, len: number, g = 1) => { hiss(d, { at: t, f: 1500, to: 2700, q: 0.8, len, gain: 0.26 * g, attack: len * 0.3 }); many(Math.round(len * 26), () => hiss(d, { at: t + d.rnd() * len, f: 1200 + d.rnd() * 1800, q: 2.5, len: 0.016, gain: 0.4 * g * d.rnd() })) }
const water = (d: Desk, t: number, len: number, n: number, g = 1) => { hiss(d, { at: t, f: 900, to: 1900, q: 0.7, len, gain: 0.36 * g, attack: len * 0.15 }); many(n, () => { const f = 480 + d.rnd() * 1100; tone(d, { at: t + d.rnd() ** 0.8 * len, f, to: f * (1.4 + d.rnd() * 0.5), len: 0.045 + d.rnd() * 0.04, gain: 0.13 * g, attack: 0.004 }) }) }
const clank = (d: Desk, t: number, g = 1) => { for (const [f, k] of [[415, 1], [713, 0.8], [1130, 0.55], [1790, 0.35]]) tone(d, { at: t, f: spread(d, f, 0.03), len: 0.16 + 0.14 * k, gain: 0.15 * k * g, attack: 0.001, room: 0.3 }); hiss(d, { at: t, f: 1500, q: 0.8, len: 0.03, gain: 0.5 * g }) }

const RECIPES = {
  // ---- Menus and small gestures
  hover: (d, t) => { hiss(d, { at: t, f: spread(d, 1900, 0.1), q: 3, len: 0.03, gain: 0.4, room: 0 }); tone(d, { at: t, f: spread(d, 880), len: 0.035, gain: 0.1, room: 0 }) },
  click: (d, t) => { knock(d, { at: t, f: 520, gain: 0.26, len: 0.06 }); knock(d, { at: t + 0.045, f: 780, gain: 0.13, len: 0.04 }) },
  back: (d, t) => { knock(d, { at: t, f: 620, gain: 0.18, len: 0.05 }); knock(d, { at: t + 0.06, f: 400, gain: 0.22, len: 0.07 }) },
  room: (d, t) => { moist(d, t, false, 0.7); moist(d, t + 0.11, true, 0.75); hiss(d, { at: t, f: 700, to: 1500, q: 1.2, len: 0.2, gain: 0.2, attack: 0.05 }) },
  point: (d, t) => { hiss(d, { at: t, f: 1100, to: 2300, q: 1.4, len: 0.06, gain: 0.2, attack: 0.04 }); knock(d, { at: t + 0.05, f: 360, gain: 0.5, len: 0.11 }); hiss(d, { at: t + 0.055, f: 1300, q: 0.9, len: 0.05, gain: 0.4 }); tone(d, { at: t + 0.055, f: 170, to: 120, len: 0.13, gain: 0.35 }) },
  // A glass taken from a pocket, and put back lower.
  zoom: (d, t, x) => { const f = x < 0 ? 0.75 : 1; hiss(d, { at: t, f: 900 * f, to: (x < 0 ? 600 : 1900), q: 1.2, len: 0.14, gain: 0.22, attack: 0.03 }); bell(d, { at: t + 0.07, f: 1760 * f, len: 0.25, gain: 0.05 }); knock(d, { at: t + 0.06, f: 640 * f, gain: 0.16, len: 0.04 }) },
  letgo: (d, t) => { hiss(d, { at: t, f: 1500, to: 800, q: 1.3, len: 0.11, gain: 0.45, attack: 0.02 }); knock(d, { at: t, f: 470, gain: 0.1, len: 0.04 }) },
  // ---- Time under the hand: x is seconds of story per second of hand, minus when it runs back
  scrub: (d, t, x) => {
    const v = Math.min(1, Math.abs(x) / 14), k = x < 0 ? 0.8 : 1
    knock(d, { at: t, f: (520 + 620 * v) * k, gain: 0.27 + 0.05 * v, len: 0.03, room: 0.05 }); if (v > 0.15) knock(d, { at: t + 0.022, f: (780 + 800 * v) * k, gain: 0.07 + 0.05 * v, len: 0.018, room: 0 })
    hiss(d, { at: t, f: (900 + 1300 * v) * k, to: (1100 + 1500 * v) * k, q: 1.1, len: 0.1, gain: 0.2 + 0.18 * v, attack: 0.025, room: 0 })
  },
  // ---- Eyes
  eyeopen: (d, t) => { moist(d, t, true); bell(d, { at: t + 0.09, f: spread(d, 1240, 0.02), len: 0.22, gain: 0.035 }) },
  shut: (d, t) => { soot(d, t, 0.8); moist(d, t + 0.36, false); tone(d, { at: t + 0.42, f: 392, to: 262, len: 0.32, gain: 0.13, type: 'triangle', attack: 0.02 }) },
  fall: (d, t) => { soot(d, t); many(5, () => knock(d, { at: t + 0.35 + d.rnd() * 0.35, f: 380 + d.rnd() * 700, gain: 0.06, len: 0.025 })) },
  wash: (d, t) => { water(d, t, 0.38, 8); many(3, (i) => tone(d, { at: t + 0.14 + i * 0.11, f: 700 + i * 90, to: 1050 + i * 130, len: 0.08, gain: 0.12, type: 'triangle', attack: 0.02 })); moist(d, t + 0.5, true, 0.8); bell(d, { at: t + 0.56, f: 1318, len: 0.6, gain: 0.07 }) },
  // ---- The proof
  breaks: (d, t) => {
    // Something wound too tight: it holds, it goes, and the pieces find out one by one.
    many(4, (i) => knock(d, { at: t + i * 0.035, f: 900 + i * 130, gain: 0.08 + 0.03 * i, len: 0.02 })); hiss(d, { at: t + 0.15, f: 2100, q: 0.7, len: 0.05, gain: 0.7 }); knock(d, { at: t + 0.15, f: 300, gain: 0.35, len: 0.1 })
    pluck(d, { at: t + 0.15, note: 74, gain: 0.6, ring: 0.5, soft: 0.25, bend: 0.8, room: 0.3 }); pluck(d, { at: t + 0.15, note: 75, gain: 0.45, ring: 0.5, soft: 0.25, bend: 0.7, room: 0.3 })
    let at = t + 0.3; for (const n of [71, 66, 68, 61, 57]) { pluck(d, { at, note: n, gain: 0.3 * (1 - (at - t) * 0.6), ring: 0.35, soft: 0.4, bend: 0.86 }); at += 0.06 + (at - t) * 0.12 + d.rnd() * 0.02 }
    knock(d, { at: at + 0.09, f: 640, gain: 0.09, len: 0.03 })
  },
  backs: (d, t) => { knock(d, { at: t, f: 420, gain: 0.2 }); pluck(d, { at: t + 0.02, note: 66, gain: 0.45, ring: 0.9 }); pluck(d, { at: t + 0.14, note: 69, gain: 0.45, ring: 0.9 }); pluck(d, { at: t + 0.27, note: 74, gain: 0.5, ring: 1.2 }) },
  nothing: (d, t) => { knock(d, { at: t, f: 330, gain: 0.45, len: 0.09 }); hiss(d, { at: t + 0.07, f: 900, to: 380, q: 1.2, len: 0.4, gain: 0.4, attack: 0.05 }); tone(d, { at: t + 0.1, f: 330, to: 208, len: 0.36, gain: 0.2, type: 'triangle', attack: 0.03, vib: [7, 30] }) },
  again: (d, t) => { knock(d, { at: t, f: 480, gain: 0.32 }); knock(d, { at: t + 0.13, f: 480, gain: 0.26 }) },
  bribe: (d, t) => { paper(d, t, 0.32, 1.1); many(3, (i) => { hiss(d, { at: t + 0.4 + i * 0.14, f: 1500 - i * 180, q: 0.8, len: 0.075, gain: 0.8 }); knock(d, { at: t + 0.4 + i * 0.14, f: 420 - i * 40, gain: 0.24, len: 0.05 }) }); many(6, () => knock(d, { at: t + 0.8 + d.rnd() * 0.25, f: 1000 + d.rnd() * 700, gain: 0.05, len: 0.015 })) },
  // ---- The verdict. x is the seconds the lever has to be held
  ratchet: (d, t, x) => { const n = 9; many(n, (i, k) => { const at = t + x * (1 - (1 - k) ** 1.35) * 0.94; knock(d, { at, f: 430 + 330 * k, gain: 0.2 + 0.12 * k, len: 0.035 }); hiss(d, { at: at + 0.012, f: 1700 + 500 * k, q: 3, len: 0.02, gain: 0.25 }) }); tone(d, { at: t, f: 210, to: 390, len: x + 0.05, gain: 0.07, type: 'sawtooth', cut: 1100, attack: x * 0.7, vib: [23, 60] }) },
  lever: (d, t) => { clank(d, t, 1.5); knock(d, { at: t, f: 340, gain: 0.6, len: 0.13 }); tone(d, { at: t, f: 170, to: 85, len: 0.16, gain: 0.36 }); knock(d, { at: t + 0.1, f: 520, gain: 0.2 }); many(4, (i) => knock(d, { at: t + 0.17 + i * 0.04, f: 700 - i * 60, gain: 0.08, len: 0.02 })) },
  coal: (d, t) => {
    let at = t; for (let i = 0; i < 9; i++) { const k = 1 - i / 11, f = spread(d, 300 + i * 26, 0.16); knock(d, { at, f, gain: 0.5 * k, len: 0.07 }); hiss(d, { at, f: spread(d, 1500, 0.3), q: 0.7, len: 0.05, gain: 0.75 * k }); if (i < 4 || i % 2) clank(d, at, 0.55 * k); if (i < 2) tone(d, { at, f: 150, to: 80, len: 0.15, gain: 0.38 }); at += 0.035 + i * 0.013 + d.rnd() * 0.03 }
    many(12, () => knock(d, { at: t + 0.4 + d.rnd() * 0.5, f: 700 + d.rnd() * 900, gain: 0.045, len: 0.016 }))
  },
  present: (d, t) => {
    knock(d, { at: t, f: 300, gain: 0.4, len: 0.12 }); tone(d, { at: t, f: 160, to: 95, len: 0.16, gain: 0.4 }); paper(d, t + 0.02, 0.2, 0.9)
    tone(d, { at: t + 0.16, f: 520, to: 980, len: 0.2, gain: 0.09, type: 'sawtooth', cut: 1700, attack: 0.08, vib: [34, 90] }); hiss(d, { at: t + 0.16, f: 1300, to: 2300, q: 5, len: 0.2, gain: 0.5, attack: 0.1 })
    bell(d, { at: t + 0.38, f: 1175, len: 1.1, gain: 0.16 }); bell(d, { at: t + 0.5, f: 1480, len: 0.9, gain: 0.1 })
  },
  right: (d, t) => { [62, 69, 74, 78].forEach((n, i) => pluck(d, { at: t + i * 0.075, note: n, gain: 0.45, ring: 1.3, room: 0.35 })); bell(d, { at: t + 0.31, f: 1175, len: 0.8, gain: 0.07 }); tone(d, { at: t, f: 147, len: 0.4, gain: 0.2, type: 'triangle' }) },
  wrong: (d, t) => { [[0, 311], [0.17, 294], [0.34, 233]].forEach(([at, f], i) => { tone(d, { at: t + at, f, to: f * (i === 2 ? 0.8 : 0.98), type: 'sawtooth', cut: 1100, len: i === 2 ? 0.45 : 0.15, gain: 0.25, attack: 0.015, hold: i === 2 ? 0.1 : 0.05, vib: i === 2 ? [6, 45] : undefined }) }); knock(d, { at: t + 0.34, f: 300, gain: 0.25, len: 0.1 }) },
  page: (d, t) => horn(d, t, [[0, 587, 0.09], [0.11, 784, 0.2]]),
  // ---- Comings and goings
  arrive: (d, t) => { smoke(d, t, false, 0.7); steps(d, t + 0.1, 5, 0.085); knock(d, { at: t + 0.56, f: 280, gain: 0.3, len: 0.09 }) },
  leave: (d, t) => { steps(d, t, 5, 0.075, 0.9); smoke(d, t + 0.12, true) },
  night: (d, t) => { smoke(d, t, true, 0.8); for (const i of [0, 1, 2]) bell(d, { at: t + 0.25 + i * 0.85, f: 440, len: 2, gain: 0.2 * (1 - i * 0.18), room: 0.8 }) },
  orders: (d, t) => { paper(d, t, 0.45, 1.2); knock(d, { at: t + 0.46, f: 380, gain: 0.35 }); horn(d, t + 0.55, [[0, 587, 0.1], [0.13, 587, 0.1], [0.26, 880, 0.32]], 0.85) },
  /** x: 0 wax, 1 silver, 2 gold. */
  seal: (d, t, x) => { hiss(d, { at: t, f: 700, to: 1300, q: 2, len: 0.12, gain: 0.25, attack: 0.09 }); knock(d, { at: t + 0.13, f: 350, gain: 0.65, len: 0.12 }); tone(d, { at: t + 0.13, f: 165, to: 80, len: 0.18, gain: 0.38 }); hiss(d, { at: t + 0.135, f: 900, q: 0.7, len: 0.1, gain: 1 }); tone(d, { at: t + 0.34, f: 380, to: 620, len: 0.07, gain: 0.12 }); if (x) bell(d, { at: t + 0.4, f: 988, len: 0.8, gain: 0.08 }); if (x > 1) { bell(d, { at: t + 0.54, f: 1245, len: 0.9, gain: 0.09 }); bell(d, { at: t + 0.68, f: 1480, len: 1.2, gain: 0.1 }) } },
  bucket: (d, t) => { clank(d, t, 1); tone(d, { at: t + 0.08, f: 330, to: 520, len: 0.14, gain: 0.12, type: 'triangle', attack: 0.05 }); hiss(d, { at: t + 0.22, f: 1700, to: 500, q: 0.5, len: 0.8, gain: 1.1, attack: 0.03 }); water(d, t + 0.24, 0.9, 22, 1.1); hiss(d, { at: t + 0.25, f: 320, q: 0.8, len: 0.35, gain: 0.8 }); many(5, (i) => { const f = 700 + d.rnd() * 500; tone(d, { at: t + 1.15 + i * 0.16 + d.rnd() * 0.05, f, to: f * 1.6, len: 0.05, gain: 0.14 * (1 - i * 0.14) }) }) },
  ending: (d, t) => { paper(d, t, 0.3); [62, 66, 69, 74, 78, 81].forEach((n, i) => pluck(d, { at: t + 0.2 + i * 0.09, note: n, gain: 0.4, ring: 1.8, room: 0.5 })); bell(d, { at: t + 0.8, f: 1175, len: 1.4, gain: 0.09 }) },
  // ---- On request
  smoke: (d, t) => smoke(d, t, true),
  sheep: (d, t) => beast(d, t, [[0, 400], [0.08, 455], [0.5, 430], [0.62, 380]], [13, 130], [[700, 1500], [750, 1700]], 0.34),
  meow: (d, t) => beast(d, t, [[0, 480], [0.18, 760], [0.42, 700], [0.72, 430]], [6, 18], [[420, 2300], [950, 1500]], 0.3),
} satisfies Record<string, Recipe>
export type EffectName = keyof typeof RECIPES
export const EFFECTS: Record<EffectName, Recipe> = RECIPES

/** An animal's throat: a tune, a shake, and a mouth that opens. */
function beast(d: Desk, t: number, tune: readonly (readonly number[])[], vib: readonly number[], mouth: readonly (readonly number[])[], gain: number) {
  const c = d.ctx, s = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), la = c.createGain(), g = c.createGain(), end = t + tune.at(-1)![0] + 0.06, k = spread(d, 1, 0.07)
  s.type = 'sawtooth'; for (const [at, f] of tune) at ? s.frequency.linearRampToValueAtTime(f * k, t + at) : s.frequency.setValueAtTime(f * k, t)
  l.frequency.value = vib[0]; lg.gain.value = vib[1]; l.connect(lg).connect(s.detune); la.gain.value = vib[1] > 60 ? gain * 0.4 : 0; l.connect(la).connect(g.gain)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.05); g.gain.setValueAtTime(gain, end - 0.22); g.gain.linearRampToValueAtTime(0, end)
  for (const i of [0, 1]) { const b = c.createBiquadFilter(), a = c.createGain(); b.type = 'bandpass'; b.Q.value = 4; b.frequency.setValueAtTime(mouth[0][i], t); b.frequency.linearRampToValueAtTime(mouth[1][i], t + 0.3); a.gain.value = i ? 0.9 : 1.6; s.connect(b).connect(a).connect(g) }
  const r = c.createGain(); r.gain.value = 0.2; g.connect(d.fx); g.connect(r).connect(d.room); s.start(t); l.start(t); s.stop(end + 0.02); l.stop(end + 0.02)
}
