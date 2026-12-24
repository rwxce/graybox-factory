// All the sound of the game: design/contract-audio.md is the promise, design/sound.md the reasons. No files: everything is made here.
import { createDesk } from "./desk.js";
import { PATCHES } from "./patches.js";
import { PLACES, PLAYED } from "./places.js";
import { createMusic, sung } from "./music.js";
import { hum, say } from "./speech.js";

/** Every event that has a sound. */
export const HEARD = Object.keys(PATCHES);
const ENDS = new Set(["out", "drowned", "fallen", "nilKneels"]); // the night is over, and so is whoever was humming

/** The game's ears over one context, live or offline. */
function engine(ctx, { muted = false, seed } = {}) {
  const d = createDesk(ctx, seed), leaving = [], recent = new Map();
  let place = null, name = "none", music = null, talk = null, song = null;
  d.volumes(muted, 0, 0);

  const leave = (x, fade) => leaving.push([d.now + fade * 2 + 0.5, x.stop(fade)]);
  function sing() { song.shot = hum(d, sung(0.92, -12), { size: 0.95, breath: 0.7, level: 0.24, dark: 1500, wet: 0.7, deep: 0.35, at: song.at, near: 9 }); song.next = d.now + 24 * 0.92 + 1.4; }
  function hushed(fade) { song?.shot.stop(fade); song = null; }

  return {
    d,
    event(what, e = {}) {
      const t = d.now, key = what + (e.id ?? e.kind ?? "");
      if (t - (recent.get(key) ?? -1) < 0.03) return; // the same thing twice in a frame is one thing, louder than it should be
      recent.set(key, t);
      if (song && e.id === "nil" && e.x !== undefined) { song.at.x = e.x; song.at.z = e.z; song.shot.place(t, 0.2); }
      PATCHES[what](d, e.x === undefined ? { ...e, x: d.ear.x, z: d.ear.z } : e);
      if (what === "captain") { hushed(0.2); song = { at: { x: e.x ?? d.ear.x, z: e.z ?? d.ear.z } }; sing(); }
      if (what === "captainStops") hushed(0.09); // in the middle of a note
      if (ENDS.has(what)) hushed(0.8);
    },
    scene(next, o) {
      if (next !== name) {
        name = next;
        if (place) leave(place, 1.6);
        place = PLACES[next]?.(d) ?? null;
        if (next !== "below" && next !== "home") hushed(1); // behind a door he is still heard
        if (music && music.kind !== next) { leave(music, 1.8); music = null; }
        if (PLAYED.has(next)) music ??= createMusic(d, next);
      }
      if (o) place?.set(o);
    },
    voice(who, text, lang, at) { talk?.stop(0.12); talk = say(d, who, text, lang, { at: at ?? null }); d.dip(0.5, talk.ends - d.now); },  // the music makes room
    hush() { talk?.stop(0.25); talk = null; },
    /** Whatever is made little by little: the next beat, a drip, the lullaby's next turn. */
    tick() {
      place?.tick(); music?.tick();
      if (song && d.now > song.next) sing();
      while (leaving.length && leaving[0][0] < d.now) leaving.shift()[1]();
    },
  };
}

export function createAudio() {
  const missing = new Set();
  let ctx = null, on = null, muted = false, waking = false, scene = ["none"], ear = [0, 0, 0];
  const volumes = () => on?.d.volumes(muted || document.hidden);

  const awake = () => ctx && (waking || ctx.state === "running");

  return {
    /** Call it in every first key, click or tap: it also wakes a sound the phone had put to sleep. */
    unlock() {
      if (!ctx) {
        ctx = new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: "interactive" });
        on = engine(ctx, { muted, seed: Date.now() % 1e6 });
        on.d.listen(...ear);
        // Its own clock, not the picture's: music goes on over a pause menu.
        setInterval(() => { if (ctx.state !== "running") return; volumes(); on.d.warm(); on.scene(...scene); on.tick(); }, 60);
        document.addEventListener("visibilitychange", volumes);
      }
      if (ctx.state === "running" || waking) return;
      waking = true; // what the first click sounds like waits for the clock to start
      ctx.resume().catch(() => {}).finally(() => { waking = false; });
    },
    event(name, e) {
      if (!Object.hasOwn(PATCHES, name)) { missing.add(name); return; }
      if (awake()) on.event(name, e);
    },
    listen(x, z, yaw) { ear = [x, z, yaw]; on?.d.listen(x, z, yaw); },
    scene(name, o) { scene = [name, o]; }, // taken up at the next tick, sixteen times a second
    voice(who, text, lang, at) { if (awake()) on.voice(who, text, lang, at); },
    hush() { on?.hush(); },
    missing: () => [...missing],
    /** How many sources are sounding now. */
    get alive() { return on?.d.count ?? 0; },
    get muted() { return muted; },
    set muted(v) { muted = !!v; volumes(); },
    offline,
  };
}

/**
 * The same sound, rendered to a buffer instead of played. events: [{ t, name, ...the event }], and also { t, scene, o }, { t, voice, text, lang },
 * { t, hush }, { t, listen: [x, z, yaw] }. The clock really stops at each one, so it is what a player would hear. Needs suspend(): Chromium.
 */
export async function offline(events, seconds, { seed = 7, rate = 44100, volume = 1 } = {}) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate), on = engine(ctx, { seed }), missing = [];
  let most = 0;
  if (volume !== 1) for (const bus of [on.d.sfx, on.d.over, on.d.music]) bus.gain.value *= volume;
  const run = (e) => {
    if (e.scene) on.scene(e.scene, e.o); else if (e.voice) on.voice(e.voice, e.text, e.lang, e.at); else if (e.hush) on.hush(); else if (e.listen) on.d.listen(...e.listen);
    else if (Object.hasOwn(PATCHES, e.name)) on.event(e.name, e); else missing.push(e.name);
  };
  const step = 0.1, at = new Map(); // seconds between ticks
  for (let t = 0; t < seconds - 0.02; t += step) at.set(Math.round(t * 1000), []);
  for (const e of events) { const k = Math.round((e.t ?? 0) * 1000); if (!at.has(k)) at.set(k, []); at.get(k).push(e); }
  while (on.d.warm());
  const go = (list) => { list.forEach(run); on.tick(); most = Math.max(most, on.d.count); };
  for (const [ms, list] of [...at].sort((a, b) => a[0] - b[0])) {
    if (ms === 0) go(list);
    else if (ms / 1000 < seconds) ctx.suspend(ms / 1000).then(async () => { await new Promise((r) => setTimeout(r)); go(list); ctx.resume(); });
  }
  const buffer = await ctx.startRendering();
  return Object.assign(buffer, { most, missing, left: on.d.count });
}
