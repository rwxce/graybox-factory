// The places of the story that are not a night: the title, the steps, the wall at dawn, the bell tower, her house, the living city, both cities in one.
//   createPlaces({ quality, people, sky }) -> { group, show(name | null), at(name, about, time), update(dt, about, time) }, a promise
// It borrows the pieces, materials and water of city.js (kit), the horizon of sky.js (stage) and whoever people.js can make. Without people the places are empty, not broken.
// Units: metres; every place with the streets hidden has its own origin, and the tower stands at TOP, as in the sim.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { calm } from "../settings.js";
import file from "../assets/models/places.glb?url";
import { kit, read, toGeometry } from "./city.js";
import { random } from "./city/plan.js";
import { AIR, LAMPS, air, hex3 } from "./ink.js";
import { LAY, SEA, SKYNAMES, VEIL, heavens } from "./sky.js";
import { STROKES } from "./water.js";

const TOP = 300; // fixed: the floor of the tower, as view.js has it
const DISTRICTS = ["forge", "infirmary", "ropewalk", "archive", "harbour"]; // the order of the cards on the day screen, so it is the order in the picture
const MOTES = 700; // fixed: flakes of light or drops of sea in the air
const tall = () => innerHeight > innerWidth; // an upright phone sees half as wide

const FLAT = "out vec3 vWorld, vNormalV; out vec2 vUv2; out float vDepth; void main() { vUv2 = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vNormalV = normalMatrix * normal; vec4 mv = viewMatrix * w; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }";
const paint = (fragment, uniforms = {}, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FLAT, fragmentShader: `${AIR}\nin vec3 vWorld, vNormalV; in vec2 vUv2; in float vDepth; ${SKYNAMES}\n${fragment}`, uniforms: { ...air, ...heavens, ...uniforms }, ...o });

/** Open water with something behind it. uFar4: x, y, z of a wall of sea it mirrors (z = 0: none) and how bright the low sky lies on it. */
const water = (mirror, shine, glint = "#eaf6ee") => paint(/* glsl */ `uniform vec4 uMirror; uniform vec3 uGlint; ${STROKES}\n${SEA}
void main() {
  vec3 eye = cameraPosition - vWorld; float far = length(eye.xz), q = max(0.05, eye.y) / max(0.2, far), rows = 105.0 * pow(q, 0.68), turn = atan(eye.x, eye.z), t = uTime;
  float wave = soft(vec2(turn * 9.0, rows * 0.33 - t * 0.35)) - 0.5, chop = soft(vec2(turn * 26.0 + 7.0, rows * 0.7 + t * 0.6)) - 0.5, shove = soft(vec2(turn * 3.0, rows * 0.5 + t * 0.5)) - 0.5;
  vec3 V = normalize(eye), along = vec3(normalize(eye.xz + 1e-4), 0.0), N = normalize(vec3(along.x * (wave * 0.3 + chop * 0.14) + shove * 0.1, 1.0, along.y * (wave * 0.3 + chop * 0.14))), R = reflect(-V, N); R.y = abs(R.y) + 0.01;
  vec3 m = mix(mix(uLow, uFar, 0.3), uTop, smoothstep(0.0, 0.5, R.y));
  if (uMirror.z != 0.0 && R.z < -0.01) { float s = (uMirror.z - vWorld.z) / R.z, y = R.y * s; if (y < uMirror.y) m = standing(vWorld.x + R.x * s + 31.0, y, uMirror.y, 0.3, 0.0, 0.2) * 0.62; }
  float lens = 1.0 - pow(clamp(1.0 - V.y, 0.0, 1.0), 2.2); vec3 c = mix(m, uSeaDeep * 0.6, lens * uMirror.w);
  vec2 to = normalize(uMoonAt.xz); float off = dot(-eye.xz, vec2(-to.y, to.x)) / max(0.3, far), way = strokes(off, rows, 0.02 + 0.10 * pow(min(q, 0.9), 0.6), 3.0, 0.32) * step(0.0, dot(-eye.xz, to)); c = mix(c, uGlint, way * ${shine.toFixed(2)});
  if (uEmber.w > 0.0) { vec2 e2 = uEmber.xz - cameraPosition.xz; float d = length(e2); e2 /= max(d, 0.01); float run = dot(-eye.xz, e2), o2 = dot(-eye.xz, vec2(-e2.y, e2.x)) / max(0.3, far); c = mix(c, vec3(0.93, 0.50, 0.17), strokes(o2, rows, 0.03, 5.0, 0.28) * smoothstep(0.5, 2.0, run) * smoothstep(d + 16.0, d + 2.0, run) * 0.85); }
  float lap = strokes(fract(turn * 7.0) - 0.5, rows * 1.25 + floor(turn * 7.0) * 3.7, 0.26, 21.0, 0.84); c = mix(c, uMistLow, lap * 0.22);
  put(vec4(mist(c, vec3(vWorld.x, 0.0, vWorld.z), vDepth), way * 0.1), vec3(0.0, 0.0, 1.0), vDepth, 910.0);
}`, { uMirror: { value: new THREE.Vector4(...mirror) }, uGlint: { value: hex3(glint) } });

/** The wet floor of the bell tower, one sheet over the stones: water in the joints and the hollows that mirrors the moon, the hanging windows, the wall of sea, the bell and Nil, and the shadows that hold them to the ground. uBellAt, uNilAt: x, z, and 1 when there. */
const wet = (nilAt, bellAt) => paint(/* glsl */ `uniform vec3 uNilAt, uBellAt; ${STROKES}\n${LAY}
void main() {
  vec3 eye = cameraPosition - vWorld; vec2 p = vWorld.xz; float far = length(eye.xz), t = uTime, q = max(0.05, eye.y) / max(0.2, far), rows = 105.0 * pow(q, 0.68), px = 0.004 + far * 0.0022;
  // Where the water lies: hollows worn in the stones, and the joints that run from one to the next.
  float row = abs(fract((p.y + 7.4) / 1.48 + 0.5) - 0.5) * 1.48, hollow = 0.62 * soft(p * vec2(0.42, 0.62) + 3.7) + 0.28 * soft(p * vec2(1.1, 1.5) + 9.1) + 0.10 * soft(p * 4.3), deep2 = hollow - 0.475 + 0.10 * smoothstep(0.30, 0.0, row), w = fwidth(deep2) + 0.004;
  float pool = smoothstep(-w, w, deep2), rim = pool * (1.0 - smoothstep(w, w * 3.0, deep2)), damp = smoothstep(-0.14, -0.13 + w, deep2);
  vec2 along = normalize(eye.xz + 1e-4), across = vec2(-along.y, along.x); float wave = soft(vec2(dot(p, across) * 1.7, rows * 0.35 - t * 0.3)) - 0.5, chop = soft(vec2(dot(p, across) * 5.0, rows * 0.9 + t * 0.5)) - 0.5;
  vec3 V = normalize(eye), N = normalize(vec3(along * (wave * 0.035 + chop * 0.02) + across * (wave * 0.05 + chop * 0.03), 0.0).xzy + vec3(0.0, 1.0, 0.0)), R = reflect(-V, N); R.y = abs(R.y) + 0.004; R = normalize(R);
  // The sky, the sea, and the city that hangs over them. A painter's mirror: high things are drawn nearer the horizon than they would lie, or the hands would hide the windows and the bell.
  vec3 T = vec3(R.x, R.y * 2.3, R.z);
  vec3 m = mix(mix(uLow, uFar, 0.35), uTop * 1.15, smoothstep(0.05, 0.55, R.y));
  if (R.z < -0.02) {
    float s = (-45.0 - vWorld.z) / R.z, x = vWorld.x + R.x * s, y = T.y * s; float ridge = 21.0 + 0.011 * (x - 13.0) * (x - 13.0) + 3.4 * abs(fract(x * 0.21) - 0.5);
    float sea = smoothstep(12.0, 13.0, x) * step(y, 19.0); m = mix(m, mix(uSeaMid, uSeaLit, 0.3 * soft(vec2(x * 1.2, 2.0))) * 0.75, sea);
    float hang = smoothstep(-0.4, 0.4, y - ridge) * smoothstep(-15.0, -13.0, x) * smoothstep(62.0, 50.0, y);
    m = mix(m, mix(uSeaDeep * 0.62, uShade * 0.42, 0.5), hang * 0.92);
  }
  // The bell: a dark skirt with a line of moon down its side.
  { vec2 d = uBellAt.xy - p, h = normalize(R.xz); float k = dot(d, h), y = k * T.y / max(0.02, length(R.xz)), side = dot(d, vec2(-h.y, h.x)), wide = mix(1.42, 0.62, smoothstep(3.3, 6.4, y)); if (k > 0.0) m = mix(m, mix(vec3(0.075, 0.115, 0.105), vec3(0.34, 0.42, 0.34), smoothstep(0.55, 0.75, side / wide)), smoothstep(wide + 0.06, wide - 0.06, abs(side)) * smoothstep(3.2, 3.35, y) * smoothstep(6.95, 6.8, y)); }
  // The moon: its own path of strokes, as on the sea.
  vec2 to = normalize(uMoonAt.xz); float path = strokes(dot(-eye.xz, vec2(-to.y, to.x)) / max(0.3, far), rows, 0.020 + 0.085 * pow(min(q, 0.9), 0.75), 3.0, 0.26) * step(0.0, dot(-eye.xz, to)) * uMoonOut;
  // The windows that hang over the sea: a few broken warm strokes, each on the line to its light.
  float lights = 0.0; for (int i = 0; i < 4; i++) { vec2 l = vec2(-7.0 + 8.5 * float(i), -45.0) - cameraPosition.xz; float far2 = length(l), high = 27.0 + 3.0 * dice(float(i) + 4.0), at = 2.3 * far2 * eye.y / high; l /= far2; float run = dot(-eye.xz, l); if (run > 0.0) lights = max(lights, strokes(dot(-eye.xz, vec2(-l.y, l.x)) / max(0.3, far), rows, 0.017, 23.0 + float(i) * 5.0, 0.34) * smoothstep(at * 0.50, at * 0.75, run) * smoothstep(at * 1.45, at * 1.15, run)); }
  // Nil, hanging from his feet: coat, scarf, face.
  float own = 0.0; if (uNilAt.z > 0.0) { vec2 d = uNilAt.xy - p, h = normalize(R.xz); float k = dot(d, h), y = k * R.y / max(0.02, length(R.xz)), side = abs(dot(d, vec2(-h.y, h.x))) + wave * 0.10; own = k > 0.0 ? smoothstep(0.03, -0.03, side - mix(0.44, 0.14, smoothstep(1.40, 1.56, y))) * smoothstep(1.98, 1.92, y) : 0.0; m = mix(m, mix(mix(vec3(0.050, 0.060, 0.075), vec3(0.42, 0.42, 0.36), step(0.62, soft(vec2(side * 14.0, y * 5.0))) * step(y, 1.4) * 0.55), vec3(0.56, 0.07, 0.10), step(abs(y - 1.32), 0.14) * step(side, 0.17)), own); }
  float lens = 1.0 - pow(clamp(1.0 - V.y, 0.0, 1.0), 2.4); vec3 c = mix(m, uSeaDeep * 0.30, lens * 0.45); c = mix(c, uMoonColor * vec3(0.66, 0.90, 0.92), path * 0.86 * (1.0 - own));
  c = mix(c, vec3(0.90, 0.54, 0.22), lights * 0.82 * (1.0 - own)); c = mix(c, uMistLow, rim * 0.30);
  // Shadows. The moon stands behind him, so his falls towards you; the bell has the dark straight under it.
  float dark = 0.0; if (uNilAt.z > 0.0) { vec2 d = p - uNilAt.xy; float k = dot(d, -to), s = abs(dot(d, vec2(-to.y, to.x))) + (soft(p * 5.0) - 0.5) * 0.07, e = 0.012 + px; dark = max(0.62 * smoothstep(e, -e, s - mix(0.46, 0.20, smoothstep(1.5, 3.4, k))) * smoothstep(-0.2, -0.05, k) * smoothstep(4.2, 4.0, k), 0.86 * smoothstep(0.62 + e, 0.62 - e, length(d * vec2(1.0, 1.35)) + (soft(p * 4.0) - 0.5) * 0.10)); dark = max(dark, 0.55 * smoothstep(1.25 + e, 1.25 - e, length(d) + (soft(p * 2.6) - 0.5) * 0.22)); }
  { vec2 d = p - vec2(uBellAt.x, max(uBellAt.y, -5.9)); float r = length(d * vec2(1.0, 1.5)) + (soft(p * 3.0) - 0.5) * 0.14; dark = max(dark, 0.48 * smoothstep(1.95 + px, 1.95 - px, r) + 0.24 * smoothstep(1.35 + px, 1.35 - px, r)); }
  // Out of the water the stone is only damp: darker, with the moon broken on its worn edges.
  float sheen = path * smoothstep(0.35, 0.65, soft(p * vec2(6.0, 9.0))) * (1.0 - dark), stoneA = max(dark, damp * 0.30); vec3 stone = mix(uInk, uMoonColor * vec3(0.52, 0.72, 0.74), sheen * 0.8); stoneA = max(stoneA, sheen * 0.42);
  c *= 1.0 - 0.35 * dark * (1.0 - own); lay(mix(stone, c, pool), mix(stoneA, 0.94, pool));
}`, { uNilAt: { value: nilAt }, uBellAt: { value: bellAt } }, { ...VEIL, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });

/** The walk on the great wall after the night: the long shadow of the parapet and of all that stands there, pools that mirror the pale sky, moss in the joints. uOrigin: where the walk is; uMarks: x, z, half as wide, how high (0: nobody); uCalm: half the width in the middle that stays dry for the cards. */
const SHADES = 8; // fixed: the size of an array in the shader
const morning = (origin, marks, calmly, map) => paint(/* glsl */ `uniform vec3 uOrigin; uniform vec4 uMarks[${SHADES}]; uniform float uCalm; uniform sampler2D uMap; ${STROKES}\n${LAY}
void main() {
  vec3 eye = cameraPosition - vWorld; vec2 p = vWorld.xz - uOrigin.xz; float far = length(eye.xz), t = uTime, q = max(0.05, eye.y) / max(0.2, far), rows = 105.0 * pow(q, 0.68), wall = p.y + 4.12, px = 0.004 + far * 0.002;
  vec2 away = -normalize(uMoonAt.xz), side = vec2(-away.y, away.x); float rough = soft(p * 3.1) - 0.5;
  // Shadows: hard at the foot, softer the farther they fall.
  float dark = smoothstep(0.22, -0.22, wall / away.y - 1.45 + rough * 0.25);
  for (int i = 0; i < ${SHADES}; i++) { vec4 k = uMarks[i]; if (k.w <= 0.0) continue; vec2 d = p - k.xy; float run = dot(d, away), long2 = 1.6 + k.w * 1.7, e = 0.015 + px + max(0.0, run) * 0.035; dark = max(dark, smoothstep(e, -e, abs(dot(d, side)) + rough * 0.05 - k.z * (1.0 - 0.25 * smoothstep(0.0, long2, run))) * smoothstep(-0.10, 0.0, run) * smoothstep(long2, long2 * 0.72, run)); dark = max(dark, 0.0); }
  // Water left in the hollows, at the sides and along the parapet.
  float open2 = smoothstep(uCalm * 1.35, uCalm * 0.55, abs(p.x + 0.3)) * smoothstep(0.7, 1.5, wall), hollow = 0.62 * soft(p * vec2(0.55, 0.95) + 5.3) + 0.28 * soft(p * vec2(1.4, 2.2) + 2.1) + 0.10 * soft(p * 5.3), h = hollow - 0.50 + 0.10 * smoothstep(1.1, 0.1, wall) - 0.45 * open2, w = fwidth(h) + 0.004, pool = smoothstep(-w, w, h), rim = pool * (1.0 - smoothstep(w, w * 3.0, h)), damp = smoothstep(-0.10 - w, -0.10 + w, h);
  vec2 along = normalize(eye.xz + 1e-4), across = vec2(-along.y, along.x); float wave = soft(vec2(dot(p, across) * 1.7, rows * 0.35 - t * 0.2)) - 0.5; vec3 V = normalize(eye), N = normalize(vec3(along.x * wave * 0.03 + across.x * wave * 0.05, 1.0, along.y * wave * 0.03 + across.y * wave * 0.05)), R = reflect(-V, N); R.y = abs(R.y) + 0.004; vec2 go = normalize(R.xz); float climb = R.y / max(0.02, length(R.xz));
  vec3 c = mix(uLow, uTop, smoothstep(0.10, 0.75, R.y)); float over = wall / max(0.05, -go.y) * climb; c = mix(c, uShade * 0.62, smoothstep(0.80, 0.76, over) * step(go.y, -0.05));
  for (int i = 0; i < ${SHADES}; i++) { vec4 k = uMarks[i]; if (k.w <= 0.0) continue; vec2 d = k.xy - p; float run = dot(d, go); if (run > 0.0) c = mix(c, uShade * 0.45, smoothstep(0.02, -0.02, abs(dot(d, vec2(-go.y, go.x))) + wave * 0.08 - k.z * 0.8) * smoothstep(k.w + 0.04, k.w - 0.04, run * climb) * 0.85); }
  vec2 to = -away; float glint = strokes(dot(-eye.xz, vec2(-to.y, to.x)) / max(0.3, far), rows, 0.05, 3.0, 0.36) * step(0.0, dot(-eye.xz, to)); c = mix(c, vec3(1.0, 0.95, 0.83), glint * 0.75); c = mix(c, vec3(0.97, 0.95, 0.87), rim * 0.45);
  // Moss: in the joints of the painted stone and along the foot of the parapet.
  vec3 slab = texture(uMap, vWorld.xz / 3.2).rgb; float joint = smoothstep(0.34, 0.20, dot(slab, vec3(0.333))), grow = smoothstep(0.42, 0.62, soft(p * vec2(0.9, 1.3) + 11.0) + 0.25 * smoothstep(1.4, 0.0, wall) - 0.30 * open2), tuft = smoothstep(0.02, -0.02, wall - 0.05 - 0.20 * soft(vec2(p.x * 3.3, 7.0)) * soft(vec2(p.x * 0.8, 2.0)) - 0.10 * soft(p * 14.0)), moss = max(joint * grow, tuft);
  vec3 green = mix(vec3(0.27, 0.36, 0.20), vec3(0.44, 0.53, 0.28), step(0.52, soft(p * 11.0))) * mix(1.0, 0.72, dark);
  vec3 stone = mix(vec3(1.0, 0.93, 0.78), uShade * vec3(0.42, 0.50, 0.56), dark); float a = mix(0.20, 0.56, dark); stone = mix(stone, uShade * 0.35, damp * 0.6 * (1.0 - dark)); a = max(a, damp * 0.34);
  stone = mix(stone, green, moss); a = max(a, moss * 0.86); c *= 1.0 - 0.18 * dark; lay(mist(mix(stone, c, pool * (1.0 - moss)), vec3(vWorld.x, 9.0, vWorld.z), vDepth), mix(a, 0.93, pool * (1.0 - moss)));
}`, { uOrigin: { value: origin }, uMarks: { value: marks }, uCalm: calmly, uMap: map }, { ...VEIL, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });

/** Smoke of every chimney in one mesh: plume = { x, y, z, d }, d the district it belongs to. uLit[d] 0 to 1. */
function smoke(plumes, lit) {
  const pos = [], uv = [], own = [], index = [];
  plumes.forEach((p, i) => { for (let j = 0; j <= 7; j++) for (const s of [-1, 1]) { pos.push(p.x, p.y, p.z); uv.push(s, j / 7); own.push(p.d, i * 7.3, p.r ?? 1); } for (let j = 0; j < 7; j++) { const k = i * 16 + j * 2; index.push(k, k + 1, k + 3, k, k + 3, k + 2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("own", new THREE.Float32BufferAttribute(own, 3)); g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...VEIL, uniforms: { ...air, ...heavens, uLit: lit },
    vertexShader: "in vec3 own; out vec3 vWorld, vOwn; out vec2 vAt; uniform float uTime; void main() { vAt = uv; vOwn = own; float v = uv.y; vec3 p = position + vec3(v * v * 7.0 + sin(uTime * 0.35 + own.y + v * 3.0) * v * 1.1, v * 13.0, -v * 2.0) * own.z; vec4 mv = viewMatrix * vec4(p, 1.0); mv.x += uv.x * (0.7 + 2.6 * v) * own.z; vWorld = p; gl_Position = projectionMatrix * mv; }",
    fragmentShader: `${AIR}\nin vec3 vWorld, vOwn; in vec2 vAt; uniform float uLit[5]; ${SKYNAMES}\n${STROKES}${LAY}
void main() { float on = uLit[int(vOwn.x + 0.5)], v = vAt.y, n = 0.6 * soft(vec2(vAt.x * 1.3 + vOwn.y, v * 5.0 - uTime * 0.45)) + 0.4 * soft(vec2(vAt.x * 3.2 + vOwn.y * 2.0, v * 12.0 - uTime * 0.9)), a = 0.62 - v * 0.55 - abs(vAt.x) * abs(vAt.x) * 0.75 + (n - 0.5) * 1.0, w = fwidth(a) + 0.03;
  vec3 c = mix(uFar * 0.62, uFoam, 0.18 + 0.5 * smoothstep(0.45, 0.55, n + vAt.x * 0.25)); lay(mist(c, vWorld, distance(vWorld, cameraPosition) * 0.6), smoothstep(-w, w, a) * 0.72 * on * smoothstep(1.0, 0.75, v)); }` }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}

/** Light that falls like snow, or the sea that falls as rain, in a box round a point. */
function falling({ box: [w, h, d], at, colors, size, speed, long = 1, glow = 1, count = MOTES }) {
  const r = random(97), pos = [], seed = [], uv = [], index = [];
  for (let i = 0; i < count; i++) { const p = [r() * w, r() * h, r() * d], s = [r(), r()]; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...p); seed.push(...s); uv.push(a, b); } const k = i * 4; index.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("seed", new THREE.Float32BufferAttribute(seed, 2)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...VEIL, blendSrcAlpha: THREE.OneFactor, uniforms: { ...air, uBox: { value: new THREE.Vector4(w, h, d, speed) }, uAt: { value: new THREE.Vector3(...at) }, uA: { value: hex3(colors[0]) }, uB: { value: hex3(colors[1]) } },
    vertexShader: `in vec2 seed; out vec2 vAt, vSeed; out float vFar; uniform vec4 uBox; uniform vec3 uAt; uniform float uTime; void main() { vAt = uv; vSeed = seed; vec3 p = position; p.y = mod(p.y - uTime * uBox.w * (0.6 + 0.8 * seed.x), uBox.y); p.xz += vec2(sin(uTime * 0.5 + seed.y * 40.0), cos(uTime * 0.4 + seed.x * 40.0)) * ${long > 1 ? "0.05" : "0.45"}; vec4 mv = viewMatrix * vec4(p + uAt, 1.0); vFar = -mv.z; float s = ${size.toFixed(4)} * (0.5 + seed.y); mv.xy += uv * vec2(s, s * ${long.toFixed(1)}); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${AIR}\nin vec2 vAt, vSeed; in float vFar; uniform vec3 uA, uB; ${LAY} void main() { float r = length(vAt), a = smoothstep(1.0, 0.55, r) * smoothstep(0.8, 2.5, vFar) * smoothstep(60.0, 25.0, vFar); lay(mix(uA, uB, vSeed.y), a * ${long > 1 ? "0.5" : "0.95"}); outColor.a *= ${glow.toFixed(1)}; }` }));
  m.frustumCulled = false; m.renderOrder = 7; return m;
}

export async function createPlaces({ quality = 2, people = null, sky = null } = {}) {
  const group = new THREE.Group(), made = new Map(), fine = quality > 1; group.name = "places";
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); const gltf = await loader.loadAsync(file), pieces = new Map(kit.pieces); gltf.scene.updateMatrixWorld(true);
  for (const node of gltf.scene.children) { const parts = {}; node.traverse((m) => { if (m.isMesh) (parts[m.material.name] ??= []).push({ data: read(m, m.material.name === "inside") }); }); pieces.set(node.name, parts); }
  const dummy = new THREE.Object3D(), color = new THREE.Color(), shapes = new Map();
  dummy.rotation.order = "YXZ";

  /** Pieces standing still, one batch for each material. item: { piece, at, turn, roll, scale, tint, lit, d }. */
  function stand(items) {
    const out = new THREE.Group(), jobs = {}, entries = [];
    for (const it of items) { const parts = pieces.get(it.piece); if (!parts) throw new Error(`no piece called ${it.piece}`); for (const m in parts) { const key = `${it.piece}|${m}`; if (!shapes.has(key)) shapes.set(key, toGeometry(parts[m])); (jobs[m] ??= []).push({ it, g: shapes.get(key) }); } }
    for (const [name, list] of Object.entries(jobs)) {
      const used = new Set(list.map((j) => j.g)); let v = 0, i = 0; for (const g of used) { v += g.attributes.position.count; i += g.index.count; }
      const batch = new THREE.BatchedMesh(list.length, v, i, kit.materials[name]), ids = new Map([...used].map((g) => [g, batch.addGeometry(g)])); batch.sortObjects = false; batch.frustumCulled = false; batch.name = name; out.add(batch);
      for (const { it, g } of list) {
        const id = batch.addInstance(ids.get(g)), s = it.scale ?? 1, [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s]; dummy.position.set(...it.at); dummy.rotation.set(it.pitch ?? 0, it.turn ?? 0, it.roll ?? 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); batch.setMatrixAt(id, dummy.matrix);
        const e = { batch, id, it, name }; entries.push(e); tone(e, it.lit ?? 0, 1);
      }
    }
    out.userData.entries = entries; return out;
  }
  function tone(e, lit, k, cold = 0) { if (e.name === "inside") color.setRGB(lit, 1, 0.5); else { const [r, g, b] = e.it.tint ?? [1, 1, 1]; color.setRGB(r * k * (1.05 - 0.48 * cold), g * k * (1 - 0.26 * cold), b * k * (0.98 + 0.24 * cold)); } e.batch.setColorAt(e.id, color); }
  /** A block of stone or earth between two corners, for terraces and walls. */
  function block(list, x0, x1, y0, y1, z0, z1, k = 1) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), n = g.attributes.position.count, c = new Uint8Array(n * 3).fill(Math.round(255 * k)); g.setAttribute("color", new THREE.BufferAttribute(c, 3, true)); g.attributes.uv.array.fill(1); list.push(g);
  }
  function blocks(list) {
    const pos = [], nor = [], uv = [], col = [], index = []; let v = 0; for (const g of list) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); col.push(...g.attributes.color.array); for (const i of g.index.array) index.push(i + v); v += g.attributes.position.count; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(col), 3, true)); g.setIndex(index); const m = new THREE.Mesh(g, kit.materials.stone); m.frustumCulled = false; return m;
  }
  const plane = (w, d, x, y, z, material) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), material); m.position.set(x, y, z); m.frustumCulled = false; return m; };
  /** Somebody who stands there. Nobody, if they cannot be made yet. */
  function person(place, kind, at, turn, pose = "Stand", o) { if (!people) return null; let f = null; try { f = people.spawn(kind, o); } catch { return null; } if (!f) return null; f.group.position.set(...at); f.group.rotation.y = turn; place.add(f.group); const p = { kind, fig: f, pose, off: place.userData.cast.length * 1.7 }; place.userData.cast.push(p); return p; }
  const stage = () => { const g = new THREE.Group(); g.userData.cast = []; return g; };
  const swing = (t, k = 1) => (Math.sin(t * 1.25) * 0.10 + Math.sin(t * 0.43 + 1) * 0.05) * k * (calm() ? 0.25 : 1);

  const build = {
    // The steps going down into the sea that stands at their foot.
title() {
      const g = stage(), items = [], solid = [], r = random(3), sea = kit.water.mouth(76, 19, 0.55); sea.position.set(-8, -1, -17); g.add(sea);
      g.add(plane(110, 60, -8, 0.35, 12, water([0, 18, -16, 0.55], 0.6)));
      // The flight comes down from the right, open on the side of the water.
      for (let i = -5; i < 22; i++) for (const s of [-1, 1]) items.push({ piece: "step", at: [3 + s * 1.5, 0.3 * i, 0.5 * i - 5], turn: Math.PI, tint: [0.98, 1.04, 1.04] });
      for (let i = -5; i < 22; i++) block(solid, 0.02, 6, -4, 0.3 * i - 0.1, 0.5 * i - 5, 0.5 * i - 4.5, 0.72); // solid under every step: the side is open to the eye
      for (let i = 0; i < 9; i++) block(solid, 6.05, 6.75, -4, 0.75 + i * 0.9, -4.6 + i * 1.5, -3.1 + i * 1.5, 0.85);
      block(solid, 0, 7, -4, 6.2, 5.8, 18, 0.75);
      for (const [p, z, y] of [["bayB", 8.6, 5.2], ["bayD", 4.6, 3.4], ["bayH", 0.9, 1.4], ["bayE", -2.8, -0.6], ["bayI", -6.4, -2.4], ["bayA", -9.8, -5]]) items.push({ piece: p, at: [7.4, y, z], turn: -Math.PI / 2 });
      block(solid, 6.7, 9, -4, 5.2, 6.8, 12, 0.7); block(solid, 6.7, 9, -4, 3.4, 2.8, 6.8, 0.7); block(solid, 6.7, 9, -4, 1.4, -0.9, 2.8, 0.7);
      for (const [x, y, z, p, k] of [[-0.02, 1.1, -0.7, "shellsB", 1.3], [-0.02, 2.0, 1.6, "shellsA", 1.3], [-0.02, 0.8, 2.6, "shellsA", 1.5], [-0.02, 1.3, 4.6, "shellsB", 1.4]]) items.push({ piece: p, at: [x, y, z], turn: -Math.PI / 2, scale: k });
      for (const [x, y, z, k] of [[-0.05, 2.7, 3.0, 0.8], [-0.05, 3.9, 5.2, 1], [-0.05, 5.9, 7.2, 1.2]]) items.push({ piece: "weedA", at: [x, y, z], turn: -Math.PI / 2, scale: k });
      items.push({ piece: "coral", at: [0.5, 0.35, -4.6], scale: 1.1 }, { piece: "lamppost", at: [0.42, 2.15, -1.35] }); g.add(stand(items), blocks(solid)); g.userData.lamp = lantern(g, [-0.53, 4.98, -1.35]); return g;
    },
    // The streets as they are. Only somebody beside you.
    steps() { const g = stage(); person(g, "oda", [1.2, 4.29, 7.0], Math.PI + 0.35); g.add(stand([{ piece: "lamppost", at: [2.8, 2.7, 4.3] }])); g.userData.lamp = lantern(g, [1.85, 5.53, 4.3]); return g; },
    // Vesper at dawn: five districts on their terraces over the sea, in the order of the cards.
    wall() {
      const g = stage(), items = [], solid = [], plumes = [], r = random(12), spots = [[-41, 6, -62, 0.42], [-23, 11, -78, 0.2], [0, 10.4, -62, 0], [24, 13, -79, -0.24], [38.5, 6.4, -62, -0.42]], names = DISTRICTS;
      g.add(plane(900, 700, 0, 1.2, -300, water([0, 0, 0, 0.35], 0.55, "#fff0cf")));
      // Terraces: long banks of stone, higher and farther.
      const shelf = (z) => 3 + Math.max(0, Math.round((-z - 34) / 9)) * 1.55;
      for (let z = -34; z > -112; z -= 9) { const y = shelf(z - 1), w = 62 - Math.max(0, -z - 80) * 0.7; block(solid, -w, z > -72 ? 33 : w * 0.8, -6, y, z - 9, z, 0.82 + r() * 0.14); }
      names.forEach((d, i) => {
        const [x, y, z, turn] = spots[i]; items.push({ piece: d, at: [x, y, z], turn, d: i, tint: [[0.92, 0.86, 0.82], [1.18, 1.16, 1.1], [1.02, 0.96, 0.86], [1.06, 1.06, 1.0], [0.96, 1.0, 1.02]][i] }); for (const s of d === "archive" ? ["archive_shut", "archive_shut2"] : [`${d}_shut`]) items.push({ piece: s, at: [x, y, z], turn, d: i, shut: true }); items.push({ piece: `${d}_closed`, at: [x, y, z], turn, d: i, closed: true });
        if (i < 4) block(solid, x - 14 - (i === 2 ? 7 : 0), x + 14 + (i === 2 ? 7 : 0), -6, y, z - 14, z + (i === 2 ? 5.5 : 5), 0.9);
        const c = Math.cos(turn), s = Math.sin(turn), out = (lx, ly, lz, k) => plumes.push({ x: x + lx * c + lz * s, y: y + ly, z: z - lx * s + lz * c, d: i, r: k });
        for (const p of [[[-9.4, 21, -5, 1.35], [9.2, 17.5, -3.5, 1.1], [5, 24, -9.5, 1.5]], [[-8, 12.4, -4, 0.5], [7, 12.4, -4, 0.5]], [[-12, 6.4, -3, 0.5], [9, 6.4, -3, 0.45]], [[-10.6, 7, -7, 0.5], [10.6, 7, -7, 0.45]], [[-15.6, 8, -3, 0.5], [14.4, 8, -3.5, 0.5]]][i]) out(...p);
      });
      // The houses between them, each lit from its own district.
      const kinds = ["bayH_far", "bayG_far", "bayD_far", "bayA_far", "bayE_far", "bayC_far"], free = (x, z) => spots.every(([a, , b], i) => Math.abs(x - a) > (i === 2 ? 21 : 15.5) || z < b - 13 || z > b + 9);
      for (let z = -39; z > -110; z -= 9) for (let x = -58 + r() * 4; x < (z > -72 ? 31 : 52); x += (fine ? 5.2 : 10.6) + r() * 3.4) {
        if (!free(x, z)) continue; let d = 0; for (let i = 1; i < 5; i++) if (Math.hypot(x - spots[i][0], (z - spots[i][2]) * 0.5) < Math.hypot(x - spots[d][0], (z - spots[d][2]) * 0.5)) d = i;
        const near = z > -46, p = kinds[Math.floor(r() * (near ? 2 : 6))], y = shelf(z), k = 0.86 + r() * 0.24, turn = (r() - 0.5) * 0.35; items.push({ piece: p, at: [x, y, z - r() * 1.5], turn, scale: [1.15, k, 1], d, tint: [0.95 + r() * 0.16, 0.95 + r() * 0.1, 0.9 + r() * 0.1] });
        if (r() < 0.14) plumes.push({ x: x + 0.6, y: y + 6.5 * k, z: z - 3, d, r: 0.5 });
      }
      items.push({ piece: "lighthouse", at: [7, 14, -104], d: -1, lit: 1 }); block(solid, -4, 18, -6, 14, -114, -98, 0.9);
      g.add(stand(items), blocks(solid)); const walk = (g.userData.walk = new THREE.Group()); walk.userData.cast = g.userData.cast; walk.add(stand([{ piece: "walk", at: [0, 0, 1.5] }, { piece: "walk", at: [0, 0, 1.5], turn: Math.PI }])); g.add(walk);
      // What stands on it: piece, x on a wide screen, x on an upright one, half its width and its height for the shadow. The middle stays empty for the text and the cards.
      walk.userData.things = [["hooks", -5.45, -1.62, 0.40, 2.6], ["coil", -4.1, -0.95, 0.42, 0.42], ["brazier", 4.35, 1.05, 0.40, 0.95], ["crate", 5.55, 1.78, 0.48, 0.85]].map(([piece, wide, up, half, high]) => { const o = stand([{ piece, at: [0, 0, 0] }]); o.position.z = -4.12; walk.add(o); return { o, wide, up, half, high }; });
      walk.userData.row = [0, 1, 2].map((i) => { const o = stand([{ piece: "lantern", at: [0, 0.60, -3.86 + 0.1 * (i % 2)], turn: i * 0.7, lit: 0, scale: 0.96, tint: [0.62, 0.80, 0.92] }]); walk.add(o); return o; });
      walk.add(stand([[-6.3, 0.80, 1.2], [6.35, 0.80, 1.1], [2.75, 0.79, 0.6]].map(([x, y, k]) => ({ piece: "weedA", at: [x, y, -4.0], scale: k }))));
      walk.userData.origin = new THREE.Vector3(); walk.userData.marks = Array.from({ length: SHADES }, () => new THREE.Vector4()); walk.userData.calm = { value: 3 }; const wetted = plane(21, 9, 0, 0.006, 0.4, morning(walk.userData.origin, walk.userData.marks, walk.userData.calm, kit.materials.stone.uniforms.uMap)); wetted.renderOrder = 1; walk.add(wetted); const lit = (g.userData.lit = { value: [0, 0, 0, 0, 0] }); g.add(smoke(plumes, lit)); g.userData.now = [];
      g.userData.oda = person(walk, "oda", [-3.1, 0, -1.6], Math.PI - 0.55); g.userData.corb = person(walk, "corb", [3.2, 0, -2.2], Math.PI + 0.5); return g;
    },
    // The open top of the bell tower. Vesper to the left on its wall, the sea to the right, and the city below hanging over it.
    tower() {
      const g = stage(), items = [{ piece: "belfry", at: [0, TOP, 0] }, { piece: "rags", at: [0, TOP, 0] }], r = random(8);
      for (const [x, z, p, k] of [[-7.2, -6.7, "shellsB", 1.2], [6.2, -6.7, "coral", 1.0], [-6.3, 5.8, "coral", 1.1]]) items.push({ piece: p, at: [x, TOP + (p === "coral" ? 0 : p === "shellsB" ? 1.4 : 0.38), z], turn: 0, scale: k });
      for (const [x, z, y] of [[-6.7, -6.7, 6.9], [6.7, -6.7, 6.9]]) items.push({ piece: "weedA", at: [x, TOP + y, z + 0.05], scale: 0.9 });
      // The city below, upside down in the sky over the sea: the roofs point at you.
      const kinds = ["bayB_far", "bayC_far", "bayD_far", "bayA_far", "bayE_far", "bayF_far"], over = (x, y, z, p, k, lit, turn = 0) => items.push({ piece: p, at: [x, TOP + y, z], roll: Math.PI, turn, scale: k, lit, tint: [0.60, 0.76, 0.84] });
      const rows = fine ? 5 : 3, cols = fine ? 20 : 11, sharp = ["bayD_far", "bayA_far", "bayC_far"], hang = (x) => Math.min(3.5, 0.011 * (x - 13) * (x - 13)); // lowest in the middle, gone in the mist at both ends
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const x = -16 + i * ((fine ? 68 : 49) / cols) + r() * 1.6 + (j % 2) * 1.6, front = j > rows - 3, y = (fine ? 29.5 : 31.5) - (j + 5 - rows) * 1.7 + (r() - 0.5) * 2.6 + hang(x); over(x, x > 19.5 && x < 32 ? Math.max(y, 26) : y, /* behind the bell no roof comes out under its rim, where it looked like a broken piece of it */ -45 - (rows - j) * 1.9, (front ? sharp : kinds)[Math.floor(r() * (front ? 3 : 6))], fine ? [0.8, 0.85 + r() * 0.5, 0.7] : [1.25, 1.2 + r() * 0.45, 0.7], r() < 0.82 ? 1 : 0, (r() - 0.5) * 0.5); }
      over(12.5, 24.5, -44, "tower", 0.42, 1);
      // Roofs in the mist far under the parapet.
      for (let i = 0; i < (fine ? 26 : 7); i++) { const a = (i / (fine ? 26 : 7)) * Math.PI * 2, d = 19 + r() * 26; items.push({ piece: kinds[Math.floor(r() * 6)], at: [Math.cos(a) * d, TOP - 24 + r() * 3, Math.sin(a) * d], turn: r() * 6, scale: 1.5, lit: r() < 0.3 ? 1 : 0 }); }
      g.add(stand(items)); const bell = stand([{ piece: "bell", at: [0, -3.55, 0] }]); bell.position.set(4.7, TOP + 6.9, -7.0); g.add(bell); g.userData.bell = bell; g.userData.nilAt = new THREE.Vector3(); g.userData.bellAt = new THREE.Vector3(4.7, -7, 1); const floor = plane(14.8, 14.8, 0, TOP + 0.004, 0, wet(g.userData.nilAt, g.userData.bellAt)); floor.renderOrder = 1; g.add(floor);
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(120, 26), paint(`${STROKES}${LAY} void main() { float n = soft(vWorld.xy * 0.10 + uTime * 0.05) * 0.6 + soft(vWorld.xy * 0.24 - uTime * 0.08) * 0.4; float a = smoothstep(0.36, 0.72, vUv2.y) * 1.25 + (n - 0.5) * 0.9 - 0.1; lay(mix(uFar, uMistLow, 0.12 + 0.3 * n), a * 0.75 * smoothstep(0.0, 0.05, vUv2.x)); }`, {}, VEIL)); veil.position.set(46, TOP + 33, -43); veil.renderOrder = 5; g.add(veil);
      g.userData.nil = null; { const b = bell.children[0], own = b.onBeforeRender; b.onBeforeRender = function (...a) { move(); own.apply(this, a); }; } return g; // nobody calls update in the duel, so the bell keeps its own time
    },
    // Her own house, with the table laid for four.
    home() {
      const g = stage(); g.add(stand([{ piece: "room", at: [0, 0, 0], lit: 1 }])); person(g, "elna", [1.05, 0, -2.75], 0.75); nil(g, [4.35, 0, -4.35], -0.35, "Stand"); return g;
    },
    // The square of the living city: every window lit, light falling like snow.
    alive() {
      const g = stage(); g.add(falling({ box: [44, 16, 40], at: [-22, -0.4, -126], colors: ["#ffb347", "#ffe2a0"], size: 0.05, speed: 0.55, count: fine ? MOTES : MOTES / 2 }));
      person(g, "elna", [-1.25, -0.4, -97.2], 0.35); for (const [k, x, z, t] of [["folk3", 1.0, -98.6, -0.5], ["folk1", 1.75, -98.9, -0.75], ["folk0", 5.4, -101.5, -2.4], ["folk2", 4.3, -100.9, 0.9], ["folk2", -5.6, -102, 1.2], ["folk1", -6.6, -101.6, 0.7], ["folk0", -3.9, -109.5, 0.2], ["folk3", -8.5, -106, 1.4], ["folk1", 8.6, -106.5, -1.1]].slice(0, fine ? 9 : 5)) person(g, k, [x, -0.4, z], t); return g;
    },
    // The bell is broken. The steps are full of people of both cities, and the sea falls as rain.
    both() {
      const g = stage(); g.add(stand([{ piece: "brokenbell", at: [-2.5, 0, -1.9], turn: 0.4, scale: 0.9 }]));
      for (const [x, y, z, t] of [[-0.2, 1.2, 2.2, Math.PI], [0.3, 2.4, 4.2, Math.PI], [-0.1, 3.9, 6.7, Math.PI], [0.2, 5.4, 9.2, Math.PI]].slice(0, fine ? 4 : 3)) person(g, "crowd", [x, y, z], t);
      for (const [k, x, z, t] of [["folk1", 1.9, -2.6, Math.PI + 0.5], ["folk3", 1.3, -2.2, Math.PI + 0.3], ["folk0", -3.2, -2.4, 2.4], ["folk2", 3.1, -5.2, -2.2], ["elna", 0.55, -4.6, 0.2]]) person(g, k, [x, 0, z], t);
      g.add(falling({ box: [26, 18, 34], at: [-13, 0, -20], colors: ["#cfe6df", "#fff0cf"], size: 0.016, speed: 9, long: 30, glow: 0.2, count: fine ? MOTES : MOTES / 2 })); return g;
    },
  };
  function lantern(g, at) { const l = stand([{ piece: "lantern", at: [0, 0, 0], lit: 1, scale: 1.15 }]); l.position.set(...at); const h = kit.glow(2.6, 2, 0.8); h.position.y = -0.48; l.add(h); g.add(l); return l; }
  /** Nil out of the fight: people.js makes him with the body of the Drowned. */
  function nil(g, at, turn, pose) { const p = person(g, "nil", at, turn, pose); if (p) p.nil = true; return p; }

  // What sky.js must do in each place.
  const back = new THREE.Vector3(-0.36, 0.415, -1).normalize(), low = new THREE.Vector3(0.42, 0.10, -1).normalize(); // fixed: the moon behind him on the tower, the sun low over the harbour at dawn
  const SKY = { title: { far: false, bed: false, moon: new THREE.Vector3(-0.62, 0.62, -1).normalize() }, wall: { far: false, bed: false, moon: low }, tower: { up: TOP - 31, turn: Math.PI, x: 2, z: 8, moon: back }, home: { far: false, bed: false }, both: { sea: false } }, OVER = new Set(["steps", "alive", "both"]);
  let shown = null;
  function show(name) {
    if (name && !build[name]) name = "title"; if (name && !made.has(name)) { const g = build[name](); g.name = name; group.add(g); made.set(name, g); }
    shown = name; { const n = made.get("tower")?.userData.nil; if (n) n.fig.group.visible = false; } for (const [k, g] of made) g.visible = k === name; sky?.stage?.(SKY[name] ?? null); kit.sight.all = kit.sight.calm = OVER.has(name); if (name && !OVER.has(name)) kit.group.visible = false;
  }
  const last = { time: 0 }, MIST = { wall: [34, 215, 5, 0.35], tower: [26, 190, 5, 0], title: [16, 110, 3, 0.35] }; // fixed: how far one sees in each place
  /** What moves by itself: the clock is the one of the shaders, so it also runs in the duel, where nobody calls update. */
  function move() {
    const g = made.get(shown), t = air.uTime.value, dt = Math.min(0.1, Math.max(0, t - last.time)); last.time = t; if (!g) return; const far = MIST[shown]; if (far) { const more = shown === "wall" && tall() ? 95 : 0; air.uMistRange.value.set(far[0] + more, far[1] + more * 1.4); air.uMistBank.value.set(far[2], far[3]); }
    const u = g.userData; if (u.lamp) u.lamp.rotation.set(swing(t + 1.3, 0.5), 0, swing(t)); if (u.bell) u.bell.position.x = tall() ? 3.3 : 4.7; if (u.bell) u.bell.rotation.set(swing(t * 0.6, 0.22), 0, swing(t * 0.6 + 2, 0.16));
    if (u.nilAt) { const b = kit.water.bodies[0], n = u.nil?.fig.group; if (b.w > 0) u.nilAt.set(b.x, b.y, 1); else if (n?.visible) u.nilAt.set(n.position.x, n.position.z, 1); else u.nilAt.z = 0; u.bellAt.x = u.bell.position.x; }
    for (const c of u.cast) if (c.fig.group.visible) c.fig.pose?.(c.pose, t + c.off, dt);
  }
  /** The five districts as they are, or as she is about to leave them. */
  function light(g, about) {
    const u = g.userData, run = about?.run ?? null, given = about?.given ?? null, ending = about?.scene;
    const want = DISTRICTS.map((d) => { const q = run?.districts?.[d]; if (!q) return ending === "dark" ? 0 : 1; if (q.gone) return -1; if (ending === "dark") return 0; if (ending === "vesper" || ending === "endVesper") return 1; return given ? (given.has?.(d) ? 1 : 0) : q.lit ? 1 : 0; });
    want.forEach((v, d) => { u.lit.value[d] += (Math.max(0, v) - u.lit.value[d]) * (u.now.length ? 0.06 : 1); if (Math.abs(u.lit.value[d] - Math.max(0, v)) < 0.01) u.lit.value[d] = Math.max(0, v); });
    const talking = /^day\d/.test(ending ?? ""); // while their portraits speak they do not stand there twice
    const stamp = want.map((v, d) => `${v}:${u.lit.value[d].toFixed(2)}`).join() + talking; if (stamp === u.stamp) return; u.stamp = stamp; u.now = want;
    for (const c of g.children) for (const e of c.userData.entries ?? []) { const d = e.it.d; if (d === undefined || d < 0) continue; const v = u.lit.value[d], gone = want[d] < 0; if (e.it.shut) e.batch.setVisibleAt(e.id, gone); if (e.it.closed) e.batch.setVisibleAt(e.id, !gone && v < 0.5); tone(e, v, gone ? 0.30 : 0.42 + 0.66 * v, gone ? 1.35 : 1 - v); }
    if (u.corb) u.corb.fig.group.visible = want[4] >= 0 && !talking; if (u.oda) u.oda.fig.group.visible = !talking;
  }
  const swung = (x, y, z, t) => [x + Math.sin(swing(t)) * 0.45, y - 0.5, z];
  const DAWN_LIGHTS = [[-39, 9, -58, 13], [-22, 14, -74, 9], [0, 11, -56, 11], [23, 17, -69, 10], [40, 7, -60, 10]]; // fixed: x, y, z, reach of the light in front of each district

  return {
    group, show, build: (name) => { show(name); return made.get(name); },
    at(name, about, time) {
      const up = tall(), t = air.uTime.value, low = about?.knees || about?.scene === "knees" ? 0.85 : 0; void time; // low: he kneels, so she looks down
      switch (name) {
        case "steps": return up ? { from: [0.9, 7.1, 10.4], look: [-0.35, 4.1, 0], hour: "night", night: 1, ember: [...swung(1.85, 5.53, 4.3, t), 6] } : { from: [1.2, 6.9, 10.2], look: [-0.4, 4.4, 0], hour: "night", night: 1, ember: [...swung(1.85, 5.53, 4.3, t), 6] };
        case "wall": return up ? { from: [0, 24.6, 86.6], look: [0, -13.6, -10], hour: "dawn", city: false, lamps: false } : { from: [0.3, 19.3, 3.3], look: [0.3, 12.2, -40], hour: "dawn", city: false, lamps: false };
        case "tower": if (low) return { from: up ? [0.75, TOP + 1.65, 1.9] : [0.95, TOP + 1.62, 1.0], look: up ? [0.2, TOP + 0.5, -1.7] : [0.3, TOP + 0.72, -1.7], hour: "night", city: false, ember: [-0.7, TOP + 1.2, 0.3, 7.5] };
          return up ? { from: [1.2, TOP + 1.65, 4.4], look: [-0.35, TOP + 1.9, -4], hour: "night", city: false, ember: [-0.6, TOP + 1.2, 0.5, 7.5] } : { from: [1.9, TOP + 1.6, 3.6], look: [-0.35, TOP + 1.75, -4], hour: "night", city: false, ember: [-0.7, TOP + 1.2, 0.3, 7.5] };
        case "home": return up ? { from: [2.2, 1.75, 4.6], look: [2.5, 0.95, -4], hour: "alive", city: false, alive: true } : { from: [1.9, 1.62, 2.9], look: [2.2, 1.12, -4], hour: "alive", city: false, alive: true };
        case "alive": return { from: [0.3, 1.35, -92.4], look: up ? [0.2, 2.3, -110] : [0.4, 2.6, -110], hour: "alive", night: 5, alive: true, ember: [-0.3, 1.5, -94.6, 7] };
        case "both": return up ? { from: [0.4, 1.7, -13.2], look: [0, 4.2, 6], hour: "alive", night: 5, alive: true, ember: [0.9, 1.8, -8, 9] } : { from: [0.7, 1.65, -11.6], look: [0, 3.5, 4], hour: "alive", night: 5, alive: true, ember: [0.9, 1.8, -8, 9] };
        default: return up ? { from: [-4.6, 5.4, 10.6], look: [1.5, 6.2, -3], hour: "night", city: false, ember: [...swung(-0.53, 4.98, -1.35, t), 7] } : { from: [-6.2, 5.0, 8.2], look: [-1.3, 3.1, -5], hour: "night", city: false, ember: [...swung(-0.53, 4.98, -1.35, t), 7] };
      }
    },
    update(dt, about) {
      const g = made.get(shown); if (!g) return; const lamps = air.uLamps.value;
      if (shown === "wall") { const up = tall(); g.userData.walk.position.set(0, up ? 22.3 : 17, up ? 83 : 0); g.userData.walk.scale.setScalar(1); const [a, b] = g.userData.cast; a?.fig.group.position.setX(up ? -1.45 : -3.1); b?.fig.group.position.setX(up ? 1.55 : 3.2); light(g, about);
        const u = g.userData.walk.userData; u.origin.copy(g.userData.walk.position); u.calm.value = up ? 1.0 : 3.2; u.things.forEach((h, i) => { const x = up ? h.up : h.wide; h.o.position.x = x; u.marks[i].set(x, -4.12 + 0.6, h.half, h.high); }); u.row.forEach((o, i) => { o.position.x = (up ? -0.15 : -1.85) + i * (up ? 0.27 : 0.44); }); [a, b].forEach((c, i) => { const f = c?.fig.group, on = f?.visible; u.marks[4 + i].set(f?.position.x ?? 0, f?.position.z ?? 0, 0.36, on ? 1.7 : 0); });
        for (let i = 0; i < LAMPS; i++) { const l = DAWN_LIGHTS[i]; if (l) lamps[i].set(l[0], l[1], l[2], l[3] * g.userData.lit.value[i]); } }
      if (shown === "home") { lamps[0].set(2.7, 1.5, -1.5, 4.2); lamps[1].set(0, 0.8, -4.2, 3.6); for (let i = 2; i < LAMPS; i++) lamps[i].set(0, -100, 0, 0); }
      if (shown === "tower") { let n = g.userData.nil; const scene = !!about; if (scene && !n) n = g.userData.nil = nil(g, [0.2, TOP, -1.7], 0.15, "Stand"); if (n) { n.fig.group.visible = scene; n.pose = about?.knees || about?.scene === "knees" ? "Kneel" : "Stand"; } }
      move();
    },
  };
}
