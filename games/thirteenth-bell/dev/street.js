// The target shot `street`, and any other look at the city in the real shading. Served by vite, never built.
//   dev/street.html?at=1.1,1.6,-25&to=0,2.5,0&water=0.1&night=1&hour=night&lit=net,candle&hands=0&foe=0&quality=2&alive=1&t=4&taken=net&pull=1
// window.measure() -> draw calls, triangles and milliseconds of one frame on this card.
import * as THREE from "three";
import { createFrame } from "../src/view/frame.js";
import { LAMPS, air, ink, outline } from "../src/view/ink.js";
import { createCity } from "../src/view/city.js";
import { createSky } from "../src/view/sky.js";
const q = new URLSearchParams(location.search), nums = (k, d) => (q.get(k) ?? d).split(",").map(Number), quality = Number(q.get("quality") ?? 2), time = Number(q.get("t") ?? 5);
const frame = createFrame(document.getElementById("game"), { quality }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(Number(q.get("fov") ?? 46.7), innerWidth / innerHeight, 0.03, 420);
window.THREE = THREE; const SHOT = { at: "-1.1,1.6,-53.7", to: "-1.1,1.62,0", foe: [-1.6, -48.7] }; // the view that makes the picture: from the far end of the street back to the steps, the wall and the sea
camera.position.set(...nums("at", SHOT.at)); camera.lookAt(...nums("to", SHOT.to)); scene.add(camera);
const city = createCity({ quality }), sky = createSky({ quality }), hour = q.get("hour") ?? (q.get("alive") ? "alive" : "night"), view = { x: camera.position.x, z: camera.position.z, water: Number(q.get("water") ?? 0.17), night: Number(q.get("night") ?? 1), stroke: 3, alive: !!q.get("alive") };
scene.add(sky.group, city.group); sky.setHour(hour); await city.ready;
for (const id of (q.get("lit") ?? "letter").split(",")) city.home(id, "lit");
const { HOMES } = await import("../src/sim/map.js"); if (q.get("lit") === "all") for (const h of HOMES) city.home(h.id, "lit");

const there = import.meta.glob(["../src/view/hands.js", "../src/view/drowned.js"]), stand = (g, color, x, y, z, o = {}) => { const m = new THREE.Mesh(g, ink({ color, rim: 0.5, ...o })); m.position.set(x, y, z); return m; };
const extra = {}, pose = { embers: Number(q.get("embers") ?? 1), lamp: null, glow: 1, guard: 0, parry: null, swing: null, swingSide: 1, reach: 0, dodge: 0, wounded: 0, breath: 1, walk: { phase: 0, amount: 0 }, coral: 0, time: 0, aspect: innerWidth / innerHeight, drown: 0 };
if (q.get("foe") !== "0") {
  const [x, z] = nums("foeat", SHOT.foe.join()), g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.PI; scene.add(g); extra.foe = g; city.bodies[0].set(x, z, 0.36, 1.95);
  let real = null; if (there["../src/view/drowned.js"]) real = await there["../src/view/drowned.js"]().then(async (m) => (await m.createDrowned({ quality })).spawn({ armour: 0 })).catch((e) => console.warn(`stand-in for the Drowned: ${e.message}`));
  if (real) { real.pose("Idle", 0.3, 0); g.add(real.group); const face = { value: new THREE.Vector3(-0.45, 0.72, -0.5).normalize() }; real.group.traverse((n) => { if (n.material?.uniforms?.uMoonDir) n.material.uniforms.uMoonDir = face; }); }
  if (!real) { for (const [geo, c, y] of [[new THREE.CylinderGeometry(0.24, 0.42, 1.25, 12), "#4a4348", 0.62], [new THREE.CapsuleGeometry(0.26, 0.3, 4, 12), "#d9cdb4", 1.4], [new THREE.SphereGeometry(0.16, 14, 10), "#b7ad98", 1.8]]) { const m = stand(geo, c, 0, y, 0); g.add(m); outline(m, 0.004); } const s = stand(new THREE.BoxGeometry(0.06, 1.1, 0.02), "#b7ad98", 0.42, 0.6, 0.25); s.rotation.z = 0.3; g.add(s); }
}
const ember = new THREE.Vector3(-0.42, -0.4, -1.05);
if (q.get("hands") !== "0") {
  let real = null; if (there["../src/view/hands.js"]) real = await there["../src/view/hands.js"]().then((m) => m.createHands()).catch((e) => console.warn(`stand-in for the hands: ${e.message}`));
  if (real) { camera.add(real.group); extra.hands = real; }
  if (!real) { const cage = stand(new THREE.CylinderGeometry(0.11, 0.12, 0.22, 10, 1, true), "#4a4038", -0.35, -0.3, -0.9, { near: true, side: THREE.DoubleSide }), coal = stand(new THREE.IcosahedronGeometry(0.035), "#ff9a3d", -0.35, -0.36, -0.9, { near: true, glow: "#ff8a2d" }), blade = stand(new THREE.BoxGeometry(0.05, 0.4, 0.01), "#9a9a92", 0.4, -0.22, -0.85, { near: true }); blade.rotation.z = 0.3; camera.add(coal, blade, cage); extra.stand = cage; }
}
const nearest = [...city.lamps].length;
frame.size(innerWidth, innerHeight); let was = performance.now(), last = 0;
function step(dt) {
  air.uTime.value += dt; view.x = camera.position.x; view.z = camera.position.z; city.update(dt, view); sky.update(dt, view); camera.updateMatrixWorld();
  if (q.get("ember") !== "0") { if (extra.hands) { pose.time += dt; extra.hands.update(dt, pose); } const e = extra.hands?.light ?? ember.clone().applyMatrix4(camera.matrixWorld); air.uEmber.value.set(e.x, e.y, e.z, 3.4); }
  const near = [...city.lamps].sort((a, b) => Math.hypot(a.x - view.x, a.z - view.z) - Math.hypot(b.x - view.x, b.z - view.z)); for (let i = 0; i < LAMPS; i++) near[i] ? air.uLamps.value[i].set(near[i].x, near[i].y, near[i].z, near[i].reach) : air.uLamps.value[i].set(0, -100, 0, 0);
}
air.uTime.value = time; if (q.get("taken")) city.home(q.get("taken"), "taken"); if (q.get("pull")) city.pull(); if (q.get("ring")) for (const s of q.get("ring").split(";")) city.ripple(...s.split(",").map(Number));
for (let i = 0; i < Number(q.get("steps") ?? 60); i++) step(1 / 60);
window.stage = { frame, scene, camera, city, sky, air, THREE, step, nearest };
window.measure = (n = 40) => { const gl = frame.renderer.getContext(), info = frame.renderer.info, px = new Uint8Array(4); info.autoReset = false; info.reset(); frame.render(scene, camera); const one = { calls: info.render.calls, triangles: info.render.triangles }; const t = performance.now(); for (let i = 0; i < n; i++) { step(1 / 60); frame.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return { ...one, ms: +((performance.now() - t) / n).toFixed(2), size: [gl.drawingBufferWidth, gl.drawingBufferHeight], card: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) }; };
const live = !q.has("t"); frame.renderer.setAnimationLoop((now) => { const dt = Math.min(0.1, (now - was) / 1000); was = now; if (live) step(dt); frame.render(scene, camera); if (++last > 2) window.ready = true; });
