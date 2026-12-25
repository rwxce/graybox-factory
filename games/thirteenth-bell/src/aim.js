// What there is to do, in plain words, from the state of the night: said when a night begins, and always there in the pause and on the map.
import { LANTERN, alive } from "./sim/run.js";
import { tune } from "./tuning.js";

/** { aim: what tonight is for, back: when to return, now: what to do this minute, vars }. Each is a key of strings.js, or null. */
export function aimOf(run, w) {
  const vars = { n: w.embers, d: alive(run).length };
  if (w.night === "tower") return { aim: "aimTower", back: null, now: null, vars };
  if (w.alive) return { aim: "aimAlive", back: null, now: null, vars };
  const now = w.stroke >= tune.riseFrom ? "nowBack" : w.embers >= LANTERN ? "nowFull" : w.embers > 0 ? "nowMore" : "nowSeek";
  return { aim: w.night >= 5 ? "aimKnow" : "aimUp", back: "aimBack", now, vars }; // what the embers are is only known from the fifth night
}
/** The lines of a dawn: what last night changed. Each: [key of strings.js, vars]. names: how districts are called. */
export function changesOf(run, name) {
  const r = run.report; if (!r) return []; const list = (ds) => ds.map(name).join(", "), out = [], line = (key, vars = {}) => out.push([key, vars]);
  if (r.safe) line("rUp", { n: r.up, d: alive(run).length }); else line("rFell");
  if (r.dark) line("rDark", { n: r.dark }); if (r.given) line("rGiven", { n: r.given });
  if (r.killed) line("rKilled", { n: r.killed }); if (r.killedRisen) line("rKilledRisen", { n: r.killedRisen }); if (r.spared) line("rSpared", { n: r.spared }); if (r.captain) line("rCaptain");
  if (r.noLight.length) line("rNoLight", { names: list(r.noLight) }); if (r.gone.length) line("rGone", { names: list(r.gone) });
  return out;
}
