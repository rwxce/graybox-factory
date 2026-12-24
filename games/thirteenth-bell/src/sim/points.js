// The points a night can be taken up from after a fall: the steps, and every ember taken or given back. Plain copies of the night.
import { tune } from "../tuning.js";
import { EXIT, ROPES, distance, sees } from "./map.js";
import { STROKES, hunting, lampOf } from "./world.js";

const KEEP = 3; // fixed: the steps and the last two
const NEAR = 6; // fixed: metres; closer than this somebody would be on her before she has looked round
const SPARE = 14; // fixed: seconds left over after walking back

/** Would waking up here be a trap? Nobody after her or at arm's length, and time enough to walk to the way out with what she carries. */
export function trap(w) {
  const p = w.player; if (w.outcome) return true;
  if (w.foes.some((f) => !f.spared && !["gone", "ending"].includes(f.state) && (hunting(f) || ["surface", "kneel"].includes(f.state) || (Math.hypot(f.x - p.x, f.z - p.z) < NEAR && sees(f, p, w.night))))) return true;
  const ways = [{ x: 0, z: EXIT.z }, ...(w.give.ropewalk && !w.sealed ? [ROPES[w.night]] : [])], slow = tune.walk * (1 - tune.emberWeight * w.embers) * (1 - tune.waterSlow * 0.8);
  return Math.min(...ways.map((q) => distance(p, q, w.night))) / slow + SPARE > STROKES * tune.strokeSeconds - w.time;
}
/** Call it after every step. True when a new point was kept. An ember taken in bad company is kept as soon as the company has gone. */
export function keep(points, w) {
  if (w.night === "tower" || w.alive) return false;
  if (!points.length) { points.push(copy(w)); return false; }
  if (w.events.some((e) => e.name === "take" || e.name === "give")) w.owed = true;
  if (!w.owed || trap(w)) return false;
  w.owed = false; points.push(copy(w)); if (points.length > KEEP) points.splice(1, 1); return true;
}
const copy = (w) => ({ ...structuredClone({ ...w, events: [] }) });
/** The night again from a point: the embers and wounds of that moment, never fewer than two wounds left, rested, and with what she has learned since. */
export function back(point, since) {
  const w = structuredClone(point); w.wounds = Math.max(0, Math.min(w.wounds, w.maxWounds - 2)); w.breath = 100; w.hurt = 9; lampOf(w); if (w.lamp.on) Object.assign(w.lamp, { lit: true, struck: true, t: 9 }); w.was = {}; w.slow = false;
  Object.assign(w.hand, { kind: null, id: null, t: 0 }); if (since) { w.lesson = { ...since.lesson }; w.tales = [...since.tales]; }
  if (w.lesson.guard >= 2 && w.lesson.dodge >= 1) for (const f of w.foes) if (f.teacher && !f.spared) Object.assign(f, { spared: true, state: "spared", t: 9 });
  return w;
}
