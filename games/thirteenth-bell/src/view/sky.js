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
export const heavens = { uTop: { value: hex3("#0b1a28") }, uLow: { value: hex3("#2c5964") }, uCloud: { value: hex3("#2c4a59") }, uCloudEdge: { value: hex3("#6f9199") }, uMoonColor: { value: hex3("#eaf6ee") }, uMoonAt: { value: MOON }, uMoonOut: { value: 1 }, uSeaDeep: { value: hex3("#0c3440") }, uSeaMid: { value: hex3("#17636a") }, uSeaLit: { value: hex3("#4da79f") }, uFoam: { value: hex3("#d5ebe2") }, uFar: { value: hex3("#3a6873") } };
const HOURS = {
  night: { top: "#0a1826", low: "#2f5f6a", cloud: "#2c4a57", edge: "#4d6d78", moon: 1, deep: "#0a2f3b", mid: "#145059", lit: "#37857f", far: "#386672", light: "#a3bac0", shade: "#3c5868", mist: "#2e5a66", mistLow: "#7aa6a6", range: [8, 88], bank: [3.4, 1.1], dir: [-0.5, 0.78, -0.12] },
  dawn: { top: "#7f9fa6", low: "#e6cfae", cloud: "#a9b8b2", edge: "#f0dcbc", moon: 0, deep: "#3c6f78", mid: "#6ba09f", lit: "#b5d0c0", far: "#c3c9b8", light: "#e6e2d0", shade: "#8198a0", mist: "#b9c4b8", mistLow: "#ead9bd", range: [16, 130], bank: [5, 0.6], dir: [0.6, 0.5, 0.5] },
  alive: { top: "#141d33", low: "#7a5a4a", cloud: "#3b3a4b", edge: "#a87f5e", moon: 1, deep: "#14313f", mid: "#2b5f68", lit: "#74a598", far: "#6b5f5c", light: "#d8c8ad", shade: "#6f6a74", mist: "#5a4f55", mistLow: "#a67e5c", range: [18, 120], bank: [3, 0.35], dir: [-0.35, 0.75, 0.55] },
};

const FLAT = /* glsl */ `out vec3 vWorld, vNormalV; out vec2 vUv2; out float vDepth; out float vSpan;
in float span;
void main() { vUv2 = uv; vSpan = span; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vNormalV = normalMatrix * normal; vec4 mv = viewMatrix * w; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`;
const NAMES = /* glsl */ `uniform vec3 uTop, uLow, uCloud, uCloudEdge, uMoonColor, uMoonAt, uSeaDeep, uSeaMid, uSeaLit, uFoam, uFar; uniform float uMoonOut;`;
export const SKYNAMES = NAMES;

/** The sea standing up. at: metres along, y: metres up, high: how tall it stands here, size: 1 for the horizon, less when it is near. */
export const SEA = /* glsl */ `
vec3 standing(float at, float y, float high, float size, float turn) {
  vec2 q = vec2(at, y) / size; float down = (high - y) / size, up = clamp(y / high, 0.0, 1.0);
  float slow = texture(uPaint, vec2(q.x * 0.011 + 0.3, q.y * 0.004 + uTime * 0.012)).r;
  float fall = texture(uPaint, vec2(q.x * 0.030 + slow * 0.12, q.y * 0.0036 + uTime * 0.040)).r;
  float fine = texture(uPaint, vec2(q.x * 0.085 + slow * 0.25, q.y * 0.0075 + uTime * 0.075)).r;
  float body = up * 0.62 + (fall - 0.5) * 0.95 + (slow - 0.5) * 0.5 + turn, w = fwidth(body) * 0.7 + 0.012;
  vec3 c = mix(uSeaDeep, mix(uSeaDeep, uSeaMid, 0.55), smoothstep(0.2 - w, 0.2 + w, body)); c = mix(c, uSeaMid, smoothstep(0.38 - w, 0.38 + w, body)); c = mix(c, mix(uSeaMid, uSeaLit, 0.5), smoothstep(0.58 - w, 0.58 + w, body)); c = mix(c, uSeaLit, smoothstep(0.80 - w, 0.80 + w, body));
  // Foam combed down from the crest: long strands that thin out as they fall.
  float strand = abs(fine - 0.5 + (fall - 0.5) * 0.35), thick = 0.004 + 0.040 * exp(-down * 0.22) + 0.012 * up, vw = fwidth(strand) * 0.9 + 0.002;
  c = mix(c, mix(uSeaLit, uFoam, 0.25 + 0.5 * up), (1.0 - smoothstep(thick - vw, thick + vw, strand)) * (0.2 + 0.55 * up));
  // The lip: a soft pale roll, thicker here than there, with the light through it below.
  float roll = down - 0.7 - fall * 1.6, lw = fwidth(roll) * 0.8 + 0.05; c = mix(c, uSeaLit * 1.08, (1.0 - smoothstep(-lw, lw, roll - 1.5 - slow * 3.0)) * 0.55); c = mix(c, uFoam, (1.0 - smoothstep(-lw, lw, roll)) * 0.78);
  return c;
}`;

const shader = (fragment, uniforms, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FLAT, fragmentShader: `${AIR}\nin vec3 vWorld, vNormalV; in vec2 vUv2; in float vDepth, vSpan; ${NAMES}\n${fragment}`, uniforms: { ...air, ...heavens, ...uniforms }, ...extra });
/** Far things sink into the mist from the foot up, in steps, as cels painted one behind another. */
const SINK = /* glsl */ `vec3 sink(vec3 c, float y, float foot, float much) {
  float wob = (texture(uPaint, vec2(vWorld.x + vWorld.z, vWorld.y * 1.6) * 0.007 + uTime * 0.002).b - 0.5) * 9.0;
  float f = clamp(1.0 - (y + wob) / foot, 0.0, 1.0), steps = floor(f * 6.0) / 6.0 + smoothstep(0.35, 1.0, fract(f * 6.0)) / 6.0;
  return mix(c, uFar, clamp(much + (1.0 - much) * steps, 0.0, 1.0)); }`;

/** A band that stands on a line: points are x, z; `span` is the metres walked along it. */
function band(points, high, rows, lean = () => 0, crest = () => 0) {
  const pos = [], uv = [], span = [], nor = [], index = []; let far = 0;
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / l, nz = (b.x - a.x) / l; if (i) far += p.distanceTo(points[i - 1]);
    for (let j = 0; j <= rows; j++) { const v = j / rows, o = lean(v); pos.push(p.x + nx * o, v * (high + crest(far)), p.y + nz * o); uv.push(i / (points.length - 1), v); span.push(far); nor.push(nx, 0, nz); }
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
  c = mix(c, mix(uCloud, uLow, 0.2), smoothstep(0.35, 0.45, cloud.r) * 0.75); c = mix(c, uCloud, smoothstep(0.66, 0.74, cloud.r) * 0.6); c = mix(c, uCloudEdge, smoothstep(0.35, 0.6, cloud.g) * (0.18 + 0.82 * smoothstep(0.55, 1.0, near)));
  // Few stars, only where the sky is clear.
  vec2 cell = floor(at * vec2(420.0, 90.0)), in2 = fract(at * vec2(420.0, 90.0)) - 0.5; float seed = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  c += vec3(0.5, 0.6, 0.62) * step(0.985, seed) * smoothstep(0.16, 0.06, length(in2 * vec2(1.0, 1.2))) * (1.0 - smoothstep(0.1, 0.4, cloud.r)) * smoothstep(0.25, 0.5, up) * uMoonOut;
  c += uCloudEdge * halo * halo * 0.4;
  float r = acos(min(near, 1.0)), w = fwidth(r); vec3 side = normalize(cross(uMoonAt, vec3(0.0, 1.0, 0.0))); vec2 face = vec2(dot(d, side), d.y - uMoonAt.y) * 15.0;
  float spots = texture(uPaint, face * 0.45 + 0.2).b * 0.6 + texture(uPaint, face * 0.9).r * 0.4; vec3 moon = mix(uMoonColor * vec3(0.78, 0.86, 0.86), uMoonColor, smoothstep(0.47, 0.5, spots));
  float disc = (1.0 - smoothstep(0.0225 - w, 0.0225 + w, r)) * uMoonOut;
  put(vec4(mix(c, moon, disc), disc * 0.4), vec3(0.0, 0.0, 1.0), 0.0, 0.0);
}`, { uClouds: { value: clouds(quality > 1 ? 2048 : 1024, quality > 1 ? 512 : 256) } }, { side: THREE.BackSide, depthWrite: false, depthTest: false }));
  dome.geometry.setAttribute("span", new THREE.BufferAttribute(new Float32Array(dome.geometry.attributes.position.count), 1)); dome.renderOrder = -10; dome.frustumCulled = false; group.add(dome);

  // The sea round the city, from one end of the wall to the other. It leans over at the top.
  const line = new THREE.CatmullRomCurve3([[WALL_X[0] + 2, WALL_Z - 1], [-24, 55], [-43, 43], [-68, 18], [-88, -20], [-94, -70], [-90, -140], [-62, -214], [0, -242], [66, -220], [106, -150], [114, -60], [118, 14], [WALL_X[1] - 2, WALL_Z - 1]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
  const curtain = new THREE.Mesh(band(line.getSpacedPoints(quality > 1 ? 330 : 170).map((p) => new THREE.Vector2(p.x, p.z)), SEA_HIGH, 8, (v) => -6 * v * v + 3 * (1 - v) ** 3, (m) => 0.8 * Math.sin(m * 0.11) + 0.5 * Math.sin(m * 0.29 + 1) + 0.28 * Math.sin(m * 0.83 + 2)), shader(/* glsl */ `${SEA}${SINK}
void main() {
  float high = ${SEA_HIGH.toFixed(1)}; vec3 c = standing(vSpan, vUv2.y * high, high, 1.0, -0.06); c = sink(c, vWorld.y, 36.0, 0.05);
  // Spray thrown up where it strikes the ground, in flat clouds.
  float puff = texture(uPaint, vec2(vSpan * 0.012, vWorld.y * 0.016 - uTime * 0.01)).b * 26.0 - vWorld.y, w = fwidth(puff) + 0.1; c = mix(c, mix(uFar, uFoam, 0.18), smoothstep(-w, w, puff - 2.0) * 0.55);
  put(vec4(c, 0.0), vNormalV, vDepth, 901.0);
}`, {}, { side: THREE.DoubleSide })); curtain.frustumCulled = false; far.add(curtain);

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
void main() { vec2 at = vec2(-vSpan / 58.0, vUv2.y); vec4 t = texture(uTown, at); if (t.a < 0.5) discard; float fire = smoothstep(0.55, 0.75, t.r - t.b * 0.6), blink = 0.85 + 0.15 * sin(uTime * 1.7 + floor(vSpan) * 2.4);
  put(vec4(mix(mix(t.rgb, uFar, 0.3), t.rgb * blink * 1.1, fire), fire), vNormalV, vDepth, 903.0); }`, { uTown: { value: vesper() } }, { side: THREE.DoubleSide })); roofs.frustumCulled = false; far.add(roofs);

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
  return { group, setHour, update(dt, { x = 0, z = 0 } = {}) { dome.position.set(x, 0, z); far.position.set(x * FOLLOW.x, 0, (z - STILL) * (z > STILL ? FOLLOW.south : FOLLOW.north)); } };
}

function join(list) {
  const out = new THREE.BufferGeometry(), index = []; let from = 0; const data = { position: [], uv: [], span: [], normal: [] };
  for (const g of list) { for (const k in data) for (const v of g.attributes[k].array) data[k].push(v); for (const i of g.index.array) index.push(i + from); from += g.attributes.position.count; }
  for (const k in data) out.setAttribute(k, new THREE.Float32BufferAttribute(data[k], { uv: 2, span: 1 }[k] ?? 3)); out.setIndex(index); return out;
}
