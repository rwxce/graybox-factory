// The most triangles in one picture, measured from the places she can stand in, and not only where the scripted player happens to go.
// Counted in what the page asks WebGL to draw: outlines and full-screen passes included. The limits are those of design/contract.md.
import { SHOTS } from "../src/film.js";
import { fits, ground, sees } from "../src/sim/map.js";
import { expect, test } from "./test.js";

// The city alone (all but the Drowned) and all the Drowned together each have their part of the limit, so nobody who comes near can break it. `crowd` is held by CROWD in src/view/view.js.
const SIZES = { computer: { limit: 600_000, city: 410_000, crowd: 190_000, open: { viewport: { width: 1280, height: 720 } } }, "phone quality": { limit: 300_000, city: 200_000, crowd: 100_000, open: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } } };
// The worst found by looking from every place 1.5 m apart in 12 directions (28 December 2026), and those where a Drowned beside her once broke the limit: x, z, degrees.
const WORST = {
  1: [[0, 4, 0], [3, -0.5, 30], [-4.5, -60.5, 210], [3, -8, 30]],
  2: [[3, -66.5, 150], [1.5, -75.5, 150], [1.5, 4, 0], [3, -0.5, 30], [3, -62, 150]],
  3: [[55.5, -63.5, 60], [55.5, -72.5, 120], [-1.5, -75.5, 210], [1.5, 4, 0], [48, -62, 60], [52.5, -71, 90], [54, -65, 90]],
  4: [[55.5, -63.5, 60], [54.5, -62.9, 55], [-1.5, -77, 210], [-2.48, -77.26, 212.6], [0, -63.6, 180], [48, -62, 60], [55.5, -72.5, 120], [0, 4, 0], [-18, -119, 240], [-45, -59, 300]],
  5: [[55.5, -63.5, 60], [54.5, -62.9, 55], [-1.5, -77, 210], [1.87, -76.01, 162.7], [12.2, -123.2, 0], [0, 4, 0], [48, -62, 60], [55.5, -72.5, 120], [0, -158, 180], [6, -143, 180], [-18, -119, 240], [-18, -89, 330], [-45, -59, 300]],
};

/** Places all over the streets of a night, 6 m apart, in every direction. */
const everywhere = (night) => { const out = []; for (let x = -57; x < 63; x += 6) for (let z = -167; z < 13; z += 6) if (fits(x, z, night)) for (let a = 0; a < 360; a += 30) out.push([x, z, a]); return out; };
/** Where a crowd can stand before her: free floor, in the picture, nothing between, a body apart. The rules let the spared ones gather, so there is no most: in play five were seen near her, and seven in all. */
const before = (x, z, a, night, many) => { const out = []; for (const d of [1.9, 2.6, 3.4, 4.4, 5.5, 7, 9, 11, 14, 18]) for (const o of [0, 0.3, -0.3, 0.5, -0.5]) { const y = (a * Math.PI) / 180 + o, q = { x: x - Math.sin(y) * d, z: z - Math.cos(y) * d }; if (out.length < many && fits(q.x, q.z, night) && sees({ x, z }, q, night) && out.every((k) => Math.hypot(k.x - q.x, k.z - q.z) > 0.8)) out.push(q); } return out; };

/** Runs in the page before the game: counts whatever is asked of WebGL, by whoever asks. */
function counter() {
  const gl = WebGL2RenderingContext.prototype, count = (window.__drawn = { triangles: 0 }), add = (mode, n, times = 1) => { if (mode === 4) count.triangles += (n / 3) * times; };
  const watch = (o, name, f) => { const real = o[name]; o[name] = function (...a) { f(...a); return real.apply(this, a); }; }, sum = (list, from, n) => { let s = 0; for (let i = 0; i < n; i++) s += list[from + i]; return s; };
  watch(gl, "drawElements", (m, n) => add(m, n)); watch(gl, "drawRangeElements", (m, a, b, n) => add(m, n)); watch(gl, "drawArrays", (m, from, n) => add(m, n));
  watch(gl, "drawElementsInstanced", (m, n, type, from, times) => add(m, n, times)); watch(gl, "drawArraysInstanced", (m, from, n, times) => add(m, n, times));
  const ask = gl.getExtension; gl.getExtension = function (name) {
    const e = ask.call(this, name); if (name !== "WEBGL_multi_draw" || !e || e.watched) return e; e.watched = true;
    watch(e, "multiDrawElementsWEBGL", (m, counts, at, type, from, fromAt, n) => add(m, sum(counts, at, n))); watch(e, "multiDrawArraysWEBGL", (m, from, fromAt, counts, at, n) => add(m, sum(counts, at, n))); return e;
  };
}
async function open(browser, size) {
  const context = await browser.newContext({ ...SIZES[size].open, baseURL: test.info().project.use.baseURL }), page = await context.newPage(); await page.addInitScript(counter);
  await page.goto("/?lang=en&seed=7"); await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60_000 });
  return page;
}
/** Triangles of each view: [x, y, z, degrees, who is before her]. Without the last, the Drowned are at their posts. Fewer pixels, the same triangles. */
const look = (page, night, views) => page.evaluate(([night, views]) => {
  const g = window.__game, count = window.__drawn; g.stage(() => {}); g.start(night, { bare: true, seed: 7 }); g.frame.size(320, Math.round((320 * innerHeight) / innerWidth), 1);
  const w = g.world, p = w.player, posts = [...w.foes]; Object.assign(w.lamp, { on: true, lit: true, struck: true, full: false, t: 9 }); w.embers = 5;
  for (let i = 0; i < 60; i++) g.viewer.update(w, 1 / 60, g.input, null); // the coral on her hands takes a moment to be there
  return views.map(([x, y, z, a, who]) => {
    const yaw = (a * Math.PI) / 180; Object.assign(p, { x, y, z, yaw, pitch: 0, vx: 0, vz: 0 }); g.input.yaw = yaw; g.input.pitch = 0;
    const away = { x: 900, z: 900 }; w.foes = who ? [...posts.map((f) => ({ ...f, ...away })), ...Array.from({ length: 20 }, (_, i) => ({ ...posts[0], ...(who[i] ?? away), id: `crowd${i}`, armour: 1, at: [[0, 0]], spared: i % 2 > 0, state: i % 2 ? "spared" : "circle", t: 9, sunk: 0, yaw: yaw + Math.PI }))] : [...posts, ...w.foes.filter((f) => !posts.includes(f)).map((f) => ({ ...f, ...away }))]; // half of them spared, all in the heaviest set; nobody leaves the list, as in the game
    g.viewer.update(w, 1 / 60, g.input, null); count.triangles = 0; g.frame.render(g.viewer.scene, g.viewer.camera); return Math.round(count.triangles);
  });
}, [night, views]);
const worst = (night, views, counts) => views.map(([x, , z, a], i) => ({ n: counts[i], at: `night ${night}, x ${x} z ${z}, looking ${a}°` })).sort((a, b) => b.n - a.n);
const told = (list) => list.slice(0, 5).map((q) => `  ${q.n.toLocaleString("en")} at ${q.at}`).join("\n");

for (const size in SIZES) test(`${size}: from every street of every night, no picture is over its triangles`, async ({ browser }) => {
  const { limit, city } = SIZES[size], page = await open(browser, size), over = [], tops = [], alone = [];
  for (const night of [1, 2, 3, 4, 5]) {
    const views = [...WORST[night], ...everywhere(night)].map(([x, z, a]) => [x, ground(x, z, night), z, a]); expect(views.length).toBeGreaterThan(200);
    const posts = worst(night, views, await look(page, night, views)), empty = worst(night, views, await look(page, night, views.map((v) => [...v, []])));
    tops.push(posts[0]); alone.push(empty[0]); over.push(...posts.filter((q) => q.n > limit), ...empty.filter((q) => q.n > city));
  }
  const most = (list) => told(list.sort((a, b) => b.n - a.n)); console.log(`triangles, ${size}, limit ${limit.toLocaleString("en")}:\n${most(tops)}\nthe city alone, limit ${city.toLocaleString("en")}:\n${most(alone)}`);
  expect(over, `${over.length} over ${limit}, or over ${city} with nobody there:\n${most(over)}`).toHaveLength(0); await page.context().close();
});

for (const size in SIZES) test(`${size}: a crowd of Drowned before her, risen and spared, never costs more than its part`, async ({ browser }) => {
  const { limit, crowd } = SIZES[size], page = await open(browser, size), all = [], theirs = []; let fullest = 0;
  for (const night of [2, 3, 4, 5]) {
    const views = WORST[night].map(([x, z, a]) => [x, ground(x, z, night), z, a]), empty = await look(page, night, views.map((v) => [...v, []]));
    for (const many of [1, 3, 5, 10, 20]) {
      const full = views.map((v) => [...v, before(v[0], v[2], v[3], night, many)]), counts = await look(page, night, full), name = (i) => `night ${night}, x ${views[i][0]} z ${views[i][2]}, looking ${views[i][3]}°, with ${full[i][4].length} before her`;
      counts.forEach((n, i) => { all.push({ n, at: name(i) }); theirs.push({ n: n - empty[i], at: name(i) }); fullest = Math.max(fullest, full[i][4].length); });
    }
  }
  for (const list of [all, theirs]) list.sort((a, b) => b.n - a.n); expect(fullest).toBe(20);
  console.log(`a crowd, ${size}, limit ${limit.toLocaleString("en")}:\n${told(all)}\nthe Drowned alone, limit ${crowd.toLocaleString("en")}:\n${told(theirs)}`);
  expect(all.filter((q) => q.n > limit), `over ${limit}:\n${told(all)}`).toHaveLength(0); expect(theirs.filter((q) => q.n > crowd), `the Drowned over ${crowd}:\n${told(theirs)}`).toHaveLength(0); await page.context().close();
});

for (const size in SIZES) test(`${size}: no picture of the opening is over its triangles, the cuts included`, async ({ browser }) => {
  const { limit } = SIZES[size], page = await open(browser, size);
  const seen = await page.evaluate(async (shots) => {
    const g = window.__game, count = window.__drawn, out = []; await g.viewer.opening.ready(); g.stage(() => {}); g.start(1, { bare: true, seed: 7 }); g.frame.size(320, Math.round((320 * innerHeight) / innerWidth), 1);
    for (const s of shots) for (let i = 0; i <= 12; i++) { const t = i < 3 ? i / 60 : ((s.long - 0.01) * (i - 2)) / 10; g.viewer.opening.play({ ...s, t }, 1 / 60, g.world, g.input); count.triangles = 0; g.frame.render(g.viewer.scene, g.viewer.camera); out.push({ n: Math.round(count.triangles), at: `${s.id}, second ${t.toFixed(2)}` }); }
    return out;
  }, SHOTS);
  const list = seen.sort((a, b) => b.n - a.n); console.log(`the opening, ${size}:\n${told(list.slice(0, 1))}`); expect(list.length).toBeGreaterThan(100);
  expect(list.filter((q) => q.n > limit), `over ${limit}:\n${told(list)}`).toHaveLength(0); await page.context().close();
});
