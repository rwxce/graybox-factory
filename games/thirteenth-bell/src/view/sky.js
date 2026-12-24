// Above and round the city: the painted night, the moon, the great wall with Vesper on it to the south, and the sea, held back everywhere else.
//   createSky({ quality }) -> { group, update(dt, { x, z }), setHour("night" | "dawn" | "alive") }
// It also sets the shared light and mist of `air`, because they are the hour's.
import * as THREE from "three";
import { AIR, air, hex3, ink } from "./ink.js";
import { clouds, rampart, vesper } from "./city/paint.js";

const WALL_Z = 62; // fixed: the foot of the great wall, behind the steps
const WALL_X = [-11.5, 112]; // fixed: where it stops and the sea begins, as in the picture
const WALL_HIGH = 39; // fixed: metres, seen from 110 m away
const SEA_HIGH = 44; // fixed: taller than the wall
const FOLLOW = { x: 0.3, south: 0.85, north: 0.3 }; // fixed: the horizon walks with you, so it always towers and is never reached
const STILL = -53.7; // fixed: from here, the target shot, it stands where it is written
export const MOON = new THREE.Vector3(-0.165, 0.401, 1).normalize(); // where it is drawn: south, over the end of the wall

/** What the water needs to know of the sky it reflects. */
export const heavens = { uTop: { value: hex3("#0b1a28") }, uLow: { value: hex3("#2c5964") }, uCloud: { value: hex3("#2c4a59") }, uCloudEdge: { value: hex3("#6f9199") }, uMoonColor: { value: hex3("#eaf6ee") }, uMoonAt: { value: MOON }, uMoonOut: { value: 1 }, uSeaDeep: { value: hex3("#0c3440") }, uSeaMid: { value: hex3("#17636a") }, uSeaLit: { value: hex3("#4da79f") }, uFoam: { value: hex3("#d5ebe2") }, uFar: { value: hex3("#3a6873") }, uTorn: { value: 0 }, uVesper: { value: 1 }, uDark: { value: new THREE.Vector3(0, 0, 1) } }; // uDark: a district from one metre of the wall to another, and how many of its windows are lit. uTorn: how much of the sea has come apart (0 to 1). uVesper: how many windows of the wall are lit
const HOURS = {
  night: { top: "#0a1826", low: "#2f5f6a", cloud: "#2c4a57", edge: "#4d6d78", moon: 1, deep: "#0a2f3b", mid: "#145059", lit: "#37857f", far: "#386672", light: "#a3bac0", shade: "#3c5868", mist: "#2e5a66", mistLow: "#7aa6a6", range: [8, 88], bank: [3.4, 1.1], dir: [-0.5, 0.78, -0.12] },
  dawn: { top: "#7f9fa6", low: "#e6cfae", cloud: "#a9b8b2", edge: "#f0dcbc", moon: 0, deep: "#3c6f78", mid: "#6ba09f", lit: "#b5d0c0", far: "#c3c9b8", light: "#e6e2d0", shade: "#8198a0", mist: "#b9c4b8", mistLow: "#ead9bd", range: [16, 130], bank: [5, 0.6], dir: [0.6, 0.5, 0.5] },
  alive: { top: "#141d33", low: "#7a5a4a", cloud: "#3b3a4b", edge: "#86685a", moon: 1, deep: "#14313f", mid: "#2b5f68", lit: "#74a598", far: "#6b5f5c", light: "#d8c8ad", shade: "#6f6a74", mist: "#5a4f55", mistLow: "#a67e5c", range: [18, 120], bank: [3, 0.35], dir: [-0.35, 0.75, 0.55] },
};

const FLAT = /* glsl */ `out vec3 vWorld, vNormalV; out vec2 vUv2; out float vDepth; out float vSpan;
in float span; uniform float uBase;
void main() { vUv2 = uv; vSpan = span; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vWorld.y -= uBase; vNormalV = normalMatrix * normal; vec4 mv = viewMatrix * w; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`;
const NAMES = /* glsl */ `uniform vec3 uTop, uLow, uCloud, uCloudEdge, uMoonColor, uMoonAt, uSeaDeep, uSeaMid, uSeaLit, uFoam, uFar; uniform float uMoonOut, uTorn, uVesper; uniform vec3 uDark;`;
export const SKYNAMES = NAMES;

/** Noise for falling water, the same for every layer of it. */
const FALL = /* glsl */ `
float seaH(vec2 i) { return fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453); }
float seaN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(seaH(i), seaH(i + vec2(1.0, 0.0)), f.x), mix(seaH(i + vec2(0.0, 1.0)), seaH(i + 1.0), f.x), f.y); }
/** How much the moon stands behind what you look at. */
float moonward(vec3 world) { return smoothstep(0.70, 1.0, dot(normalize(world.xz - cameraPosition.xz), normalize(uMoonAt.xz))) * uMoonOut; }`;
/** The sea standing up: ribs of water at three speeds. at: metres along, y: metres up, high: how tall it stands here, size: 1 for the horizon, less when it is near, rib: -1 to 1, how the relief of the mesh is turned to the light, moon: 0-1. */
export const SEA = /* glsl */ `${FALL}
vec3 standing(float at, float y, float high, float size, float rib, float moon) {
  float x = at / size, Y = y / size, down = max(high - y, 0.0) / size, up = clamp(y / high, 0.0, 1.0), t = uTime;
  x += (seaN(vec2(x * 0.09, Y * 0.045 + t * 0.05)) - 0.5) * 8.0 * (1.0 - 0.6 * up) + (seaN(vec2(x * 0.35, Y * 0.13 + t * 0.2)) - 0.5) * 1.6;
  float by = Y * 0.018 + t * 0.03, my = Y * 0.042 + t * 0.15, big = seaN(vec2(x * 0.17, by)), mid = seaN(vec2(x * 0.52 + 9.0, my)), fine = seaN(vec2(x * 1.7, Y * 0.085 + t * 0.5));
  float turn = (big - seaN(vec2(x * 0.17 + 0.2, by))) * 1.1 + (mid - seaN(vec2(x * 0.52 + 9.2, my))) * 0.8;
  float body = 0.12 + 0.38 * up * up + (big - 0.5) * 0.34 + (mid - 0.5) * 0.34 + (fine - 0.5) * 0.24 + turn + rib * 0.17 + moon * 0.16 * up, w = fwidth(body) * 0.6 + 0.022;
  vec3 c = mix(uSeaDeep * 0.52, uSeaDeep * 0.86, smoothstep(0.12 - w, 0.12 + w, body)); c = mix(c, mix(uSeaDeep, uSeaMid, 0.55), smoothstep(0.30 - w, 0.30 + w, body)); c = mix(c, uSeaMid, smoothstep(0.46 - w, 0.46 + w, body)); c = mix(c, mix(uSeaMid, uSeaLit, 0.55), smoothstep(0.64 - w, 0.64 + w, body)); c = mix(c, uSeaLit, smoothstep(0.84 - w, 0.84 + w, body));
  // Foam: long torn branches that run down across the ribs, then the threads that comb down from the crest.
  float torn = seaN(vec2(x * 1.6, Y * 0.12 + t * 0.7)), vein = abs(seaN(vec2(x * 0.20 + Y * 0.045, Y * 0.060 + t * 0.22)) + (mid - 0.5) * 0.28 - 0.5), room = smoothstep(0.34, 0.60, seaN(vec2(x * 0.085 + 4.0, Y * 0.04 + t * 0.12)));
  float thread = seaN(vec2(x * 3.1, Y * 0.055 + t * 0.75)); float thick = 0.15 * torn * torn * room * smoothstep(0.30, 0.62, thread) * (0.45 + up), soft2 = fwidth(vein) + 0.018; c = mix(c, mix(uSeaLit, uFoam, 0.30 + 0.25 * moon), (1.0 - smoothstep(thick - soft2, thick + soft2, vein)) * smoothstep(0.004, 0.03, thick) * 0.72);
  c = mix(c, mix(uSeaLit, uFoam, 0.35), smoothstep(0.60, 0.86, thread + 0.18 * exp(-down * 0.10)) * (0.10 + 0.62 * exp(-down * 0.11)));
  // The crest rolls over: thick here, thin there, its lower side hanging in locks.
  float lock = seaN(vec2(x * 1.3, t * 0.25)), roll = down - 0.35 - 1.5 * seaN(vec2(x * 0.3 + 2.0, t * 0.08)) - 5.0 * lock * lock * lock, rw = fwidth(roll) + 0.35;
  c = mix(c, mix(uSeaLit, uFoam, 0.20 + 0.35 * moon), (1.0 - smoothstep(-rw, rw, roll - 1.4 - 2.0 * fine)) * 0.7); return mix(c, uFoam * mix(0.80, 1.06, moon), (1.0 - smoothstep(-rw, rw, roll)) * (0.62 + 0.36 * moon));
}`;
/** Paint laid over what is there already, with soft edges: colour and cover. It leaves glow, depth and ink as they were. */
export const VEIL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide };
export const LAY = /* glsl */ `void lay(vec3 c, float a) { a = clamp(a, 0.0, 1.0); outColor = vec4(c * a, a); outInk = vec4(0.0); }`;

const base = { value: 0 }; // how high the horizon has been lifted: a place on a tower takes it along
const shader = (fragment, uniforms, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FLAT, fragmentShader: `${AIR}\nin vec3 vWorld, vNormalV; in vec2 vUv2; in float vDepth, vSpan; ${NAMES}\n${fragment}`, uniforms: { ...air, ...heavens, uBase: base, ...uniforms }, ...extra });
/** Far things sink into the mist from the foot up, in steps, as cels painted one behind another. */
const SINK = /* glsl */ `vec3 sink(vec3 c, float y, float foot, float much) {
  float wob = (texture(uPaint, vec2(vWorld.x + vWorld.z, vWorld.y * 1.6) * 0.007 + uTime * 0.002).b - 0.5) * 9.0;
  float f = clamp(1.0 - (y + wob) / foot, 0.0, 1.0), steps = floor(f * 6.0) / 6.0 + smoothstep(0.35, 1.0, fract(f * 6.0)) / 6.0;
  return mix(c, uFar, clamp(much + (1.0 - much) * steps, 0.0, 1.0)); }`;

/** A band that stands on a line: points are x, z; `span` is the metres walked along it. */
function band(points, high, rows, lean = () => 0, crest = () => 0, ribs = null, base = 0) {
  const pos = [], uv = [], span = [], nor = [], index = []; let far = 0;
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / l, nz = (b.x - a.x) / l; if (i) far += p.distanceTo(points[i - 1]);
    for (let j = 0; j <= rows; j++) { const v = j / rows, o = lean(v) + (ribs ? ribs(far, v) : 0); pos.push(p.x + nx * o, base + v * (high + crest(far) * (base ? 0 : 1)) + (base ? crest(far) : 0), p.y + nz * o); uv.push(ribs ? Math.max(-1, Math.min(1, (ribs(far + 0.5, v) - ribs(far - 0.5, v)) * 1.1)) : i / (points.length - 1), v); span.push(far); nor.push(nx, 0, nz); }
    if (i) for (let j = 0; j < rows; j++) { const q = i * (rows + 1) + j, o = q - rows - 1; index.push(o, q, q + 1, o, q + 1, o + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("span", new THREE.Float32BufferAttribute(span, 1)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); return g;
}

export function createSky({ quality = 2 } = {}) {
  const group = new THREE.Group(), far = new THREE.Group(); group.name = "sky"; group.add(far);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 16), shader(/* glsl */ `uniform sampler2D uClouds;
void main() {
  vec3 d = normalize(vWorld - cameraPosition); float up = max(d.y, 0.0);
  float wob = texture(uPaint, vec2(atan(d.x, d.z) * 0.31830989, d.y * 1.3)).b - 0.5, h = clamp(pow(up, 0.6) + wob * 0.16, 0.0, 1.0);
  float steps = floor(h * 8.0) / 8.0 + smoothstep(0.3, 1.0, fract(h * 8.0)) / 8.0;
  vec3 c = mix(uLow, uTop, smoothstep(0.12, 0.72, steps));
  vec2 at = vec2(atan(d.x, d.z) / 6.2831853 + uTime * 0.0004, asin(clamp(d.y, -1.0, 1.0)) / 1.5708); vec2 cloud = textureLod(uClouds, vec2(at.x, clamp(at.y * 1.1, 0.0, 1.0)), 0.0).rg;
  float near = max(0.0, dot(d, uMoonAt)), halo = smoothstep(0.93, 1.0, near) * uMoonOut;
  c = mix(c, mix(uCloud, uLow, 0.2), smoothstep(0.35, 0.45, cloud.r) * 0.75); c = mix(c, uCloud, smoothstep(0.66, 0.74, cloud.r) * 0.6); c = mix(c, uCloudEdge, smoothstep(0.35, 0.6, cloud.g) * (0.18 + 0.82 * uMoonOut * smoothstep(0.55, 1.0, near)));
  // Few stars, only where the sky is clear.
  vec2 cell = floor(at * vec2(420.0, 90.0)), in2 = fract(at * vec2(420.0, 90.0)) - 0.5; float seed = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  c += vec3(0.5, 0.6, 0.62) * step(0.985, seed) * smoothstep(0.16, 0.06, length(in2 * vec2(1.0, 1.2))) * (1.0 - smoothstep(0.1, 0.4, cloud.r)) * smoothstep(0.25, 0.5, up) * uMoonOut;
  c += uCloudEdge * halo * halo * 0.4;
  float r = acos(min(near, 1.0)), w = fwidth(r); vec3 side = normalize(cross(uMoonAt, vec3(0.0, 1.0, 0.0))); vec2 face = vec2(dot(d, side), d.y - uMoonAt.y) * 15.0;
  float spots = texture(uPaint, face * 0.45 + 0.2).b * 0.6 + texture(uPaint, face * 0.9).r * 0.4; vec3 moon = mix(uMoonColor * vec3(0.78, 0.86, 0.86), uMoonColor, smoothstep(0.47, 0.5, spots));
  float disc = (1.0 - smoothstep(0.0225 - w, 0.0225 + w, r)) * uMoonOut;
  put(vec4(mix(c, moon, disc), disc * 0.4), vec3(0.0, 0.0, 1.0), 400.0, 0.0);
}`, { uBase: { value: 0 }, uClouds: { value: clouds(quality > 1 ? 2048 : 1024, quality > 1 ? 512 : 256) } }, { side: THREE.BackSide, depthWrite: false, depthTest: false }));
  dome.geometry.setAttribute("span", new THREE.BufferAttribute(new Float32Array(dome.geometry.attributes.position.count), 1)); dome.renderOrder = -10; dome.frustumCulled = false; group.add(dome);

  // The sea round the city, from one end of the wall to the other. It leans over at the top.
  const line = new THREE.CatmullRomCurve3([[WALL_X[0] + 2, WALL_Z - 1], [-24, 55], [-43, 43], [-68, 18], [-88, -20], [-94, -70], [-90, -140], [-62, -214], [0, -242], [66, -220], [106, -150], [114, -60], [118, 14], [WALL_X[1] - 2, WALL_Z - 1]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
  const round = line.getSpacedPoints(quality > 1 ? 560 : 260).map((p) => new THREE.Vector2(p.x, p.z)), crest = (m) => 1.0 * Math.sin(m * 0.07) + 0.6 * Math.sin(m * 0.21 + 1) + 0.4 * Math.sin(m * 0.63 + 2) + 0.25 * Math.sin(m * 1.13), ribs = (m, v) => (1.5 * Math.sin(m * 0.34 + 1.8 * Math.sin(m * 0.09) + v) + 0.9 * Math.sin(m * 0.83 + 1 - v * 1.3)) * (0.35 + 0.65 * Math.min(1, (1 - v) * 3)), lean = (v) => -3 * v * v - 5 * v ** 8 + 4 * (1 - v) ** 3;
  const curtain = new THREE.Mesh(band(round, SEA_HIGH, quality > 1 ? 9 : 7, lean, crest, ribs), shader(/* glsl */ `${SEA}${SINK}
void main() {
  float high = ${SEA_HIGH.toFixed(1)}; vec3 c = standing(vSpan, vUv2.y * high, high, 1.0, vUv2.x, moonward(vWorld));
  put(vec4(mix(c, uFar, 0.05 + 0.55 * smoothstep(20.0, 0.0, vWorld.y)), 0.0), vNormalV, vDepth, 901.0);
}`, {}, { side: THREE.DoubleSide })); curtain.frustumCulled = false; far.add(curtain);
  // The same sea when it comes apart: soft veils that hang longest low down, thin out upwards into threads and drops, and run down all the time. It takes the place of the curtain while uTorn is over 0.
  const torn = new THREE.Mesh(curtain.geometry, shader(/* glsl */ `${SEA}${LAY}
void main() {
  float high = ${SEA_HIGH.toFixed(1)}, s = vSpan, y = vUv2.y * high, v = vUv2.y, t = uTime; vec3 c = mix(mix(standing(s, y, high * 1.6, 1.0, vUv2.x, 0.0), mix(uSeaDeep, uSeaLit, 0.30 + 0.45 * seaN(vec2(s * 0.5, y * 0.016 + t * 0.4))), 0.72), uFar, 0.10 + 0.55 * smoothstep(20.0, 0.0, vWorld.y));
  float broad = 0.62 * seaN(vec2(s * 0.055, 3.0 + t * 0.03)) + 0.38 * seaN(vec2(s * 0.19 + y * 0.004, 8.0 + y * 0.010 + t * 0.22)), thread = 0.6 * seaN(vec2(s * 0.9, y * 0.022 + t * 0.65)) + 0.4 * seaN(vec2(s * 2.6, y * 0.05 + t * 1.3)), drop = seaN(vec2(s * 4.5, y * 0.42 + t * 4.5));
  float body = broad + 0.30 * (thread - 0.5) + 0.62 * (0.5 - v) - mix(-0.5, 0.52, uTorn), a = smoothstep(-0.10, 0.34, body), thin = smoothstep(-0.34, 0.02, body) * smoothstep(0.50, 0.72, thread) * smoothstep(0.42, 0.62, drop);
  c = mix(c, mix(uSeaLit, uFoam, 0.45), (1.0 - a) * 0.55 + 0.25 * smoothstep(0.55, 0.8, thread)); float cover = max(a * mix(0.55, 0.96, smoothstep(0.30, 0.62, thread + a * 0.45)), thin * 0.42);
  lay(c, cover * smoothstep(1.0, 0.86, v));
}`, {}, VEIL)); torn.frustumCulled = false; torn.renderOrder = 1; torn.visible = false; far.add(torn);
  // Spray torn off the crest, and the mist that climbs from where it strikes: two sheets, one behind another, each at its own pace.
  const sheet = (points, high, fragment, o = {}) => { const m = new THREE.Mesh(band(points, high, o.rows ?? 1, o.lean, o.crest, null, o.base ?? 0), shader(`${FALL}${LAY}\n${fragment}`, {}, VEIL)); m.frustumCulled = false; m.renderOrder = o.order ?? 1; far.add(m); return m; };
  const inward = (d) => round.filter((_, i) => i % 6 === 0 || i === round.length - 1).map((p, i, all) => { const a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y); return new THREE.Vector2(p.x - ((b.y - a.y) / l) * d, p.y + ((b.x - a.x) / l) * d); });
  sheet(round, 7, /* glsl */ `void main() { float y = vUv2.y * 7.0 - 2.2, moon = moonward(vWorld), t = uTime; float n = 0.35 * seaN(vec2(vSpan * 0.42 + y * 0.12, y * 0.30 - t * 0.35)) + 0.35 * seaN(vec2(vSpan * 1.5 + y * 0.5, y * 1.1 - t * 0.8)) + 0.30 * seaN(vec2(vSpan * 3.4 + y, y * 2.6 - t * 1.6)), gust = seaN(vec2(vSpan * 0.06, t * 0.1)), a = n - 0.44 - max(y, 0.0) * mix(0.24, 0.10, gust), w = fwidth(a) + 0.03;
  lay(uFoam * mix(0.62, 1.05, moon), smoothstep(-w, w, a) * smoothstep(-2.2, -0.6, y) * (0.40 + 0.35 * moon) * (1.0 - smoothstep(0.0, 0.25, uTorn))); }`, { base: SEA_HIGH - 2.2, crest, lean: () => -7.6 });
  for (const [d, k] of quality > 1 ? [[5, 0], [11, 1]] : [[8, 0]]) sheet(inward(d), 43, /* glsl */ `void main() { float y = vWorld.y, t = uTime * ${k ? "1.0" : "0.6"}, s = vSpan * ${k ? "1.0" : "1.3"} + ${k ? "40.0" : "0.0"}; float n = 0.6 * seaN(vec2(s * 0.045 - y * 0.035, y * 0.050 - t * 0.09)) + 0.4 * seaN(vec2(s * 0.13 - y * 0.07, y * 0.12 - t * 0.2));
  float a = 0.62 - y / ${k ? "33.0" : "46.0"} + (n - 0.5) * 1.5, flat2 = 0.45 * smoothstep(0.0, 0.32, a) + 0.40 * smoothstep(0.30, 0.75, a); lay(mix(uFar, uMistLow, 0.10 + 0.32 * n), flat2 * smoothstep(43.0, 32.0, y)); }`, { order: 1 + k, rows: 1 });
  // Where it strikes the end of the wall it bursts: no straight edge between stone and water.
  for (const [x, s] of [[WALL_X[0], -1], [WALL_X[1], 1]]) sheet([new THREE.Vector2(x - 12, WALL_Z - 6.5), new THREE.Vector2(x + 12, WALL_Z - 6.5)], SEA_HIGH + 5, /* glsl */ `void main() { float d = (vWorld.x - cameraPosition.x) * 0.0 + (vSpan - 12.0) * ${(-s).toFixed(1)} + 1.6, y = vWorld.y, t = uTime; float n = 0.45 * seaN(vec2(d * 0.34, y * 0.055 + t * 0.16)) + 0.35 * seaN(vec2(d * 0.95, y * 0.10 + t * 0.42)) + 0.20 * seaN(vec2(d * 2.6, y * 0.22 + t * 0.95)); // long threads that come down
  float a = 0.10 + 0.55 * n - abs(d) * (d > 0.0 ? 0.090 : 0.060) - 0.10 * smoothstep(30.0, 49.0, y), w = fwidth(a) + 0.02; lay(mix(mix(uFar, uSeaLit, 0.35), uFoam, 0.08 + 0.26 * smoothstep(0.10, 0.30, a) * smoothstep(8.0, 34.0, y)), (0.45 * smoothstep(-w, w + 0.10, a) + 0.40 * smoothstep(0.10, 0.24, a)) * smoothstep(49.0, 42.0, y)); }`, { order: 3 });

  // The wall: bays of 16 m a little out of line, with towers, and Vesper on it.
  const across = Array.from({ length: 33 }, (_, i) => { const t = i / 32; return new THREE.Vector2(WALL_X[1] + (WALL_X[0] - WALL_X[1]) * t, WALL_Z + Math.sin(t * Math.PI) * 9); });
  const face = band(across, WALL_HIGH, 1), stones = rampart(), wallShade = shader(/* glsl */ `uniform sampler2D uWall; uniform vec3 uTone;${SINK}
void main() { vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld))); vec3 t = texture(uWall, vec2(vSpan / 16.0, vUv2.y)).rgb; float side = smoothstep(0.05, 0.12, dot(n, normalize(vec3(-0.8, 0.0, -0.2))) - 0.55);
  vec3 c = t * mix(uTone, uTone * 1.7, side); c = sink(c, vWorld.y, 29.0, 0.06); put(vec4(c, 0.0), vNormalV, vDepth, 902.0); }`, { uWall: { value: stones }, uTone: { value: hex3("#6f8f9a") } }, { side: THREE.DoubleSide });
  const parts = [face]; let walked = 0;
  for (let i = 0; i <= 8; i++) { // towers between the bays
    const p = across[i * 4], end = i === 8, w = end ? 4 : 2.6, h = WALL_HIGH + (end ? 2.5 : [1.2, 2.8, 1.5][i % 3]), g = new THREE.BoxGeometry(w, h, end ? 7 : 4).toNonIndexed().translate(p.x, h / 2, p.y - 1); if (i) for (let k = i * 4 - 3; k <= i * 4; k++) walked += across[k].distanceTo(across[k - 1]);
    const uv = g.attributes.uv, span = new Float32Array(uv.count); for (let k = 0; k < uv.count; k++) { span[k] = 13.6 + uv.getX(k) * 4.6; uv.setXY(k, 0, uv.getY(k)); } g.setAttribute("span", new THREE.BufferAttribute(span, 1)); g.setIndex([...Array(uv.count).keys()]); parts.push(g);
  }
  const wall = new THREE.Mesh(join(parts), wallShade); wall.frustumCulled = false; far.add(wall);
  const roofs = new THREE.Mesh(band(across.map((p) => new THREE.Vector2(p.x, p.y + 1.5)), 9, 1).translate(0, WALL_HIGH - 0.6, 0), shader(/* glsl */ `uniform sampler2D uTown;
void main() { vec2 at = vec2(-vSpan / 58.0, vUv2.y); vec4 t = texture(uTown, at); if (t.a < 0.5) discard; float fire = smoothstep(0.55, 0.75, t.r - t.b * 0.6), out2 = step(fract(sin(dot(floor(vec2(vSpan * 0.9, vUv2.y * 9.0)), vec2(12.99, 78.23))) * 43758.5), vSpan > uDark.x && vSpan < uDark.y ? uDark.z : uVesper), blink = 0.85 + 0.15 * sin(uTime * 1.7 + floor(vSpan) * 2.4);
  vec3 off = mix(vec3(0.05, 0.08, 0.11), uFar, 0.25), house = mix(t.rgb, uFar, 0.3); float mine = step(uDark.x + 0.01, vSpan) * step(vSpan, uDark.y); house = mix(house, mix(house * vec3(0.42, 0.48, 0.54), house * vec3(1.45, 1.12, 0.85), uDark.z), mine); fire = mix(fire, smoothstep(0.30, 0.45, t.r - t.b * 0.6), mine * (1.0 - uDark.z));
  put(vec4(mix(house, mix(off, t.rgb * blink * 1.1, out2), fire), fire * out2), vNormalV, vDepth, 903.0); }`, { uTown: { value: vesper() } }, { side: THREE.DoubleSide })); roofs.frustumCulled = false; far.add(roofs);

  // The bed of the sea between the last houses and the curtain: only mist lies on it.
  const bed = new THREE.Mesh(new THREE.CircleGeometry(250, 40).rotateX(-Math.PI / 2).translate(0, -0.9, -60), shader("void main() { float w = texture(uPaint, vWorld.xz * 0.006).b - 0.5; put(vec4(mix(uFar, uMistLow, clamp(0.25 + w * 0.8, 0.0, 1.0)), 0.0), vNormalV, vDepth, 906.0); }", {}));
  bed.geometry.setAttribute("span", new THREE.BufferAttribute(new Float32Array(bed.geometry.attributes.position.count), 1)); group.add(bed);

  const setHour = (name) => {
    const h = HOURS[name] ?? HOURS.night, set = (u, hex) => u.value.copy(hex3(hex));
    set(heavens.uTop, h.top); set(heavens.uLow, h.low); set(heavens.uCloud, h.cloud); set(heavens.uCloudEdge, h.edge); set(heavens.uSeaDeep, h.deep); set(heavens.uSeaMid, h.mid); set(heavens.uSeaLit, h.lit); set(heavens.uFar, h.far); heavens.uMoonOut.value = h.moon;
    set(air.uLight, h.light); set(air.uShade, h.shade); set(air.uMist, h.mist); set(air.uMistLow, h.mistLow); air.uMistRange.value.set(...h.range); air.uMistBank.value.set(...h.bank); air.uMoonDir.value.set(...h.dir).normalize();
    wallShade.uniforms.uTone.value.copy(hex3(name === "dawn" ? "#f0e6d2" : name === "alive" ? "#a08c86" : "#6f8f9a"));
  };
  setHour("night");
  /** How high the sea round the city stands, 0 to 1 of its height: in the opening one sees it get up. */
  const rise = (k) => { for (const m of far.children) if (m !== wall && m !== roofs) { m.scale.y = Math.max(0.001, k); } };
  /** How the horizon stands for a place: up (metres), turn (radians), moon (a direction), sea and wall there or not. stage() gives the streets their own again. */
  let set = null;
  const stage = (o = null) => { set = o; base.value = o?.up ?? 0; far.rotation.y = o?.turn ?? 0; heavens.uMoonAt.value = o?.moon ?? MOON; far.visible = o?.far !== false; for (const m of far.children) m.visible = m === wall || m === roofs ? o?.wall !== false : o?.sea !== false; rise(1); bed.position.set(0, base.value, 0); bed.visible = o?.bed !== false; };
  return { group, setHour, stage, rise, update(dt, { x = 0, y = 0, z = 0 } = {}) { { const sea = set?.sea !== false, apart = heavens.uTorn.value > 0; curtain.visible = sea && !apart; torn.visible = sea && apart; } dome.position.set(x, y > 100 ? y : 0, z); if (set) far.position.set(set.x ?? 0, base.value, set.z ?? 0); else far.position.set(x * FOLLOW.x, 0, (z - STILL) * (z > STILL ? FOLLOW.south : FOLLOW.north)); } };
}

function join(list) {
  const out = new THREE.BufferGeometry(), index = []; let from = 0; const data = { position: [], uv: [], span: [], normal: [] };
  for (const g of list) { for (const k in data) for (const v of g.attributes[k].array) data[k].push(v); for (const i of g.index.array) index.push(i + from); from += g.attributes.position.count; }
  for (const k in data) out.setAttribute(k, new THREE.Float32BufferAttribute(data[k], { uv: 2, span: 1 }[k] ?? 3)); out.setIndex(index); return out;
}
