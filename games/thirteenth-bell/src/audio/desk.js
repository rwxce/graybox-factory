// The desk everything goes through: buses, rooms, the limiter, where a sound is, and the count of what is alive.
// A "shot" is one sound with its own small chain. It counts its sources, and when the last one ends it takes itself apart.
import { settings } from "../settings.js";
import { tune } from "../tuning.js";
import { bakes } from "./bakes.js";

const MOST = 40; // fixed: sources alive at once; a phone still has room for the picture
const ROOM = 10; // fixed: what one sound may bring with it
const BUSY = 30; // fixed: from here on, steps and drips are not started
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function seeded(seed) {
  let s = (seed % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** A stone room as an impulse: noise that dies away and gets duller as it does. */
function impulse(ctx, seconds, dull, gap, rnd) {
  const sr = ctx.sampleRate, n = Math.floor(seconds * sr), b = ctx.createBuffer(2, n, sr), start = Math.floor(gap * sr);
  for (let c = 0; c < 2; c++) {
    const x = b.getChannelData(c);
    let low = 0;
    for (let i = start; i < n; i++) {
      const k = (i - start) / (n - start), open = dull * (1 - k) ** 2 + 0.02;
      low += open * (rnd() * 2 - 1 - low);
      x[i] = low * Math.exp(-6.2 * k) * Math.min(1, (i - start) / (0.004 * sr)) * (1 - k);
    }
  }
  return b;
}

export function createDesk(ctx, seed = 7) {
  const rnd = seeded(seed), cache = new Map(), shots = new Set(), ear = { x: 0, z: 0, yaw: 0 };
  let count = 0, moved = -1;
  const gain = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
  const filter = (type, f, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (to) n.connect(to); return n; };

  // Out: a compressor that holds the loud moments, then a curve that cannot pass 0.94 whatever arrives.
  const clip = ctx.createWaveShaper(), curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 2048 - 1) * 4, a = Math.abs(x); // it takes up to four times full scale
    curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.34 * Math.tanh((a - 0.6) / 0.34));
  }
  clip.curve = curve;
  clip.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -11; comp.knee.value = 8; comp.ratio.value = 8; comp.attack.value = 0.002; comp.release.value = 0.16;
  comp.connect(gain(0.25 * 0.62, clip)); // 0.62 takes back the gain a browser adds by itself after compressing
  const master = gain(1, comp);
  const ears = filter("lowpass", 20000, 0.5, master); // water in the ears closes this one
  const sfx = gain(0, ears), over = gain(0, master), quiet = gain(1, sfx), duck = gain(1, master), music = gain(0, duck);
  const later = []; // the big rooms are built after the click, one by one, so that the click does not wait
  const room = (seconds, dull, gap, level, to) => { const c = ctx.createConvolver(); c.connect(gain(level, to)); later.push(() => { c.buffer = impulse(ctx, seconds, dull, gap, rnd); }); return c; };
  const street = room(1.7, 0.5, 0.012, 0.9, sfx), far = room(5, 0.22, 0.05, 1.5, sfx), hall = room(2.8, 0.3, 0.02, 0.9, music);

  const d = {
    ctx, rnd, ear, sfx, over, quiet, music, street, far, hall, gain, filter,
    get now() { return ctx.currentTime; },
    get count() { return count; },
    range: (a, b) => a + (b - a) * rnd(),
    /** A sound worked out once and kept: see bakes.js. */
    buffer(name) {
      if (!cache.has(name)) {
        const made = bakes[name](seeded(name.length * 977 + name.charCodeAt(0) * 31)), b = ctx.createBuffer(made.length, made[0].length, 24000);
        made.forEach((x, c) => b.copyToChannel(x, c));
        cache.set(name, b);
      }
      return cache.get(name);
    },
    /** One bake at a time, so that the first parry does not have to wait for its own. */
    warm() { if (later.length) return later.shift()(), true; const name = Object.keys(bakes).find((n) => !cache.has(n)); if (name) d.buffer(name); return !!name; },

    volumes(muted, at = ctx.currentTime, slow = 0.03) {
      const v = muted ? 0 : tune.volume, s = v * settings.sfx, m = v * settings.music;
      if (d.was === `${s} ${m}`) return;
      d.was = `${s} ${m}`;
      for (const [n, x] of [[sfx, s], [over, s], [music, m]]) slow ? n.gain.setTargetAtTime(x, at, slow) : (n.gain.value = x);
    },

    /** Everything else steps back: the music (and with `place`, the street too) falls to `depth` for `hold` seconds. */
    dip(depth, hold, place = 1) {
      const t = ctx.currentTime;
      for (const [p, v] of [[duck.gain, depth], [quiet.gain, place]]) {
        if (v >= 1) continue;
        p.cancelScheduledValues(t); p.setTargetAtTime(v, t, 0.05); p.setTargetAtTime(1, t + hold, 0.7);
      }
    },
    /** Water over the ears: everything goes dull to `f`, stays, and clears. */
    under(f, hold, clear) {
      const p = ears.frequency, t = ctx.currentTime;
      p.cancelScheduledValues(t); p.setTargetAtTime(f, t, 0.03); p.setTargetAtTime(20000, t + hold, clear);
    },

    listen(x, z, yaw) {
      const t = ctx.currentTime;
      if (Math.abs(x - ear.x) + Math.abs(z - ear.z) < 0.02 && Math.abs(yaw - ear.yaw) < 0.01) return;
      if (t - moved < 0.05) return;
      moved = t; Object.assign(ear, { x, z, yaw });
      for (const s of shots) if (s.at && !s.stopped) s.place(t, 0.05);
    },

    /**
     * at {x, z}: it has a side, a distance and a back. near: metres at which it is at full level. wet, deep: how much street and how much
     * open sea answer it. rank: 0 may be skipped, 1 may be cut short, 2 only by its equals, 3 stays (places, music). to: the bus.
     */
    shot({ at = null, near = 4, gain: level = 1, wet = 0.15, deep = 0, rank = 1, to = sfx, room: into = street } = {}) {
      if (rank === 0 && count >= BUSY) return null;
      if (rank < 3) while (count > MOST - ROOM) { // the least important goes first, and of those the oldest
        let old = null; for (const s of shots) if (!s.stopped && s.rank < Math.min(3, rank + 1) && (!old || s.rank < old.rank)) old = s;
        if (old) old.stop(0.03); else if (rank < 2) return null; else break;
      }
      const input = gain(level), dull = filter("lowpass", 18000, 0.4), dist = gain(1, to), nodes = [input, dull, dist], sources = [], sends = [];
      let pan = null, live = 0;
      input.connect(dull);
      if (at) { pan = ctx.createStereoPanner(); dull.connect(pan); pan.connect(dist); nodes.push(pan); } else dull.connect(dist);
      for (const [v, where] of [[wet, into], [deep, far]]) if (v) { const g = gain(v, where); dull.connect(g); nodes.push(g); sends.push([g.gain, v]); }
      const s = {
        in: input, at, rank, nodes, stopped: false,
        place(t = ctx.currentTime, slow = 0) {
          const dx = s.at.x - ear.x, dz = s.at.z - ear.z, m = Math.hypot(dx, dz), c = Math.cos(ear.yaw), n = Math.sin(ear.yaw);
          const right = m < 0.01 ? 0 : (dx * c - dz * n) / m, front = m < 0.01 ? 1 : (-dx * n - dz * c) / m, close = clamp(m / 1.2);
          const behind = clamp(0.25 - front, 0, 1) / 1 * close, g = near / (near + Math.max(0, m - near) * 0.9);
          const set = (p, v) => (slow ? p.setTargetAtTime(v, t, slow) : p.setValueAtTime(v, t));
          set(pan.pan, clamp(right * 0.9 * close, -0.9, 0.9));
          set(dull.frequency, (15000 / (1 + Math.max(0, m - 2) * 0.14)) * (1 - 0.8 * behind)); // behind you: the same sound without its edge
          set(dist.gain, g);
          for (const [p, v] of sends) set(p, v * Math.sqrt(g) * (0.6 + Math.min(1.6, m / 10)));
        },
        /** A source joins: started, counted, and gone when it ends. */
        add(src, from, until, offset) {
          sources.push(src); live++; count++; 
          if (offset === undefined) src.start(from); else src.start(from, offset);
          if (until) src.stop(until);
          src.onended = () => { if (!s.stopped) count--; src.onended = null; src.disconnect(); if (--live === 0) { for (const n of nodes) n.disconnect(); shots.delete(s); s.done?.(); } };
          return src;
        },
        keep(n) { nodes.push(n); return n; },
        gain: (v, dest = input) => s.keep(gain(v, dest)),
        filter: (type, f, q, dest = input) => s.keep(filter(type, f, q, dest)),
        stop(fade = 0.05, at = ctx.currentTime) {
          if (s.stopped) return;
          s.stopped = true; count -= live; // it only has its fade left
          input.gain.cancelScheduledValues(at); input.gain.setValueAtTime(level, at); input.gain.setTargetAtTime(0, at, fade / 4);
          for (const x of sources) if (x.onended) try { x.stop(at + fade * 1.8 + 0.01); } catch { /* it had ended */ }
        },
        /** Rises in a seconds, stays, dies in d. Starts and ends at nothing, so it never clicks. */
        env(p, t, a, hold, dec, peak) {
          p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + a); if (hold) p.setValueAtTime(peak, t + a + hold);
          p.exponentialRampToValueAtTime(peak * 0.001, t + a + hold + dec); p.linearRampToValueAtTime(0, t + a + hold + dec + 0.01);
          return t + a + hold + dec + 0.02;
        },
        tone({ type = "sine", f, f2, t = 0, a = 0.004, hold = 0, d: dec = 0.2, g = 0.3, lp, to: dest = input }) {
          const at = ctx.currentTime + t, o = ctx.createOscillator(), v = s.gain(0, dest), end = s.env(v.gain, at, a, hold, dec, g);
          o.type = type; o.frequency.setValueAtTime(f, at); if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + a + hold + dec);
          o.connect(lp ? s.filter("lowpass", lp, 0.6, v) : v);
          return s.add(o, at, end);
        },
        /** Air and water: noise through a filter that may move from f to f2 (and on to f3). */
        noise({ f, f2, f3, q = 1, type = "bandpass", t = 0, a = 0.005, hold = 0, d: dec = 0.2, g = 0.3, to: dest = input, from = "white" }) {
          const at = ctx.currentTime + t, n = ctx.createBufferSource(), v = s.gain(0, dest), end = s.env(v.gain, at, a, hold, dec, g), b = s.filter(type, f, q, v), whole = a + hold + dec;
          b.frequency.setValueAtTime(f, at);
          if (f3) { b.frequency.exponentialRampToValueAtTime(f2, at + whole * 0.4); b.frequency.exponentialRampToValueAtTime(f3, at + whole); } else if (f2) b.frequency.exponentialRampToValueAtTime(f2, at + whole);
          n.buffer = d.buffer(from); n.loop = true; n.connect(b);
          return s.add(n, at, end, rnd() * 1.5);
        },
        /** Something baked. rate2: it speeds up or slows down on the way. cut: a hand on it after so many seconds. */
        play(name, { t = 0, g = 0.5, rate = 1, rate2, a = 0.001, cut, d: dec = 0.05, loop = false, offset = 0, to: dest = input } = {}) {
          const at = ctx.currentTime + t, n = ctx.createBufferSource(), v = s.gain(0, dest);
          n.buffer = d.buffer(name); n.loop = loop; n.playbackRate.setValueAtTime(rate, at);
          const whole = cut ?? (n.buffer.duration - offset) / Math.max(rate, rate2 ?? 0);
          if (rate2) n.playbackRate.exponentialRampToValueAtTime(rate2, at + whole);
          v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(g, at + a);
          let end = 0;
          if (cut !== undefined) { v.gain.setValueAtTime(g, at + Math.max(a, cut)); v.gain.exponentialRampToValueAtTime(g * 0.001, at + Math.max(a, cut) + dec); v.gain.linearRampToValueAtTime(0, at + Math.max(a, cut) + dec + 0.01); end = at + Math.max(a, cut) + dec + 0.02; }
          n.connect(v);
          return Object.assign(s.add(n, at, end, offset), { level: v });
        },
      };
      if (at) s.place();
      shots.add(s);
      return s;
    },
  };
  return d;
}
