// Where every piece of the city goes, worked out from src/sim/map.js and nothing else. Plain numbers: runs in Node too.
import { BLOCKS, HOMES, ROOM, ROPES, SPACES } from "../../sim/map.js";

const DEEP = 5; // fixed: how deep the house fronts are built in Blender
const WIDE = { bayA: 3.2, bayB: 3.8, bayC: 3.0, bayD: 3.6, bayE: 3.4, bayF: 3.4, bayG: 3.4, bayH: 3.6, bayI: 3.3 };
const TALL = { bayA: 7.4, bayB: 9.6, bayC: 10, bayD: 6.2, bayE: 6.6, bayF: 9.4, bayG: 5.8, bayH: 3.7, bayI: 3.6, pier: 5.8, home: 7.4 };
/** Which fronts each street likes: low ones where the sky and the wall must be seen. */
const LEDGE = { bayA: [3.1, 6.2], bayB: [2.9, 8.2], bayC: [3.2, 8.5], bayD: [2.8, 5.1], bayE: [3.1, 5.7], bayF: [3.0, 7.9], bayG: [2.8, 4.3], bayH: [2.7], bayI: [2.45], pier: [5.5] }, DOOR = { bayA: 0.35, bayB: -0.9, bayC: 0, bayD: -0.4, bayE: 0, bayF: 0.1, bayG: -0.5, bayH: -0.75, bayI: 0.2 };
const TASTE = { steps: ["bayD"], chandlers: ["bayG", "bayD", "bayA", "bayE", "bayG", "bayD"], low: ["bayH", "bayI", "bayH"], cross: ["bayB", "bayA", "bayF", "bayC"], market: ["bayB", "bayA", "bayD", "bayF", "bayE", "bayC"], canal: ["bayC", "bayF", "bayB", "bayA", "bayD"], stair: ["bayA", "bayC"], alleyWest: ["bayC", "bayB"], alleyEast: ["bayB", "bayF"], square: ["bayF", "bayB", "bayC", "bayA", "bayB"], bellstreet: ["bayC", "bayF", "bayB", "bayC"] };
/** What is behind each big window, besides a light. */
export const TALES = { table: "table", net: "table", cradle: "cradle", letter: "letter", wax: "wax", bread: "bread", scales: "scales", height: "toy", toy: "toy", own: "table", oar: "oar", dress: "dress", slates: "slates", glass: "glass", twins: "cradle", choir: "music", doctor: "glass", widow: "letter", guard: "oar", judge: "scales", kitchen: "bread", ringer: "net", diver: "net", mirror: "mirror" };
const SIGNS = { table: "shell", net: "fish", cradle: "shell", letter: "ship", wax: "candle", bread: "shell", scales: "ship", height: "trident", toy: "shell", oar: "fish", dress: "shell", slates: "ship", glass: "trident", twins: "fish", choir: "candle", doctor: "trident", judge: "trident", kitchen: "fish", ringer: "candle", diver: "shell", mirror: "ship" };

export const random = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const has = (r, x, z) => x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1];
const meet = (a, b, m = 0) => a.x[0] < b.x[1] - m && a.x[1] > b.x[0] + m && a.z[0] < b.z[1] - m && a.z[1] > b.z[0] + m;
const SIDES = { w: { out: [1, 0] }, e: { out: [-1, 0] }, n: { out: [0, 1] }, s: { out: [0, -1] } };

/** The stretches of wall round every floor: the edges that do not open on another floor. */
export function walls() {
  const list = [], cuts = { x: new Set(SPACES.flatMap((s) => s.x)), z: new Set(SPACES.flatMap((s) => s.z)) };
  for (const s of SPACES) for (const side of "wens") {
    const [ox, oz] = SIDES[side].out, run = ox ? "z" : "x", line = ox ? s.x[side === "w" ? 0 : 1] : s.z[side === "n" ? 0 : 1], [a, b] = s[run];
    const marks = [a, ...[...cuts[run]].filter((v) => v > a && v < b).sort((p, q) => p - q), b]; let open = null;
    for (let i = 0; i + 1 < marks.length; i++) {
      const mid = (marks[i] + marks[i + 1]) / 2, x = ox ? line - ox * 0.05 : mid, z = ox ? mid : line - oz * 0.05, free = SPACES.some((q) => has(q, x, z));
      if (!free) { if (open && open.b === marks[i]) open.b = marks[i + 1]; else list.push((open = { space: s, side, run, line, out: [ox, oz], a: marks[i], b: marks[i + 1] })); }
    }
  }
  return list;
}
/** The flame of the lamp at the top of the steps. */
export const WAY = { x: -1.4, y: 8.3, z: 8.4 }; // fixed: over the steps, between the streak of the moon and the one of the ember
export const heightAt = (s, x, z) => { if (!s.along) return s.ground[0]; const [a, b] = s[s.along], t = Math.min(1, Math.max(0, ((s.along === "z" ? z : x) - a) / (b - a))); return s.ground[0] + (s.ground[1] - s.ground[0]) * t; };

/** Where the rope of each night hangs: on the nearest real wall to its point in the sim. The number moves it along the wall, off a door that is painted there. */
const ON = { 1: ["e", -0.6], 2: ["n", 0], 3: ["e", 0], 4: ["e", -1.2], 5: ["e", -1.2] }; // fixed: which wall of its street
export const HANGS = Object.fromEntries(Object.entries(ROPES).map(([n, q]) => { const s = SPACES.find((o) => has(o, q.x, q.z)), [side, off] = ON[n], [ox, oz] = SIDES[side].out, x = ox ? s.x[side === "w" ? 0 : 1] : q.x + off, z = ox ? q.z + off : s.z[side === "n" ? 0 : 1]; return [n, { x, y: heightAt(s, x, z), z, turn: Math.atan2(ox, oz), out: [ox, oz], night: s.night }]; }));

/** Everything to place: { piece, x, y, z, turn, sx, sy, sz, night, kind, home?, flip? }, and the solid boxes { x, z, high }. */
export function layout() {
  const items = [], solid = [], r = random(5), put = (piece, x, y, z, turn, o = {}) => { const it = { piece, x, y, z, turn, sx: 1, sy: 1, sz: 1, night: 1, kind: "house", ...o }; items.push(it); return it; };
  const lines = walls(), homes = [], pad = 0.35;
  // Local x runs to the right of whoever looks at the front from the street: turn sends +z to `out`.
  const turnOf = ([ox, oz]) => Math.atan2(ox, oz), spot = (w, at, forward = 0) => (w.out[0] ? [w.line + w.out[0] * forward, at] : [at, w.line + w.out[1] * forward]), sense = (w) => (w.out[0] ? -w.out[0] : w.out[1]); // which way local +x goes along the wall
  const rect = (w, a, b, deep) => { const [p, q] = [w.line, w.line - (w.out[0] || w.out[1]) * deep].sort((i, j) => i - j); return w.out[0] ? { x: [p, q], z: [a, b] } : { x: [a, b], z: [p, q] }; };
  const taken = new Map(lines.map((w) => [w, []]));
  for (const h of HOMES) {
    const w = lines.find((q) => q.space.id === h.street && q.side === h.side && h.at - 0.8 > q.a && h.at + 0.8 < q.b), right = sense(w), others = HOMES.filter((o) => o !== h);
    // The parlour goes to the side with room for it.
    const tryOn = (s) => { const d = right * s, a = h.at + (d > 0 ? -2.6 : -5.8), b = h.at + (d > 0 ? 5.8 : 2.6), box = rect(w, a, b, 5.6); return a >= w.a - 0.01 && b <= w.b + 0.01 && !taken.get(w).some(([p, q]) => p < b && q > a) && !SPACES.some((q) => meet(q, box, 0.02)) && !others.some((o) => meet(o.room, box)) ? [s, a, b, box] : null; };
    const first = ["net", "candle", "wax", "cradle"].includes(h.id) ? 1 : h.id === "letter" || h.id === "glass" || h.id === "twins" ? -1 : r() < 0.5 ? 1 : -1, ok = tryOn(first) ?? tryOn(-first); if (!ok) throw new Error(`no room for the home ${h.id}`);
    const [s, a, b, box] = ok, [x, z] = spot(w, h.at); taken.get(w).push([a, b]); homes.push({ ...h, flip: s, box, wall: w }); solid.push({ ...box, high: h.street === "chandlers" && h.side === "w" && h.at > -45 ? 5.3 : TALL.home, home: h.id });
    const low = h.street === "chandlers" && h.side === "w" && h.at > -45; put(low ? "homeLow" : "home", x, h.y, z, turnOf(w.out), { night: h.night, home: h.id, flip: s, tale: h.tale, kind: "home" });
    const [sx, sz] = spot(w, h.at + right * s * 2.02); put(`sign_${SIGNS[h.tale] ?? "shell"}`, sx, h.y + 4.2, sz, turnOf(w.out), { night: h.night, kind: "sign" });
  }
  const crowd = [...HOMES.map((h) => h.room), ...homes.map((h) => h.box)];
  for (const w of lines) {
    const busy = taken.get(w).sort((p, q) => p[0] - q[0]), gaps = []; let at = w.a; for (const [a, b] of busy) { gaps.push([at, a]); at = b; } gaps.push([at, w.b]);
    const s = w.space, taste = TASTE[s.id] ?? TASTE[s.id.replace("Turn", "")], turn = turnOf(w.out);
    for (const [a, b] of gaps) {
      const long = b - a; if (long < 0.02) continue; const names = [];
      if (s.id === "steps") { if (w.side === "s") continue; const n = Math.ceil(long / 1.5); for (let i = 0; i < n; i++) { const m = a + (long * (i + 0.5)) / n, [x, z] = spot(w, m), top = heightAt(s, x, z) + 1.35; put("pier", x, 0, z, turn, { sx: long / n + 0.02, sy: top / 5.7, sz: 0.12 }); solid.push({ ...rect(w, m - 0.75, m + 0.75, 0.6), high: top }); } continue; }
      if (long < 2.5) { const n = Math.max(1, Math.round(long / 1.4)); for (let i = 0; i < n; i++) names.push(["pier", 1]); }
      else { let sum = 0; while (sum < long - 1.6) { const low = s.id === "chandlers" && w.side === "w" && a + sum > -48.5, set = low ? TASTE.low : taste, p = set[Math.floor(r() * set.length)]; // low, so the sea stands over them
        if (names.length && names.at(-1)[0] === p) continue; names.push([p, WIDE[p]]); sum += WIDE[p]; } }
      const k = long / names.reduce((q, p) => q + p[1], 0); let run = a;
      for (const [piece, wide] of w.out[0] ? names : names.reverse()) {
        const p = run, q = run + wide * k, m = (p + q) / 2; run = q; let deep = 0.7;
        for (const d of [DEEP, 3.6, 2.4, 1.5]) { const box = rect(w, p + 0.05, q - 0.05, d); if (!SPACES.some((o) => meet(o, box, 0.02)) && !crowd.some((o) => meet(o, box, 0.02))) { deep = d; break; } }
        const [x, z] = spot(w, m), [x0, z0] = spot(w, p), [x1, z1] = spot(w, q), y = Math.min(heightAt(s, x0, z0), heightAt(s, x1, z1)), tall = 0.94 + r() * 0.16;
        put(piece, x, y, z, turn, { sx: k * (piece === "pier" ? 1 : 1) + 0.004, sy: tall, sz: deep / DEEP, night: s.night, wall: w, from: p, to: q }); solid.push({ ...rect(w, p, q, deep), high: TALL[piece] * tall });
        // Now and then another sign.
        if (piece !== "pier" && r() < 0.3 && !homes.some((h) => h.wall === w && Math.abs(h.at - m) < 9)) { const [i, j] = spot(w, p + (q - p) * (r() < 0.5 ? 0.06 : 0.94)); put(`sign_${["ship", "shell", "trident", "candle", "fish"][Math.floor(r() * 5)]}`, i, y + 3.6 + r() * 0.5, j, turn, { night: s.night, kind: "sign" }); }
      }
    }
    // The second row: roofs behind the roofs.
    for (let m = w.a + 2; m < w.b - 1; m += 5.5 + r() * 3) { const back = 7 + r() * 4, box = rect({ ...w, line: w.line - (w.out[0] || w.out[1]) * back }, m - 2.6, m + 2.6, 6), [x, z] = spot(w, m, -back); if (s.id === "steps" || s.id === "chandlers" || [...SPACES, ...crowd].some((o) => meet(o, box, -0.4))) continue; const p = ["bayB", "bayC", "bayE", "bayA", "bayF"][Math.floor(r() * 5)], tall = (s.id === "chandlers" ? 0.7 : 1.15) + r() * 0.25; put(`${p}_far`, x, heightAt(s, x, z), z, turn + (r() - 0.5) * 0.3, { sx: 1.35, sy: tall, sz: 1.1, night: s.night, kind: "back" }); solid.push({ ...box, high: TALL[p] * tall, soft: true }); }
  }
  // Growths and rubble along every wall, by its own dice.
  const g = random(77);
  for (const w of lines) {
    if (w.space.id === "steps") continue; const turn = turnOf(w.out), night = w.space.night, door = (m) => homes.some((h) => h.wall === w && Math.abs(h.at - m) < 1.35), pane = (m) => homes.some((h) => { if (h.wall !== w) return false; const c = h.at + sense(w) * h.flip * 3.75; return Math.abs(c - m) < 1.8; });
    const grow = (piece, m, y, o, size = 1) => { if (w.b - w.a > 2) m = Math.min(w.b - 0.8, Math.max(w.a + 0.8, m)); /* nothing hangs past a corner */ const [x, z] = spot(w, m, o); if (w.space.id === "chandlers" && w.side === "w" && m > -48.5) y = Math.min(y, 2.7); /* nothing hangs over the low roofs */ put(piece, x, y + heightAt(w.space, x, z), z, turn + (g() - 0.5) * 0.2, { sx: size * (g() < 0.5 ? 1 : 1), sy: size, sz: size, night, kind: "growth" }); };
    for (let m = w.a + 0.5; m < w.b - 0.3; m += w.space.id === "chandlers" ? 0.3 + g() * 0.6 : 0.4 + g() * 0.95) {
      const d = door(m), q = pane(m), k = g();
      if (k < 0.42) { // it hangs from a ledge or an eave, short where there is a door under it
        const front = items.find((i) => i.wall === w && m >= i.from && m < i.to), kind = ["weedA", "weedB", "weedC", "weedA"][Math.floor(g() * 4)], pick = g(), size = 0.6 + g() * 0.45;
        if (d || q || !front) grow(kind, m, 4.4 + g() * 0.6, 0.09, 0.42);
        else { const list = LEDGE[front.piece] ?? [3], y = list[Math.floor(pick * list.length)] * front.sy, over = Math.abs((m - (front.from + front.to) / 2) * sense(w) - (DOOR[front.piece] ?? 9)) < 1.0; grow(over ? "weedB" : kind, m, y + 0.02, 0.17, over && y < 3.7 ? 0.45 : Math.min(size, y / 3.2)); }
      }
      if (k > 0.25 && k < 0.72 && !d) grow(g() < 0.6 ? "shellsA" : "shellsB", m, q ? 0.7 + g() * 0.4 : 0.25 + g() * g() * 3.4, 0.05, 0.95 + g() * 0.85);
      if (k > 0.66 && !d) grow(g() < 0.55 ? "rubbleB" : "rubbleA", m, -0.05, 0.16, 0.7 + g() * 0.4);
      if (k > 0.84 && !d) grow("coral", m, 0.05, 0.2, 0.7 + g() * 0.6);
      if (g() < 0.34 && !d) grow("mound", m, 0.0, 0.6 + g() * 2.2, 0.7 + g() * 0.5);
      if (g() < 0.07 && !d) grow("post", m, -0.05, 0.22);
    }
    for (const h of homes) if (h.wall === w) { const c = h.at + sense(w) * h.flip * 3.75; for (const [o, y, piece, size] of [[-2.35, 4.0, "weedA", 0.9], [2.1, 4.1, "weedA", 0.75], [-2.3, 1.7, "shellsB", 1.15], [2.3, 1.5, "shellsB", 1.15], [-2.3, 3.1, "shellsA", 0.8], [2.3, 2.9, "shellsB", 0.9], [-1.1, 1.0, "shellsA", 1.3], [-0.1, 0.95, "shellsA", 1.1], [0.9, 1.02, "shellsA", 1.4]]) grow(piece, c + o, y, 0.1, size); }
  }
  put("sign_shell", -4.1, 3.75, -45.4, Math.PI / 2, { kind: "sign" }); // across from the ship, as in the picture
  // What stands on the floors.
  const dice = random(9);
  for (const b of BLOCKS) {
    const w = b.x[1] - b.x[0], d = b.z[1] - b.z[0], x = (b.x[0] + b.x[1]) / 2, z = (b.z[0] + b.z[1]) / 2, s = SPACES.find((q) => has(q, x, z)), y = heightAt(s, x, z), at = { night: s.night, kind: "block" };
    if (b.kind === "stall") put("stall", x, y, z, dice() < 0.5 ? 0 : Math.PI, { ...at, sx: w / 3.5, sz: d / 2 }), solid.push({ ...b, high: 2.6 });
    else if (b.kind === "canal") {
      for (const [side, out, line] of [["n", 0, b.z[0]], ["s", Math.PI, b.z[1]]]) for (let i = 0, n = Math.ceil(w / 1.5); i < n; i++) put("curb", b.x[0] + (w * (i + 0.5)) / n, y, line, out, { ...at, sx: w / n });
      for (const [turn, line] of [[Math.PI / 2, b.x[0]], [-Math.PI / 2, b.x[1]]]) for (let i = 0; i < 3; i++) put("curb", line, y, b.z[0] + (d * (i + 0.5)) / 3, turn, { ...at, sx: d / 3 });
    } else { const size = { well: [2, 2], fountain: [5.2, 5.2], cart: [2.1, 3], boat: [2.2, 4.5] }[b.kind]; put(b.kind, x, y, z, 0, { ...at, sx: w / size[0], sz: d / size[1] }); solid.push({ ...b, high: { well: 2.6, fountain: 2.6, cart: 1.6, boat: 1.1 }[b.kind] }); }
  }
  for (const x of [34, 37.4]) put("parapet", x, 0, -68, x < 35 ? -Math.PI / 2 : Math.PI / 2, { night: 3, kind: "block", sx: 0.98 });
  // The steps up, the gate at the top of them, and the flight that goes on in the mist.
  for (let i = 0; i < 26; i++) { const joint = (r() - 0.5) * 0.9, on = i >= 18; for (const s of on ? [0] : [-1, 1]) put("step", on ? 0 : (s * 3 + joint) / 2, 0.3 * i, 0.5 * i, Math.PI, { sx: on ? 1.16 : (3 - s * joint) / 3, kind: "step" }); }
  // The walls beside them go up with a pale edge, and at the top hangs the lamp that is kept lit: the way home, seen from the whole street.
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) put("coping", s * 3.2, 0.9 * i + 1.95, 1.5 * i + 0.75, Math.PI / 2, { kind: "step" });
  put("waylamp", WAY.x - 1.25, 5.2, WAY.z, 0, { kind: "lamp" });
  for (const s of [-1, 1]) put("parapet", s * 3.3, 5.35, 11, Math.PI / 2, { kind: "step" }); solid.push({ x: [-3, 3], z: [4, 11], high: 5.4 });
  for (const s of [-1, 1]) { const list = [["bayE", 4.6, 1.2, 0, 1], ["bayD", 8.1, 1.4, 0, 1], ["bayA", 5.6, 8, 1.6, 1.1], ["bayE", 9.4, 9.5, 1.6, 1.1], ["bayC", 7.4, 15.5, 3.6, 1.1], ["arch", 14, 6, 0, 1.3], ["bayB", 12.5, 17, 3, 1.1]]; for (const [p, x, z, y, k] of list) { if (s < 0 && (p === "bayB" || p === "arch")) continue; /* a level ridge there cut the sea with a ruler */  put(p.startsWith("bay") ? `${p}_far` : p, s * (x + r() * 0.5), y, z, Math.PI + s * (r() * 0.3 - 0.1), { sx: k * 1.15, sy: k, sz: 0.8, kind: "back" }); solid.push({ x: [s * x - 2, s * x + 2], z: [z, z + 4], high: TALL[p] ?? 6, soft: true }); } }
  put("tower", 0, -0.4, -160, 0, { night: 1, kind: "far" }); solid.push({ x: [-3.5, 3.5], z: [-167, -160], high: 16 });
  // Ruins on the horizon, so no street ends in nothing.
  const far = random(23); for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2 + far() * 0.1, x = 6 + Math.cos(a) * (72 + far() * 9), z = -76 + Math.sin(a) * (100 + far() * 9); if (z > 6 && Math.abs(x) < 26) continue; const p = ["bayE_far", "bayC_far", "arch", "bayB_far", "bayE_far"][Math.floor(far() * 5)], k = 1.5 + far() * 0.9; put(p, x, -0.6, z, -a - Math.PI / 2 + (far() - 0.5) * 0.7, { sx: k, sy: k * (0.85 + far() * 0.4), sz: k, kind: "back" }); }
  // The ropes, last, so the dice of the rest stay as they were. Only the one of tonight is ever shown.
  for (const [n, h] of Object.entries(HANGS)) if (Number(n) < 5) put("rope", h.x, h.y, h.z, h.turn, { night: h.night, kind: "rope", rope: n === "4" ? [4, 5] : [Number(n)] });
  // A shut door for every home: only the living city has them, for there somebody is in.
  for (const h of homes) { const [x, z] = spot(h.wall, h.at); put(h.id === "own" ? "shut_own" : "shut", x, h.y, z, turnOf(h.wall.out), { night: h.night, kind: "door", side: h.flip, own: h.id === "own" }); }
  // The edge of the canal is a wall one cannot see under the sea: posts with white heads and a rope along it, a lamp at each corner of the bridge, and a bottom.
  // All of it stands inside the canal, where nobody walks.
  for (const b of BLOCKS) if (b.kind === "canal") {
    const [x0, x1] = b.x, [z0, z1] = b.z, at = { night: 3, kind: "quay" }, bridge = x0 < 30 ? x1 : x0, away = x0 < 30 ? -1 : 1, runs = [[x0, z0 + 0.14, x1, z0 + 0.14], [x0, z1 - 0.14, x1, z1 - 0.14]]; if (away < 0) runs.push([x0 + 0.14, z0, x0 + 0.14, z1]);
    runs.forEach(([ax, az, bx, bz], side) => {
      const long = Math.hypot(bx - ax, bz - az), n = Math.round(long / 3), up = side === 2, p = (t) => [ax + (bx - ax) * t, az + (bz - az) * t], fit = (v, lo, hi) => Math.max(lo + 0.14, Math.min(hi - 0.14, v));
      for (let i = 0; i <= n; i++) { const [x, z] = p(i / n); if (up && (i === 0 || i === n)) continue; if (Math.abs(x - bridge) > 0.2) put(i % 2 ? "moor" : "moor2", fit(x, x0, x1), 0, fit(z, z0, z1), 0, at); }
      for (let i = 0; i < n; i++) { const [x, z] = p((i + 0.5) / n); put("moorline", x, 0, z, up ? Math.PI / 2 : 0, { ...at, sx: long / n / 3 }); }
      if (!up) put("quaylamp", bridge + away * 0.4, 0, az, 0, { ...at, shines: true });
    });
    for (let i = 0; i < 6; i++) put("canalbed", x0 + ((x1 - x0) * (i + 0.5)) / 6, -0.68, (z0 + z1) / 2, i % 2 ? Math.PI : 0, { ...at, kind: "bed", sx: (x1 - x0) / 18 });
  }
  return { items, solid, homes };
}

/** A small map for the water: how high the roofs are, how far the nearest wall, how deep the ground, and whether anything is built. */
export function plan(solid, { cell = 0.25, x = -62, z = -176, wide = 134, deep = 204 } = {}) {
  const w = Math.round(wide / cell), h = Math.round(deep / cell), data = new Uint8Array(w * h * 4), wall = new Float32Array(w * h).fill(9), clampI = (v, m) => Math.max(0, Math.min(m, v));
  const each = (b, f) => { for (let j = clampI(Math.round((b.z[0] - z) / cell), h); j < clampI(Math.round((b.z[1] - z) / cell), h); j++) for (let i = clampI(Math.round((b.x[0] - x) / cell), w); i < clampI(Math.round((b.x[1] - x) / cell), w); i++) f(j * w + i, x + (i + 0.5) * cell, z + (j + 0.5) * cell); };
  for (let i = 0; i < w * h; i++) { data[i * 4 + 2] = Math.round(((0 + 3) / 4) * 255); data[i * 4 + 3] = 0; }
  for (const b of solid) if (b.soft) each(b, (i) => { data[i * 4] = Math.max(data[i * 4], Math.min(255, (b.high / 16) * 255)); });
  for (const b of solid) if (!b.soft) each(b, (i) => { data[i * 4] = Math.max(data[i * 4], Math.min(255, (b.high / 16) * 255)); data[i * 4 + 3] = 255; wall[i] = 0; });
  const floor = (b, s) => each(b, (i, px, pz) => { data[i * 4] = 0; data[i * 4 + 3] = 0; wall[i] = 9; data[i * 4 + 2] = Math.round(((Math.max(-3, Math.min(1, heightAt(s, px, pz))) + 3) / 4) * 255); });
  for (const s of SPACES) floor(s, s); for (const o of HOMES) { const s = { ground: [o.y, o.y] }; floor(o.room, s); floor({ x: [Math.min(o.sill.x[0], o.sill.x[1]), Math.max(...o.sill.x)], z: o.sill.z }, s); }
  for (const b of BLOCKS) if (b.kind === "canal") each(b, (i) => { data[i * 4 + 2] = 0; }); else each(b, (i) => { if (b.kind !== "stall" && b.kind !== "cart") wall[i] = 0; data[i * 4] = Math.round(((b.kind === "stall" ? 2.6 : 1.3) / 16) * 255); });
  // Distance to the nearest wall, by two sweeps.
  for (let j = 1; j < h; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; wall[k] = Math.min(wall[k], wall[k - 1] + cell, wall[k - w] + cell, wall[k - w - 1] + cell * 1.41, wall[k - w + 1] + cell * 1.41); }
  for (let j = h - 2; j >= 0; j--) for (let i = w - 2; i > 0; i--) { const k = j * w + i; wall[k] = Math.min(wall[k], wall[k + 1] + cell, wall[k + w] + cell, wall[k + w + 1] + cell * 1.41, wall[k + w - 1] + cell * 1.41); }
  for (let i = 0; i < w * h; i++) data[i * 4 + 1] = Math.min(255, (Math.max(0, wall[i] - cell * 0.5) / 4) * 255);
  return { data, w, h, x, z, wide, deep };
}
export { ROOM };
