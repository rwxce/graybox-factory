// What looks solid is, and what can be used is drawn and answers. It compares the rules of the game with the triangles in its scene.
//   node <this skill>/kit/solid.mjs      from the game's folder; the pictures of what can be used go to design/uses/
//
// The game says in dev/checks.js:
//   export const scene = () => window.__game.scene;                  // the three.js scene
//   export const places = () => [{ name: "hall", x: 0, y: 0, z: 0 }]; // points of the floor where a person can stand: near what looks solid
//   export const walk = (p, dx, dz) => ({ x, y, z });                // where the rules leave a body that is at p and wants to move by that
//   export const uses = () => [{ name: "rope", x, y, z,              // a thing for the hand, at the height of the hand
//     stand(metres) {},      // put the player so far from it, looking at it; return false where nobody can stand
//     answers: () => true }]; // the game offers it now
// and, if it needs them:
//   export const stand = (place) => {};              // go there, when only what is near is drawn
//   export const soft = (mesh) => mesh.name === "fog"; // one walks through it, and that is right
//   export const heights = [1, 1.6];                 // of the body above the floor: the waist and the eyes
//
// Each body walks 3 m from each place, in steps of 5 cm, to 16 sides: long steps go round things. RED when it goes through something drawn.
// Before you trust a green, run it once on a game that has the fault: take the collider off one wall, and see it red.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { sheet, stage } from "./stage.mjs";

const STEP = 0.05, REACH = 3, NEAR = 0.6; // metres
const out = resolve("design/uses");

/** Runs in the page: every triangle that is drawn, and what crosses a short line. */
function tools() {
  const list = (v) => (typeof v === "function" ? v() : v);
  const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  window.__near = (c, reach) => {
    const scene = list(window.__checks.scene), soft = window.__checks.soft ?? (() => false), found = [];
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || !shown(o) || !o.geometry?.attributes.position || soft(o)) return;
      if ([o.material].flat().every((m) => !m || m.visible === false || (m.transparent && m.opacity === 0))) return;
      const at = o.geometry.attributes.position, index = o.geometry.index, range = o.geometry.drawRange, all = index ? index.count : at.count;
      const name = o.name || o.parent?.name || o.material?.name || o.geometry.name || o.uuid.slice(0, 8), v = new Float64Array(9), M = o.matrixWorld;
      const add = (e, from, end) => {
        for (let i = from; i + 2 < end; i += 3) {
          for (let k = 0; k < 3; k++) {
            const j = index ? index.getX(i + k) : i + k, x = at.getX(j), y = at.getY(j), z = at.getZ(j);
            v[k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; v[k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; v[k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          }
          if (Math.min(v[0], v[3], v[6]) > c.x + reach || Math.max(v[0], v[3], v[6]) < c.x - reach || Math.min(v[2], v[5], v[8]) > c.z + reach || Math.max(v[2], v[5], v[8]) < c.z - reach) continue;
          if (Math.min(v[1], v[4], v[7]) > c.y + 3 || Math.max(v[1], v[4], v[7]) < c.y - 3) continue;
          found.push({ v: Float64Array.from(v), name });
        }
      };
      const each = M.clone();
      if (o.isBatchedMesh) { // many things in one mesh: each has its place, its piece of the triangles and its own on and off
        for (let n = 0; n < o.maxInstanceCount; n++) {
          let piece;
          try { if (!o.getVisibleAt(n)) continue; piece = o.getGeometryRangeAt(o.getGeometryIdAt(n)); } catch { continue; } // a number nobody uses
          add(o.getMatrixAt(n, each).premultiply(M).elements, piece.start, piece.start + piece.count);
        }
      } else if (o.isInstancedMesh) for (let n = 0; n < o.count; n++) { o.getMatrixAt(n, each); add(each.premultiply(M).elements, range.start, Math.min(all, range.start + range.count)); }
      else add(M.elements, range.start, Math.min(all, range.start + range.count));
    });
    return found;
  };
  /** The first triangle between a and b, and how far along (0 to 1). */
  window.__cross = (tris, a, b) => {
    const d = [b.x - a.x, b.y - a.y, b.z - a.z];
    let best = null;
    for (const t of tris) {
      const v = t.v, e1 = [v[3] - v[0], v[4] - v[1], v[5] - v[2]], e2 = [v[6] - v[0], v[7] - v[1], v[8] - v[2]];
      const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
      if (Math.abs(det) < 1e-12) continue;
      const s = [a.x - v[0], a.y - v[1], a.z - v[2]], u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det;
      if (u < 0 || u > 1) continue;
      const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], w = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
      if (w < 0 || u + w > 1) continue;
      const far = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
      if (far >= 0 && far <= 1 && (!best || far < best.far)) best = { far, name: t.name };
    }
    return best;
  };
  window.__frames = (n) => new Promise((ok) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : ok()); f(); });
  window.__list = list;
}

/** Runs in the page: one place, 16 sides. */
async function push({ i, STEP, REACH }) {
  const { places, walk, stand } = window.__checks, place = (await places())[i], y = place.y ?? 0, heights = window.__list(window.__checks.heights) ?? [1, 1.6];
  if (stand) { await stand(place); await window.__frames(3); }
  const tris = window.__near({ x: place.x, y: y + 1, z: place.z }, REACH + 1), through = [], air = [];
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8, dx = Math.cos(a) * STEP, dz = Math.sin(a) * STEP;
    let p = { x: place.x, y, z: place.z }, hit = null, stopped = false;
    for (let n = 0; n < REACH / STEP && !hit && !stopped; n++) {
      const next = { y: p.y, ...(await walk({ ...p }, dx, dz)) };
      for (const h of heights) hit ??= window.__cross(tris, { ...p, y: p.y + h }, { ...next, y: next.y + h });
      stopped = Math.hypot(next.x - p.x, next.z - p.z) < STEP / 10;
      if (hit) through.push({ name: hit.name, x: next.x, z: next.z });
      p = next;
    }
    // It stopped, and for a metre in front there is nothing to see, from the shin to the eyes.
    if (stopped && ![0.3, 0.7, ...heights].some((h) => window.__cross(tris, { ...p, y: p.y + h }, { x: p.x + Math.cos(a), y: p.y + h, z: p.z + Math.sin(a) }))) air.push({ x: p.x, z: p.z });
  }
  return { name: place.name ?? `place ${i + 1}`, through, air, triangles: tris.length };
}

/** Runs in the page: how far from the point of the hand something is drawn. */
async function drawnNear({ i, NEAR }) {
  const u = (await window.__checks.uses())[i], tris = window.__near(u, NEAR + 1);
  let best = { far: Infinity, name: null };
  for (let a = 0; a < 26; a++) for (let b = -6; b <= 6; b++) {
    const t = (a * Math.PI) / 13, s = (b * Math.PI) / 13, d = 1.5, to = { x: u.x + Math.cos(t) * Math.cos(s) * d, y: u.y + Math.sin(s) * d, z: u.z + Math.sin(t) * Math.cos(s) * d }, c = window.__cross(tris, u, to);
    if (c && c.far * d < best.far) best = { far: c.far * d, name: c.name };
  }
  return best;
}

const game = await stage([]);
let bad = 0;
const at = (p) => `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;
try {
  const { page, errors } = await game.open("pc");
  await page.evaluate(tools);
  const has = await page.evaluate(async () => ({ scene: Boolean(window.__list(window.__checks.scene)), places: window.__checks.walk ? (await window.__checks.places?.())?.length ?? 0 : 0, uses: (await window.__checks.uses?.())?.length ?? 0 }));
  if (!has.scene) throw new Error("the game does not say scene(): export it from dev/checks.js. The top of this file says how");
  if (!has.places && !has.uses) throw new Error("nothing to check: dev/checks.js needs places() and walk(), or uses()");
  const through = new Map(), air = new Map();
  for (let i = 0; i < has.places; i++) {
    const r = await page.evaluate(push, { i, STEP, REACH });
    if (!r.triangles) { bad += 1; console.log(`RED  ${r.name}: nothing at all is drawn there. Does it need stand(place)?`); }
    for (const p of r.through) { const k = `${r.name}: walks through "${p.name}"`; through.set(k, [...(through.get(k) ?? []), at(p)]); }
    for (const p of r.air) air.set(r.name, [...(air.get(r.name) ?? []), at(p)]);
  }
  for (const [what, where] of through) console.log(`RED  ${what} at ${[...new Set(where)].slice(0, 4).join(" · ")}${where.length > 4 ? ` and ${where.length - 4} more` : ""}`);
  for (const [name, where] of air) console.log(`look ${name}: stopped by something nobody sees at ${[...new Set(where)].slice(0, 4).join(" · ")}`);
  bad += through.size;
  if (has.places) console.log(`${has.places} places, 16 sides each: ${through.size ? `${through.size} drawn things are not solid` : "nobody goes through anything drawn"}`);

  if (has.uses) mkdirSync(out, { recursive: true });
  const pictures = [];
  for (let i = 0; i < has.uses; i++) {
    const put = (d) => page.evaluate(async ([i, d]) => { const u = (await window.__checks.uses())[i], ok = await u.stand(d); await window.__frames(4); return { ok: ok !== false, name: u.name, answers: Boolean(u.answers()) }; }, [i, d]);
    let from = null, name;
    for (let d = 6; d >= 0.5 && from === null; d -= 0.25) { const r = await put(d); name = r.name; if (r.ok && r.answers) from = d; }
    for (const d of [15, 3]) if ((await put(d)).ok) pictures.push({ data: (await page.screenshot()).toString("base64"), says: `${name}, from ${d} m` });
    const drawn = await page.evaluate(drawnNear, { i, NEAR }), why = [drawn.far > NEAR && `NOTHING IS DRAWN within ${NEAR} m of it`, from === null && "IT NEVER ANSWERS"].filter(Boolean).join(", ");
    if (why) bad += 1;
    console.log(`${why ? "RED " : "ok  "} ${name}: ${drawn.name ? `"${drawn.name}" drawn at ${drawn.far.toFixed(2)} m` : "nothing near"}, ${from === null ? "no answer" : `answers from ${from} m`}${why ? `   ${why}` : ""}`);
  }
  if (pictures.length) {
    const file = join(out, "sheet.png");
    await sheet(page, pictures, file, 560);
    console.log(`     ${file}\n     Show it to somebody who has seen nothing else: what here can be used?`);
  }
  for (const e of errors) console.log(`     ! ${e}`);
} finally { await game.close(); }
process.exitCode = bad ? 1 : 0;
