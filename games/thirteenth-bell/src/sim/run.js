// The whole story as numbers: the five districts, which homes are dark, who was spared. Saved as it is (JSON), so only plain values.
import { HOMES } from "./map.js";
import { tune } from "../tuning.js";

export const DISTRICTS = ["forge", "infirmary", "ropewalk", "archive", "harbour"];
export const NIGHTS = 5; // fixed: five nights and a last bell
export const LANTERN = 5; // fixed: the lantern holds five embers

export function rngOf(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function newRun(seed = 1) {
  const rnd = rngOf(seed * 7919 + 13), homes = {};
  // Which homes hold embers changes with each life. The first street and your own house never disappoint.
  for (const h of HOMES) { const cold = h.street !== "chandlers" && h.id !== "own" && rnd() < tune.coldChance; homes[h.id] = { state: cold ? "cold" : "lit", left: cold ? 0 : h.embers }; }
  return { seed, night: 1, phase: "night", districts: Object.fromEntries(DISTRICTS.map((d) => [d, { lit: true, dark: 0, gone: false }])), homes, carried: 0, spared: [], finished: [], homesDark: 0, metCaptain: false, givenBack: 0, falls: 0, last: "", tales: [], hints: [], lesson: { guard: 0, dodge: 0, tries: 0 }, below: false, ending: "", over: false };
}
export const litDistricts = (run) => DISTRICTS.filter((d) => run.districts[d].lit).length;
export const alive = (run) => DISTRICTS.filter((d) => !run.districts[d].gone);

/** After a night: what came back, and how. outcome: home, rope, below (night 4), sea, fallen. */
export function endNight(run, world) {
  const safe = ["home", "rope", "below"].includes(world.outcome);
  run.last = world.outcome; run.carried = safe ? world.embers : 1; /* one is always left in the ashes: a fall costs the rest, never the whole evening */ if (!safe) run.falls++;
  // From the second dawn the Lighthouse keeps one of a full lantern, and its beam holds the Drowned under for longer the next night (world.js, beam).
  run.kept = safe && run.night > 1 && run.carried >= tune.lighthouseFrom ? 1 : 0; run.carried -= run.kept;
  // for the lines of the dawn (aim.js); counted from tonight's own people: one killed again is in the list of the story already
  const dark = Object.entries(world.homes).filter(([id, h]) => h.state === "taken" && run.homes[id].state !== "taken").length;
  for (const [id, h] of Object.entries(world.homes)) run.homes[id] = { state: h.state, left: h.left };
  run.homesDark = Object.values(run.homes).filter((h) => h.state === "taken").length; run.givenBack += world.given; run.tales = [...world.tales]; run.lesson = { ...world.lesson, tries: 0 };
  for (const f of world.foes) { if (f.captain || f.id === "watcher") continue; const add = (list) => { if (!list.includes(f.id)) list.push(f.id); }; if (f.spared) add(run.spared); if (f.state === "ending" || (f.state === "gone" && !f.spared)) add(run.finished); }
  if (world.captain) run.metCaptain = true;
  const people = world.foes.filter((f) => !f.captain && f.id !== "watcher"), killed = people.filter((f) => f.state === "ending" || (f.state === "gone" && !f.spared)), risen = killed.filter((f) => f.risen).length;
  run.report = { safe, up: run.carried + run.kept, dark, given: world.given, killed: killed.length - risen, killedRisen: risen, spared: people.filter((f) => f.spared && !f.before).length, captain: world.captain === "met", first: world.foes.some((f) => f.teacher && f.spared), noLight: run.night > 1 ? DISTRICTS.filter((d) => !run.districts[d].lit && !run.districts[d].gone) : [], gone: run.night > 1 ? run.emptied ?? [] : [] };
  run.phase = "day";
}
/** Who empties tomorrow if tonight's light goes to `given`: those already dark, the longest first. One a dawn to begin with, two from the fourth night. */
export function emptying(run, given = []) {
  const dark = DISTRICTS.filter((d) => !run.districts[d].gone && !given.includes(d) && run.districts[d].dark >= 1).sort((a, b) => run.districts[b].dark - run.districts[a].dark);
  return dark.slice(0, run.night < 4 ? 1 : 2);
}
/** Dawn: the embers go to the districts named. The rest stay in the lantern. */
export function shareOut(run, names) {
  const given = names.filter((n) => run.districts[n] && !run.districts[n].gone).slice(0, run.carried);
  const emptied = emptying(run, given);
  for (const d of DISTRICTS) { const q = run.districts[d]; if (q.gone) continue; q.lit = given.includes(d); q.dark = q.lit ? 0 : q.dark + 1; if (emptied.includes(d)) q.gone = true; }
  run.emptied = emptied; run.carried -= given.length; run.night++; run.phase = run.night > NIGHTS ? "tower" : "night";
  if (!alive(run).length) { run.over = true; run.ending = "dark"; }
  return emptied;
}
/** Can the story go on from this dawn, sharing as well as one can? */
export const goesOn = (run) => alive(run).length > (run.carried > 0 ? 0 : emptying(run).length);
/** What the districts lend you tonight. */
export const boons = (run) => ({ forge: run.districts.forge.lit, infirmary: run.districts.infirmary.lit, ropewalk: run.districts.ropewalk.lit, archive: run.districts.archive.lit, harbour: run.districts.harbour.lit });
