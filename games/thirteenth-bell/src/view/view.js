// Joins what is seen: city, sky, hands, the Drowned and what flies. It reads the sim and never writes to it.
import * as THREE from "three";
import { calm } from "../settings.js";
import { ground, homeAt } from "../sim/map.js";
import { SWING_SECONDS, hunting, lampTimes } from "../sim/world.js";
import { tune } from "../tuning.js";
import { createFx } from "./fx.js";
import { LAMPS, air } from "./ink.js";
import { createSign } from "./sign.js";
import { greyCity, greyDrowned, greyHands } from "./grey.js";

const EYE = 1.6; // fixed: the height of her eyes
const CROWD = [98_000, 188_000]; // fixed: triangles for all the Drowned of a picture together, at phone quality and on a computer. Their part of the limit is 2,000 more, for the sign of a blow; the city has the rest (tests/triangles.spec.js)
const RANKS = [[1, 12], [3, 15], [99, 30]]; // fixed: how many of the nearest, and up to how many metres, have the whole body, the light one with its outline, and the light one without; the others have the least
const NEARER = 0.7; // fixed: metres another must be nearer to take the place of one who has more than he: no changing to and fro
const FIGURE = 3.5; // fixed: metres from the middle of a Drowned that hold his raised sword, the plates that fly off him and the sword he leaves behind
const TOWER_Y = 300; // fixed: the top of the tower stands far above everything else
const real = import.meta.glob(["./city.js", "./sky.js", "./hands.js", "./drowned.js", "./places.js", "./people.js", "./cinema.js"]);
/** How much the lantern lights, 0 to 1: it catches small and fills the street by the end of the gesture. */
export const lampGlow = (l) => { const at = lampTimes(l); if (!l.lit) return 0; const k = Math.min(1, (l.t - at.catch) / (at.end - at.catch)); return k >= 1 ? 1 : 0.22 + 0.78 * k * k * (3 - 2 * k); };
const load = (name) => real[`./${name}.js`]?.();

export async function createView({ frame, quality, grey }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 700), fx = createFx(), sign = createSign(); scene.add(camera, fx.mesh, sign.group);
  const [cityMod, skyMod, handsMod, foeMod, placesMod, peopleMod] = grey ? [] : await Promise.all(["city", "sky", "hands", "drowned", "places", "people"].map(load));
  const city = cityMod ? await cityMod.createCity({ quality }) : greyCity(), sky = skyMod ? await skyMod.createSky({ quality }) : null, hands = handsMod ? await handsMod.createHands({ quality }) : await greyHands(), makeFoe = foeMod ? await foeMod.createDrowned({ quality }) : await greyDrowned();
  await city.ready; const face = { value: new THREE.Vector3(0, 1, 0) }; // the Drowned are drawn lit from her side, whichever way she turns: a black figure cannot be read
  const people = peopleMod ? await peopleMod.createPeople({ quality }) : null, places = placesMod ? await placesMod.createPlaces({ quality, people, sky }) : null;
  scene.add(city.group); if (sky) scene.add(sky.group); if (places) scene.add(places.group); camera.add(hands.group);
  const seen = new THREE.Frustum(), ball = new THREE.Sphere(new THREE.Vector3(), FIGURE), m4 = new THREE.Matrix4(), foes = new Map(), folk = new Map(), lantern = new THREE.Vector3(), aside = new THREE.Vector3(), falling = []; let world = null, time = 0, bob = 0, amount = 0, parry = null, wounded = 0, lastYaw = 0, place = null, homes = {}, held = 0, ready = 0, burning = 1;

  let film = null, filming = null; const size = [16, 9];
  function aspect(w, h) { size[0] = w; size[1] = h; camera.aspect = w / h; const wide = (tune.fov * Math.PI) / 180, v = 2 * Math.atan(Math.tan(wide / 2) / camera.aspect); camera.fov = Math.min(74, Math.max(38, (v * 180) / Math.PI)); camera.updateProjectionMatrix(); }
  const base = (w) => (w.night === "tower" ? TOWER_Y : 0);

  /** A night begins: the streets that are dry, the windows that are lit. */
  function enter(w) {
    world = w; place = null; time = 0; parry = null; wounded = 0; lastYaw = w.player.yaw; for (const q of foes.values()) { q.fig.dispose?.(); q.fig.group.removeFromParent(); } foes.clear(); for (const f of folk.values()) { f.dispose?.(); f.group.removeFromParent(); } folk.clear(); homes = {}; falling.length = 0; ready = 0; burning = w.lamp?.lit ? 1 : 0; hands.settle?.(!!w.lamp?.on);
    const tower = w.night === "tower"; city.group.visible = !tower || !!sky; city.sea(tower ? 5 : w.night); city.rope(!tower && w.give.ropewalk && !w.sealed ? w.night : null); sky?.setHour(w.alive ? "alive" : "night"); places?.show(tower ? "tower" : null); hands.group.visible = true; windows(w, true);
  }
  function windows(w, at) { for (const [id, h] of Object.entries(w.homes)) { const s = w.alive ? "lit" : h.state, left = w.alive ? undefined : h.left, key = `${s}${left}`; if (homes[id] !== key) { homes[id] = key; city.home(id, s, at, left); } } }
  function lamps(x, z) { const near = city.lamps.filter((l) => l.reach > 0).sort((a, b) => !!b.way - !!a.way || (a.x - x) ** 2 + (a.z - z) ** 2 - (b.x - x) ** 2 - (b.z - z) ** 2); for (let i = 0; i < LAMPS; i++) { const l = near[i], u = air.uLamps.value[i]; if (l && (!place || place.lamps !== false)) u.set(l.x, l.y, l.z, l.reach); else u.set(0, -100, 0, 0); } }

  const CLIP = { idle: "Idle", walk: "Walk", search: "Search", come: "Walk", circle: "Idle", open: "Open", kneel: "Kneel", ending: "End", spared: "Idle", gone: "Idle" }, LONG = { Idle: 3, Walk: 1.6, Search: 2.4, Calm: 3 };
  function pose(f, q, dt) {
    let clip = CLIP[f.state] ?? "Idle", at = LONG[clip] ? ((time + q.offset) / LONG[clip]) % 1 : Math.min(1, f.t / f.length);
    if (f.state === "come" || f.state === "walk") { q.step = (q.step ?? 0) + dt * (f.state === "come" ? 1.45 : 0.62); at = q.step % 1; }
    if (f.state === "wind") { clip = f.kind === "heavy" ? "HeavyWind" : "LightWind"; at = f.t / f.length; }
    if (f.state === "blow") { clip = f.kind === "heavy" ? "HeavyBlow" : "LightBlow"; at = f.t / f.length; }
    if (f.state === "rest") { const held = f.missed ? 1.1 : 0.3; clip = f.t < held && f.breaks === q.breaks ? (f.kind === "heavy" ? "HeavyBlow" : "LightBlow") : f.breaks !== q.breaks && f.t < 0.28 ? "Open" : "Idle"; if (clip !== "Idle") at = clip === "Open" ? 0.2 + f.t * 0.3 : 1; if (f.t > 0.28) q.breaks = f.breaks; }
    if (f.state === "kneel") at = Math.min(1, f.t); if (f.state === "ending") at = Math.min(1, f.t / 1.6);
    if (f.state === "spared" && f.captain) { if (world.night === "tower") { clip = "Spared"; at = Math.min(1, f.t / 2.4); } } // Nil keeps the sword for the tower
    else if (f.state === "spared") { // he leaves the sword in the ground and stands for good with her light in his hands: whoever sees him knows
      const rise = f.teacher ? "Yield" : "Spared", takes = f.teacher ? 1.2 : 2.4; clip = "Calm"; at = ((time + q.offset) / LONG.Calm) % 1; // fixed: the length of each clip, in seconds
      if (!q.met && f.t < takes) { clip = rise; at = f.t / takes; }
      if (f.leaves) { clip = "Carry"; q.step = (q.step ?? 0) + dt * 0.7; at = q.step % 1; }
    }
    q.fig.pose(clip, Math.max(0, Math.min(1, at)), dt); q.fig.eyes?.(hunting(f) ? 1 : f.notice ?? 0);
    const gone = f.state === "gone" ? 1 : f.state === "ending" ? Math.max(0, (f.t - 2) / 2.4) : f.captain && f.state === "spared" ? Math.max(0, (f.t - 2.5) / 2.5) : 0; if (gone !== q.gone) { q.gone = gone; q.fig.fade?.(1 - gone); } q.fig.group.visible = gone < 1;
  }

  /** Is he whole behind a wall? Asked at the height of a raised sword, from one side of him to the other. */
  const hidden = (f, p, off) => { const ux = (f.x - p.x) / off, uz = (f.z - p.z) / off, y = ground(f.x, f.z, world.night) + 3; for (let k = -2.1; k < 2.2; k += 0.7) if (!city.walled(p.x, p.y + EYE, p.z, f.x - uz * k, y, f.z + ux * k)) return false; return true; }; // fixed: metres that hold his arms, his sword and the plates torn off him
  /** However many Drowned there are, together they cost no more than CROWD: the nearest have the most, and there is always enough kept for the least of all the others. */
  function crowd(w, p) {
    const all = w.foes.map((f) => { const q = foes.get(f.id); return { q, off: Math.hypot(f.x - p.x, f.z - p.z) }; }).filter(({ q }) => q?.fig.group.visible && q.fig.rank).sort((a, b) => a.off + NEARER * (a.q.rank ?? 3) - b.off - NEARER * (b.q.rank ?? 3));
    let left = CROWD[quality > 1 ? 1 : 0], kept = all.reduce((sum, { q }) => sum + q.fig.cost(3), 0);
    all.forEach(({ q, off }, i) => {
      kept -= q.fig.cost(3); let k = RANKS.findIndex(([many, far], r) => i < many && off < far + ((q.rank ?? 3) <= r ? NEARER : 0)); if (k < 0) k = 3;
      while (k < 3 && q.fig.cost(k) > left - kept) k++;
      if (q.fig.cost(k) > left) { q.fig.group.visible = false; return; } // more than thirty in one picture: the furthest are lost in the mist
      q.fig.rank((q.rank = k)); left -= q.fig.cost(k);
    });
  }
  function update(w, dt, input, feel) {
    world = w; time += dt; air.uTime.value += dt; const p = w.player, up = base(w), moving = Math.min(1, Math.hypot(p.vx, p.vz) / 3), still = calm();
    amount += (moving - amount) * Math.min(1, dt * 8); bob += dt * amount * (w.running ? 1.35 : 0.95); /* two steps to a turn, as people walk */ wounded = Math.max(0, wounded - dt * 1.4); if (parry !== null && (parry += dt) > 0.6) parry = null;
    const sway = still ? 0 : amount; camera.position.set(p.x + Math.cos(p.yaw) * Math.sin(bob * 6.28) * 0.010 * sway, up + (w.night === "tower" ? 0 : p.y) + EYE + Math.sin(bob * 12.57) * 0.009 * sway - (w.outcome === "fallen" ? 1.1 * Math.min(1, held += dt) : (held = 0)), p.z - Math.sin(p.yaw) * Math.sin(bob * 6.28) * 0.010 * sway);
    camera.rotation.set(p.pitch, p.yaw, 0, "YXZ"); feel?.camera(camera); camera.updateMatrixWorld(); seen.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    face.value.set(-0.45 * Math.cos(p.yaw) + 0.5 * Math.sin(p.yaw), 0.72, 0.45 * Math.sin(p.yaw) + 0.5 * Math.cos(p.yaw)).normalize(); let shadow = 0; for (const b of city.bodies ?? []) b.set(0, 0, 0, 0);
    const streets = city.walled && w.night !== "tower" && !film?.on && !homeAt(p.x, p.z); /* a home has windows, and the city is seen through them */ let warned = null, close = 0, coming = null;
    for (const f of w.foes) {
      let q = foes.get(f.id); if (!q) { q = { fig: makeFoe.spawn({ armour: f.armour, captain: f.captain, helmet: !!f.captain && w.night !== "tower", id: f.id }), offset: f.id.length * 0.77, breaks: 0, gone: 0, met: f.state === "spared" }; foes.set(f.id, q); scene.add(q.fig.group); q.fig.group.traverse((n) => { for (const m of [n.material].flat()) if (m?.uniforms?.uMoonDir) m.uniforms.uMoonDir = face; }); }
      q.fig.group.position.set(f.x, up + (w.night === "tower" ? 0 : ground(f.x, f.z, w.night)) - 2 * (f.sunk ?? 0), f.z); q.fig.group.rotation.y = f.yaw + Math.PI; ball.center.copy(q.fig.group.position).y += 1.3; const off = Math.hypot(f.x - p.x, f.z - p.z), near = off < 55 && (off < 3 || (f.x - p.x) * -Math.sin(p.yaw) + (f.z - p.z) * -Math.cos(p.yaw) > -1.5); q.fig.group.visible = near; if (near || ["wind", "blow"].includes(f.state)) { pose(f, q, dt); if (!near) q.fig.group.visible = false; // behind her nobody is drawn
      if (["wind", "blow"].includes(f.state) && f.cued && !(f.state === "blow" && f.hit)) warned = { f, q }; if (f.state === "wind" && !f.cued && w.turnOf === f.id) coming = { f, q }; if (hunting(f) && Math.hypot(f.x - p.x, f.z - p.z) < 5.5) close = 1; if (q.fig.group.visible && Math.hypot(f.x - p.x, f.z - p.z) < 26 && city.bodies?.[shadow]) city.bodies[shadow++].set(f.x, f.z, 0.36, 1.95 - 2 * (f.sunk ?? 0)); }
      if (q.fig.group.visible && (!seen.intersectsSphere(ball) || (streets && off > 4 && hidden(f, p, off)))) q.fig.group.visible = false; // out of the picture or behind a wall: nothing to draw, though the water still knows where he stands
    }
    crowd(w, p);
    ready += (close - ready) * Math.min(1, dt * 7); const told = warned ?? coming; sign.update(dt, told && { kind: told.f.kind, early: !warned, id: `${told.f.id}${told.f.blow}${warned ? "" : "-"}`, fig: told.q.fig, x: told.f.x, z: told.f.z, ground: up + Math.max(0.03, w.night === "tower" ? 0.03 : w.water) }, camera);
    if (w.folk && people) for (const f of w.folk) { let q = folk.get(f.id); if (!q) { q = people.spawn(`folk${f.kind % 4}`); folk.set(f.id, q); scene.add(q.group); } q.group.position.set(f.x, ground(f.x, f.z, 4), f.z); q.group.rotation.y = f.yaw + Math.PI; q.pose?.(f.afraid > 0.4 ? "Afraid" : "Stand", time + f.phase, dt); }
    windows(w); city.update(dt, { x: p.x, z: p.z, eye: streets ? p.y + EYE : undefined, water: w.water, night: w.night === "tower" ? 5 : w.night, stroke: w.stroke, alive: !!w.alive }); sky?.update?.(dt, { x: p.x, y: up, z: p.z, stroke: w.stroke });
    // The lantern is a real light: it hangs ahead and to the left.
    const l = w.lamp, wanted = l.lit ? lampGlow(l) : 0; burning = l.lit ? wanted : Math.max(0, burning - dt * 5); const power = Math.max((w.night === "tower" ? 5 : 7 + 1.45 * w.embers ** 0.8) * burning, 2.6 * (hands.flare ?? 0)); lantern.set(-0.32, -0.28, -0.75).applyMatrix4(camera.matrixWorld); air.uEmber.value.set(lantern.x, lantern.y, lantern.z, power * (0.97 + 0.03 * Math.sign(Math.sin(time * 11))));
    lamps(p.x, p.z);
    const s = w.swing.t / SWING_SECONDS, hand = w.hand.kind ? Math.min(1, w.hand.t / 0.25) : 0, turned = Math.atan2(Math.sin(p.yaw - lastYaw), Math.cos(p.yaw - lastYaw)); lastYaw = p.yaw;
    hands.update(dt, { embers: w.embers, lamp: { on: l.on, lit: l.lit, t: l.t, full: l.full, times: lampTimes(l) }, glow: burning, guard: w.guard.up ? 1 : 0, ready, parry, swing: s < 1 ? s : null, swingSide: w.swing.side, reach: w.hand.kind && w.hand.kind !== "spare" ? hand : 0, lowered: w.hand.kind === "spare" ? hand : 0, dodge: w.dodge.t < tune.dodgeSafe ? w.dodge.side || -0.4 : 0, wounded, breath: w.breath / 100, walk: { phase: bob, amount: sway }, turned: turned / Math.max(dt, 0.001), coral: w.alive || w.night === 5 || w.night === "tower" ? 1 : 0, time, aspect: camera.aspect, drown: 0, touch: document.body.classList.contains("touching") });
    if (hands.light) { air.uEmber.value.x = hands.light.x; air.uEmber.value.y = hands.light.y; air.uEmber.value.z = hands.light.z; lantern.copy(hands.light); }
    for (let i = falling.length - 1; i >= 0; i--) { const q = falling[i]; q.t += dt; q.vy -= 7 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y > q.floor) { fx.throwOut("mote", q, 1, { speed: 0.01, size: 0.034, life: 0.03, fall: 0, color: "#ff7a26", glow: 1, spread: 0.001 }); if (q.t % 0.05 < dt) fx.throwOut("mote", q, 1, { speed: 0.2, size: 0.01, life: 0.35, fall: 1, color: "#e8501c", glow: 0.7, spread: 0.01 }); } else { falling.splice(i, 1); city.ripple?.(q.x, q.z, 1); fx.throwOut("drop", q, 16, { speed: 1.8, up: 1.8, size: 0.022, life: 0.6, color: "#a9c4bd", spread: 0.06 }); fx.throwOut("mote", q, 10, { speed: 0.5, up: 1.6, size: 0.035, life: 1.1, fall: -0.6, color: "#c9d6d0", spread: 0.08 }); } }
    fx.update(dt);
    const deep = w.water > (w.night === "tower" ? 99 : p.y) + EYE - 0.1 || w.outcome === "sea" || w.outcome === "drowned" ? 1 : 0, look = frame.look; look.uDrown.value += (deep - look.uDrown.value) * Math.min(1, dt * 4); { const near = Math.min(1, Math.max(0.42, (-4 - p.z) / 14)), blind = w.alive ? 0 : (1 - Math.max(burning, 0.6 * (hands.flare ?? 0))) * (w.night === "tower" ? 1 : near); look.uBlind.value += (blind - look.uBlind.value) * Math.min(1, dt * 12); } // on the steps the moon helps; further down there is only what she carries
    if (feel) { look.uBlood.value = w.maxWounds - w.wounds <= 1 && !w.alive ? 0.16 + 0.08 * Math.sin(time * 3.4) : 0; /* one wound left: a state, not a flash */ look.uSide.value.set(feel.side.x, feel.side.y); }
  }

  /** What an event throws into the picture. */
  function burst(kind, e) {
    if (!world) return; const up = base(world), at = { x: e.x ?? 0, y: up + (e.y ?? 1), z: e.z ?? 0 }, water = up + Math.max(0, world.water ?? 0), figure = e.id && foes.get(e.id)?.fig;
    if (["ripple", "ring", "wideRing", "splash", "surface"].includes(kind) && world.night !== "tower") city.ripple?.(at.x, at.z, { ripple: 0.4, ring: 1, wideRing: 2, splash: 1.2, surface: 2.4 }[kind]);
    if (kind === "sparks") { fx.throwOut("spark", at, 44, { speed: 7, size: 0.016, life: 0.4, color: "#fff4d6", glow: 1 }); parry = 0; }
    if (kind === "fewSparks") fx.throwOut("spark", at, 12, { speed: 4, size: 0.012, life: 0.28, color: "#e8e2cc", glow: 0.5 });
    if (kind === "coral" || kind === "manyCoral") { fx.throwOut("shard", at, kind === "coral" ? 26 : 60, { speed: 4.4, size: 0.075, life: 0.95, color: "#d9cdb4", spread: 0.18 }); figure?.flash?.("break", e.breaks); }
    if (kind === "surface") fx.throwOut("drop", { ...at, y: water + 0.1 }, 46, { speed: 2.2, up: 2.6, size: 0.03, life: 1.1, color: "#a9c4bd", spread: 0.45 });
    if (kind === "splash") fx.throwOut("drop", { ...at, y: water + 0.1 }, 22, { speed: 3, up: 1.5, size: 0.022, life: 0.6, color: "#a9c4bd", spread: 0.3 });
    if (kind === "ripple" && world.water > 0.3) fx.throwOut("drop", { ...at, y: water + 0.03 }, 4, { speed: 1.2, up: 1.3, size: 0.014, life: 0.4, color: "#a9c4bd", spread: 0.15 });
    if (kind === "drip") fx.throwOut("drop", { ...at, y: at.y + 0.5 }, 12, { speed: 0.9, size: 0.016, life: 0.7, color: "#a9c4bd", spread: 0.35 });
    if (kind === "glint" && e.kind === "heavy") figure?.flash?.("heavy"); if (kind === "glint" && e.kind === "heavy" && world.night !== "tower") { city.ripple?.(at.x, at.z, 2); }
    if (kind === "match" || kind === "flame") { const o = hands.light ?? lantern; fx.throwOut("spark", { x: o.x, y: o.y, z: o.z }, kind === "match" ? 9 : 7, { speed: 0.7, up: 0.3, size: 0.0035, life: 0.32, fall: 1.5, color: "#ffb347", glow: 1, spread: 0.008 }); }
    if (kind === "smoke") fx.throwOut("mote", { ...lantern }, 6, { speed: 0.07, up: 0.5, size: 0.0045, life: 0.55, fall: -0.4, color: "#7fa8a3", spread: 0.008 });
    if (kind === "breath") fx.throwOut("mote", at, 5, { speed: 0.4, size: 0.03, life: 0.8, fall: -0.4, color: "#7fa8a3", spread: 0.1 });
    if (kind === "embers") fx.throwOut("mote", e.name === "take" || e.name === "give" ? { ...at, y: world.player.y + 1.8 } : at, 26, { speed: 1.4, size: 0.02, life: 0.8, fall: 0, color: "#ffab3d", glow: 1, spread: 0.12, to: e.name === "take" ? lantern : null });
    if (kind === "spill") { // out of the lantern, across the picture and into the water
      const ahead = { x: -Math.sin(world.player.yaw), z: -Math.cos(world.player.yaw) }; fx.throwOut("mote", { ...lantern }, 12, { speed: 1.6, up: 1.4, size: 0.008, life: 0.6, fall: 7, color: "#e8501c", glow: 0.7, spread: 0.06 });
      falling.push({ t: 0, x: lantern.x, y: lantern.y + 0.1, z: lantern.z, vx: ahead.x * 1.1 + -ahead.z * 0.55, vy: 1.9, vz: ahead.z * 1.1 + ahead.x * 0.55, floor: water });
    }
    if (kind === "splash" && ["wound", "shove"].includes(e.name)) wounded = e.name === "wound" ? 1 : 0.5;
  }

  /** The opening (cinema.js), made the first time it is asked for: play(shot, dt, w) shows one moment of it, end() gives the streets back. */
  const opening = {
    ready: () => (filming ??= places && people ? load("cinema").then((m) => m.createCinema({ scene, camera, city, sky, places, people, fx, hands, quality })).then((f) => { f.wide = () => aspect(...size); f.ready(); return (film = f); }) : Promise.resolve(null)),
    play(shot, dt, w, input) { if (!film) return false; if (!film.on) { for (const q of foes.values()) q.fig.group.visible = false; for (const q of folk.values()) q.group.visible = false; homes = {}; place = null; Object.assign(frame.look.uSide.value, { x: 0, y: 0 }); for (const k of ["uDrown", "uBlind", "uBlood"]) frame.look[k].value = 0; } sign.update(dt, null, camera); film.play(shot, dt, (d) => update(w, d, input, null)); frame.look.uAfar.value = film.on === "ebb" ? 0.45 : 1; return true; },
    end() { film?.end(); film?.wide(); frame.look.uAfar.value = 1; homes = {}; place = null; },
  };

  return { scene, camera, opening, city, sky, places, people, fx, aspect, get eye() { return Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect); }, enter, update, burst, foes, hands, get place() { return place; },
    /** Behind a scene or a menu: a place and no player. */
    stand(name, about, dt = 0) {
      const now = places?.at(name, about, time) ?? PLAIN[name] ?? PLAIN.title; if (place?.name !== name) { place = { ...now, name }; hands.group.visible = !!now.hands; places?.show(name); sky?.setHour(now.hour ?? "night"); city.sea(now.night ?? 5); city.group.visible = now.city !== false; for (const f of foes.values()) f.fig.group.visible = false; for (const f of folk.values()) f.group.visible = false; if (now.windows !== false) for (const id of Object.keys(homes)) homes[id] = null; frame.look.uDrown.value = frame.look.uBlind.value = frame.look.uBlood.value = 0; frame.look.uSide.value.set(0, 0); }
      sign.update(dt, null, camera); for (const b of city.bodies ?? []) b.set(0, 0, 0, 0); time += dt; air.uTime.value += dt; const s = calm() ? 0 : 1; camera.position.set(now.from[0] + Math.sin(time * 0.11) * 0.25 * s, now.from[1] + Math.sin(time * 0.17) * 0.08 * s, now.from[2] + Math.cos(time * 0.09) * 0.2 * s); aside.set(...now.look); camera.up.set(0, 1, 0); camera.lookAt(aside); camera.updateMatrixWorld();
      if (now.ember) air.uEmber.value.set(...now.ember); else air.uEmber.value.w = 0; lamps(camera.position.x, camera.position.z); city.update(dt, { x: camera.position.x, z: camera.position.z, water: now.water ?? 0.1, night: now.night ?? 5, stroke: 1, alive: !!now.alive }); sky?.update?.(dt, { x: camera.position.x, y: camera.position.y, z: camera.position.z, stroke: 1 }); places?.update?.(dt, about, time); fx.update(dt);
    } };
}
// Before the real places exist: where the camera stands in each.
const PLAIN = { title: { from: [0, 4.4, 6], look: [0, 1.2, -14], ember: [0.8, 3.4, 3.2, 5] }, steps: { from: [1.4, 3.2, 5], look: [-0.6, 1.4, -12], ember: [0.4, 2.4, 2.6, 5], night: 1 }, wall: { from: [0, 7, 7], look: [0, 1, -60], hour: "dawn" }, home: { from: [-49, 1.5, -68], look: [-52, 1, -69.4], alive: true, hour: "alive" }, alive: { from: [-4, 1.7, -62], look: [-24, 1.6, -70], alive: true, hour: "alive" }, tower: { from: [2.4, 301.7, 4.6], look: [0, 301.2, -4], city: false }, both: { from: [0, 8, 6], look: [0, 1, -60] } };
