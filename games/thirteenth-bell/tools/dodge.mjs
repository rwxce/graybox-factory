// Every way out of a blow that cannot be guarded: each direction, from the light to the last moment, near and far, dry and deep,
// in the open and with a wall behind. Prints what still wounds.   node tools/dodge.mjs [world.js]
import { newRun, rngOf } from "../src/sim/run.js";
const { createNight, step } = await import(process.argv[2] ?? "../src/sim/world.js");
let tried = 0; const bad = {};
for (const [way, mx, mz] of [["back", 0, -1], ["right", 1, 0], ["left", -1, 0], ["forward", 0, 1], ["none", 0, 0]]) for (const night of [2, 4]) for (const time of [20, 215]) for (const apart of [1.5, 2.35, 2.9]) for (const z of [-30, -8]) for (const lead of [0, 0.15]) for (let late = 0; late <= 0.5; late += 0.05) {
  const w = createNight({ ...newRun(3), lesson: null }, night, rngOf(3)); w.foes.length = 1; w.time = time; w.embers = 4; const p = w.player, f = w.foes[0];
  Object.assign(p, { x: 0, z, yaw: 0 }); Object.assign(f, { x: 0, z: z - apart, state: "wind", kind: "heavy", t: 0, length: 1.6, notice: 1, yaw: Math.PI }); w.turnOf = f.id; let cue = null;
  for (let i = 0; i < 190; i++) { const since = cue === null ? -9 : w.time - cue, go = since >= late - 1e-6, walk = since >= late - lead; step(w, { mx: walk ? mx : 0, mz: walk ? mz : 0, yaw: 0, pitch: 0, dodge: go, run: false, strike: false, guard: false, hand: false, cover: false }, 1 / 60); if (w.events.some((e) => e.name === "now")) cue = w.time; if (f.state === "circle") break; }
  tried++; if (w.wounds) { const k = `${way} at ${late.toFixed(2)} s, ${apart} m`; bad[k] = (bad[k] ?? 0) + 1; }
}
console.log(`${tried} tries, ${Object.values(bad).reduce((a, b) => a + b, 0)} wounds`, bad); process.exitCode = Object.keys(bad).length ? 1 : 0;
