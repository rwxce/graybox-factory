// Where you are. Each place is a few filters on one or two sources that go round, plus small sounds now and then.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** What every place has: a level that comes and goes, layers whose loudness can be moved, and things that happen at random. */
function base(d) {
  const out = d.gain(0, d.quiet), beds = [], chances = [];
  out.gain.setTargetAtTime(1, d.now, 0.5);
  const bed = d.shot({ to: out, wet: 0, rank: 3 }); beds.push(bed);
  bed.tides = [];
  return {
    out, bed,
    /** A looped buffer, for several layers to share. */
    source(name, rate = 1) { const n = d.ctx.createBufferSource(); n.buffer = d.buffer(name); n.loop = true; n.playbackRate.value = rate; bed.add(n, d.now, 0, d.rnd() * 2); return n; },
    layer(src, type, f, q, g) { const v = bed.gain(g), b = bed.filter(type, f, q, v); src.connect(b); return { f: b.frequency, g: v.gain }; },
    /** Something slow and without end moves a parameter: the sea breathing, gusts. */
    tide(seconds, ...to) { const o = d.ctx.createOscillator(); o.frequency.value = 1 / seconds; for (const [p, depth] of to) { const g = bed.gain(depth, null); o.connect(g); g.connect(p); } bed.add(o, d.now, 0); },
    now_and_then(from, to, what) { chances.push({ from, to, what, next: d.now + d.range(0.2, to) }); },
    tick(pace = 1) { for (const c of chances) if (d.now >= c.next) { c.what(); c.next = d.now + d.range(c.from, c.to) * (c.pace?.() ?? pace); } },
    stop(fade) { out.gain.cancelScheduledValues(d.now); out.gain.setTargetAtTime(0, d.now, fade / 4); for (const b of beds) b.stop(fade * 1.4); return () => out.disconnect(); },
  };
}
const to = (d, p, v, slow = 0.4) => p.setTargetAtTime(v, d.now, slow);

function drip(d, out, g = 1) {
  const s = d.shot({ to: out, wet: 0.7, rank: 0, gain: g, at: { x: d.ear.x + d.range(-7, 7), z: d.ear.z + d.range(-7, 7) } });
  if (!s) return;
  const f = d.range(620, 1250); s.tone({ f, f2: f * 1.7, a: 0.002, d: 0.055, g: 0.12 });
  if (d.rnd() < 0.4) s.tone({ f: f * 1.2, f2: f * 1.9, t: d.range(0.09, 0.16), a: 0.002, d: 0.04, g: 0.05 });
}

function below(d) {
  const b = base(d), sea = b.source("sea");
  const roar = b.layer(sea, "lowpass", 150, 0.4, 0.1), body = b.layer(sea, "bandpass", 380, 0.7, 0.045), lap = b.layer(sea, "bandpass", 720, 0.8, 0), fire = b.layer(b.source("fire"), "bandpass", 1300, 0.6, 0), gurgle = b.layer(b.source("bubbles", 0.8), "lowpass", 1100, 0.5, 0);
  b.tide(11, [roar.g, 0.03], [body.g, 0.006]); b.tide(3.7, [lap.f, 160]);
  let wet = 0, last = {};
  b.now_and_then(0.5, 2.4, () => drip(d, b.out, 1 - wet * 0.6));
  b.now_and_then(5, 13, () => { const s = d.shot({ to: b.out, wet: 0.3, deep: 0.5, rank: 0, gain: 0.05 }); s?.play("scrape", { rate: 0.32, rate2: 0.24, cut: 1.1, a: 0.3, d: 0.5, to: s.filter("lowpass", 800, 0.5) }); }); // a house settling
  return Object.assign(b, {
    set({ water = 0, stroke = 0, danger = 0, embers = 0 }) {
      if (["water", "stroke", "danger", "embers"].every((k, i) => Math.abs((last[k] ?? 9) - [water, stroke, danger, embers][i]) < 0.015)) return;
      const rising = clamp((water - (last.water ?? water)) * 12); // it is climbing, not only there
      last = { water, stroke, danger, embers }; wet = clamp(water / 1.15);
      const near = clamp(stroke / 13) ** 1.6;
      to(d, roar.f, 150 + 420 * near, 1.5); to(d, roar.g, 0.1 + 0.27 * near, 1.5);
      to(d, body.f, 330 + 260 * near, 1.5); to(d, body.g, 0.045 + 0.13 * near + 0.05 * danger, 1.2);
      to(d, lap.g, 0.26 * wet ** 0.7 + 0.05 * rising); to(d, gurgle.g, 0.17 * wet ** 0.8 + 0.06 * rising);
      to(d, fire.g, 0.022 * Math.min(5, embers));
    },
  });
}

function home(d) {
  const b = base(d), sea = b.source("sea", 0.8);
  b.layer(sea, "lowpass", 130, 0.4, 0.09);
  const warm = b.layer(b.source("bow"), "lowpass", 420, 0.5, 0.022); b.tide(7, [warm.g, 0.007]); // the note a room keeps
  b.layer(b.source("fire", 0.8), "bandpass", 850, 0.6, 0.12);
  b.now_and_then(2.5, 7, () => { const s = d.shot({ to: b.out, wet: 0.1, rank: 0, gain: 0.05 }); s?.play("wood", { rate: d.range(1.2, 1.7), to: s.filter("lowpass", 700, 0.5) }); });
  return Object.assign(b, { set() {} });
}

function alive(d) {
  const b = base(d), people = b.source("crowd"), sea = b.source("sea", 1.1);
  const talk = b.layer(people, "bandpass", 620, 0.5, 0.2); b.tide(9, [talk.g, 0.05]);
  const lap = b.layer(sea, "bandpass", 520, 0.8, 0.1); b.tide(4.1, [lap.g, 0.06], [lap.f, 130]);
  b.layer(sea, "lowpass", 160, 0.4, 0.05);
  // Somebody puts a plate down; a mast knocks; a string is tried, two streets away.
  b.now_and_then(2, 6, () => { const s = d.shot({ to: b.out, wet: 0.6, rank: 0, gain: 0.05, at: { x: d.ear.x + d.range(-9, 9), z: d.ear.z + d.range(-9, 9) } }); s?.play(d.rnd() < 0.5 ? "wood" : "iron", { rate: d.range(0.8, 1.3) }); });
  b.now_and_then(6, 12, () => { const s = d.shot({ to: b.out, wet: 1.2, rank: 0, gain: 0.12, at: { x: d.ear.x + 12, z: d.ear.z - 9 } }); if (s) [0, 0.5, 1.05].forEach((t, i) => s.play("string", { t, g: 0.6, rate: 2 ** ([7, 10, [12, 5, 3][Math.floor(d.rnd() * 3)]][i] / 12) })); });
  return Object.assign(b, { set() {} });
}

function vesper(d, { quiet = 1 } = {}) {
  const b = base(d), sea = b.source("sea", 1.25);
  const wind = b.layer(sea, "bandpass", 420, 0.9, 0.2 * quiet), edge = b.layer(sea, "bandpass", 980, 7, 0.09 * quiet);
  b.tide(8.3, [wind.g, 0.09 * quiet], [wind.f, 130]); b.tide(5.7, [edge.f, 210], [edge.g, 0.06 * quiet]);
  b.layer(sea, "lowpass", 110, 0.4, 0.06 * quiet);
  b.now_and_then(3, 9, () => { const s = d.shot({ to: b.out, wet: 0.25, rank: 0, gain: 0.07 * quiet, at: { x: d.ear.x + d.range(-5, 5), z: d.ear.z - 3 } }), r = d.range(0.3, 0.42); s?.play("scrape", { rate: r, rate2: r * d.range(0.8, 1.35), a: 0.15, cut: d.range(0.5, 1), d: 0.3, to: s.filter("lowpass", 1300, 0.5) }); }); // a rope takes the weight
  b.now_and_then(7, 17, () => { // gulls, far off
    const s = d.shot({ to: b.out, wet: 0.8, deep: 0.5, rank: 0, gain: 0.02 * quiet, at: { x: d.ear.x + d.range(-14, 14), z: d.ear.z - 10 } });
    if (s) for (let i = 0, n = 2 + Math.floor(d.rnd() * 3); i < n; i++) s.tone({ type: "sawtooth", f: d.range(1150, 1300), f2: 760, t: i * 0.42, a: 0.05, d: 0.3, g: 0.5, lp: 2200 });
  });
  return Object.assign(b, { set() {} });
}

export const PLACES = { below, home, alive, vesper, title: (d) => vesper(d, { quiet: 0.6 }), duel: (d) => vesper(d, { quiet: 0.7 }), end: (d) => vesper(d, { quiet: 0.45 }) };
/** The scenes with music. Below there is none: only the bell. */
export const PLAYED = new Set(["title", "vesper", "duel", "end"]);
