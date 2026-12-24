// For skills/make-game/kit/solid.mjs: where a person can stand, and where the rules leave whoever walks from there.   node ../../skills/make-game/kit/solid.mjs
import { HOMES, SPACES, fits, ground, slide } from "../src/sim/map.js";
const NIGHT = 5, game = () => window.__game;
export const scene = () => game().scene;
export const places = () => [
  ...HOMES.flatMap((h) => [1.3, 2.6, 3.9].flatMap((d) => [-1.4, 0, 1.4].map((k) => ({ name: h.id, x: h.door.x - h.out.x * d + h.out.z * k, y: h.y, z: h.door.z - h.out.z * d + h.out.x * k })))).filter((p) => fits(p.x, p.z, NIGHT)),
  ...HOMES.map((h) => ({ name: `the door of ${h.id}`, x: h.door.x + h.out.x * 0.8, y: h.y, z: h.door.z + h.out.z * 0.8 })),
  ...SPACES.filter((s) => !s.along).flatMap((s) => { const out = [], n = Math.max(1, Math.round((s.x[1] - s.x[0]) / 7)), m = Math.max(1, Math.round((s.z[1] - s.z[0]) / 7)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = s.x[0] + ((i + 0.5) * (s.x[1] - s.x[0])) / n, z = s.z[0] + ((j + 0.5) * (s.z[1] - s.z[0])) / m; if (fits(x, z, NIGHT)) out.push({ name: `${s.id} ${x.toFixed(0)},${z.toFixed(0)}`, x, z, y: ground(x, z, NIGHT) }); } return out; }),
];
let ready = false;
export const stand = (p) => { const g = game(); if (!ready) { g.start(NIGHT, { bare: true, seed: 7 }); g.world.frozen = true; g.world.foes = []; ready = true; } Object.assign(g.world.player, { x: p.x, z: p.z, y: p.y }); };
export const walk = (p, dx, dz) => { const q = { x: p.x, z: p.z }; slide(q, dx, dz, NIGHT); return { ...q, y: ground(q.x, q.z, NIGHT) }; };
/** Water, mist, light and small loose things are walked through. */
export const soft = (m) => /water|mist|fog|glow|sea|wave|halo|drop|cloth|weed|ripple/i.test(`${m.name} ${m.material?.name ?? ""} ${m.parent?.name ?? ""}`);
