// The opening, played in the engine: the shots of src/film.js, one after another, each with its people, its water and its camera.
//   const film = await createCinema({ scene, camera, city, sky, places, people, fx, hands, quality });  film.play(shot, t, dt, night)  film.end()
// A shot is drawn from its own seconds alone (t), so any moment of it can be shown on its own; only what flies and what sways runs by the clock.
// The last one ends in the eyes of the player: it is given the night that waits (night(dt) draws it as the game does) and lets the camera go there.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { calm } from "../settings.js";
import { ground } from "../sim/map.js";
import file from "../assets/models/grip.glb?url";
import { kit } from "./city.js";
import { LOOKS } from "./hands.js";
import { AIR, LAMPS, air, dress } from "./ink.js";
import { SKYNAMES, heavens } from "./sky.js";
import { STROKES } from "./water.js";

const CLASP = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -0.7071, -0.7071), new THREE.Vector3(0, -0.7071, 0.7071))); // how his arm lies in her hand
const DISTRICT = [64, 95]; // fixed: metres along the wall, the part in the middle of that picture
const HOOK = new THREE.Vector3(-1.27, 7.06, 5.9); // fixed: the end of the arm of the lamp post at the top of the steps
const DEEP = 12.5; // fixed: metres of sea over the streets, higher than any roof of theirs
const ease = (t, from, to) => { const k = Math.min(1, Math.max(0, (t - from) / (to - from))); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k, tall = () => innerHeight > innerWidth;
const mix3 = (a, b, k) => a.map((x, i) => mix(x, b[i], k));

/** The open sea over the city. It knows where the roofs are, so it breaks on those that come out. */
const tide = () => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...air, ...heavens, ...kit.water.shared, uCrest: { value: 1 } },
  vertexShader: "out vec3 vWorld; out float vDepth; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vec4 mv = viewMatrix * w; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }",
  fragmentShader: `${AIR}\nin vec3 vWorld; in float vDepth; uniform sampler2D uPlan; uniform vec4 uPlanAt; uniform float uCrest; ${SKYNAMES}\n${STROKES}
void main() {
  vec3 eye = cameraPosition - vWorld; float far = length(eye.xz), q = max(0.05, eye.y) / max(0.2, far), rows = 105.0 * pow(q, 0.68), s = viewMatrix[2][2] < 0.0 ? -1.0 : 1.0, turn = atan(eye.x * s, eye.z * s), t = uTime; vec2 p = vWorld.xz;
  float wave = soft(vec2(turn * 9.0, rows * 0.33 - t * 0.35)) - 0.5, chop = soft(vec2(turn * 26.0 + 7.0, rows * 0.7 + t * 0.6)) - 0.5, shove = soft(vec2(turn * 3.0, rows * 0.5 + t * 0.5)) - 0.5;
  vec3 V = normalize(eye); vec2 along = normalize(eye.xz + 1e-4); vec3 N = normalize(vec3(along.x * (wave * 0.34 + chop * 0.16) + shove * 0.1, 1.0, along.y * (wave * 0.34 + chop * 0.16))), R = reflect(-V, N); R.y = abs(R.y) + 0.01;
  vec3 m = mix(mix(uLow, uFar, 0.3), uTop, smoothstep(0.0, 0.5, R.y));
  // The wall of the city stands in it upside down, with its windows as broken warm strokes.
  if (R.z > 0.02) { float reach = (62.0 - vWorld.z) / R.z, y = R.y * reach, x = vWorld.x + R.x * reach; float on = smoothstep(-12.5, -10.5, x) * smoothstep(48.0, 44.0, y); m = mix(m, uSeaDeep * 0.55 + uFar * 0.16, on * 0.85); }
  float lens = 1.0 - pow(clamp(1.0 - V.y, 0.0, 1.0), 2.2), big = soft(p * 0.05 + 3.0); vec3 c = mix(m, mix(uSeaDeep * 0.5, uSeaMid * 0.72, smoothstep(0.45, 0.62, big + chop * 0.25)), 0.35 + 0.5 * lens);
  vec2 to = normalize(uMoonAt.xz); float off = dot(-eye.xz, vec2(-to.y, to.x)) / max(0.3, far), way = strokes(off, rows, 0.02 + 0.10 * pow(min(q, 0.9), 0.6), 3.0, 0.32) * step(0.0, dot(-eye.xz, to)) * uMoonOut; c = mix(c, uMoonColor * vec3(0.70, 0.90, 0.90), way * 0.8);
  if (uVesper > 0.0) { float warmth2 = 0.0; for (int i = 0; i < 7; i++) { vec2 l = vec2(-4.0 + 17.0 * float(i), 62.0) - cameraPosition.xz; float d = length(l); l /= d; float run = dot(-eye.xz, l); if (run > 0.0) warmth2 = max(warmth2, strokes(dot(-eye.xz, vec2(-l.y, l.x)) / max(0.3, far), rows, 0.022, 23.0 + float(i) * 5.0, 0.30) * smoothstep(d * 0.12, d * 0.35, run) * smoothstep(d * 0.98, d * 0.7, run) * step(dice(float(i) + 2.0), uVesper)); } c = mix(c, vec3(0.93, 0.55, 0.22), warmth2 * 0.62); }
  if (uEmber.w > 0.0) { vec2 e2 = uEmber.xz - cameraPosition.xz; float d = length(e2); e2 /= max(d, 0.01); float run = dot(-eye.xz, e2), o2 = dot(-eye.xz, vec2(-e2.y, e2.x)) / max(0.3, far); c = mix(c, vec3(0.93, 0.50, 0.17), strokes(o2, rows, 0.03, 5.0, 0.28) * smoothstep(0.5, 2.0, run) * smoothstep(d + 6.0, d + 1.0, run) * 0.7); }
  // White water: round every roof that comes out of it, and in long torn rows where it is running away.
  vec2 p0 = p; p += 2.6 * vec2(soft(p0 * 0.9) - 0.5, soft(p0 * 0.9 + 9.0) - 0.5) + 0.9 * vec2(soft(p0 * 3.1 + 4.0) - 0.5, soft(p0 * 3.1) - 0.5); vec4 roof = texture(uPlan, (p - uPlanAt.xy) / uPlanAt.zw); /* shaken: no edge of the plan is a straight one of the foam */ vec2 in2 = step(uPlanAt.xy, p) * step(p, uPlanAt.xy + uPlanAt.zw); float inside = in2.x * in2.y, n2 = soft(p * 1.3 + vec2(t * 0.6, -t * 0.4)) * 0.6 + soft(p * 3.7 - t * 0.7) * 0.4;
  vec2 sill = vec2(2.3) / uPlanAt.zw, at = (p - uPlanAt.xy) / uPlanAt.zw; float e1 = texture(uPlan, at + vec2(sill.x, 0.0)).r, e2 = texture(uPlan, at - vec2(sill.x, 0.0)).r, e3 = texture(uPlan, at + vec2(0.0, sill.y)).r, e4 = texture(uPlan, at - vec2(0.0, sill.y)).r, crown = max(roof.r, max(max(e1, e2), max(e3, e4)));
  float rim = max(max(abs(roof.r - e1), abs(roof.r - e2)), max(abs(roof.r - e3), abs(roof.r - e4))), near = max(0.0, vWorld.y - crown * 16.0); // only at an edge: a flat roof just under the water is no sheet of foam. A wall that stands in the sea has it all round its foot
  float skirt = inside * smoothstep(0.40, 0.60, n2) * smoothstep(0.03, 0.14, rim) * smoothstep(2.6, 0.2, near + (n2 - 0.5) * 2.4) * step(0.02, crown), lace = smoothstep(0.60, 0.72, soft(vec2(p.x * 0.22 + shove, p.y * 0.55 + t * 0.9)) * 0.6 + n2 * 0.4) * uCrest * smoothstep(120.0, 20.0, far);
  c = mix(c, uFoam * 0.82, max(smoothstep(0.35, 0.55, skirt * step(0.3, uCrest)), lace * 0.62)); float lap = strokes(fract(turn * 7.0) - 0.5, rows * 1.25 + floor(turn * 7.0) * 3.7, 0.26, 21.0, 0.84); c = mix(c, uMistLow, lap * 0.2);
  put(vec4(mist(c, vec3(p.x, 0.0, p.y), vDepth), way * 0.1), vec3(0.0, 0.0, 1.0), vDepth, 912.0);
}` });

// How people hold themselves: the same plain angles as people.js, laid over Stand or Walk.
const step2 = (t, pace, s = 1) => { const a = Math.sin(t * pace * Math.PI * 2) * s, lift = (at) => Math.max(0, Math.sin((t * pace + at) * Math.PI * 2)); return { a, l: lift(0.25), r: lift(0.75) }; };
const BEND = {
  /** Up a stair, bowed to it. */
  climb: (t, pace) => { const { a, l, r } = step2(t, pace); return { Chest: [0.34, -0.10 * a, 0], Head: [-0.12, 0.08 * a, 0], ThighL: [-0.55 - 0.55 * a, 0, 0], ThighR: [-0.55 + 0.55 * a, 0, 0], ShinL: [0.55 + 0.7 * l, 0, 0], ShinR: [0.55 + 0.7 * r, 0, 0], drop: 0.10 }; },
  down: (t, pace) => { const { a, l, r } = step2(t, pace); return { Chest: [0.02, -0.06 * a, 0], Head: [0.16, 0.05 * a, 0], ThighL: [-0.24 - 0.34 * a, 0, 0], ThighR: [-0.24 + 0.34 * a, 0, 0], ShinL: [0.24 + 0.55 * l, 0, 0], ShinR: [0.24 + 0.55 * r, 0, 0], drop: 0.04 }; },
};
/** Bends the bones of somebody at once. */
function hold(p, pose) { const f = p.fig; f.pose("Stand", air.uTime.value + p.off, 0); for (const b in pose) { if (b === "drop") { f.bones.Hips.position.y -= pose.drop; continue; } const q = f.bones[b]?.rotation, k = pose[b]; if (q) q.set(q.x + k[0], q.y + k[1], q.z + k[2]); } }

/** Bends an arm so that its hand is at a point of the world: the elbow hangs down and out. k: how far it has gone there from the pose it had. */
const HAND = new THREE.Vector3(0, -0.30, 0.02), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), rest = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function reach(p, side, to, k = 1) {
  const arm = p.fig.bones[`Arm${side}`], fore = p.fig.bones[`Fore${side}`]; p.fig.group.updateMatrixWorld(true); const size = p.fig.group.scale.x; arm.getWorldPosition(v1); v2.copy(to).sub(v1);
  const a = fore.position.length() * size, b = HAND.length() * size, d = Math.min(a + b - 0.004, Math.max(0.12, v2.length())), x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)); v2.normalize();
  v3.set(0, -1, 0).addScaledVector(v2, v2.y).normalize(); const elbow = v3.multiplyScalar(h).addScaledVector(v2, x); // from the shoulder
  arm.parent.getWorldQuaternion(qa).invert(); qb.setFromUnitVectors(rest.copy(fore.position).normalize(), v1.copy(elbow).normalize().applyQuaternion(qa)); arm.quaternion.slerp(qb, k); arm.updateMatrixWorld(true);
  fore.getWorldPosition(v1); v2.copy(to).sub(v1).normalize(); arm.getWorldQuaternion(qa).invert(); qb.setFromUnitVectors(rest.copy(HAND).normalize(), v2.applyQuaternion(qa)); fore.quaternion.slerp(qb, k); fore.updateMatrixWorld(true);
}

export async function createCinema({ scene, camera, city, sky, places, people, fx, hands, quality = 2 }) {
  const { stand, tone, person, stage: empty, lantern: hang, plane, falling } = places.tools, group = new THREE.Group(), made = new Map(), fine = quality > 1, aim = new THREE.Vector3(), spot = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(); group.name = "film"; group.visible = false; scene.add(group);
  const grip = (await new GLTFLoader().loadAsync(file)).scene; dress(grip, { looks: LOOKS, contour: 0.0011 }); grip.traverse((n) => { n.frustumCulled = false; if (n.isMesh && n.material.name === "sleeve") n.material.uniforms.uColor.value.set(0.60, 0.78, 1.05); });
  const sea = plane(900, 900, 0, 0, -40, tide()); group.add(sea); sea.visible = false;
  let on = null; const lamps = air.uLamps.value;
  const lamp = (i, x, y, z, reach) => lamps[i].set(x, y, z, reach), dark = (from = 0) => { for (let i = from; i < LAMPS; i++) lamps[i].set(0, -100, 0, 0); };
  /** Somebody at a place of the streets, on whatever ground there is. */
  const at = (p, x, z, turn, night = 1) => { p.fig.group.position.set(x, ground(x, z, night), z); p.fig.group.rotation.y = turn; };
  const carried = (g, p, hand, lit = 1) => { const o = stand([{ piece: "lantern", at: [0, 0, 0], lit, scale: 0.9 }]), h = kit.glow(1.3, 2, 0.45); h.position.y = -0.36; o.add(h); g.add(o); p.lamp = { o, h, hand, lit }; return p; };
  /** Torn white water round whatever stands in it. */
  const collar = (g, size) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...air, uSize: { value: size } }, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: "out vec2 vAt; out float vDepth; void main() { vAt = uv * 2.0 - 1.0; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }",
    fragmentShader: `${AIR}\nin vec2 vAt; in float vDepth; float soft2(vec2 p) { return texture(uPaint, p).b; } void main() { float r = length(vAt), a = atan(vAt.y, vAt.x), n = soft2(vec2(a * 0.32 + uTime * 0.03, r * 0.35 - uTime * 0.10)), n2 = soft2(vAt * 0.9 + uTime * 0.05), w = 0.30 + 0.10 * sin(uTime * 2.1); float on = smoothstep(0.10, 0.0, abs(r - w) - 0.12 * n) * step(0.49, n2 * 0.55 + n * 0.5) + step(abs(r - 0.72 - 0.10 * (n - 0.5)), 0.018) * step(0.46, n); if (on < 0.5) discard; put(vec4(mix(vec3(0.66, 0.78, 0.76), uMistLow, 0.30), 0.0), vec3(0.0, 0.0, 1.0), vDepth, 913.0); }` })); m.renderOrder = 2; g.add(m); return m; };
  const swing = (p, t, k = 1) => { const l = p.lamp, b = p.fig.bones[l.hand]; p.fig.group.updateMatrixWorld(true); b.localToWorld(l.o.position.set(0, -0.30, 0.02)); l.o.rotation.set(Math.sin(t * 4.1 + p.off) * 0.10 * k, p.fig.group.rotation.y, Math.sin(t * 2.9 + p.off) * 0.08 * k); return l.o.position; };
  const burn = (p, k) => { for (const e of p.lamp.o.userData.entries) tone(e, k, 1); p.lamp.h.visible = k > 0.05; p.lamp.h.scale.setScalar(Math.max(0.01, 0.4 + 0.6 * k)); };
  const wave = (k) => (calm() ? 0 : k), beat = (n) => Math.floor(air.uTime.value * n) !== Math.floor((air.uTime.value - 1 / 60) * n); // by the clock, so that a shot held still has its rings too

  // ---- the shots. set(g): once. draw(g, t, k, dt): k is how far the camera has gone, 0 to 1, or the middle for good with less motion. It returns { from, look, lens? }.
  const SHOTS = {
    vesper: { sky: { sea: false }, streets: false, sea: DEEP, set() {}, draw(g, t, k) {
      heavens.uVesper.value = 1 - 0.30 * ease(t, 2.4, 3.0) - 0.22 * ease(t, 3.9, 4.4) - 0.22 * ease(t, 5.1, 5.6);
      return tall() ? { from: [10, DEEP + 2.2, mix(-14, 0, k)], look: [16, DEEP + mix(17, 21, k), 62], lens: 58 } : { from: [mix(-16, -6, k), DEEP + 1.5, mix(-24, -8, k)], look: [mix(20, 24, k), DEEP + 19, 62], lens: 42 }; } },
    relit: { sky: { sea: false }, streets: false, sea: DEEP, set() {}, draw(g, t, k) {
      heavens.uVesper.value = 0.75; heavens.uDark.value.set(...DISTRICT, 0.97 * ease(t, 1.1, 2.9)); // the middle one is dark, and its windows come back a few at a time
      return tall() ? { from: [32, DEEP + 14, mix(10, 15, k)], look: [30, DEEP + 23, 62], lens: 42 } : { from: [mix(39, 36, k), DEEP + 15, mix(8, 13, k)], look: [mix(33, 30, k), DEEP + 25, 62], lens: 27 }; } },
    bell: { sky: { sea: false, wall: false, bed: false, moon: new THREE.Vector3(-0.42, 0.62, -1).normalize() }, streets: false, sea: null, set(g) {
      g.add(stand([{ piece: "belfry", at: [0, 40, 0] }])); const b = stand([{ piece: "bell", at: [0, -3.55, 0] }]); b.position.set(0.6, 46.9, -1.4); g.add(b); g.userData.bell = b; g.add(falling({ box: [14, 9, 14], at: [-7, 39, -9], colors: ["#cfe6df", "#9fc2bf"], size: 0.02, speed: 2.4, glow: 0.1, count: fine ? 260 : 120 })); }, draw(g, t, k) {
      const a = wave(1) * 0.26 * Math.exp(-Math.max(0, t - 0.45) * 0.30) * Math.cos((t - 0.45) * 2.5); g.userData.bell.rotation.set(0.04, 0, t < 0.45 ? wave(1) * mix(-0.30, 0.26, ease(t, 0, 0.45)) : a);
      const shake = t > 0.45 ? wave(0.03) * Math.exp(-(t - 0.45) * 5) * Math.sin(t * 70) : 0; return { from: tall() ? [-0.6, 41.3 + shake, mix(4.6, 4.1, k)] : [mix(-2.4, -2.0, k), 41.4 + shake, mix(3.6, 3.2, k)], look: tall() ? [0.5, 45.2, -1.6] : [0.7, 44.7 + shake, -1.6] }; } },
    ebb: { sky: { x: 0, z: 0, moon: new THREE.Vector3(-0.10, 0.30, -1).normalize() }, night: 5, open: true, level: 0.06, sea: DEEP, crest: 1, set() {}, draw(g, t, k) {
      const left = 1 - ease(t, 0.3, 7.4), level = DEEP * left; sea.position.y = Math.max(0.1, level); sky.rise(mix(1, 0.10, left)); city.update(0, { x: camera.position.x, y: 20, z: camera.position.z, water: Math.min(2.2, level), night: 5 });
      return tall() ? { from: [2.5, mix(20, 17.5, k), mix(20, 14, k)], look: [1.0, mix(2, 0, k), -34] } : { from: [mix(-7, -3, k), mix(18.5, 15, k), mix(17, 11, k)], look: [mix(6, 3, k), mix(4, 1, k), -42] }; } },
    divers: { night: 1, level: 0.34, set(g) { g.userData.team = [["diver", 0.35, 1.9, "ForeR"], ["diver", -1.35, 4.0, "ForeL"], ["diver", 0.75, 5.2, "ForeL"]].map(([kind, x, z, hand], i) => { const p = carried(g, person(g, kind, [x, 0, z], Math.PI), hand); p.way = { x: tall() ? x * 0.55 : x, z, pace: 0.86 + 0.05 * i }; if (i) p.fig.group.scale.setScalar(i === 1 ? 0.97 : 1.02); return p; }); }, draw(g, t, k) {
      dark(); g.userData.team.forEach((p, i) => { const s = t * p.way.pace * 1.12, z = p.way.z - s - 1.2; at(p, p.way.x, z, Math.PI); const pose = z > 0 ? BEND.down(t + i * 0.37, 0.95) : BEND.down(t + i * 0.37, 0.9), arm = p.lamp.hand === "ForeR" ? "R" : "L"; pose[`Arm${arm}`] = [-0.72 + Math.sin(t * 6 + i) * 0.03, 0, arm === "R" ? -0.22 : 0.22]; pose[`Fore${arm}`] = [-0.62, 0, 0]; pose[`Arm${arm === "R" ? "L" : "R"}`] = [Math.sin(t * 5.9 + i) * 0.2, 0, 0]; pose.Head = [0.05, i === 1 ? 0.35 : i === 2 ? -0.3 : 0.12 * Math.sin(t * 1.3), 0]; hold(p, pose); const l = swing(p, t); lamp(i, l.x, l.y - 0.3, l.z, 5.2 - i * 0.4); city.bodies[i]?.set(p.way.x, z, 0.34, 1.75); if (z < -0.2 && Math.floor(t * 1.9 + i * 0.3) !== Math.floor((t - 1 / 60) * 1.9 + i * 0.3)) city.ripple(p.way.x, z, 0.6); });
      return tall() ? { from: [-0.35, 1.0, mix(-8.8, -8.0, k)], look: [0.05, mix(2.3, 2.0, k), 3] } : { from: [mix(-2.0, -1.5, k), 0.62, mix(-7.6, -6.7, k)], look: [mix(0.5, 0.3, k), mix(1.95, 1.75, k) - (innerHeight < 500 ? 0.75 : 0), 1.5] }; } },
    ember: { night: 1, level: 0.12, lampless: true, set(g) { const p = (g.userData.one = carried(g, person(g, "diver", [-7.7, 0, -30.5], -Math.PI / 2), "ForeL", 0.5)); p.was = -1; city.home("cradle", "lit", true, 1); }, start() { city.home("cradle", "lit", true, 1, 0.42); }, draw(g, t, k) {
      const p = g.userData.one, near = ease(t, 0, 1.3), out = ease(t, 1.2, 2.3), back = ease(t, 2.9, 3.9), taken = t > 2.5; at(p, mix(-7.15, -8.05, near), -30.75, mix(-1.35, -1.85, back)); if (taken !== g.userData.taken) { g.userData.taken = taken; city.home("cradle", taken ? "taken" : "lit", !taken, taken ? 0 : 1, 0.42); }
      const s = step2(t, 0.95); hold(p, { ThighL: [-0.3 * s.a * (1 - near) - 0.02, 0, 0], ThighR: [0.3 * s.a * (1 - near), 0, 0], Chest: [0.22 * out * (1 - 0.6 * back), 0, 0], Head: [0.22 * out - 0.05, 0.25 * back, 0], ArmR: [mix(-0.1, -1.28, out) + 0.55 * back, 0, 0.12 * out + 0.3 * back], ForeR: [-0.35 * out - 0.5 * back, 0, 0.6 * back], ArmL: [-0.45 - 0.2 * back, 0, 0.12], ForeL: [-0.95, 0, 0] }); const l = swing(p, t, 0.6); burn(p, taken ? ease(t, 3.3, 3.9) * 0.9 + 0.1 : 0.1);
      dark(); lamp(0, -8.95, 1.35, -31, 1.5 * (1 - ease(t, 2.5, 3.0))); lamp(1, l.x, l.y - 0.3, l.z, mix(1.7, 3.6, ease(t, 3.3, 3.9))); air.uEmber.value.set(l.x + 0.2, l.y, l.z + 0.3, mix(1.4, 3.4, ease(t, 3.3, 3.9))); if (taken && t < 3.4 && g.userData.spark !== true) { g.userData.spark = true; fx.throwOut("mote", { x: -8.8, y: 1.3, z: -31 }, 16, { speed: 0.7, size: 0.014, life: 0.9, fall: -0.2, color: "#ffab3d", glow: 1, spread: 0.08, to: l }); } if (!taken) g.userData.spark = false;
      return tall() ? { from: [-6.1, 1.55, mix(-29.35, -29.5, k)], look: [-8.6, 1.22, -31.0] } : { from: [mix(-6.0, -6.3, k), 1.45, mix(-28.95, -29.1, k)], look: [-8.5, mix(1.2, 1.25, k), -31.0] }; } },
    climb: { night: 1, open: true, level: 0.4, set(g) { g.userData.a = person(g, "iria", [0, 0, 0], 0); g.userData.b = person(g, "brother", [0, 0, 0], 0); const w = (g.userData.wave = kit.water.mouth(9.2, 6.5, 0.32)); g.add(w); g.userData.foam = [collar(g, 1.5), collar(g, 1.2)]; }, draw(g, t, k) {
      const { a, b, wave: w } = g.userData, z = mix(-0.6, 3.4, t / 6.6), level = mix(0.55, 2.42, ease(t, 0, 6.6)), trip = Math.sin(Math.min(1, Math.max(0, (t - 3.6) / 1.1)) * Math.PI); at(a, 0.42, z + 1.05, 0.06); a.fig.group.position.y += 0.13; /* on the step and not in it */ at(b, 0.05, z - 0.12 - 0.16 * trip, 0.10);
      const p = BEND.climb(t, 1.15), q = BEND.climb(t + 0.4, 1.15); hold(a, { ...p, ArmR: [0.75, 0, -0.30], ForeR: [-0.10, 0, 0], ArmL: [-0.7 + 0.4 * Math.sin(t * 7), 0, 0.2], ForeL: [-0.8, 0, 0], Head: [0.1, -0.75 * ease(t, 3.4, 4.0), 0], Chest: [0.30, -0.35, 0] }); hold(b, { ...q, Chest: [0.45 + 0.35 * trip, 0.25, 0], Head: [-0.35, 0, 0], ArmR: [-1.25, 0, 0.18], ForeR: [-0.2, 0, 0], ArmL: [-0.4 - 0.6 * Math.sin(t * 7.4), 0, 0.35], ForeL: [-0.6, 0, 0], drop: 0.12 + 0.28 * trip });
      { const l = a.fig.bones.ArmR.getWorldPosition(aim), m = b.fig.bones.ArmL.getWorldPosition(spot).lerp(l, 0.48); m.y += 0.03 * Math.sin(t * 6); const grip2 = { x: m.x, y: m.y, z: m.z }; reach(a, "R", v4.set(grip2.x, grip2.y, grip2.z)); reach(b, "L", v4.set(grip2.x, grip2.y - 0.03, grip2.z)); } // her hand on his wrist, all the way up
      for (const [f, q] of [[g.userData.foam[0], b], [g.userData.foam[1], a]]) { const o = q.fig.group.position; f.position.set(o.x, level + 0.012, o.z); f.visible = level > o.y + 0.05; }
      w.position.set(0, level - 0.4, mix(-17, -4.6, ease(t, 0, 7.2))); w.scale.y = 0.8; w.children[0].position.y = -(level - 0.4) / 0.8; /* its foam already stands on the water by itself */ dark(); city.update(0, { x: camera.position.x, y: camera.position.y, z: camera.position.z, water: level, night: 1 }); city.bodies[0]?.set(0.1, z - 0.1, 0.34, 1.8); air.uEmber.value.set(-0.9, 4.6, z + 3.2, 5.5); if (beat(2.3)) { city.ripple(0.1, z - 0.3, 1.4); fx.throwOut("drop", { x: 0.1, y: level + 0.1, z: z - 0.3 }, 14, { speed: 1.6, up: 2.0, size: 0.022, life: 0.6, color: "#a9c4bd", spread: 0.3 }); }
      return tall() ? { from: [-1.25, mix(3.7, 5.0, k), mix(4.0, 6.4, k)], look: [0.55, mix(1.0, 2.9, k), mix(-0.4, 2.4, k)], lens: 50 } : { from: [mix(-2.0, -1.8, k), mix(3.2, 4.75, k), mix(3.7, 6.2, k)], look: [mix(0.25, 0.20, k), mix(1.55, 3.10, k), mix(-0.6, 2.2, k)], lens: 52 }; } },
    grip: { night: 1, open: true, level: 2.1, calmFace: true, set(g) { const m = (g.userData.m = new THREE.Group()); g.add(m); const his = (g.userData.arm = new THREE.Group()); m.add(his); for (const [name, who] of [["Hold", "hers"], ["Held", "his"], ["Slip", "hersOut"], ["Lost", "hisOut"]]) { const h = grip.getObjectByName(name).clone(); if (who.startsWith("his")) h.traverse((n) => { if (n.isMesh && n.material.name === "sleeve") { const u = n.material.uniforms; n.material = n.material.clone(); n.material.uniforms = { ...u, uColor: { value: u.uColor.value.clone().set(1.75, 1.5, 1.05) } }; } }); /* his coat is not hers */ (who.startsWith("his") ? his : m).add(h); g.userData[who] = h; } const w = (g.userData.wave = kit.water.mouth(16, 12, 0.32)); w.position.set(0, 1.4, -7.2); w.children[0].position.y = -1.4; w.children[0].scale.z = 0.35; g.add(w); g.userData.foam = collar(g, 0.52); }, draw(g, t, k) {
      const u = g.userData, slip = 3.7, open = t >= slip - 0.34, gone = Math.max(0, t - slip), pull = 0.010 * Math.sin(t * 9.1) * (t < slip ? 1 : 0) * (calm() ? 0 : 1), slide = 0.030 * ease(t, 1.6, slip - 0.34), y = 2.92, level = 2.52 + 0.24 * ease(t, 0, slip); u.m.position.set(0.06, y, 1.0); u.m.rotation.set(0, 1.3, 0.3, "ZYX"); u.m.rotation.z += pull;
      // His arm lies across her palm, and his fingers on the inside of hers. It slides through her hand before the hand gives.
      u.hers.visible = u.his.visible = !open; u.hersOut.visible = open; u.hisOut.visible = open && gone < 1.2; const fall = ease(gone, 0.02, 1.15), way = slide + (open ? 0.03 : 0) + 0.75 * fall; u.arm.quaternion.copy(CLASP); u.arm.position.set(-0.012 + 0.03 * ease(gone, 0, 0.3), 0.150 - way * 0.707, 0.106 - way * 0.707);
      u.hersOut.position.set(0, 0.05 * ease(gone, 0, 0.5) - 0.05 * ease(gone, 0.5, 1.6), 0); u.hersOut.rotation.z = 0.10 * ease(gone, 0, 0.3); u.m.updateMatrixWorld(true); u.arm.localToWorld(spot.set(0, 0, 0)); u.arm.localToWorld(aim.set(0, 1, 0)); const s = (level - spot.y) / (aim.y - spot.y), wx = spot.x + (aim.x - spot.x) * s, wz = spot.z + (aim.z - spot.z) * s; u.foam.position.set(wx, level + 0.006, wz); u.foam.visible = gone < 0.5; u.foam.scale.setScalar(1 + gone * 0.9); if (t < slip && beat(1.6)) city.ripple(wx, wz, 0.5); // where his arm comes out of the water
      city.update(0, { x: camera.position.x, y: camera.position.y, z: camera.position.z, water: level, night: 1 }); if (gone > 0.12 && !u.splash) { u.splash = true; const o = { x: wx, y: level + 0.02, z: wz }; fx.throwOut("drop", o, 50, { speed: 0.9, up: 1.2, size: 0.0045, life: 0.8, color: "#cfe3dc", spread: 0.10 }); city.ripple(wx, wz, 2.2); } if (!gone) u.splash = false; dark(); air.uEmber.value.set(1.4, 3.6, 2.2, 2.4);
      const near = tall() ? 1.30 : 0.98; return { from: [0.12, y + mix(0.10, 0.14, k), 1.0 + near - 0.06 * k], look: [0.06, y - mix(0.02, 0.07, ease(gone, 0.2, 1.4)), 1.0], lens: tall() ? 40 : 34 }; } },
    gone: { night: 1, open: true, sky: { x: 0, z: 0 }, level: 2.3, sea: 2.95, crest: 0.25, set(g) { g.userData.a = person(g, "iria", [0, 0, 0], Math.PI); }, draw(g, t, k) {
      const { a } = g.userData; a.fig.group.position.set(0.35, 3.0, 5.0); a.fig.group.rotation.y = Math.PI + 0.55; const low = ease(t, 2.6, 4.4); hold(a, { Chest: [0.72 + 0.10 * low, 0.18, 0], Head: [0.05 + 0.24 * low, 0, 0], ThighL: [-1.75, 0, 0.12], ShinL: [1.70, 0, 0], ThighR: [-0.62, 0, -0.16], ShinR: [1.62, 0, 0], ArmR: [-1.15 + 0.30 * low, 0, 0.05], ForeR: [-0.10, 0, 0], ArmL: [-0.55, 0, 0.35], ForeL: [-0.9, 0, 0], drop: 0.42 });
      dark(); sea.position.y = 2.95 + wave(0.03) * Math.sin(t * 1.1); air.uEmber.value.set(2.6, 6.0, 7.2, 4.2); return tall() ? { from: [mix(0.8, 1.1, k), mix(4.1, 5.2, k), mix(2.3, -2.2, k)], look: [0.4, mix(3.75, 4.6, k), 5.4], lens: 52 } : { from: [mix(1.15, 1.5, k), mix(3.75, 4.6, k), mix(2.6, -1.4, k)], look: [mix(0.55, 0.3, k), mix(3.7, 4.1, k), 5.4], lens: 38 }; } },
    oda: { night: 1, level: 0.12, set(g) { top(g); }, draw(g, t, k) { scene2(g, t, 0); return tall() ? { from: [mix(0.10, 0.25, k), 6.75, mix(6.1, 6.35, k)], look: [mix(0.58, 0.62, k), 6.35, 8.4], lens: 48 } : { from: [mix(-0.30, -0.02, k), 6.70, mix(6.35, 6.65, k)], look: [mix(0.42, 0.52, k), mix(6.40, 6.44, k), 8.4], lens: 34 }; } },
    hook: { night: 1, level: 0.12, set(g) { top(g); }, draw(g, t, k) { scene2(g, t, 1); return tall() ? { from: [mix(1.05, 0.95, k), 6.7, mix(3.75, 3.85, k)], look: [mix(-1.02, -0.92, k), mix(6.25, 5.95, k), 6.45], lens: 52 } : { from: [mix(1.55, 1.40, k), 6.7, mix(3.75, 3.85, k)], look: [mix(-0.50, -0.46, k), mix(6.50, 6.25, k), 6.6], lens: 35 }; } },
    down: { night: 1, level: null, last: true, set(g) { g.userData.a = carried(g, person(g, "iria", [0, 0, 2], Math.PI), "ForeL", 0); const w = (g.userData.wave = kit.water.mouth(15, 11, 0.32)); w.position.set(0, 0, -3.6); g.add(w); }, draw(g, t, k, dt, night) {
      api.wide(); night(dt); const eye = [...camera.position.toArray()]; q1.copy(camera.quaternion); const lens = camera.fov, p = g.userData.a, w = g.userData.wave; at(p, 0, 2, Math.PI); hold(p, { Head: [0.10, 0.12 * (1 - ease(t, 1.0, 2.5)), 0], Chest: [0.03, 0, 0], ArmL: [0.05, 0, 0.10], ForeL: [-0.10, 0, 0], ArmR: [0.02, 0, -0.06] }); swing(p, t, 0.4); burn(p, 0);
      w.drop.value = ease(t, 0.5, 4.2) ** 2; w.visible = w.drop.value < 0.995; if (w.visible && t > 0.6 && t < 4 && Math.floor(t * 8) !== Math.floor((t - dt) * 8)) fx.throwOut("drop", { x: Math.sin(t * 31) * 3.4, y: mix(8, 0.6, w.drop.value), z: -3.2 }, 10, { speed: 1.4, up: 1.4, size: 0.03, life: 0.9, color: "#a9c4bd", spread: 0.8 });
      // From behind her, over her shoulder and into her eyes: the last second and a half already belong to the game.
      const go = calm() ? (t < 3.3 ? 0 : 1) : ease(t, 1.7, 5.1), from = tall() ? [0.35, eye[1] + 0.75, 5.6] : [0.95, eye[1] + 0.42, 4.7], look = [-0.05, eye[1] - (tall() ? 1.9 : innerHeight < 500 ? 1.5 : 0.7), -8]; const way = mix3(from, eye, go); way[0] += Math.sin(go * Math.PI) * 0.18; const inside = go > 0.86; p.fig.group.visible = p.lamp.o.visible = !inside; if (go > 0.97 && !hands.group.visible) hands.settle(false, true); hands.group.visible = go > 0.97;
      if (go >= 1) return { keep: true }; camera.position.set(...way); camera.lookAt(...look); q0.copy(camera.quaternion).slerp(q1, ease(go, 0.35, 1)); return { from: way, turn: q0, lens: mix(lens - (tall() ? 8 : 5), lens, go) }; } },
  };
  /** The top of the steps, tonight: the two of them and a lantern on its hook. */
  function top(g) { g.userData.oda = person(g, "oda", [0, 0, 0], 0); g.userData.a = person(g, "iria", [0, 0, 0], 0); g.add(stand([{ piece: "lamppost", at: [-1.95, 5.05, 5.9], turn: Math.PI, scale: 0.72 }])); g.userData.light = hang(g, [2.55, 6.95, 9.0]); g.userData.off = stand([{ piece: "lantern", at: [0, 0, 0], lit: 0, scale: 1.0 }]); g.add(g.userData.off); }
  function scene2(g, t, part) {
    const { oda, a, off, light: l } = g.userData, y = 5.1; oda.fig.group.position.set(part ? 0.12 : 0.72, y, part ? 8.6 : 8.5); oda.fig.group.rotation.y = part ? Math.PI - 0.10 : Math.PI + mix(-1.75, 0.25, ease(t, 0.3, 1.9)); a.fig.group.position.set(part ? -0.92 : -0.95, y, part ? 6.24 : 7.35); l.rotation.z = Math.sin(air.uTime.value * 1.2) * wave(0.06); air.uEmber.value.set(...(part ? [0.75, 7.0, 6.2] : [2.1, 6.7, 7.8]), 5.5); dark(); lamp(0, 2.4, 6.6, 8.8, 4.2);
    const take = part ? ease(t, 1.3, 2.0) : 0, low = part ? ease(t, 2.3, 3.4) : 0, turn = part ? ease(t, 2.9, 3.9) : 0; a.fig.group.rotation.y = part ? mix(Math.PI + 0.55, Math.PI + 0.10, turn) : Math.PI * 0.5 + 0.35; hold(oda, { Head: [part ? 0.02 : 0.04 + 0.16 * ease(t, 2.6, 3.3) - 0.14 * ease(t, 4.2, 4.9), part ? mix(-0.15, 0.35, ease(t, 2.6, 3.4)) : mix(0.75, 0.45, ease(t, 0.9, 2.2)), 0] });
    hold(a, part ? { Head: [0.10 * low - 0.16 * take * (1 - low), mix(0.30, 0.72, turn), 0], ArmL: [mix(-0.05, -1.95, take) + 1.80 * low, 0, 0.18 * take], ForeL: [mix(-0.10, -0.35, take) + 0.20 * low, 0, 0], Chest: [0, 0.10 * take, 0] } : { Head: [0.10, -0.30, 0], ArmL: [0.05, 0, 0.04], ArmR: [-0.10, 0, 0], ForeR: [-0.35, 0, 0] });
    if (part && take > 0) reach(a, "L", v4.copy(HOOK).setY(HOOK.y - 0.10), take * (1 - low)); if (take >= 1) { a.fig.group.updateMatrixWorld(true); a.fig.bones.ForeL.localToWorld(spot.set(0, -0.375, 0.03)); const off2 = ease(t, 2.0, 2.3); if (off2 < 1) spot.lerp(HOOK, 1 - off2); /* it comes off the hook, it does not jump to her hand */ } else spot.set(HOOK.x, HOOK.y, HOOK.z); off.position.copy(spot); off.rotation.z = Math.sin(t * 5) * 0.12 * take * (1 - low * 0.6);
  }

  function enter(id) {
    const s = SHOTS[id]; if (!made.has(id)) { const g = empty(); s.set(g); group.add(g); made.set(id, g); } for (const [k, g] of made) g.visible = k === id; group.visible = true; on = id;
    places.show(null); sky.setHour("night"); sky.stage(s.sky ?? null); heavens.uVesper.value = 1; heavens.uDark.value.set(0, 0, 1); city.group.visible = s.streets !== false; kit.sight.all = kit.sight.calm = !!s.open; kit.sight.open = false; hands.group.visible = false; sea.visible = s.sea != null; if (sea.visible) { sea.position.y = s.sea; sea.material.uniforms.uCrest.value = s.crest ?? 0.35; } if (!s.last && s.night) city.sea(s.night); air.uMistRange.value.set(...(id === "vesper" ? [40, 260] : id === "relit" ? [30, 200] : id === "ebb" ? [44, 250] : [8, 88])); s.start?.(made.get(id));
  }
  const api = {
    ids: Object.keys(SHOTS), wide() {},
    /** Everything the first showing needs, made beforehand so that no cut waits. */
    ready() { for (const id of Object.keys(SHOTS)) if (!made.has(id)) { const g = empty(); SHOTS[id].set(g); g.visible = false; group.add(g); made.set(id, g); } },
    play(shot, dt, night) {
      const s = SHOTS[shot.id], t = shot.t; if (on !== shot.id) enter(shot.id); const g = made.get(shot.id); air.uEmber.value.w = 0; if (!s.last) { dark(); for (const b of city.bodies ?? []) b.set(0, 0, 0, 0); air.uTime.value += dt; }
      if (!s.last && s.streets !== false) city.update(dt, { x: camera.position.x, y: camera.position.y, z: camera.position.z, water: s.level ?? 0.1, night: s.night ?? 1, stroke: 1 });
      const k = calm() ? 0.5 : ease(t, -0.35 * shot.long, 1.15 * shot.long), c = s.draw(g, t, k, dt, night); if (!c.keep) { camera.position.set(...c.from); if (c.turn) camera.quaternion.copy(c.turn); else { camera.up.set(0, 1, 0); camera.lookAt(aim.set(...c.look)); } }
      if (c.lens && Math.abs(camera.fov - c.lens) > 0.01) { camera.fov = c.lens; camera.updateProjectionMatrix(); } else if (!c.lens) api.wide(); camera.updateMatrixWorld(); if (!s.last) { sky.update(dt, { x: camera.position.x, y: camera.position.y, z: camera.position.z, stroke: 1 }); fx.update(dt); }
    },
    /** The streets as the game wants them. */
    end() { if (!on) return; on = null; group.visible = false; sky.stage(null); heavens.uVesper.value = 1; heavens.uDark.value.set(0, 0, 1); kit.sight.all = kit.sight.calm = false; city.home("cradle", "lit", true, 1); },
    get on() { return on; },
  };
  return api;
}
