// The moments of design/look/shots.json, for dev/look.mjs and for any picture: window.__game.view(id) puts one on screen, held still.
import { yawTo } from "./sim/world.js";
import { ground } from "./sim/map.js";

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
export async function shot(id, game, { newRun }) {
  game.ghost(null); game.stage(null); document.body.classList.remove("bare");
  const still = (night, set) => {
    game.start(night, { bare: true, seed: 7 }); if (innerHeight < 500 || innerWidth < 500) game.thumbs(); const w = game.world, p = w.player; w.frozen = true; game.bare(true);
    Object.assign(w.lamp, { on: true, lit: true, struck: true, full: false, t: 9 }); set(w, p); p.y = ground(p.x, p.z, w.night); game.input.yaw = p.yaw; game.input.pitch = p.pitch; w.seen = false; return w;
  };
  const put = (f, x, z, p, more) => Object.assign(f, { x, z, yaw: yawTo({ x, z }, p), ...more });
  const [name, size] = id.split("-");
  if (name === "street") still(2, (w, p) => { Object.assign(p, { x: -1.1, z: -53.7, yaw: Math.PI, pitch: 0 }); w.embers = 1; w.water = 0.17; w.foes.length = 1; put(w.foes[0], -1.35, -49.4, p, { state: "idle", t: 0.4 }); });
  else if (name === "rising") still(3, (w, p) => { Object.assign(p, { x: 0.4, z: -31, yaw: Math.PI, pitch: 0.02 }); w.embers = 5; w.water = 0.92; w.stroke = 11; w.foes.length = 2; put(w.foes[0], 0.9, -24.6, p, { state: "come", t: 0.5, notice: 1 }); put(w.foes[1], -1.6, -20.5, p, { state: "come", t: 0.9, notice: 1, armour: 1 }); });
  else if (name === "fight") still(2, (w, p) => { Object.assign(p, { x: 0.3, z: -30, yaw: Math.PI, pitch: 0 }); w.embers = 5; w.water = 0.5; w.foes.length = 1; put(w.foes[0], 0.2, -27.6, p, { state: "wind", kind: "light", t: 0.75, length: 1.25, cued: true, notice: 1 }); w.turnOf = w.foes[0].id;  game.bare(false); game.menu.close?.(); if (innerHeight < 500) game.thumbs(); w.stroke = 6; document.getElementById("line").style.visibility = "hidden"; });
  else if (name === "duel") still("tower", (w, p) => { Object.assign(p, { x: 0, z: 2.2, yaw: 0, pitch: 0.02 }); put(w.foes[0], 0.3, -0.9, p, { state: "circle", t: 0.3 }); });
  else if (name === "home") still(2, (w, p) => { Object.assign(p, { x: -6.6, z: -31, yaw: Math.PI / 2, pitch: -0.05 }); w.embers = 1; w.homes.cradle = { state: "lit", left: 1 }; });
  else if (["lampdown", "lamphalf", "lamplit"].includes(name)) { // at the top of the steps: before, the match at the wick, and after
    game.start(1, { bare: true, seed: 7 }); const w = game.world, l = w.lamp; if (innerHeight < 500 || innerWidth < 500) game.thumbs(); w.lesson.lamp = 0;
    if (name !== "lampdown") { game.setInput({ lamp: true }); await wait(80); game.setInput({ lamp: false }); while (l.t < (name === "lamphalf" ? 2.18 : 3.6)) await wait(8); } else await wait(1300); w.frozen = true; game.setInput(null); }
  else if (name === "film") { const t = { vesper: 6.4, ebb: 5.5, divers: 4.4, ember: 2.7, climb: 6.3, grip: 2.4, gone: 4.6, oda: 3, hook: 2.95, down: 3.5 }[size] ?? 1; await game.film(size, t); if (innerHeight < 500 || innerWidth < 500) game.thumbs(); }
  else if (name === "alive") { game.start("alive"); const w = game.world, p = w.player; w.frozen = true; game.bare(true); Object.assign(p, { x: -12, z: -67, yaw: Math.PI / 2 }); p.y = ground(p.x, p.z, 4); }
  else if (name === "map") { // the plan of a night: with the Archive and the Harbour dark on the second one, alight on the last
    const last = size === "last"; still(last ? 5 : 2, (w, p) => { Object.assign(p, last ? { x: 8, z: -112, yaw: 0.7 } : { x: -20, z: -69, yaw: 1.2 }); Object.assign(w.give, { archive: last, harbour: last, ropewalk: last }); if (last) Object.assign(w.foes[1], { spared: true, state: "spared" }); }); game.bare(false); game.menu.only("map"); }
  else if (name === "dawn") game.dawn(4, 3);
  else if (name === "day") { game.dawn(4, 3); await wait(500); game.menu.data.talk?.then?.(); }
  else if (name === "talk") game.talk("day2");
  else if (name === "knees") game.talk("knees");
  else if (name === "nil") { game.talk("knees"); const d = game.menu.data.talk; d.at = Math.max(0, d.lines.findIndex((l) => l.who === "nil")); game.menu.show(); }
  else game.title();
  void newRun; const mark = document.getElementById("pointer"); if (mark) mark.style.opacity = 0; await wait(900);
}
