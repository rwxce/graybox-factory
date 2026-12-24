// The city below, as plain numbers: where you can walk, where the homes are, how deep the ground lies.
// Metres. x to the east, z to the south, y up. The steps climb to the south (+z) and the bell tower is at the far north.
// The view builds its walls from this, so what you see is what you bump into. No renderer in here.

export const BODY = 0.35; // fixed: half the width of a person
const ROOM = { wide: 4.6, deep: 4.8, door: 1.5, wall: 0.4 }; // fixed: every home is the same room, dressed differently
export { ROOM };

/** Floors. `night`: the first night the sea leaves it dry. ground: height of the floor (the steps and the stair slope). */
export const SPACES = [
  { id: "steps", x: [-3, 3], z: [0, 9], night: 1, ground: [0, 5.4], along: "z" },
  { id: "chandlers", x: [-4.5, 4.5], z: [-60, 0], night: 1, ground: [0, 0] },
  { id: "cross", x: [-9, 9], z: [-76, -60], night: 1, ground: [0, 0] },
  { id: "market", x: [-46, -9], z: [-80, -58], night: 2, ground: [0, 0] },
  { id: "canal", x: [9, 56], z: [-74, -62], night: 3, ground: [0, 0] },
  { id: "stair", x: [-3, 3], z: [-88, -76], night: 4, ground: [-0.4, 0], along: "z" },
  { id: "square", x: [-19, 19], z: [-122, -88], night: 4, ground: [-0.4, -0.4] },
  { id: "alleyWest", x: [-30, -27], z: [-100, -80], night: 4, ground: [-0.4, 0], along: "z" },
  { id: "alleyWestTurn", x: [-30, -19], z: [-100, -97], night: 4, ground: [-0.4, -0.4] },
  { id: "alleyEast", x: [24, 27], z: [-100, -74], night: 4, ground: [-0.4, 0], along: "z" },
  { id: "alleyEastTurn", x: [19, 27], z: [-100, -97], night: 4, ground: [-0.4, -0.4] },
  { id: "bellstreet", x: [-4, 4], z: [-160, -122], night: 5, ground: [-0.4, -0.4] },
];

/** Solid things standing on the floors. kind says what the view puts there; the box is what stops you. */
export const BLOCKS = [
  { kind: "stall", x: [-18, -14.5], z: [-68, -66] }, { kind: "stall", x: [-26, -22.5], z: [-73, -71] }, { kind: "stall", x: [-26, -22.5], z: [-66, -64] },
  { kind: "stall", x: [-36, -32.5], z: [-70, -68] }, { kind: "well", x: [-31, -29], z: [-63.5, -61.5] },
  { kind: "canal", x: [16, 34], z: [-70.2, -65.8] }, { kind: "canal", x: [37.4, 56], z: [-70.2, -65.8] }, // the bridge is the gap between them
  { kind: "fountain", x: [-2.6, 2.6], z: [-107.6, -102.4] },
  { kind: "cart", x: [2.4, 4.5], z: [-34, -31] }, { kind: "boat", x: [-4.5, -2.3], z: [-45.5, -41] }, { kind: "cart", x: [-4, -1.9], z: [-138, -135.5] },
];

/** side: which wall of its street the door is in. at: where along that wall. embers: at most; some nights and some lives it is less. */
const home = (id, street, side, at, embers, tale) => {
  const s = SPACES.find((q) => q.id === street), h = ROOM.wide / 2, d = ROOM.deep, w = ROOM.wall, k = ROOM.door / 2;
  const [door, room, sill, out] = {
    w: [[s.x[0], at], { x: [s.x[0] - w - d, s.x[0] - w], z: [at - h, at + h] }, { x: [s.x[0] - w, s.x[0]], z: [at - k, at + k] }, [1, 0]],
    e: [[s.x[1], at], { x: [s.x[1] + w, s.x[1] + w + d], z: [at - h, at + h] }, { x: [s.x[1], s.x[1] + w], z: [at - k, at + k] }, [-1, 0]],
    n: [[at, s.z[0]], { x: [at - h, at + h], z: [s.z[0] - w - d, s.z[0] - w] }, { x: [at - k, at + k], z: [s.z[0] - w, s.z[0]] }, [0, 1]],
    s: [[at, s.z[1]], { x: [at - h, at + h], z: [s.z[1] + w, s.z[1] + w + d] }, { x: [at - k, at + k], z: [s.z[1], s.z[1] + w] }, [0, -1]],
  }[side];
  const y = s.ground[0], back = d + w - 0.75; // the hearth is against the far wall
  return { id, street, side, at, embers, tale, night: s.night, door: { x: door[0], z: door[1] }, out: { x: out[0], z: out[1] }, room, sill, y, hearth: { x: door[0] - out[0] * back, z: door[1] - out[1] * back } };
};
export const HOMES = [
  home("candle", "chandlers", "w", -12, 1, "table"), home("net", "chandlers", "e", -20, 1, "net"), home("cradle", "chandlers", "w", -31, 1, "cradle"), home("letter", "chandlers", "e", -41, 1, "letter"), home("wax", "chandlers", "w", -52, 1, "wax"),
  home("baker", "market", "s", -24, 1, "bread"), home("scales", "market", "n", -18, 2, "scales"), home("height", "market", "n", -38, 2, "height"), home("toy", "market", "s", -39, 2, "toy"), home("own", "market", "w", -69, 1, "own"),
  home("boatman", "canal", "s", 19, 1, "oar"), home("bride", "canal", "s", 31, 2, "dress"), home("school", "canal", "s", 48, 2, "slates"), home("glass", "canal", "n", 41, 2, "glass"), home("twins", "canal", "n", 52, 2, "twins"),
  home("choir", "square", "s", -12, 2, "choir"), home("doctor", "square", "s", 12, 2, "doctor"), home("widow", "square", "w", -112, 2, "widow"), home("guard", "square", "e", -112, 2, "guard"), home("judge", "square", "n", -12, 3, "judge"), home("kitchen", "square", "n", 12, 3, "kitchen"),
  home("ringer", "bellstreet", "w", -131, 3, "ringer"), home("diver", "bellstreet", "e", -142, 3, "diver"), home("mirror", "bellstreet", "w", -152, 3, "mirror"),
];

/** Where the sea stands each night: closed mouths of the streets that are still under it. The view hangs a wall of water there. */
export const MOUTHS = [
  { space: "market", x: [-9, -9], z: [-76, -60] }, { space: "canal", x: [9, 9], z: [-74, -62] }, { space: "stair", x: [-3, 3], z: [-76, -76] },
  { space: "alleyWest", x: [-30, -27], z: [-80, -80] }, { space: "alleyEast", x: [24, 27], z: [-74, -74] }, { space: "bellstreet", x: [-4, 4], z: [-122, -122] },
];
/** The way out: up the steps, past here. The ropewalkers' rope hangs in the newest street. */
export const EXIT = { x: [-3, 3], z: 4.5 };
export const START = { x: 0, z: 2, yaw: 0 }; // yaw 0 looks north, down the street
export const ROPES = { 1: { x: 7.6, z: -74 }, 2: { x: -44, z: -78.5 }, 3: { x: 54.5, z: -63.2 }, 4: { x: 17.9, z: -121 }, 5: { x: 17.9, z: -121 } };
/** The top of the bell tower, for the duel: a floor of its own, far from the rest. */
export const TOWER = { x: [-7, 7], z: [-7, 7] };

/** The fireplace against the far wall, as wide as it is drawn, and a hand deeper so that the bowls do not fill the eye: a blow must not leave anybody inside it. */
const chimney = (h) => { const front = 0.42, back = -0.75, half = 1, span = (at, o) => (o ? [Math.min(at + o * front, at + o * back), Math.max(at + o * front, at + o * back)] : [at - half, at + half]); return { x: span(h.hearth.x, h.out.x), z: span(h.hearth.z, h.out.z) }; };
const HIGH = new Set(["stall", "cart"]);
const inside = (r, x, z) => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1];
const FLOORS = [...SPACES.map((s) => ({ ...s, floor: s })), ...HOMES.flatMap((h) => [{ ...h.room, night: h.night, home: h.id }, { ...h.sill, night: h.night, home: h.id }])];

// The floor of each night as a picture of 10 cm squares, painted once from the plan: thousands of questions a second are asked of it.
const FINE = 10, LEFT = -58, TOP = -168, WIDE = 122 * FINE, HIGH_ = 182 * FINE, plans = new Map(); // fixed: ten squares a metre, over the whole city
function plan(night) {
  if (plans.has(night)) return plans.get(night);
  const g = new Uint8Array(WIDE * HIGH_), fill = (r, v) => { const x0 = Math.round((r.x[0] - LEFT) * FINE), x1 = Math.round((r.x[1] - LEFT) * FINE), z0 = Math.round((r.z[0] - TOP) * FINE), z1 = Math.round((r.z[1] - TOP) * FINE); for (let z = z0; z < z1; z++) g.fill(v, z * WIDE + x0, z * WIDE + x1); };
  for (const f of FLOORS) if (f.night <= night) fill(f, 1); for (const b of BLOCKS) fill(b, HIGH.has(b.kind) ? 0 : 2); // 2: too low to hide behind
  for (const h of HOMES) if (h.night <= night) fill(chimney(h), 2); // eyes find the flame, nobody stands in it
  plans.set(night, g); return g;
}
const cell = (g, x, z) => { const i = Math.floor((x - LEFT) * FINE), j = Math.floor((z - TOP) * FINE); return i < 0 || j < 0 || i >= WIDE || j >= HIGH_ ? 0 : g[j * WIDE + i]; };
/** Is this point floor on that night, with nothing standing on it? */
export const open = (x, z, night) => (night === "tower" ? inside(TOWER, x, z) : cell(plan(night), x, z) === 1);
/** Room for a body: its four sides and the four between them, or the corner of a door frame would reach her eyes. */
export const fits = (x, z, night, r = BODY, d = r * 0.7) => open(x, z, night) && open(x + r, z, night) && open(x - r, z, night) && open(x, z + r, night) && open(x, z - r, night) && open(x + d, z + d, night) && open(x + d, z - d, night) && open(x - d, z + d, night) && open(x - d, z - d, night);
/** Moves a thing with x and z, sliding along walls. Says how far it really went. */
export function slide(who, dx, dz, night, r = BODY) {
  const x0 = who.x, z0 = who.z, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2)), sx = dx / n, sz = dz / n;
  for (let i = 0; i < n; i++) {
    const okX = fits(who.x + sx, who.z, night, r), okZ = fits(who.x, who.z + sz, night, r);
    if (okX) who.x += sx; if (okZ && fits(who.x, who.z + sz, night, r)) who.z += sz;
    // Caught on a door frame: if there is room half a step to one side, slip round it.
    if (!okZ && Math.abs(sz) > Math.abs(sx) * 0.8) round(who, "x", "z", sz, night, r); else if (!okX && Math.abs(sx) > Math.abs(sz) * 0.8) round(who, "z", "x", sx, night, r);
  }
  return Math.hypot(who.x - x0, who.z - z0);
}
function round(who, side, along, by, night, r) {
  const at = { x: 0, z: 0 }, ahead = Math.sign(by) * 0.12;
  for (const off of [0.15, -0.15, 0.3, -0.3, 0.45, -0.45, 0.6, -0.6]) {
    at[side] = who[side] + off; at[along] = who[along] + ahead; if (!fits(at.x, at.z, night, r)) continue;
    at[side] = who[side] + Math.sign(off) * Math.min(Math.abs(off), Math.abs(by)); at[along] = who[along];
    if (fits(at.x, at.z, night, r)) { who[side] = at[side]; return; }
  }
}
export function ground(x, z, night) {
  if (night === "tower") return 0;
  const s = SPACES.find((q) => inside(q, x, z));
  if (!s) return HOMES.find((h) => inside(h.room, x, z) || inside(h.sill, x, z))?.y ?? 0;
  if (!s.along) return s.ground[0];
  const [a, b] = s[s.along], t = ((s.along === "z" ? z : x) - a) / (b - a);
  return s.id === "steps" ? s.ground[1] * Math.max(0, t) : s.ground[0] + (s.ground[1] - s.ground[0]) * t;
}
/** Nothing solid between two points. Canals and wells are low: eyes pass over them. */
export function sees(a, b, night) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.35), g = night === "tower" ? null : plan(night);
  for (let i = 1; i < n; i++) { const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n; if (g ? !cell(g, x, z) : !inside(TOWER, x, z)) return false; }
  return true;
}
export const spaceAt = (x, z) => SPACES.find((s) => inside(s, x, z))?.id ?? HOMES.find((h) => inside(h.room, x, z) || inside(h.sill, x, z))?.id ?? null;
export const homeAt = (x, z) => HOMES.find((h) => inside(h.room, x, z)) ?? null;

// ---- finding the way: a grid of one metre, searched once per goal and kept ----
const CELL = 1, MINX = -53, MINZ = -168, W = 116, H = 182; // fixed: the grid covers the city
const grids = new Map(), fields = new Map();
const cellOf = (x, z) => Math.round((z - MINZ) / CELL) * W + Math.round((x - MINX) / CELL);
function grid(night) {
  if (!grids.has(night)) { const g = new Uint8Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) g[j * W + i] = fits(MINX + i * CELL, MINZ + j * CELL, night) ? 1 : 0; grids.set(night, g); }
  return grids.get(night);
}
const NEAR = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
// The nearest square one can stand on, on this side of the wall: a point just inside a door must not end up in the street.
function free(g, at, night) {
  const c = cellOf(at.x, at.z); if (g[c] && sees(at, { x: MINX + (c % W), z: MINZ + Math.floor(c / W) }, night)) return c;
  let best = c, least = Infinity;
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
    const n = c + j * W + i; if (!g[n]) continue; const q = { x: MINX + (n % W), z: MINZ + Math.floor(n / W) }, d = Math.hypot(q.x - at.x, q.z - at.z) + (sees(at, q, night) ? 0 : 50);
    if (d < least) { least = d; best = n; }
  }
  return best;
}
/** How far every cell is from a goal, in tenths of a metre. */
export function field(goal, night) {
  const g = grid(night), to = free(g, goal, night), key = `${night}:${to}`;
  if (fields.has(key)) return fields.get(key);
  // Whole numbers (10 a cell, 14 across a corner) in buckets: quick, and nothing to round.
  const far = new Float64Array(W * H).fill(Infinity), buckets = [[to]]; far[to] = 0;
  for (let d = 0; d < buckets.length; d++) for (const c of buckets[d] ?? []) {
    if (far[c] !== d) continue;
    for (const [i, j, k] of NEAR) { const n = c + j * W + i; if (!g[n] || (k > 10 && (!g[c + i] || !g[c + j * W])) || far[n] <= d + k) continue; far[n] = d + k; (buckets[d + k] ??= []).push(n); }
  }
  if (fields.size > 160) fields.delete(fields.keys().next().value);
  fields.set(key, far); return far;
}
/** Metres to walk, round the corners. */
export function distance(from, goal, night) { const f = field(goal, night), g = grid(night); return f[free(g, from, night)] / 10; }
/** The direction to go now, from `from` to `goal`. */
export function toward(from, goal, night) {
  const straight = { x: goal.x - from.x, z: goal.z - from.z }, d = Math.hypot(straight.x, straight.z) || 1;
  if (night === "tower" || (d < 14 && clear(from, goal, night))) return { x: straight.x / d, z: straight.z / d };
  const f = field(goal, night), g = grid(night); let c = free(g, from, night), aim = c;
  for (let i = 0; i < 6; i++) { let best = c; for (const [a, b, k] of NEAR) { const n = c + b * W + a; if (f[n] < f[best] && !(k > 10 && (!g[c + a] || !g[c + b * W]))) best = n; } if (best === c) break; c = best; const p = { x: MINX + (c % W), z: MINZ + Math.floor(c / W) }; if (i && !clear(from, p, night)) break; aim = c; }
  let x = MINX + (aim % W) - from.x, z = MINZ + Math.floor(aim / W) - from.z; if (Math.hypot(x, z) < 0.08) { x = straight.x; z = straight.z; } const l = Math.hypot(x, z) || 1;
  return { x: x / l, z: z / l };
}
function clear(a, b, night) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.4); for (let i = 1; i <= n; i++) if (!fits(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, night, BODY)) return i === n; return true; } // the same body that walks: a thinner one gets wedged on door frames
