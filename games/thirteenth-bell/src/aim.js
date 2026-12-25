// What there is to do, in plain words, from the state of the night: said when a night begins, and always there in the pause and on the map.
import { LANTERN, NIGHTS, alive } from "./sim/run.js";
import { ROPES } from "./sim/map.js";
import { tune } from "./tuning.js";

/** { aim: what tonight is for, back: when to return, now: what to do this minute, vars }. Each, and vars.way, is a key of strings.js, or null. */
export function aimOf(run, w) {
  const rope = w.give.ropewalk && !w.sealed && ROPES[w.night], vars = { n: w.embers, d: alive(run).length, way: rope ? "wayRope" : "waySteps" };
  if (w.night === "tower") return { aim: "aimTower", back: null, now: null, vars };
  if (w.alive) return { aim: "aimAlive", back: null, now: null, vars };
  const now = w.stroke >= tune.riseFrom ? "nowBack" : w.embers >= LANTERN ? "nowFull" : w.embers >= vars.d ? "nowEnough" : w.embers > 0 ? "nowMore" : "nowSeek";
  return { aim: w.night >= 5 ? "aimKnow" : w.night > 1 ? "aimShare" : "aimUp", back: "aimBack", now, vars }; // what the embers are is only known from the fifth night
}
/** The lines of a dawn: what last night changed. Each: [key of strings.js, vars]. names: how districts are called. */
export function changesOf(run, name) {
  const r = run.report; if (!r) return []; const list = (ds) => ds.map(name).join(", "), out = [], line = (key, vars = {}) => out.push([key, vars]);
  if (r.safe) line("rUp", { n: r.up, d: alive(run).length }); else line("rFell"); if (run.kept) line("lightKeeps");
  if (r.dark) line("rDark", { n: r.dark }); if (r.given) line("rGiven", { n: r.given });
  const replaced = r.killed > 0 && run.night < NIGHTS; // after the last night there is only the tower, and nobody takes their place
  if (replaced) line("rKilled", { n: r.killed }); const others = r.killedRisen + (replaced ? 0 : r.killed); if (others) line(replaced ? "rKilledWater" : "rKilledRisen", { n: others });
  if (r.first) line("rFirst"); if (r.spared) line("rSpared", { n: r.spared }); if (r.captain) line("rCaptain");
  if (r.noLight.length) line("rNoLight", { names: list(r.noLight) }); if (r.gone.length) line("rGone", { names: list(r.gone) });
  return out;
}
