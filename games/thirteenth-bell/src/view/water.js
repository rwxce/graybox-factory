// The water in the streets, the wet ground under it, and the walls of sea across the streets that are still closed.
//   createWater({ plan, cobbles, quality }) -> { surface, floor(geometry), mouth(width), ripple(x, z, strength), bodies, update(dt, level) }
// Nothing is drawn twice: each point of the water walks its reflection over a small map of the city (how high the roofs are),
// finds a house or the sky, and adds broken streaks for the moon, the windows and the carried ember.
import * as THREE from "three";
import { AIR, LAMPS, air, hex3 } from "./ink.js";
import { BLOCKS } from "../sim/map.js";
import { LAY, SEA, SKYNAMES, VEIL, heavens } from "./sky.js";

const RINGS = 12, BODIES = 4; // fixed: sizes of arrays in the shader
const CANALS = BLOCKS.filter((b) => b.kind === "canal").map(({ x, z }) => { const far = x[1] > 50 ? 9 : 0; return new THREE.Vector4((x[0] + x[1] + far) / 2, (z[0] + z[1]) / 2, (x[1] - x[0] + far) / 2, (z[1] - z[0]) / 2); }); // middle and half sizes; the one that ends in a wall has no edge there
const LIFE = 2.6; // fixed: seconds a ring takes to open and fade

const VERT = "out vec3 vWorld; out float vDepth; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vec4 mv = viewMatrix * w; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }";
/** Soft noise, and brush strokes lying on water: any other water uses them too. */
export const STROKES = /* glsl */ `float dice(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1.0, 0.0), vec2(12.99, 78.23)), dot(i + vec2(0.0, 1.0), vec2(12.99, 78.23)), dot(i + 1.0, vec2(12.99, 78.23)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float around(float turn, float n, float y) { vec2 p = vec2(turn * n, y), i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float x0 = mod(i.x, n), x1 = mod(i.x + 1.0, n); vec4 h = fract(sin(vec4(dot(vec2(x0, i.y), vec2(12.99, 78.23)), dot(vec2(x1, i.y), vec2(12.99, 78.23)), dot(vec2(x0, i.y + 1.0), vec2(12.99, 78.23)), dot(vec2(x1, i.y + 1.0), vec2(12.99, 78.23)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); } // the same all the way round, with no seam where the circle closes
/** Brush strokes lying on the water, one over another: thin lenses with a soft edge. off: aside, row: down the picture, wide: half a path, gaps: how many are missing. */
float strokes(float off, float row, float wide, float seed, float gaps) {
  float sum = 0.0;
  for (int k = 0; k < 2; k++) {
    float r = row + float(k) * 0.47 + 0.16 * sin(off / wide * 2.1 + row * 0.7 + seed + uTime * 0.7), i = floor(r), f = fract(r) - 0.5, id = i * 1.7 + seed * 13.0 + float(k) * 71.0;
    float middle = (dice(id) - 0.5) * wide * 1.1 + sin(uTime * (0.5 + dice(id + 3.0)) + i) * wide * 0.16, half2 = wide * (0.28 + 0.85 * dice(id + 9.0)), x = (off - middle) / half2, lens = 1.0 - x * x - 5.6 * f * f, w = max(0.10, fwidth(f) * 2.2);
    sum = max(sum, smoothstep(-w, w * 1.6, lens - 0.12) * smoothstep(gaps - 0.08, gaps + 0.08, dice(id + 17.0)));
  }
  return sum;
}`;
const FRAG = /* glsl */ `
uniform sampler2D uPlan, uStones; uniform vec4 uPlanAt, uRings[RINGS], uBodies[BODIES], uCanals[2]; uniform float uFilm, uDry; uniform mat4 viewMatrixInverse;
in vec3 vWorld; in float vDepth; ${SKYNAMES}
vec4 plan(vec2 p) { return texture(uPlan, (p - uPlanAt.xy) / uPlanAt.zw); }
${STROKES}
void main() {
  vec3 eye = cameraPosition - vWorld; float dist = length(eye); vec3 V = eye / dist; vec2 p = vWorld.xz, along = normalize(V.xz + 1e-4), across = vec2(-along.y, along.x);
  vec4 here = plan(p); float toWall = here.g * 4.0, ground = here.b * 4.0 - 3.0, depth = uFilm > 0.0 ? uFilm : max(vWorld.y - ground, 0.0);
  #ifndef FLOOR
  if (here.a > 0.6) discard; // under a house nobody sees it
  #endif
  // The ground, seen through the water and bent by it.
  vec2 below = p - along * depth * (length(V.xz) / max(0.35, V.y)) * 0.55; vec4 stone = texture(uStones, below / 3.2);
  float big = texture(uPaint, p * 0.05).b, far = smoothstep(4.0, 30.0, dist);
  // The skin of the water. Lines of it lie across the eye, thinner towards the horizon: every reflection is cut and pushed aside by them.
  float t = uTime, high = max(0.05, cameraPosition.y - vWorld.y), q = high / max(0.2, length(eye.xz)), rows = 105.0 * pow(q, 0.68), round2 = atan(eye.x, eye.z) / 6.2831853 + 0.5;
  float a = texture(uPaint, p * vec2(0.16, 0.13) + vec2(t * 0.010, t * 0.006)).r;
  float wave = around(round2, 57.0, rows * 0.33 - t * 0.35) - 0.5, chop = around(round2, 163.0, rows * 0.7 + t * 0.6 + 40.0) - 0.5, shove = around(round2, 19.0, rows * 0.5 + t * 0.5 + 90.0) - 0.5;
  float calm = mix(0.45, 1.0, smoothstep(0.02, 0.3, depth)), ring = 0.0, line = 0.0;
  for (int i = 0; i < RINGS; i++) { vec4 r = uRings[i]; if (r.w <= 0.0) continue; float d = length(p - r.xy), age = r.z / ${LIFE.toFixed(1)}, R = 0.08 + r.z * 0.85, fade = (1.0 - age) * (1.0 - age) * r.w; for (int k = 0; k < 3; k++) { float e = abs(d - R + float(k) * 0.2) , w = 0.008 + 0.0022 * dist; ring += (d - R + float(k) * 0.2) * smoothstep(0.09, 0.0, e) * 9.0 * fade; line = max(line, smoothstep(w * 1.9, w * 0.7, e) * fade * (k == 0 ? 1.0 : 0.6)); } }
  for (int i = 0; i < BODIES; i++) { vec4 q4 = uBodies[i]; if (q4.w <= 0.0) continue; float d = length((p - q4.xy) + across * (a - 0.5) * 0.2); for (int k = 0; k < 3; k++) { float R = q4.z * (1.05 + float(k) * 0.42) + 0.05 * sin(t * 1.4 - float(k)), w = 0.006 + 0.0018 * dist; line = max(line, smoothstep(w * 2.0, w * 0.4, abs(d - R)) * (0.8 - 0.27 * float(k)) * smoothstep(0.30, 0.42, texture(uPaint, p * 0.35 + float(k) * 0.3).r)); } }
  vec2 slope = (along * (wave * 0.34 + chop * 0.14 + ring * 0.3) + across * (shove * 0.16 + chop * 0.05 + ring * 0.08)) * calm;
  vec3 N = normalize(vec3(slope.x, 1.0, slope.y)), R = reflect(-V, N); R.y = abs(R.y) + 0.004; R = normalize(R);

  // What it mirrors: walk until a roof is higher than the ray.
  float s = 0.35, hit = 0.0, top = 0.0, reach = 90.0;
  for (int i = 0; i < STEPS; i++) { vec3 o = vWorld + R * s; float roof = plan(o.xz).r * 16.0; if (o.y > 17.0) break; if (roof > max(0.3, o.y + 0.05)) { hit = clamp((roof - o.y) * 1.2 + 0.25, 0.0, 1.0); top = max(o.y, 0.0) / roof; reach = s; break; } s *= GROW; s += 0.12; }
  float sky = smoothstep(0.0, 0.7, R.y);
  vec3 above = mix(mix(uLow, uFar, 0.3) * 0.92, uTop * 1.05, smoothstep(0.0, 0.42, R.y));
  float seaward = smoothstep(0.55, 0.9, dot(normalize(R.xz), normalize(uMoonAt.xz + vec2(-0.25, 0.0)))); above = mix(above, uSeaMid * 0.62, smoothstep(0.46, 0.30, R.y) * seaward * 0.6);
  vec3 at3 = vWorld + R * s; float bay = soft(vec2((at3.x + at3.z) * 0.55, 3.0)), pane = smoothstep(0.58, 0.64, soft(vec2((at3.x + at3.z) * 1.3, floor(at3.y * 0.45) * 5.0))); vec3 house = mix(uSeaDeep * 0.30, uSeaDeep * 0.62 + uShade * 0.10, 0.25 + 0.5 * bay + 0.25 * top) * mix(1.0, 0.72, pane); // fronts of different tones, with their windows
  vec3 mirror = mix(above, mix(house, uMist, 0.62 * smoothstep(8.0, 60.0, reach + dist)), hit); float glow = 0.0, moonlit = 0.0;
  // The moon: a path of its own light straight under it, in strokes, wider where it is near you.
  vec2 under2 = normalize(uMoonAt.xz); float ahead = dot(-eye.xz, under2), aside = dot(-eye.xz, vec2(-under2.y, under2.x));
  if (ahead > 0.0) { float edge = 0.012 + 0.085 * pow(min(q, 0.9), 0.75), open2 = 1.0 - 0.75 * hit; moonlit = strokes(aside / max(0.3, length(eye.xz)), rows, edge, 3.0, 0.34) * open2 * uMoonOut * smoothstep(1.6, 0.6, q); }
  // The windows: warm strokes on the line between you and the light, where the ray would find it. The lamp of the way out (reach 8 or more) lies along the whole street; those of the bridge (over 4.3) are small and stand close, so theirs is a thin one.
  for (int i = 0; i < LAMPS; i++) {
    vec4 l = uLamps[i]; if (l.w <= 0.0) continue; vec2 to = l.xz - cameraPosition.xz; float far2 = length(to), run = dot(-eye.xz, to / max(far2, 0.01)); if (run <= 0.0) continue;
    float off = dot(-eye.xz, vec2(-to.y, to.x) / max(far2, 0.01)) / max(0.3, length(eye.xz)), up = l.y - vWorld.y, at = far2 * high / (high + up), stretch = smoothstep(at * 0.42, at * 0.8, run) * smoothstep(far2 * 1.02, far2 * 0.86, run);
    float w = strokes(off, rows, 0.55 / max(l.w > 4.3 && l.w < 8.0 ? 9.0 : 2.0, far2) + 0.012, 11.0 + float(i), 0.25) * stretch * max(smoothstep(26.0, 9.0, far2), step(8.0, l.w)) * smoothstep(0.5, 2.5, l.w); mirror = mix(mirror, mix(uEmberColor, l.w < 8.0 ? vec3(0.80, 0.42, 0.18) : vec3(1.0, 0.80, 0.42), 0.45), w * (l.w < 8.0 ? 0.72 : 0.92)); glow += w * 0.12;
  }
  // The ember in the hand: strokes that run away from you, as a painter would draw it, dying out with its reach.
  float burn = 0.0;
  if (uEmber.w > 0.0) {
    vec2 out2 = normalize(uEmber.xz - cameraPosition.xz + 1e-4); out2 = mat2(0.978, 0.208, -0.208, 0.978) * out2; float run = dot(-eye.xz, out2), off = dot(-eye.xz, vec2(-out2.y, out2.x)) / max(0.3, length(eye.xz));
    float big = clamp(uEmber.w / 9.0, 0.3, 1.0), fade = smoothstep(uEmber.w * 2.6, uEmber.w * 0.5, run) * smoothstep(0.2, 1.0, run);
    burn = strokes(off, rows, (0.012 + 0.055 * min(q, 0.8)) * (0.75 + 0.5 * big), 5.0, 0.28) * fade; glow += burn * 0.22;
  }
  // Whoever stands in it: a dark shape hanging from the feet.
  for (int i = 0; i < BODIES; i++) { vec4 q4 = uBodies[i]; if (q4.w <= 0.0) continue; vec2 d = q4.xy - p, rx = normalize(R.xz); float k = dot(d, rx), side = abs(dot(d, vec2(-rx.y, rx.x))), y = k * R.y / max(0.02, length(R.xz)); if (k > 0.0) mirror = mix(mirror, mix(vec3(0.030, 0.045, 0.060), vec3(0.42, 0.41, 0.36), smoothstep(0.60, 0.70, soft(vec2(rows * 0.35, side * 9.0 + float(i)))) * smoothstep(0.35, 0.7, y) * 0.55), smoothstep(q4.z * 1.15, q4.z * 0.85, side + shove * 0.3) * smoothstep(q4.w + 0.1, q4.w - 0.1, y) * 0.9); }

  // The cobbles lie under it: dark, clearest at your feet and where it is shallow, gone a few metres away.
  vec3 n = vec3(0.0, 1.0, 0.0); float fire = warm(vWorld, n, 0.5); vec3 rock = stone.rgb * mix(uShade, uLight, 0.12) * mix(1.0, 0.8, smoothstep(0.48, 0.52, big));
  rock = mix(rock, fired(stone.rgb) * 0.8, fire * 0.65);
  float lens = 1.0 - pow(clamp(1.0 - V.y, 0.0, 1.0), 2.4); vec3 deep = uSeaDeep * mix(0.42, 0.62, far);
  vec3 under = mix(rock * vec3(0.92, 1.12, 1.14), deep, 1.0 - exp(-depth * (2.2 + 4.0 * far)));
  float film = smoothstep(stone.a * 0.075 + 0.006, stone.a * 0.075 - 0.016, depth - 0.02 + (big - 0.5) * 0.05); // 1 where the crown is dry
  float shine = mix(0.96, 0.24, lens) * mix(1.0, mix(0.30, 0.8, far), film); shine *= 1.0 - uDry * mix(0.93, 0.6, film < 0.5 ? 1.0 : 0.0);
  float laid = (1.0 - film * 0.75) * (1.0 - uDry * 0.85);
  vec3 c = mix(mix(under, rock, film), mirror, shine);
  // The pool of the lantern on the wet paving: two rings with an edge, the bright one where she stands, as wide as the light is strong.
  if (uEmber.w > 0.0) {
    float gone = length((vWorld - uEmber.xyz) * vec3(1.0, 0.4, 1.0)) + (big - 0.5) * 0.9 + (a - 0.5) * 0.4, w = fwidth(gone) + 0.06, near2 = uEmber.w * 0.75 + 2.4, out3 = uEmber.w * 1.1 + 3.2, pool = 0.40 * smoothstep(out3 + w, out3 - w, gone) + 0.34 * smoothstep(near2 + w, near2 - w, gone) + 0.26 * smoothstep(near2, 1.0, gone);
    float thin = exp(-max(0.0, depth - 0.1) * 4.5); // where the water is deep the stones are not seen: only its skin warms
    pool *= smoothstep(0.0, 5.0, uEmber.w); c = mix(c, fired(stone.rgb) * 1.3 + mirror * 0.25 + vec3(0.060, 0.031, 0.010), pool * (0.66 + 0.16 * film) * thin * (1.0 - uDry * 0.6));
    c = mix(c, c * vec3(1.35, 1.0, 0.72) + vec3(0.030, 0.014, 0.0), pool * 0.6 * (1.0 - thin));
  }
  // Pen strokes of pale sky on the crests, sparse.
  float cell = floor(round2 * 44.0), ink2 = strokes(fract(round2 * 44.0) - 0.5, rows * 1.25 + cell * 3.7, 0.26, 21.0 + mod(cell, 31.0), 0.86); c = mix(c, mix(uMistLow, uLow, 0.45), ink2 * 0.20 * laid * smoothstep(1.2, 0.35, q));
  c = mix(c, uMoonColor * vec3(0.62, 0.86, 0.87), moonlit * 0.82 * laid); c = mix(c, mix(uEmberColor, vec3(0.90, 0.43, 0.15), 0.5), burn * 0.88 * laid);
  // Where it meets a wall: a pale line and its dark one, moving in and out.
  float lap = toWall + (a - 0.5) * 0.3 + sin(t * 0.9 + a * 9.0) * 0.02, lw = 0.012 + dist * 0.0016; float shore = (1.0 - uDry) * smoothstep(0.01, 0.05, depth);
  c = mix(c, c * 0.45, smoothstep(0.34, 0.1, lap) * 0.6 * shore); c = mix(c, uMistLow, smoothstep(lw * 1.6, lw * 0.6, abs(lap - 0.14)) * 0.5 * shore); c = mix(c, uMistLow, smoothstep(lw * 1.4, lw * 0.5, abs(lap - 0.33)) * 0.2 * shore);
  // The edge of the canal, under the sea: the water breaks on it in a pale broken line, wide enough to be found from the other side of the street.
  #ifndef FLOOR
  float brim = 99.0, side2 = 0.0; for (int i = 0; i < 2; i++) { vec2 d = abs(p - uCanals[i].xy) - uCanals[i].zw; float e = min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); if (abs(e) < abs(brim)) { brim = e; side2 = d.x > d.y ? p.y : p.x; } }
  if (abs(brim) < 1.4 && uDry < 0.5) {
    float push = (soft(vec2(side2 * 0.8, t * 0.35)) - 0.5) * 0.34, n2 = soft(vec2(side2 * 2.3 + t * 0.25, brim * 5.0 - t * 0.5)), n3 = soft(vec2(side2 * 6.0 - t * 0.3, brim * 13.0 + t * 0.4)), e = abs(brim + push), w = 0.05 + dist * 0.004;
    float crest = smoothstep(w, -w, e - 0.05 - dist * 0.006 - 0.16 * (n2 * 0.65 + n3 * 0.35) + 0.05), trail = smoothstep(0.62, 0.70, n2 * 0.6 + n3 * 0.4) * smoothstep(0.85, 0.2, e);
    float foam2 = max(crest * smoothstep(0.24, 0.36, n2 * 0.6 + n3 * 0.4 + 0.012 * dist), trail * 0.6); c = mix(c, c * 0.55, smoothstep(0.9, 0.2, abs(brim - 0.35)) * 0.45); c = mix(c, mix(uMistLow, uFoam, 0.45), foam2 * 0.8);
  }
  #endif
  c = mix(c, uInk, smoothstep(0.0, 0.7, line) * 0.0 + clamp(line * 0.35, 0.0, 1.0)); c = mix(c, mix(uFoam, uEmberColor, clamp(fire, 0.0, 1.0) * 0.5), clamp(line, 0.0, 1.0) * 0.75);
  put(vec4(mist(c, vWorld, vDepth), glow), mat3(viewMatrix) * n, vDepth, 900.0);
}`;

export function createWater({ plan, cobbles, quality = 2 }) {
  const rings = Array.from({ length: RINGS }, () => new THREE.Vector4()), bodies = Array.from({ length: BODIES }, () => new THREE.Vector4()); let next = 0; const level = { value: 0 };
  const shared = { ...air, ...heavens, uPlan: { value: plan.texture }, uPlanAt: { value: new THREE.Vector4(plan.x, plan.z, plan.wide, plan.deep) }, uStones: { value: cobbles }, uRings: { value: rings }, uBodies: { value: bodies }, uCanals: { value: CANALS }, uDry: { value: 0 } };
  const make = (film, floor) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: AIR + FRAG, defines: { RINGS, BODIES, STEPS: quality > 1 ? 18 : 9, GROW: quality > 1 ? "1.26" : "1.6", ...(floor ? { FLOOR: "" } : {}) }, uniforms: { ...shared, uFilm: { value: film } }, ...(floor ? { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 } : {}) });
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(plan.wide, plan.deep, 1, 1).rotateX(-Math.PI / 2).translate(plan.x + plan.wide / 2, 0, plan.z + plan.deep / 2), make(0, false)); surface.name = "water";
  const mouths = [];
  return {
    surface, bodies, shared,
    /** The ground itself, wet: the same shader with a skin of water. */
    floor: (geometry) => { const m = new THREE.Mesh(geometry, make(0.012, true)); m.name = "ground"; return m; },
    /** A wall of sea `wide` across, facing +z, 15 m high, less in an alley. `drop` 0 stands, 1 has fallen. */
    mouth(wide, tall = 0, size = 0.3) {
      const high = tall || (wide > 9 ? 15 : 9.5), g = new THREE.PlaneGeometry(wide, high, Math.ceil(wide) * 4, 14).translate(0, high / 2, 0), at = g.attributes.position; // fixed: over the roofs of its street
      for (let i = 0; i < at.count; i++) { const v = at.getY(i) / high, u = at.getX(i) / wide; at.setZ(i, -0.55 + 0.75 * (1 - v) ** 3 + 0.5 * v ** 4 + 0.16 * Math.sin(u * 9 + v * 4)); at.setY(i, at.getY(i) * (1 + 0.022 * Math.sin(at.getX(i) * 1.1) + 0.013 * Math.sin(at.getX(i) * 2.9 + 1) + 0.006 * Math.sin(at.getX(i) * 6.7))); } g.computeVertexNormals();
      for (let i = 0; i < at.count; i++) { const x = at.getX(i), rib = (q) => 0.22 * Math.sin(q * 1.15 + 1.6 * Math.sin(q * 0.3)) + 0.12 * Math.sin(q * 2.7 + 1), v = g.attributes.uv.getY(i); at.setZ(i, at.getZ(i) + rib(x) * (1 - v * v)); g.attributes.uv.setX(i, Math.max(-1, Math.min(1, (rib(x + 0.15) - rib(x - 0.15)) * 3.2))); } g.computeVertexNormals();
      const drop = { value: 0 }, material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...air, ...heavens, uDrop: drop, uFootAt: level, uBank: { value: 1000 } }, vertexShader: "out vec3 vWorld, vNormalV; out float vDepth, vAt, vUp, vRib; uniform float uDrop, uBank; void main() { vAt = position.x; vUp = uv.y; vRib = uv.x; float side = smoothstep(uBank - 1.7, uBank + 0.5, abs(position.x) + 0.35 * sin(position.x * 1.7 + 1.0)) * smoothstep(0.10, 0.75, uDrop); /* along the walls it is lowest and runs ahead: no straight end */ vec4 w = modelMatrix * vec4(position.x, position.y * (1.0 - 0.85 * side) * (1.0 - pow(uDrop, 1.0 + 0.09 * sin(position.x * 0.9 + 0.6) + 0.04 * sin(position.x * 2.3))), position.z + 1.9 * side, 1.0); /* it falls in tongues, some before others */ vWorld = w.xyz; vNormalV = normalMatrix * normal; vec4 mv = viewMatrix * w; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }",
        fragmentShader: `${AIR}\nin vec3 vWorld, vNormalV; in float vDepth, vAt, vUp, vRib; uniform float uDrop, uFootAt, uBank; ${SKYNAMES}\n${SEA}
void main() { if (uDrop > 0.02 && 1.0 - vUp < 0.02 + 0.55 * uDrop * max(0.0, texture(uPaint, vec2(vAt * 0.13, vUp * 0.5 - uTime * 0.12)).b * 0.6 + texture(uPaint, vec2(vAt * 0.5 + 0.3, vUp * 1.4 - uTime * 0.2)).b * 0.4 - 0.34)) discard; /* falling, its edge is torn spray and no hem */
  vec3 c = standing(vAt + 31.0, vUp * ${high.toFixed(1)} + uDrop * 9.0, ${high.toFixed(1)} + uDrop * 9.0, ${size.toFixed(2)}, vRib, 0.25);
  // Inside, dark shapes of the street still under it.
  float street = step(0.0, 0.5 + 0.5 * sin(vAt * 0.9 + 2.0) * 0.4 + texture(uPaint, vec2(floor(vAt * 0.45) * 0.17, 0.4)).r * 9.0 - vWorld.y + 1.0) ; c = mix(c, uSeaDeep * 0.8, street * ${tall ? "0.0" : "0.35"});
  float fire = warm(vWorld, vec3(0.0, 0.3, 0.0), 0.5); c = mix(c, c * 0.5 + uEmberColor * 0.35, fire * 0.5);
  float puff = texture(uPaint, vec2(vAt * 0.07, vWorld.y * 0.05 - uTime * 0.05)).b, foot = vWorld.y - uFootAt - puff * 1.1 - texture(uPaint, vec2(vAt * 0.23 + 0.1, vWorld.y * 0.13 - uTime * 0.16)).r * 1.5 - texture(uPaint, vec2(vAt * 0.9, vWorld.y * 0.5 - uTime * 0.3)).r * 0.5 + 1.15, w = fwidth(foot) + 0.01; c = mix(c, mix(uSeaLit, uMistLow, 0.6), (1.0 - smoothstep(-w, w, foot - 0.45)) * 0.6); c = mix(c, uFoam * 0.8, (1.0 - smoothstep(-w, w, foot)) * 0.85);
  { float n3 = texture(uPaint, vec2(vAt * 0.35, vWorld.y * 0.22 - uTime * 0.25)).b, b2 = abs(vAt) - uBank + n3 * 1.5; c = mix(c, uFoam * 0.8, smoothstep(0.62, 0.70, b2) * 0.85); c = mix(c, mix(uSeaLit, uMistLow, 0.6), smoothstep(0.25, 0.35, b2) * (1.0 - smoothstep(0.62, 0.70, b2)) * 0.5); } // it breaks on the walls at its sides
  put(vec4(mist(c, vWorld, vDepth * 0.7), 0.0), vNormalV, vDepth, 904.0); }` });
      const mesh = new THREE.Mesh(g, material); mesh.drop = drop; mesh.bank = material.uniforms.uBank;
      // Its foot, torn at the sides so that it never ends in a square corner: foam thrown out on the water, and mist standing over it, so there is no line where one ends and the other begins.
      const out = Math.min(9, wide * 0.9), up = Math.min(4.5, wide * 0.8), foot = new THREE.PlaneGeometry(wide, 1, 1, 9), fp = foot.attributes.position, fu = foot.attributes.uv; // rows 0 to 4 lie on the water, from the wall outwards; 5 to 9 stand a metre before it, and begin at nothing
      for (let i = 0; i < fp.count; i++) { const row = Math.round(fu.getY(i) * 9), up2 = (row - 5) / 4, off = 1 - row / 4; fp.setY(i, row > 4 ? 0.04 + up2 * up : 0.04); fp.setZ(i, row > 4 ? 1 : off * (out + 1)); fu.setY(i, row > 4 ? 0.5005 + up2 * 0.4995 : 0.5 - off * 0.5); }
      const haze = new THREE.Mesh(foot, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...VEIL, uniforms: material.uniforms, vertexShader: "out vec3 vWorld; out vec2 vAt; uniform float uFootAt; void main() { vAt = vec2(position.x, uv.y); vec4 w = modelMatrix * vec4(position, 1.0); w.y += uFootAt; vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: `${AIR}\nin vec3 vWorld; in vec2 vAt; uniform float uDrop, uFootAt; ${SKYNAMES}\n${SEA}${LAY}
void main() { float t = uTime, out2 = clamp((0.5 - vAt.y) * 2.0, 0.0, 1.0), rise = clamp((vAt.y - 0.5) * 2.0, 0.0, 1.0), far2 = out2 * ${out.toFixed(2)}, y = rise * ${up.toFixed(2)}; vec3 pale = mix(uMistLow, uFoam, 0.25);
  float n = 0.6 * seaN(vec2(vAt.x * 0.45 - y * 0.2, y * 0.5 - t * 0.3)) + 0.4 * seaN(vec2(vAt.x * 1.3, y * 1.2 - t * 0.8)), mistA = vAt.y > 0.5 ? smoothstep(0.0, 0.3, rise) * smoothstep(0.0, 0.7, 0.85 - rise * 1.25 + (n - 0.5) * 1.1) : smoothstep(1.0, 0.0, out2);
  float f = 0.6 * seaN(vec2(vAt.x * 0.8, far2 * 1.5 - t * 0.7)) + 0.4 * seaN(vec2(vAt.x * 2.3, far2 * 4.0 - t * 1.4)), e = f - 0.30 - out2 * 0.55, w = fwidth(e) + 0.02, foam = vAt.y > 0.5 ? 0.0 : smoothstep(-w, w, e) * 0.8;
  lay(mix(mist(pale, vWorld, distance(vWorld, cameraPosition) * 0.7), uFoam * 0.86, foam * 0.8), max(mistA * 0.75, foam) * (1.0 - uDrop) * smoothstep(0.05, ${Math.min(1.5, wide * 0.4).toFixed(2)}, ${(wide / 2).toFixed(2)} - abs(vAt.x) - out2 * 0.5 + (n - 0.5) * 0.9 * step(0.05, ${(wide / 2).toFixed(2)} - abs(vAt.x)))); }` })); haze.renderOrder = 4; haze.frustumCulled = false; mesh.add(haze);
       mouths.push(mesh); return mesh;
    },
    ripple(x, z, strength = 1) { const r = rings[next = (next + 1) % RINGS]; r.set(x, z, 0.001, Math.min(1.5, strength)); },
    update(dt, height, dry) { surface.position.y = level.value = height; shared.uDry.value = dry ? 1 : 0; for (const r of rings) if (r.w > 0) { r.z += dt; if (r.z > LIFE) r.w = 0; } },
  };
}
