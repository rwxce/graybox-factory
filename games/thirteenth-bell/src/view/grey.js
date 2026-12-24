// The grey boxes: the rules without art. Kept for good (open the game with ?grey): when something looks wrong, this says whether it is.
import * as THREE from "three";
import { BLOCKS, HOMES, MOUTHS, SPACES, TOWER, ground, open } from "../sim/map.js";
import { ink, outline } from "./ink.js";

const box = (w, h, d, color, o = {}) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ink({ color, ...o }));
export function greyCity() {
  const group = new THREE.Group(), mouths = [], windows = {}, wall = [], W = 0.4, H = 6;
  const all = [...SPACES.map((s) => ({ ...s, h: H })), ...HOMES.map((h) => ({ ...h.room, night: h.night, h: 3 })), ...HOMES.map((h) => ({ ...h.sill, night: h.night, h: 2.4 }))];
  for (const s of all) { const w = s.x[1] - s.x[0], d = s.z[1] - s.z[0], f = box(w, 0.1, d, "#46606a", { painted: 0.6 }), x = (s.x[0] + s.x[1]) / 2, z = (s.z[0] + s.z[1]) / 2; f.position.set(x, ground(x, z, 5) - 0.05, z); if (s.along) { const [a, b] = s.ground, l = Math.hypot(d, b - a); f.scale.z = l / d; f.rotation.x = -Math.atan2(b - a, d); f.position.y = (a + b) / 2 - 0.05; } group.add(f); }
  // Walls where floor meets nothing: a post every 0.5 m, joined into one mesh.
  for (let x = -56; x <= 62; x += 0.5) for (let z = -166; z <= 10; z += 0.5) if (!floor(x, z) && (floor(x + 0.5, z) || floor(x - 0.5, z) || floor(x, z + 0.5) || floor(x, z - 0.5))) wall.push([x, z]);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, H, 0.5), ink({ color: "#6d868b", painted: 0.8, id: 900 }), wall.length), m = new THREE.Matrix4(); wall.forEach(([x, z], i) => posts.setMatrixAt(i, m.makeTranslation(x, H / 2 - 0.6, z))); posts.frustumCulled = false; group.add(posts);
  for (const b of BLOCKS) { const low = b.kind === "canal", h = low ? 0.25 : b.kind === "stall" || b.kind === "cart" ? 2 : 0.9, q = box(b.x[1] - b.x[0], h, b.z[1] - b.z[0], low ? "#16323d" : "#8a9a98"); q.position.set((b.x[0] + b.x[1]) / 2, low ? -0.1 : h / 2 + ground(b.x[0], b.z[0], 5), (b.z[0] + b.z[1]) / 2); group.add(q); }
  for (const h of HOMES) { const g = new THREE.Group(), lamp = box(0.5, 0.5, 0.5, "#4a3a2a", { glow: "#ffab3d" }), sign = box(0.9, 1.1, 0.12, "#4a3a2a", { glow: "#c97a22" }); lamp.position.set(h.hearth.x, h.y + 0.9, h.hearth.z); sign.position.set(h.door.x + h.out.x * 0.05 + h.out.z * 1.5, h.y + 1.8, h.door.z + h.out.z * 0.05 + h.out.x * 1.5); sign.rotation.y = Math.atan2(h.out.x, h.out.z); g.add(lamp, sign); group.add(g); windows[h.id] = g; }
  for (const q of MOUTHS) { const w = Math.max(0.3, q.x[1] - q.x[0]), d = Math.max(0.3, q.z[1] - q.z[0]), n = box(w, 9, d, "#1f6a72", { painted: 1, glow: "#0a2a30" }); n.position.set((q.x[0] + q.x[1]) / 2, 4, (q.z[0] + q.z[1]) / 2); n.userData.night = SPACES.find((s) => s.id === q.space).night; group.add(n); mouths.push(n); }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(180, 230).rotateX(-Math.PI / 2).translate(4, 0, -80), ink({ color: "#173b47", painted: 0.5 })); group.add(water);
  const tower = box(TOWER.x[1] - TOWER.x[0], 0.3, TOWER.z[1] - TOWER.z[0], "#5d757b", { painted: 1 }); tower.position.set(0, 299.85, 0); group.add(tower);
  const lamps = HOMES.map((h) => ({ x: h.hearth.x + h.out.x * 2, y: h.y + 1.6, z: h.hearth.z + h.out.z * 2, reach: 6, id: h.id }));
  return { group, lamps, sea(night) { for (const n of mouths) n.visible = night < n.userData.night; }, home(id, state) { const on = state === "lit" || state === "given"; windows[id].visible = on; lamps.find((l) => l.id === id).reach = on ? 6 : 0; }, pull() {}, rope() {}, update(dt, v) { water.position.y = v.water; water.visible = !v.alive; }, ripple() {} };
}
const floor = (x, z) => open(x, z, 5) || BLOCKS.some((b) => x >= b.x[0] && x <= b.x[1] && z >= b.z[0] && z <= b.z[1]) || HOMES.some((h) => [h.sill, h.room].some((r) => x >= r.x[0] - 0.01 && x <= r.x[1] + 0.01 && z >= r.z[0] - 0.01 && z <= r.z[1] + 0.01));

/** A man of boxes that takes the poses that matter. Same face to the lead as createDrowned(). */
export async function greyDrowned() {
  return { spawn({ captain = false } = {}) {
    const group = new THREE.Group(), body = new THREE.Group(), color = captain ? "#c9b6b6" : "#d9cdb4", part = (w, h, d, x, y, z, c = color) => { const m = box(w, h, d, c, { rim: 1 }); m.position.set(x, y, z); body.add(m); outline(m, 0.005); return m; };
    part(0.55, 0.75, 0.32, 0, 1.3, 0); part(0.5, 0.9, 0.36, 0, 0.45, 0, "#2b343c"); const head = part(0.27, 0.34, 0.3, 0, 1.83, 0.02), arm = new THREE.Group(); arm.position.set(-0.36, 1.55, 0); const sword = box(0.07, 1.25, 0.03, "#aeb9b4", { rim: 1 }); sword.position.set(0, -0.62, 0.62); sword.rotation.x = Math.PI / 2; const fore = box(0.14, 0.62, 0.14, color); fore.position.set(0, -0.3, 0); arm.add(fore, sword); body.add(arm); group.add(body);
    const POSE = { Idle: [0.5, 0, 0, 0], Walk: [0.4, 0, 0, 0.05], Search: [0.8, 0, 0, 0.1], LightWind: [-0.6, 1.5, -0.7, 0.1], LightBlow: [-1.4, -1.2, 0.7, 0.35], HeavyWind: [-2.9, 0.1, 0, -0.18], HeavyBlow: [-0.6, 0, 0, 0.5], Open: [0.4, 1.7, 0.3, -0.45], Kneel: [0.2, 0, 0, 0.35, 0.75], End: [0.2, 0, 0, 1.4, 0.8], Spared: [0.3, 0, 0, 0, 0] }, now = [0.5, 0, 0, 0, 0];
    return { group, pose(clip, t, dt) { const to = POSE[clip] ?? POSE.Idle, k = 1 - Math.exp(-dt * (clip.includes("Blow") ? 60 : clip.includes("Wind") ? 14 : 9)); for (let i = 0; i < 5; i++) now[i] += ((to[i] ?? 0) - now[i]) * k; arm.rotation.set(now[0], 0, now[1]); body.rotation.set(now[3], now[2], 0); body.position.y = -now[4]; head.rotation.x = clip === "Kneel" ? 0.6 : 0; }, flash() {}, eyes() {}, fade(v) { group.visible = v > 0.02; }, dispose() { group.removeFromParent(); } };
  } };
}
export async function greyHands() {
  const group = new THREE.Group(), mk = (w, h, d, c, o) => { const m = box(w, h, d, c, { near: true, ...o }); group.add(m); return m; }, left = mk(0.09, 0.1, 0.4, "#c98f6b"), lamp = mk(0.13, 0.2, 0.13, "#4a3a2a", { glow: "#8a4a10" }), right = mk(0.09, 0.1, 0.4, "#c98f6b"), blade = mk(0.05, 0.42, 0.015, "#aeb9b4", { rim: 1 }); let g = 0, r = 0;
  return { group, update(dt, s) {
    const k = 1 - Math.exp(-dt * 24), w = Math.min(1, s.aspect / 1.5); g += (s.guard - g) * k; r += (s.reach - r) * k; const bob = Math.sin(s.walk.phase * 6.28) * 0.012 * s.walk.amount, sw = s.swing === null ? 0 : Math.sin(Math.min(1, s.swing * 1.6) * Math.PI);
    left.position.set(-0.3 * w, -0.2 + bob, -0.5); lamp.position.set(-0.24 * w, -0.3 + bob - (s.lamp && !s.lamp.on ? 0.5 : 0), -0.6); lamp.material.uniforms.uGlow.value.set(1, 0.6, 0.2).multiplyScalar((s.lamp && !s.lamp.lit) ? 0 : 0.15 + s.embers * 0.17);
    right.position.set((0.3 - 0.2 * g - 0.24 * r) * w - sw * 0.3 * s.swingSide, -0.22 - bob + 0.1 * g, -0.5 - 0.15 * r); blade.visible = r < 0.5; blade.position.set(right.position.x - 0.02 - 0.12 * g, right.position.y + 0.2 - 0.08 * g, -0.72 - sw * 0.2); blade.rotation.set(0, 0, 0.25 + 1.2 * g + sw * 1.6 * s.swingSide);
  } };
}
