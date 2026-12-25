// What every event does to the picture: shake, a held instant, a flash, and which burst the view throws. The sound listens to the same
// names (src/audio). The table is design/feel.md; an event without an answer is a failed build (window.__game.feel.missing()).
import { calm, settings } from "./settings.js";
import { tune } from "./tuning.js";

// shake 0-1 · stop seconds · burst: what flies, thrown by the view · flash: "white" "red" · roll: the picture leans · side: ink where it comes from
export const ANSWERS = {
  stroke: { burst: "ring", shake: 0.05 }, strokeLate: { burst: "ring", shake: 0.32 }, step: { burst: "ripple" }, run: { burst: "ripple" }, foeStep: { burst: "ripple" }, stirs: { burst: "breath" }, behind: { burst: "breath", side: 1 }, noticed: { burst: "eyes", side: 1 }, lost: { burst: "breath" },
  windLight: { burst: "drip", side: 0.6 }, windHeavy: { burst: "drip", side: 1 }, now: { burst: "glint" }, blow: { burst: "smear" }, swing: { burst: "smear", shake: 0.04 }, guard: { burst: "smear" }, parry: { burst: "sparks", shake: 0.42, stop: 0.09, flash: "white" }, block: { burst: "fewSparks", shake: 0.36 }, guardBroken: { burst: "fewSparks", shake: 0.5 }, clang: { burst: "fewSparks", shake: 0.24 },
  break: { burst: "coral", shake: 0.45, stop: 0.07 }, kneel: { burst: "wideRing", shake: 0.2 }, finish: { burst: "manyCoral", shake: 0.5, stop: 0.12 }, spare: { burst: "eyes" }, rises: { burst: "drip" }, surfaces: { burst: "surface", shake: 0.18, side: 1 }, spill: { burst: "spill", shake: 0.1 }, shove: { burst: "splash", shake: 0.45, stop: 0.03 }, bump: { burst: "ripple", shake: 0.08 }, yields: { burst: "eyes" }, passes: { burst: "breath" }, whiff: { burst: "smear" }, slip: { burst: "smear", roll: 0.03 }, dodge: { burst: "splash", roll: 0.06 }, wound: { burst: "splash", shake: 0.75, stop: 0.06, flash: "red" }, winded: { burst: "breath" },
  reach: { burst: "hand" }, take: { burst: "embers", shake: 0.06 }, dark: { burst: "window" }, give: { burst: "embers" }, full: { burst: "hand" }, tale: { burst: "words" }, lampUp: { burst: "hand" }, match: { burst: "match" }, lampLit: { burst: "flame" }, lampDown: { burst: "smoke" }, lampNo: { burst: "smoke" },
  captain: { burst: "eyes", side: 1 }, captainStops: { burst: "eyes" }, out: { burst: "fade" }, drowned: { burst: "fade", shake: 0.6 }, fallen: { burst: "fade", shake: 0.6 }, bellBreaks: { burst: "place", shake: 0.4 }, nilKneels: { burst: "wideRing", shake: 0.35, stop: 0.25 },
  placed: { burst: "embers" }, unplaced: { burst: "window" }, emptied: { burst: "window" }, hover: { burst: "option" }, press: { burst: "option" }, back: { burst: "option" },
};
export function createFeel({ audio }) {
  const counts = Object.fromEntries(Object.keys(ANSWERS).map((k) => [k, 0])); let trauma = 0, frozen = 0, view = null, roll = 0, white = 0, red = 0, time = 0; const side = { x: 0, y: 0 };
  return {
    attach(v) { view = v; }, side,
    /** e: { name, x, y, z, ... } as the sim says it. from: the angle it comes from, 0 ahead, positive to the left. */
    emit(e, from = 0, near = 1) {
      const a = ANSWERS[e.name]; counts[e.name] = (counts[e.name] ?? 0) + 1; audio.event(e.name, e); if (!a) return;
      if (a.shake) trauma = Math.min(1, trauma + a.shake); if (a.stop) frozen = Math.max(frozen, a.stop * tune.hitStop); if (a.flash === "white") white = 0.05; if (a.flash === "red") red = 1; if (a.roll) roll = a.roll * (e.side ?? (from >= 0 ? 1 : -1));
      if (a.side && Math.abs(from) > 0.6) side[from > 0 ? "x" : "y"] = Math.max(side[from > 0 ? "x" : "y"], a.side * near);
      view?.burst(a.burst, e);
    },
    /** Once a frame. False: the world holds still (hit-stop). */
    update(dt) { time += dt; trauma = Math.max(0, trauma - dt * 1.5); white = Math.max(0, white - dt); red = Math.max(0, red - dt * 1.1); roll *= Math.exp(-dt * 7); side.x = Math.max(0, side.x - dt * 1.1); side.y = Math.max(0, side.y - dt * 1.1); if (frozen > 0) { frozen -= dt; return false; } return true; },
    camera(camera) { const k = trauma * trauma * tune.shake * settings.shake * (calm() ? 0.2 : 1); camera.position.x += Math.sin(time * 61) * k * 0.09; camera.position.y += Math.sin(time * 73 + 1) * k * 0.09; camera.rotation.z += Math.sin(time * 47) * k * 0.05 + (calm() ? 0 : roll); },
    get white() { return calm() ? 0 : white > 0 ? 1 : 0; }, get red() { return calm() ? red * 0.6 : red; },
    report: { counts, missing: () => [...Object.keys(counts).filter((k) => !ANSWERS[k]?.burst), ...audio.missing()] },
  };
}
