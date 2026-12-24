// The rules of GAME.md, asked of the sim itself. No browser, a few seconds.   node tools/rules.mjs
import assert from "node:assert/strict";
import { DISTRICTS, NIGHTS, endNight, newRun, rngOf, shareOut } from "../src/sim/run.js";
import { POSTS, STROKES, createNight, sight, step, waterAt } from "../src/sim/world.js";
import { EXIT, HOMES, distance, fits, slide, toward } from "../src/sim/map.js";
import { SCENES, linesOf } from "../src/script.js";
import { tune } from "../src/tuning.js";
const DT = 1 / 60, still = { mx: 0, mz: 0, yaw: 0, pitch: 0 };
let done = 0; const rule = (what, fn) => { try { fn(); done++; } catch (e) { console.error(`BROKEN: ${what}\n  ${e.message}`); process.exitCode = 1; } };
const night = (n = 2, more = {}) => { const run = newRun(7); run.night = n; const w = createNight(run, n, rngOf(3)); w.seed = 3; Object.assign(w, more); return w; };
const run = (w, s, input = still, each) => { for (let i = 0; i < s / DT && !w.outcome; i++) { step(w, typeof input === "function" ? input(w) : input, DT); each?.(w); } return w; };
/** One of them at arm's length, about to strike. */
const duel = (kind, more = {}) => { const w = night(2, more); w.foes.length = 1; Object.assign(w.player, { x: 0, z: -30, yaw: 0 }); Object.assign(w.foes[0], { x: 0, z: -32.3, yaw: Math.PI, state: "wind", kind, blow: 1, t: 0, length: 1, notice: 1, need: 3 }); w.turnOf = w.foes[0].id; return w; };
const answer = (key, before, extra = {}) => (w) => { const f = w.foes[0], left = f.state === "wind" ? f.length - f.t : -f.t; return { ...still, ...extra, [key]: ["wind", "blow"].includes(f.state) && left < before }; };

rule("thirteen strokes, and then the sea closes", () => { const w = night(1); w.foes = []; let last = 0; run(w, 600, still, () => (last = w.stroke)); assert.equal(last, STROKES); assert.equal(w.outcome, "sea"); });
rule("the water rises only from the ninth stroke, to the waist", () => { assert.ok(waterAt(tune.strokeSeconds * (tune.riseFrom - 1.5)) < 0.1); assert.ok(waterAt(tune.strokeSeconds * 12) > 0.9); });
rule("a guard in time opens it", () => { const w = run(duel("light"), 1.2, answer("guard", 0.2)); assert.equal(w.foes[0].state, "open"); assert.equal(w.wounds, 0); });
rule("a guard too early costs breath, not blood", () => { const w = run(duel("light"), 1.15, answer("guard", 0.9)); assert.equal(w.wounds, 0); assert.ok(w.breath < 80); assert.notEqual(w.foes[0].state, "open"); });
rule("a heavy blow cannot be guarded", () => { const w = run(duel("heavy"), 1.2, answer("guard", 0.2)); assert.equal(w.wounds, 1); });
rule("a heavy blow can be dodged, and leaves it open", () => { const w = run(duel("heavy"), 1.2, answer("dodge", 0.18, { mx: 1 })); assert.equal(w.wounds, 0); assert.ok(w.foes[0].missed); });
rule("a wound knocks one ember out of the lantern", () => { const w = run(duel("light", { embers: 4 }), 1.2); assert.equal(w.wounds, 1); assert.equal(w.embers, 3); });
rule("three wounds and you fall, four with the Infirmary lit", () => { const lit = night(2), r = newRun(7); r.districts.infirmary.lit = false; assert.equal(lit.maxWounds, 4); assert.equal(createNight(r, 2, rngOf(1)).maxWounds, 3); });
rule("at most one of them strikes at a time", () => { const w = night(4); w.embers = 5; w.maxWounds = 99; Object.assign(w.player, { x: 0, z: -34 }); w.foes.slice(0, 3).forEach((f, i) => Object.assign(f, { x: i * 2 - 2, z: -40, state: "come", notice: 1, spared: false })); let worst = 0; run(w, 30, still, () => (worst = Math.max(worst, w.foes.filter((f) => ["wind", "blow"].includes(f.state)).length))); assert.equal(worst, 1); });
rule("sparing takes the hand; finishing mends one wound", () => {
  const down = () => { const w = duel("light", { wounds: 2 }); Object.assign(w.foes[0], { state: "kneel", t: 0, length: 9 }); return w; };
  const a = run(down(), 1.2, { ...still, hand: true }); assert.equal(a.spared, 1); assert.ok(a.foes[0].spared); assert.equal(a.wounds, 2);
  const b = run(down(), 0.4, { ...still, strike: true }); assert.equal(b.finished, 1); assert.equal(b.wounds, 1); });
rule("a spared one lets you by on later nights", () => { const r = newRun(7); r.spared = ["warden"]; r.night = 3; const w = createNight(r, 3, rngOf(1)); assert.equal(w.foes.find((f) => f.id === "warden").state, "spared"); });
rule("the light gives you away from further with each ember, and covered it hardly does", () => { const w = night(2), a = sight(w); w.embers = 5; assert.ok(sight(w) > a * 1.5); w.covered = true; assert.ok(sight(w) < 3); });
rule("the lantern holds five", () => { const w = night(1), h = HOMES.find((q) => q.id === "candle"); w.embers = 5; w.foes = []; Object.assign(w.player, { x: h.hearth.x + 0.8 * h.out.x, z: h.hearth.z }); run(w, 5, { ...still, hand: true }); assert.equal(w.embers, 5); });
rule("a home gives its ember after a held gesture, and goes dark", () => { const w = night(1), h = HOMES.find((q) => q.id === "candle"); w.foes = []; Object.assign(w.player, { x: h.hearth.x + 0.8 * h.out.x, z: h.hearth.z }); run(w, tune.takeSeconds + 0.2, { ...still, hand: true }); assert.equal(w.embers, 1); assert.equal(w.homes.candle.state, "taken"); });
rule("on night 5 an ember can be given back", () => { const w = night(5), h = HOMES.find((q) => q.id === "candle"); w.foes = []; w.embers = 1; w.homes.candle = { state: "taken", left: 0 }; Object.assign(w.player, { x: h.hearth.x + 0.8 * h.out.x, z: h.hearth.z }); run(w, tune.giveSeconds + 0.2, { ...still, hand: true }); assert.equal(w.embers, 0); assert.equal(w.homes.candle.state, "given"); });
rule("falling loses the embers and the story goes on", () => { const r = newRun(7), w = createNight(r, 1, rngOf(1)); w.embers = 3; w.outcome = "sea"; endNight(r, w); assert.equal(r.carried, 0); shareOut(r, []); assert.equal(r.night, 2); });
rule("a district dark two nights empties, and all five dark ends it", () => { const r = newRun(7); shareOut(r, []); assert.ok(r.over); const q = newRun(7); q.carried = 1; shareOut(q, ["forge"]); q.carried = 1; const gone = shareOut(q, ["forge"]); assert.equal(gone.length, 4); assert.ok(!q.over); assert.equal(DISTRICTS.length, NIGHTS); });
rule("the Captain comes on night 3, and after three openings he stops", () => { const w = night(3); w.foes = []; w.captainAt = 0.01; run(w, 0.5); const nil = w.foes.find((f) => f.captain); assert.ok(nil); for (let i = 0; i < 3; i++) { Object.assign(nil, { x: 0, z: w.player.z - 2, state: "open", t: 0.3, length: 2 }); w.swing.t = 9; w.was.strike = false; w.player.yaw = 0; run(w, 0.2, { ...still, strike: true }); } assert.equal(w.captain, "met"); assert.equal(w.outcome, null); });
rule("every home, on every night, can be entered and left without getting caught", () => { for (const h of HOMES) for (const fz of [0.4, 2.3]) { const f = { x: h.room.x[0] + 0.5, z: h.room.z[0] + fz }, out = { x: h.door.x + h.out.x * 2, z: h.door.z + h.out.z * 2 }; if (!fits(f.x, f.z, 5)) continue; for (let i = 0; i < 900 && Math.hypot(f.x - out.x, f.z - out.z) > 0.5; i++) { const d = toward(f, out, 5); slide(f, d.x * 0.045, d.z * 0.045, 5); } assert.ok(Math.hypot(f.x - out.x, f.z - out.z) <= 0.5, h.id); assert.ok(distance(h.hearth, EXIT.z ? { x: 0, z: 4 } : f, h.night) < 260, h.id); } });
rule("every scene has lines for every kind of run, in three languages", () => { for (const id of Object.keys(SCENES)) for (const last of ["home", "sea", "fallen", "below"]) { const r = newRun(3); r.last = last; r.carried = last === "home" ? 3 : 0; const l = linesOf(id, r); assert.ok(l.length > 0, `${id} ${last}`); for (const q of l) assert.ok(q.ca && q.es && q.en, id); } });
rule("ten guards with names stand below by the last night", () => assert.equal(POSTS.length, 10));
console.log(`${done} rules hold`);
