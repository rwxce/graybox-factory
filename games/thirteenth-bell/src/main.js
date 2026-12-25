// The story from the title to its ends, and the frame. The rules are in src/sim, the picture in src/view, the sound in src/audio.
import { aimOf as aimKeys, changesOf } from "./aim.js";
import { createFeel } from "./feel.js";
import { LENGTH, SHOTS, fadeAt, lineAt, shotAt, soundsIn } from "./film.js";
import { createInput } from "./input.js";
import { createMenu } from "./menu.js";
import { clearDawns, dawns, hasSave, load, points as savedPoints, save } from "./save.js";
import { DROWNED, EVENINGS, LINES, TALES, linesOf, SCENES, pick } from "./script.js";
import { saveSettings, settings } from "./settings.js";
import { bot } from "./sim/bots.js";
import { HOMES } from "./sim/map.js";
import { back, keep } from "./sim/points.js";
import { DISTRICTS, NIGHTS, endNight, goesOn, litDistricts, newRun, rngOf, shareOut } from "./sim/run.js";
import { ROPES, sees } from "./sim/map.js";
import { behind, createAlive, createNight, decide, exposed, guards, hunting, inView, lampTimes, learnt as knows, step, waterAt, yawTo } from "./sim/world.js";
import { t } from "./strings.js";
import { tune } from "./tuning.js";
import { createHud } from "./ui/hud.js";
import { drawMap } from "./ui/map.js";
import { createFrame } from "./view/frame.js";
import { createView } from "./view/view.js";

const query = new URLSearchParams(location.search);
if (query.has("probe")) import("./probe.js"); // writes on the screen what this device sends (the fix-reported-bug skill)
const DT = 1 / 60; // fixed: the step of the sim
const phone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600;
const audioMod = import.meta.glob("./audio/index.js")["./audio/index.js"], silent = { unlock() {}, event() {}, listen() {}, scene() {}, voice() {}, hush() {}, missing: () => [], muted: false };
const audio = audioMod ? (await audioMod()).createAudio() : silent;
const portraits = import.meta.glob("./assets/art/face-*.webp", { eager: true, query: "?url", import: "default" });
const faces = Object.fromEntries(Object.entries(portraits).map(([f, url]) => [f.match(/face-(\w+)/)[1], url]));

const canvas = document.getElementById("game"), hudRoot = document.getElementById("hud"), hud = createHud(hudRoot), feel = createFeel({ audio });
const quality = Number(query.get("quality")) || (phone ? 1 : 2), frame = createFrame(canvas, { quality });
const view = await createView({ frame, quality, grey: query.has("grey") }); feel.attach(view);

let run = null, world = null, mode = "title", stage = { place: "title", about: null }, clock = 0, veil = { a: 0, to: 0, speed: 2, then: null, color: [0.02, 0.05, 0.08] }, ghost = null, taught = new Set(), lastStroke = 0, shots = null, points = [], tries = 0, playedSince = 0, hurry = 1, did = null;
const state = { ready: false, screen: "title", night: 0, stroke: 0, water: 0, wounds: 0, breath: 100, embers: 0, lit: false, lamp: 0, seen: false, foes: [], broken: 0, spared: 0, finished: 0, homesDark: 0, districts: {}, captain: "", ending: "", over: false, elapsed: 0, place: "", hand: "" };

for (const type of ["keydown", "pointerdown", "touchend", "click"]) addEventListener(type, () => audio.unlock(), { passive: true });
const veilTo = (to, speed = 2, then = null) => { const old = veil.then; Object.assign(veil, { to, speed, then }); old?.(); };
const playing = () => mode === "night" && menu.screen === "play";
const input = createInput(canvas, { active: () => playing() && world && !world.outcome, choosing: () => menu.screen !== "play", pause: () => menu.pause() });

// ---- what the buttons do ----
const act = {
  hasSave, hasDawns: () => act.dawnList().length > 0, dawnList: () => Object.entries(dawns()).filter(([, r], _, all) => goesOn(r) && (!["sea", "fallen"].includes(r.last) || all.every(([, q]) => ["sea", "fallen"].includes(q.last)))).map(([n]) => Number(n)).sort((a, b) => a - b),
  fresh() { input.mouse.grab(); clearDawns(); run = newRun(Number(query.get("seed")) || 1 + Math.floor(Math.random() * 1e6)); taught = new Set(); run.phase = "night"; save(run); film(() => night(1)); },
  /** The opening again, from the title: it ends where it began. */
  opening() { input.mouse.grab(); film(null); }, skipFilm() { endFilm(false); },
  carryOn() { input.mouse.grab(); run = load(); taught = new Set(run.hints); if (run.phase === "day") dawn(true); else if (run.phase === "alive") alive(); else if (run.phase === "tower") tower(); else if (run.phase === "choice") menu.only("choice"); else if (savedPoints().length && savedPoints()[0].night === run.night) { points = savedPoints(); tries = 0; act.back(); } else night(run.night); if (run.phase === "night" && points.length) tellAim(); if (run.phase === "choice") stage = { place: "tower", about: { knees: true } }; },
  toDawn(n) { input.mouse.grab(); run = structuredClone(dawns()[n]); taught = new Set(run.hints); dawn(true); },
  again() { menu.close(); input.mouse.grab(); if (world.night === "tower") duel(); else if (world.alive) alive(); else night(run.night); },
  quit() { input.mouse.release(); hud.clear(); world = null; mode = "title"; stage = { place: "title", about: null }; audio.hush(); menu.only("title", null, { wait: 0 }); },
  inNight: () => mode === "night" && !!world, canPause: () => mode === "night" && !!world && !world.outcome, paused() { input.letGo(); if (menu.screen === "play") input.mouse.release(); }, resumed() { if (mode === "night") input.mouse.grab(); },
  language() { document.documentElement.lang = settings.lang; input.touch.name(); }, mute() { audio.muted = !audio.muted; settings.muted = audio.muted; saveSettings(); },
  speak(who, words) { audio.voice(who, words, settings.lang); }, hush() { audio.hush(); },
  give(d) { const { given } = menu.data.day; if (given.has(d)) { given.delete(d); feel.emit({ name: "unplaced", district: d }); } else if (given.size < run.carried) { given.add(d); feel.emit({ name: "placed", district: d }); } else return; menu.show(); document.querySelector(`.district[data-id="${d}"]`)?.focus({ preventScroll: true }); },
  nightfall() {
    const gone = shareOut(run, [...menu.data.day.given]); for (const d of gone) feel.emit({ name: "emptied", district: d });
    if (run.over) { save(run); return finale("dark"); }
    save(run); const line = EVENINGS.find((l) => l.when(run, gone)), next = () => (run.phase === "tower" ? tower() : night(run.night));
    if (line) menu.only("talk", { lines: [gone.length ? { ...line, ...Object.fromEntries(["ca", "es", "en"].map((k) => [k, line[k].replace("{d}", gone.map((d) => t(d)).join(", "))])) } : line], then: next }); else { menu.close(); next(); }
  },
  wake() { menu.close(); input.mouse.grab(); if (menu.data.fell.duel) return duel(); endNight(run, world ?? points.at(-1)); run.hints = [...taught]; points = []; dawn(); },
  /** The last point again, or the steps where the night began. */
  back(first = false) { menu.close(); input.mouse.grab(); if (first) points.length = 1; const since = world; begin(back(points.at(-1), since && since.night === points[0].night ? since : null)); tries++; save(run, points); },
  /** What there is to do, for the pause and the map: a list of lines. */
  aims() { if (!world || !run) return null; const { aim, back, now, vars } = aimOf(run, world); return { stroke: back ? t("strokeOf", { n: Math.max(1, world.stroke) }) : "", aim: t(aim, vars), back: back ? t(back, vars) : "", now: now ? t(now, vars) : "" }; },
  changes: () => changesOf(run, (d) => t(d)),
  /** The first one on his knees: what she decided on the card is done by her hand. */
  decide(kill) { const { id } = menu.data.kneels; menu.close(); input.letGo(); input.mouse.grab(); if (!world) return; decide(world, id, kill); for (const e of world.events.splice(0)) hear(e, world); },
  mapKnows: () => !!(world.give.archive || world.alive),
  points: () => ({ many: points.length > 1, tries, stroke: points.at(-1)?.stroke ?? 1, embers: points.at(-1)?.embers ?? 0 }),
  choose(k) { run.ending = k; run.over = true; const scene = { vesper: "endVesper", below: "endBelow", break: "endBreak" }[k], told = () => talk(scene, () => finale(k)); if (k === "break") picture({ place: "tower", about: { breaking: true, run } }, 5.4, told, "bellBreaks"); else told(); },
};
const menu = createMenu({ root: document.getElementById("menu"), act, faces, drawMap: (c, room, words) => drawMap(c, { night: world.night === "tower" ? 5 : world.night, homes: world.homes, foes: world.foes, player: world.night === "tower" ? null : world.player, archive: world.give.archive || world.alive, harbour: world.give.harbour, ropewalk: world.give.ropewalk && !world.alive, own: world.alive }, room, words), sound: (name) => feel.emit({ name }), touching: () => input.used === "touch" });

// ---- the road ----
function talk(id, then) { mode = "talk"; hud.clear(); world = null; stage = { place: SCENES[id].place, about: { scene: id, run } }; menu.only("talk", { lines: linesOf(id, run), then }); }
let reel = null; // the opening while it plays
function begin(w, inside = false) { world = w; reel = null; did = { x: w.player.x, z: w.player.z, yaw: w.player.yaw, walked: 0, turned: 0, dark: 0, shown: {}, quiet: 0, aim: false, kneels: null }; mode = "night"; lastStroke = 0; playedSince = 0; menu.close(); input.letGo(); input.input.yaw = w.player.yaw; input.input.pitch = 0; if (!inside) view.enter(w); hud.clear(); veil.a = inside ? 0 : 1; veilTo(0, 1.4); input.mouse.grab(); }
// ---- the opening: src/film.js says what and when, view.opening shows it ----
function film(then) {
  mode = "film"; hud.clear(); world = null; shown = null; audio.hush(); reel = { t: 0, heard: 0, line: null, then, w: null, shot: null, on: false }; menu.only("film", null, { wait: 900 }); veil.a = 1; veilTo(1);
  const mine = reel; view.opening.ready().then((f) => { if (reel !== mine) return; if (!f) return endFilm(false); mine.on = true; veilTo(0, 0.9); });
}
function roll(dt, ask) {
  const r = reel; if (!r?.on) return; if (ask === undefined) r.t += dt; if (r.t >= LENGTH) return endFilm(true);
  const shot = shotAt(r.t); if (shot.id === "down" && !r.w) { view.opening.end(); r.w = nightOf(r.then ? run : newRun(7), 1); r.w.water = waterAt(0); view.enter(r.w); }
  view.opening.play(shot, dt, r.w, { yaw: 0, pitch: 0 }); if (ask !== undefined) return;
  for (const e of soundsIn(r.heard, r.t)) { audio.event(e.name, { x: 0, z: e.name.startsWith("stroke") ? -60 : -2, y: 2, ...e }); } r.heard = r.t; audio.listen(0, 0, 0);
  const line = lineAt(r.t); if (line !== r.line) menu.caption(r.line = line); r.shot = shot;
}
/** It has been seen, and she is in her own eyes already; or it has been skipped, and the night begins as any other. */
function endFilm(whole) { const r = reel; if (!r) return; reel = null; audio.hush(); view.opening.end(); if (!r.then) return act.quit(); if (whole) night(1, r.w); else r.then(); }
const nightOf = (r, n) => { const w = createNight(r, n, rngOf(r.seed * 31 + n + r.falls)); w.seed = r.seed + n; return w; };
/** w: the night that the opening has already walked into. */
function night(n, w = null) {
  run.phase = "night"; run.night = n; points = []; tries = 0; save(run); begin(w ?? nightOf(run, n), !!w); tellAim();
}
/** A night begins with what it is for, and nothing else is told until it has been read. */
const aimOf = (r, w) => { const a = aimKeys(r, w); return { ...a, vars: { ...a.vars, way: t(a.vars.way) } }; };
function tellAim() { const { aim, back, vars } = aimOf(run, world); hud.say(`${t(aim, vars)} ${t(back, vars)}`, t("night", { n: world.night })); did.aim = true; }
function alive() { run.phase = "alive"; save(run); begin(createAlive(run, rngOf(run.seed))); hud.say(pick(LINES.aliveStart, settings.lang), "", 4); }
function dawn(again = false) { if (!again) save(run); if (run.report) { mode = "talk"; hud.clear(); world = null; stage = { place: "wall", about: { scene: "day", run } }; menu.only("dawn", { n: run.night, then: () => morning(again) }); } else morning(again); }
function morning(again) { talk(`day${run.night}`, () => { mode = "day"; stage = { place: "wall", about: { scene: "day", run } }; menu.only("day", { run, given: new Set() }); }); if (again) save(run); }
function tower() { run.phase = "tower"; save(run); talk("tower", duel); }
function duel() { const w = createNight(run, "tower", rngOf(run.seed + 99 + (run.falls || 0))); w.seed = run.seed + run.falls; w.foes[0].breaks = run.duelBreaks ?? 0; begin(w); hud.say(t("lastBell"), "", 2.4); }
/** What there is to see, and no words over it. A whole press after a second goes on. */
let shown = null;
function picture(st, seconds, then, sound) { mode = "picture"; world = null; hud.clear(); menu.close(); st.about.t = 0; stage = st; shown = { seconds, then }; if (sound) feel.emit({ name: sound }); }
function look(dt) { if (!shown) return; stage.about.t += dt; if (stage.about.t >= shown.seconds) onward(); }
function onward() { const { then } = shown; shown = null; then(); }
for (const type of ["pointerup", "keydown"]) addEventListener(type, () => { if (shown && stage.about.t > 1) onward(); });
/** The ending: first its picture, alone, then the count of what was done. */
function finale(k, seen = false) {
  run.ending = k; run.over = true; save(run); input.mouse.release(); const place = k === "dark" ? "wall" : { vesper: "wall", below: "alive", break: "both" }[k];
  if (!seen) return picture({ place, about: { scene: k, run, picture: true } }, 6.5, () => finale(k, true));
  mode = "end"; stage = { place, about: { scene: k, run, t: 9 } }; menu.only("end", { run });
}

/** The night is over, one way or another. */
function over() {
  const how = world.outcome, w = world;
  if (w.night === "tower") { if (how === "won") { run.captain = "beaten"; run.phase = "choice"; save(run); return talk("knees", () => { stage = { place: "tower", about: { knees: true } }; mode = "talk"; menu.only("choice"); }); } run.falls++; run.duelBreaks = Math.max(run.duelBreaks ?? 0, w.foes[0].breaks - 1); save(run); mode = "fell"; stage = { place: "tower", about: null }; return menu.only("fell", { how, duel: true }); }
  if (how === "met") { run.below = true; return talk("alive", () => { run.phase = "day"; dawn(); }); }
  if (["sea", "fallen"].includes(how)) { mode = "fell"; stage = { place: "steps", about: null }; save(run, points); return menu.only("fell", { how, ...act.points() }); }
  endNight(run, w); run.hints = [...taught];
  if (how === "below") { run.last = "below"; return alive(); }
  dawn();
}

// ---- hints: each verb is told the first times it is needed, by the name of what is in your hands ----
function teach(w) {
  const names = input.names(), p = w.player, once = (k, n = 1) => { const c = [...taught].filter((x) => x.startsWith(`${k}:`)).length; return c < n; }, learnt = (k) => taught.add(`${k}:${[...taught].filter((x) => x.startsWith(`${k}:`)).length}`);
  if (w.alive) { if (w.can) hud.hint("hKnock", names); else if (w.time < 40 || (w.time % 30) < 6) hud.hint("hOwn"); return; }
  const back = behind(w); // whoever is behind her comes before everything else there is to say, and he waits until it has been said
  if (back && (back.state !== "come" || (!hud.told && !(back.teacher && Math.hypot(back.x - p.x, back.z - p.z) > 4)))) return hud.hint(back.state === "wind" && back.kind === "light" && back.cued && guards(p, back) ? "hNowGuard" : Math.sin(yawTo(p, back) - p.yaw) > 0 ? "hLeft" : "hRight", names); // the guard covers more than the picture shows
  const other = w.foes.some((q) => hunting(q) && Math.hypot(q.x - p.x, q.z - p.z) < 5); if (w.can?.kind === "spare" && did.kneels) return; if (w.can?.kind === "spare" && !other) return hud.hint(w.foes.find((q) => q.id === w.can.id)?.risen ? "hSpareRisen" : "hSpare", names); if (w.can?.kind === "full") return hud.hint("hFull");
  const f = w.foes.find((q) => hunting(q) && Math.hypot(q.x - p.x, q.z - p.z) < 4.5 && w.turnOf === q.id && inView(p, q) && sees(q, p, w.night)) ?? w.foes.find((q) => exposed(q) && Math.hypot(q.x - p.x, q.z - p.z) < 3.2 && inView(p, q) && sees(q, p, w.night));
  const learning = !knows(w) && f && !f.captain, blow = f?.state === "wind" ? f.kind : null;
  if (w.can?.kind === "rope") return hud.hint("hRope", names);
  if (w.can?.kind === "take" && !f && !w.foes.some((q) => hunting(q) && q.state === "wind")) return hud.hint("hTake", names); // in front of the ember with nobody on her: how it is taken comes before who is outside
  if (f && exposed(f) && (learning || once("strike", 2))) return hud.hint("hStrike", names, 0.15); if (blow === "heavy" && (learning || once("slip", 2))) return hud.hint(f.cued ? "hNow" : "hDodge", names); if (blow === "light" && (learning || once("parry", 2))) return hud.hint("hGuard", names); if (f && ["come", "circle"].includes(f.state) && (learning || once("parry", 2))) return hud.hint("hWatch");
  if (w.can?.kind === "take" && !w.seen) return hud.hint("hTake", names); if (w.can?.kind === "give" && !w.seen) return hud.hint("hGive", names);
  if (did.aim && !w.seen && !w.lamp.on) { if (hud.busy) return; did.aim = false; } // what the night is for is read first
  if (hud.told) return; // an answer to something just done stays until it has been read
  if (w.lamp.lit && !w.seen && (w.stroke === tune.riseFrom || (w.stroke === 12 && !w.sealed)) && w.time % tune.strokeSeconds < 6) return hud.hint(w.stroke === 12 ? "hLast" : w.give.ropewalk && !w.sealed ? "hBackRope" : "hBack"); // the sea does not wait for a lesson to be learnt
  if (wantsLight(w)) return hud.hint("hLight", names); if (w.lamp.on ? w.lamp.t < lampTimes(w.lamp).end : !did.lit && w.night === 1) return; // the lantern is told first, and nothing else while both hands are at it
  if (w.lamp.on && !w.lamp.lit) return; // she is lighting it: that is what there is to look at
  if (w.night === 1 && !w.seen && !knows(w)) { if (once("walk")) return hud.hint("hWalk", names); if (once("look")) return hud.hint("hLook", names); if (!w.taken && once("lights") && lasts("lights", 7)) return hud.hint("hLights"); }
  if (w.embers > 0 && w.lamp.lit && once("lower") && w.foes.some((q) => !q.spared && !hunting(q) && q.state !== "gone" && Math.hypot(q.x - p.x, q.z - p.z) < 22) && !w.foes.some((q) => hunting(q) && Math.hypot(q.x - p.x, q.z - p.z) < 12)) return hud.hint("hLower", names, 0.5);
  if (w.night === 1 && w.taken && !w.seen) { if (once("pause") && lasts("pause", 6)) return hud.hint("hPause", names); if (once("home") && w.stroke < tune.riseFrom && lasts("home", 6)) return hud.hint("hHome"); } // hiding and running can wait for a night in which they are needed
  if (w.night === 2 && w.embers > 0 && !w.seen && once("lower") && w.lamp.lit && lasts("lower", 9)) return hud.hint("hLower", names);
  if (w.night === 1 && knows(w) && !w.taken && !w.seen) return hud.hint("hLights"); if (w.night === 2 && w.time > 3 && w.time < 10 && once("map", 1)) return hud.hint("hMap", names);
  if (w.sealed && w.give.ropewalk && !w.seen && Math.hypot(p.x - ROPES[w.night].x, p.z - ROPES[w.night].z) < 5) return hud.hint("hCut");
  if (w.night <= 2 && w.stroke >= 5 && !w.seen && once("run", 1)) { if (w.time % tune.strokeSeconds < 5) return hud.hint(input.used === "touch" ? "hRunTouch" : "hRunKeys"); }
  if (w.stroke === 12 && !w.sealed && w.time % tune.strokeSeconds < 6) return hud.hint("hLast"); if (w.stroke === tune.riseFrom && w.time % tune.strokeSeconds < 6) return hud.hint(w.give.ropewalk && !w.sealed ? "hBackRope" : "hBack"); void learnt;
  // Nothing has been said for a while: whoever does not know what to do is told it again.
  if (w.night !== "tower" && !w.seen && !w.hand.kind && (did.quiet += frameTime) > 25) { if (did.quiet > 31) did.quiet = 0; const { now, vars } = aimOf(run, w); hud.hint(now, vars); }
}
/** A lesson that nobody has to answer is told for so many seconds in all. */
const lasts = (k, seconds) => { did.shown[k] = (did.shown[k] ?? 0) + frameTime; if (did.shown[k] > seconds) { mark(k); return false; } return true; };
/** Is it time to say how the lantern is lit? At the top of the steps until it is done; later when she has been in the dark for long and nobody is near. */
const wantsLight = (w) => !w.alive && !w.lamp.on && !w.hand.kind && w.time > 0.8 && ((!did.lit && (w.night === 1 || w.time < 12)) || (did.lit && did.dark > 12 && did.dark < 20 && !w.foes.some((q) => !["gone", "spared"].includes(q.state) && Math.hypot(q.x - w.player.x, q.z - w.player.z) < 24)));
/** What she has done with her own legs, eyes and hands, so that no lesson outlives its use. */
function practise(w) {
  const p = w.player, d = did, step = Math.hypot(p.x - d.x, p.z - d.z); if (step < 1) d.walked += step; d.turned += Math.abs(Math.atan2(Math.sin(p.yaw - d.yaw), Math.cos(p.yaw - d.yaw))); Object.assign(d, { x: p.x, z: p.z, yaw: p.yaw, dark: w.lamp.on ? 0 : d.dark + DT, lit: d.lit || w.lamp.lit });
  if (d.walked > 3 && !taught.has("walk:0")) mark("walk"); if (d.turned > 1 && !taught.has("look:0")) mark("look"); if (w.running && !taught.has("run:0")) mark("run");
}
let frameTime = 0;
const mark = (k) => taught.add(`${k}:${[...taught].filter((x) => x.startsWith(`${k}:`)).length}`);
function hear(e, w) {
  const from = Math.atan2(Math.sin(yawTo(w.player, e) - w.player.yaw), Math.cos(yawTo(w.player, e) - w.player.yaw)), far = Math.hypot(e.x - w.player.x, e.z - w.player.z), lang = settings.lang, said = { noticed: DROWNED.noticed, kneel: DROWNED.kneel, spare: DROWNED.spare }[e.name], who = w.foes.find((f) => f.id === e.id);
  if (said && !who?.captain) { const three = said[(e.id.length + w.night + (e.name === "spare" ? run.spared.length : 0)) % said.length]; e = { ...e, text: pick(three, lang), lang, clear: w.night >= 5 }; if (w.night >= 5) hud.say(e.text, "", 3); }
  const first = (k) => { if (taught.has(`${k}:0`)) return false; mark(k); return true; }, tells = (line) => { hud.cut(); hud.say(pick(LINES[line], lang), "", 5.5); }; // what is in front of her goes before whatever was being said
  if (e.name === "noticed" && who && !who.captain && w.night < 5) { if (!taught.has("who:0")) did.who = true; else if (w.night === 2 && knows(w) && !who.again && first("other")) tells("other"); else if (who.again && !did.shown.again) { did.shown.again = 1; tells("again"); } } // who they are and why they come, the first time one does
  if (e.name === "surfaces" && w.night < 5 && first("risen")) tells("risen"); if (e.name === "passes" && !did.shown.passes) { did.shown.passes = 1; tells("passes"); }
  if (e.name === "kneel" && !who?.captain && !ghost && !taught.has("kneels:0")) did.kneels = { id: e.id, in: 0.9 }; if (e.name === "finish") { mark("kneels"); if (e.mends) hud.hint("hMended", {}, 3); } if (e.name === "spare") { mark("kneels"); hud.hint("hSpared", {}, 3.5); }
  feel.emit(e, from, Math.max(0, 1 - far / 16));
  if (["take", "parry", "slip"].includes(e.name)) mark(e.name); if (e.name === "break") mark("strike"); if (e.name === "lampDown" && (w.taken || w.night > 1)) mark("lower"); if (e.name === "lampNo") hud.hint("hNoCatch", {}, 3); if (e.name === "block") hud.hint("hEarly", {}, 1.5); if (e.name === "clang" && !e.peace) hud.hint("hShut", {}, 1.8); if (e.name === "winded" || e.name === "guardBroken") hud.hint("hWinded", {}, 1.4); if (e.name === "wound" && e.unguardable) hud.hint("hDodge", input.names(), 1.8);
  if (e.name === "noticed" && !w.lamp.lit && w.night > 1) hud.hint("hNear", {}, 2.6); if (e.name === "take" && w.embers < 5) { const { d } = aimOf(run, w).vars; hud.hint(w.embers >= d ? "hEnough" : "hTaken", { n: w.embers, d }, w.night === 1 ? 4 : 3); }
  if (e.name === "parry" && e.on) hud.hint("hOn", {}, 0.9);
  if (e.name === "his") hud.hint("hHis", {}, 2.4);
  if (e.name === "early") hud.hint("hEmpty", {}, 2.4);
  if (e.name === "short") hud.hint(e.id === "rope" ? "hShortRope" : "hShort", {}, 2);
  if (e.name === "wound" && w.wounds < w.maxWounds && first("wound")) { hud.cut(); hud.say(t("hWound", { n: w.maxWounds - w.wounds }), "", 6); }
  if (e.name === "spill") hud.say(t("hSpill", { n: e.left }), "", 4.5); if (e.name === "yields") hud.say(pick(LINES.yields, lang), "", 4.5);
  if (e.name === "tale") { const h = HOMES.find((q) => q.id === e.id); if (!w.alive) hud.say(pick(TALES[h.tale], lang)); if (!run.tales.includes(e.id)) run.tales.push(e.id); }
  if (e.name === "captain") hud.say(pick(LINES.captain, lang)); if (e.name === "captainStops") { hud.say(pick(LINES.captainStops, lang), "", 4); hud.say(pick(LINES.captainGone, lang), "", 5); }
}

/** On a phone the look leans gently to the nearest one while fighting. */
function lean(w) {
  if (input.used !== "touch" || !tune.touchLean) return; const p = w.player, rank = (q) => (w.turnOf === q.id ? 0 : q.state === "kneel" ? 9 : 3), f = w.hand.kind || w.can?.kind === "take" ? null : w.foes.filter((q) => (hunting(q) || q.state === "kneel") && sees(q, p, w.night)).map((q) => [Math.hypot(q.x - p.x, q.z - p.z), q]).filter((a) => a[0] <= 5).sort((a, b) => a[0] + rank(a[1]) - b[0] - rank(b[1]))[0]; if (!f) return; // whoever is about to strike first, the one on his knees last
  const d = Math.atan2(Math.sin(yawTo(p, f[1]) - input.input.yaw), Math.cos(yawTo(p, f[1]) - input.input.yaw)); if (input.sinceLook < 0.7 || input.input.run || input.input.mz < -0.5 || (input.input.mz > 0.5 && Math.abs(d) > 0.35)) return; // whoever walks away from him is not turned back
  if (Math.abs(d) < 1.1) input.input.yaw += d * Math.min(1, tune.touchLean * (exposed(f[1]) ? 3 : 1) * DT); input.input.pitch += (-0.06 - input.input.pitch) * DT * 0.8;
}

function tick() {
  const w = world; w.player.eye = view.eye; let use = input.read(); if (ghost) use = { ...use, ...ghost(w, DT) }; else lean(w);
  const unseen = behind(w); input.help(unseen ? (Math.sin(yawTo(w.player, unseen) - w.player.yaw) > 0 ? -1 : 1) : 0);
  step(w, use, DT); practise(w); if (ghost) { input.input.yaw = w.player.yaw; input.input.pitch = 0; } state.elapsed += DT;
  for (const e of w.events) hear(e, w);
  if (did.who && w.foes.some((f) => hunting(f) && !f.captain && Math.hypot(f.x - w.player.x, f.z - w.player.z) < 16 && inView(w.player, f) && sees(w.player, f, w.night))) { did.who = false; mark("who"); hud.cut(); hud.say(pick(LINES.who, settings.lang), "", 5.5); } // said of the man in front of her, not of a sound behind a wall
  if (did.kneels && (did.kneels.in -= DT) <= 0) { const { id } = did.kneels, f = w.foes.find((q) => q.id === id); did.kneels = null; if (f?.state === "kneel" && !w.outcome) { mark("kneels"); input.letGo(); menu.only("kneels", { id, risen: !!f.risen, last: w.night >= NIGHTS, names: input.names() }, { wait: 800 }); return; } } // what follows from each is read once with time held still; a hand still striking from the fight chooses nothing
  if (keep(points, w)) { tries = 0; run.hints = [...taught]; save(run, points); hud.saved(); }
  if (w.says) { hud.say(pick(LINES[w.says], settings.lang)); w.says = null; }
  if (w.stroke !== lastStroke) lastStroke = w.stroke;
  if (w.outcome && !w.ending) { w.ending = true; const slow = w.outcome === "won" ? 0.45 : ["sea", "fallen", "below"].includes(w.outcome) ? 0.6 : 0.9; if (w.outcome === "below") hud.say(pick(LINES.sealed, settings.lang), "", 3); const dark = w.outcome === "fallen" ? [0.2, 0.03, 0.05] : w.outcome === "met" ? [0.35, 0.2, 0.08] : [0.02, 0.05, 0.08]; veil.color = dark; veilTo(1, slow, () => { over(); veil.color = [0.02, 0.05, 0.08]; veilTo(0, 1.6); }); }
}

// The rules go sixty times a second and the screen at its own pace: drawn as they are, she would stand still in one picture and jump in
// the next, and the hands, which do not move with the street, seem to tremble. The picture is drawn between the last two steps.
const before = new Map(), walkers = (w) => [w.player, ...w.foes, ...(w.folk ?? [])], arc = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
function remember(w) { before.clear(); for (const q of walkers(w)) before.set(q, [q.x, q.y, q.z, q.yaw, q.pitch]); }
function between(w, k, draw) {
  const real = []; for (const q of walkers(w)) {
    const b = before.get(q); if (!b || Math.hypot(q.x - b[0], q.z - b[2]) > 0.6) continue; // fixed: further than any step, she was put there
    real.push([q, q.x, q.y, q.z, q.yaw, q.pitch]); q.x = b[0] + (q.x - b[0]) * k; q.z = b[2] + (q.z - b[2]) * k; if (Number.isFinite(b[1])) q.y = b[1] + (q.y - b[1]) * k; if (Number.isFinite(b[3])) q.yaw = b[3] + arc(b[3], q.yaw) * k; if (Number.isFinite(b[4])) q.pitch = b[4] + (q.pitch - b[4]) * k;
  }
  try { draw(); } finally { for (const [q, x, y, z, yaw, pitch] of real) { q.x = x; if (y !== undefined) q.y = y; q.z = z; if (yaw !== undefined) q.yaw = yaw; if (pitch !== undefined) q.pitch = pitch; } }
}

let was = performance.now(), owed = 0, last = null;
function drawFrame(now) {
  const real = Math.min(0.1, (now - was) / 1000); frameTime = real; was = now; clock += real;
  const running = playing() && !shots, moves = feel.update(real) && running && world;
  if (moves) { owed = Math.min(owed + real, 0.12); if (hurry > 1) owed = hurry * DT; while (owed >= DT && world && !world.frozen) { owed -= DT; remember(world); tick(); if (world?.outcome) { owed = 0; break; } } }
  if (world?.outcome && playing()) world.swing.t += real; // the last cut ends, it does not hang in the air while the picture fades
  if (veil.a !== veil.to) { const d = veil.speed * real; veil.a = veil.a < veil.to ? Math.min(veil.to, veil.a + d) : Math.max(veil.to, veil.a - d); if (veil.a === veil.to) { const f = veil.then; veil.then = null; f?.(); } }
  input.mouse.update(); const w = mode === "night" ? world : null; document.body.classList.toggle("touching", input.used === "touch");
  if (w) { if (!shots) between(w, Math.min(1, owed / DT), () => view.update(w, menu.screen === "play" ? real : 0, input.input, feel)); hud.wounds(w.wounds, w.maxWounds); hud.hold(w.hand.kind ? w.hand.t / w.hand.need : 0); hud.danger((w.seen || w.wounds > 0) && !w.alive); hud.strokes(w.alive || w.night === "tower" ? 0 : w.stroke, w.stroke >= tune.riseFrom); if (running) { teach(w); } audio.listen(w.player.x, w.player.z, w.player.yaw); }
  else if (mode === "film") { if (!shots) roll(real); }
  else if (!shots) { look(real); view.stand(stage.place, stage.about ?? (mode === "day" ? menu.data.day : null), real); }
  if (shots) shots(real);
  hudRoot.hidden = !w || menu.screen !== "play" || !!shots?.bare; hud.update();
  input.touch.update(w ? [w.can && w.can.kind !== "full" && !(w.seen && ["take", "give"].includes(w.can.kind)) ? "hand" : "", w.foes.some((f) => exposed(f) && Math.hypot(f.x - w.player.x, f.z - w.player.z) < 3) ? "strike" : "", ...w.foes.filter((f) => f.state === "wind" && f.cued && w.turnOf === f.id).map((f) => (f.kind === "heavy" ? "dodge" : "guard")), wantsLight(w) ? "lamp" : ""] : [], w?.lamp.on ? ["lamp"] : [], !!w?.lamp.on && w.lamp.t < lampTimes(w.lamp).end && !w.seen && !w.alive);
  const dip = mode === "film" && reel?.shot && !shots ? reel.shot : null; frame.look.uFade.value.set(...veil.color, Math.max(feel.white && !veil.a ? 0.0 : veil.a, dip ? fadeAt(dip) : 0)); if (feel.white) frame.look.uFade.value.set(0.92, 0.96, 0.93, 0.55);
  if (mode === "film") { const h = reel?.shot; audio.scene(h?.place ?? "none", h?.water ? { water: h.water, stroke: h.stroke } : {}); } else audio.scene(w ? (w.night === "tower" ? "duel" : w.alive ? "alive" : view.inHome?.(w) ? "home" : "below") : mode === "title" ? "title" : mode === "end" || (mode === "picture" && !stage.about.breaking) ? "end" : stage.place === "home" || stage.place === "alive" ? "alive" : stage.place === "tower" ? "duel" : "vesper", w ? { water: w.water, stroke: w.stroke, danger: w.seen ? 1 : 0, embers: w.embers } : {});
  frame.render(view.scene, view.camera); if (!shots && hurry === 1 && frame.pace(real)) resize(); tell(w); last = now;
}
function tell(w) {
  Object.assign(state, { screen: menu.screen, mode, place: w ? "" : stage.place, shot: reel?.shot?.id ?? "", film: reel?.t ?? 0, homesDark: run?.homesDark ?? 0, ending: run?.ending ?? "", over: !!run?.over, captain: run?.captain ?? (run?.metCaptain ? "met" : ""), districts: run ? Object.fromEntries(DISTRICTS.map((d) => [d, run.districts[d].gone ? "gone" : run.districts[d].lit ? "lit" : "dark"])) : {}, litDistricts: run ? litDistricts(run) : 0, carried: run?.carried ?? 0, nightNow: run?.night ?? 0, last: run?.last ?? "" });
  if (w) Object.assign(state, { night: w.night, stroke: w.stroke, water: w.water, wounds: w.wounds, breath: w.breath, embers: w.embers, lit: w.lamp.lit, lamp: w.lamp.on ? Math.min(1, w.lamp.t / lampTimes(w.lamp).end) : 0, seen: w.seen, broken: w.broken, spared: (run?.spared.length ?? 0) + w.spared, finished: (run?.finished.length ?? 0) + w.finished, hand: w.can?.kind ?? "", time: w.time, foes: w.foes.map((f) => ({ id: f.id, x: f.x, z: f.z, state: f.state, kind: f.kind, breaks: f.breaks })) });
}

function resize() { frame.size(innerWidth, innerHeight); view.aspect(innerWidth, innerHeight); }
addEventListener("resize", resize); resize(); document.documentElement.lang = settings.lang; if (settings.muted) audio.muted = true;

window.__game = {
  state, input: input.input, feel: feel.report, menu, view: null, tune,
  settings, get scene() { return view.scene; }, /** Where the picture is taken from, and how wide. */ eye: () => [...view.camera.position.toArray(), ...view.camera.quaternion.toArray(), view.camera.fov / 40],
  longest: () => SHOTS.flatMap((q) => q.lines).sort((a, b) => pick([b.ca, b.es, b.en], settings.lang).length + (b.who === "oda") * 10 - pick([a.ca, a.es, a.en], settings.lang).length - (a.who === "oda") * 10)[0],
  get world() { return world; }, get run() { return run; }, position: () => (world ? { x: world.player.x, z: world.player.z, yaw: world.player.yaw } : null),
  ownDoor: () => HOMES.find((h) => h.id === "own").door,
  setInput(partial) { input.script(partial); },
  /** start(): night 1 without the talk. start(3): night 3, after two nights played by the careful bot, as a player would arrive. */
  start(n = 1, { bare = false, seed = 7 } = {}) {
    run = newRun(seed); taught = new Set(); if (!bare) arrive(run, n); input.touch.update(); if (n === "alive") { run.night = 4; return alive(); } if (n === "tower" || n > NIGHTS) { run.phase = "tower"; return duel(); }
    run.night = n; if (n > 1) run.lesson = null; night(n); veil.a = veil.to = 0;
  },
  dawn(n = 2, embers = 3) { run = newRun(7); arrive(run, n); run.night = n; run.carried = embers; run.last = "home"; run.phase = "day"; run.report = null; dawn(true); }, talk(id) { run ??= newRun(7); talk(id, () => act.quit()); }, choice() { run ??= newRun(7); stage = { place: "tower", about: { knees: true } }; mode = "talk"; menu.only("choice"); }, fell() { run ??= newRun(7); points = [createNight(run, 1, rngOf(1))]; menu.only("fell", { how: "sea", many: true, tries: 1, stroke: 6, embers: 3 }); mode = "fell"; }, finale(k = "vesper") { run ??= newRun(7); finale(k); },
  home: (id) => HOMES.find((h) => h.id === id).hearth,
  /** The opening at a moment of a shot, held still; without a name, from the beginning. */
  async film(id, t = 0) { if (!id) return act.opening(); act.opening(); await view.opening.ready(); const s = SHOTS.find((q) => q.id === id); veil.a = veil.to = 0; reel.t = s.from + Math.min(t, s.long - 0.001); shots = (dt) => { roll(dt, true); reel.shot = null; }; menu.caption(lineAt(reel.t)); audio.hush(); },
  /** To a second of the opening that is running. */ seek(t) { if (reel) reel.t = reel.heard = t; },
  title() { act.quit(); }, /** Pictures of a phone: as if a finger had touched it. */ thumbs() { for (const type of ["pointerdown", "pointerup"]) document.body.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: "touch", pointerId: 77, clientX: innerWidth * 0.7, clientY: innerHeight * 0.4 })); },
  /** The first question of the game (GAME.md): a full lantern, water at the knees, and one behind you. */
  fight({ embers = 5, water = 0.55, need = 3, count = 1 } = {}) {
    run = newRun(7); run.night = 2; run.lesson = null; taught = new Set(); const w = createNight(run, 2, rngOf(3)); w.seed = 3; w.embers = embers; w.maxWounds = 3; w.time = tune.strokeSeconds * 9.2; w.foes = w.foes.slice(0, count);
    Object.assign(w.player, { x: 0, z: -30 }); w.foes.forEach((f, i) => Object.assign(f, { x: i * 1.6 - 0.4, z: -19 + i * 3, need, state: "come", lost: -30 })); for (const f of w.foes) f.goal = { x: 0, z: -30 }; begin(w); veil.a = veil.to = 0; w.water = water;
  },
  /** Tests: so many steps in every picture. */
  hurry(n = 1) { hurry = n; },
  /** A player made of code takes the hands: ghost({ reads: 0.9 }), ghost(null). */
  ghost(o) { ghost = o ? bot(o, rngOf(o.seed ?? 5)) : null; }, bare(on = true) { document.body.classList.toggle("bare", on); }, audio, frame, viewer: view, stage: (fn) => { shots = fn; },
};
/** What the earlier nights would have left, played at once by the careful bot. */
function arrive(r, n) {
  const upTo = n === "tower" ? NIGHTS + 1 : n === "alive" ? 4 : n; const rnd = rngOf(r.seed + 5);
  while (r.night < upTo) { const w = createNight(r, r.night, rnd), b = bot({ reads: 0.95, greed: 3 }, rnd); w.seed = r.seed; for (let i = 0; i < 60 * 420 && !w.outcome; i++) step(w, b(w, DT), DT); if (w.outcome === "below") w.outcome = "home"; endNight(r, w); shareOut(r, DISTRICTS.filter((d) => !r.districts[d].gone).sort((a, b) => r.districts[b].dark - r.districts[a].dark)); if (r.over) { r.over = false; r.ending = ""; r.districts.archive.lit = true; } }
}
const shotsMod = import.meta.glob("./shots.js")["./shots.js"]; window.__game.view = async (id) => (await shotsMod?.())?.shot(id, window.__game, { createNight, newRun, rngOf });
menu.only("title", null, { wait: 0 });
frame.renderer.setAnimationLoop(drawFrame); state.ready = true; void last; void playedSince;
