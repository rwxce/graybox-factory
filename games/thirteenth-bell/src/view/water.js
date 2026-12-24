// The water in the streets, the wet ground under it, and the walls of sea across the streets that are still closed.
//   createWater({ plan, cobbles, quality }) -> { surface, floor(geometry), mouth(width), ripple(x, z, strength), bodies, update(dt, level) }
// Nothing is drawn twice: each point of the water walks its reflection over a small map of the city (how high the roofs are),
// finds a house or the sky, and adds broken streaks for the moon, the windows and the carried ember.
import * as THREE from "three";
import { AIR, LAMPS, air, hex3 } from "./ink.js";
import { SEA, SKYNAMES, heavens } from "./sky.js";

const RINGS = 12, BODIES = 4; // fixed: sizes of arrays in the shader
const LIFE = 2.6; // fixed: seconds a ring takes to open and fade

const VERT = "out vec3 vWorld; out float vDepth; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vec4 mv = viewMatrix * w; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }";
const FRAG = /* glsl */ `
uniform sampler2D uPlan, uStones; uniform vec4 uPlanAt, uRings[RINGS], uBodies[BODIES]; uniform float uFilm, uDry; uniform mat4 viewMatrixInverse;
in vec3 vWorld; in float vDepth; ${SKYNAMES}
vec4 plan(vec2 p) { return texture(uPlan, (p - uPlanAt.xy) / uPlanAt.zw); }
void main() {
  vec3 eye = cameraPosition - vWorld; float dist = length(eye); vec3 V = eye / dist; vec2 p = vWorld.xz, along = normalize(V.xz + 1e-4), across = vec2(-along.y, along.x);
  vec4 here = plan(p); float toWall = here.g * 4.0, ground = here.b * 4.0 - 3.0, depth = uFilm > 0.0 ? uFilm : max(vWorld.y - ground, 0.0);
  #ifndef FLOOR
  if (here.a > 0.6) discard; // under a house nobody sees it
  #endif
  // The ground, seen through the water and bent by it.
  vec2 below = p - along * depth * (length(V.xz) / max(0.35, V.y)) * 0.55; vec4 stone = texture(uStones, below / 3.2);
  float big = texture(uPaint, p * 0.05).b, far = smoothstep(4.0, 30.0, dist);
  // The skin of the water: slow swell and small chop, in flat steps, pushed along the eye so lights break into streaks.
  float t = uTime, a = texture(uPaint, p * vec2(0.16, 0.13) + vec2(t * 0.010, t * 0.006)).r, b = texture(uPaint, p.yx * vec2(0.37, 0.31) - vec2(t * 0.017, t * 0.009)).r, c2 = texture(uPaint, p * 0.93 + vec2(-t * 0.02, t * 0.024)).r;
  float swell = (a - 0.5) * 0.55 + (b - 0.5) * 0.5 + (c2 - 0.5) * 0.35 * (1.0 - far), calm = mix(0.35, 1.0, smoothstep(0.02, 0.3, depth)), ring = 0.0, line = 0.0;
  for (int i = 0; i < RINGS; i++) { vec4 r = uRings[i]; if (r.w <= 0.0) continue; float d = length(p - r.xy), age = r.z / ${LIFE.toFixed(1)}, R = 0.08 + r.z * 0.85, fade = (1.0 - age) * (1.0 - age) * r.w; for (int k = 0; k < 3; k++) { float e = abs(d - R + float(k) * 0.2) , w = 0.008 + 0.0022 * dist; ring += (d - R + float(k) * 0.2) * smoothstep(0.09, 0.0, e) * 9.0 * fade; line = max(line, smoothstep(w * 1.9, w * 0.7, e) * fade * (k == 0 ? 1.0 : 0.6)); } }
    for (int i = 0; i < BODIES; i++) { vec4 q = uBodies[i]; if (q.w <= 0.0) continue; float d = length((p - q.xy) + across * (a - 0.5) * 0.2); for (int k = 0; k < 3; k++) { float R = q.z * (1.05 + float(k) * 0.42) + 0.05 * sin(t * 1.4 - float(k)), w = 0.007 + 0.0022 * dist; line = max(line, smoothstep(w * 1.7, w * 0.6, abs(d - R)) * (0.85 - 0.27 * float(k)) * step(0.36, texture(uPaint, p * 0.7 + float(k)).r)); } }
  swell = floor(swell * 14.0 + 0.5) / 14.0 + ring * 0.35;
  vec2 slope = along * swell * 0.55 * calm + across * ((floor(b * 11.0) / 11.0 - 0.5) * 0.5 + (c2 - 0.5) * 0.16 + ring * 0.08) * calm;
  vec3 N = normalize(vec3(slope.x, 1.0, slope.y)), R = reflect(-V, N); R.y = abs(R.y) + 0.004; R = normalize(R);

  // What it mirrors: walk until a roof is higher than the ray.
  float s = 0.25 + 0.3 * c2, hit = 0.0, top = 0.0, reach = 90.0;
  for (int i = 0; i < STEPS; i++) { vec3 q = vWorld + R * s; float roof = plan(q.xz).r * 16.0; if (q.y > 17.0) break; if (roof > max(0.3, q.y + 0.05)) { hit = 1.0; top = max(q.y, 0.0) / roof; reach = s; break; } s *= GROW; s += 0.12; }
  float az = max(0.0, dot(normalize(R.xz), normalize(uMoonAt.xz))), sky = smoothstep(0.0, 0.7, R.y);
  vec3 above = mix(mix(uLow, uFar, 0.35), uTop, sky) * 0.86; above = mix(above, uSeaMid * 0.8, smoothstep(0.42, 0.34, R.y) * 0.45 * (1.0 - smoothstep(0.97, 1.0, az) * 0.4));
  vec3 house = mix(vec3(0.036, 0.074, 0.098), vec3(0.075, 0.135, 0.162), step(0.5, texture(uPaint, vec2(dot(vWorld.xz + R.xz * s, vec2(0.13)), 0.3)).r) * 0.7 + top * 0.3);
  vec3 mirror = mix(above, mix(house, uMist, 0.7 * smoothstep(6.0, 60.0, reach + dist)), hit); float glow = 0.0;
  // The moon, a broken column of flat dashes.
  float m = dot(normalize(vec3(R.x, R.y, R.z)), uMoonAt), dash = smoothstep(0.51, 0.535, b * 0.55 + c2 * 0.45 + 0.03 * far);
  float column = smoothstep(0.9982, 0.9988, dot(normalize(R.xz), normalize(uMoonAt.xz))) * smoothstep(0.30, 0.0, abs(R.y - uMoonAt.y)) * (1.0 - hit) * uMoonOut;
  mirror = mix(mirror, uMoonColor * vec3(0.72, 0.92, 0.9), clamp(smoothstep(0.985, 0.99, m) * 0.85 * dash + column * dash, 0.0, 1.0) * (1.0 - hit) * uMoonOut);
  // The windows: warm where the ray passes by the light.
  for (int i = 0; i < LAMPS; i++) { vec4 l = uLamps[i]; if (l.w <= 0.0) continue; vec3 d = l.xyz - vWorld; float k = dot(d, R); if (k <= 0.0) continue; vec3 o = d - R * k; float side = length(o.xz), w = smoothstep(1.0, 0.82, side + (c2 - 0.5) * 0.35) * smoothstep(1.5, 1.15, abs(o.y)) * smoothstep(20.0, 7.0, k) * step(k, reach + 2.2); w *= smoothstep(0.47, 0.50, b * 0.45 + c2 * 0.55); mirror = mix(mirror, uEmberColor * vec3(0.86, 0.72, 0.62), w * 0.8); glow += w * 0.12; }
  float burn = 0.0; // the ember in the hand: a long streak that runs away from you, as a painter would draw it.
  if (uEmber.w > 0.0) {
    vec2 out2 = normalize(uEmber.xz - cameraPosition.xz + 1e-4); out2 = mat2(0.978, 0.208, -0.208, 0.978) * out2; vec2 from = p - uEmber.xz; float run = dot(from, out2), off = abs(dot(from, vec2(-out2.y, out2.x)) + (floor(b * 9.0) / 9.0 - 0.5) * (0.30 + 0.05 * dist)), thick = 0.03 + 0.018 * dist;
    float streak = smoothstep(thick * 1.25, thick, off) * smoothstep(0.495, 0.515, c2 * 0.6 + b * 0.4) * smoothstep(uEmber.w * 1.7, uEmber.w * 0.7, run) * smoothstep(-0.4, 0.3, run);
    float near = smoothstep(0.35, 0.2, length(vec2(dot(from, vec2(-out2.y, out2.x)), run * 0.35) + (b - 0.5) * 0.35)); streak = max(streak * 0.85, near * step(0.45, c2) * 0.8); burn = streak; glow += streak * 0.25;
  }
  // Whoever stands in it: a dark shape hanging from the feet.
  for (int i = 0; i < BODIES; i++) { vec4 q = uBodies[i]; if (q.w <= 0.0) continue; vec2 d = q.xy - p, rx = normalize(R.xz); float k = dot(d, rx), side = abs(dot(d, vec2(-rx.y, rx.x))), y = k * R.y / max(0.02, length(R.xz)); if (k > 0.0) mirror = mix(mirror, vec3(0.045, 0.075, 0.095), smoothstep(q.z * 1.05, q.z * 0.9, side + (b - 0.5) * 0.25) * smoothstep(q.w + 0.1, q.w - 0.1, y) * 0.85); }

  // Wet stone: joints and hollows hold water, the crowns show through.
  vec3 n = vec3(0.0, 1.0, 0.0); float fire = warm(vWorld, n, stone.r + 0.2); vec3 rock = stone.rgb * mix(uShade, uLight, 0.22) * mix(1.0, 0.72, step(0.5, big));
  rock = mix(rock, stone.rgb * uEmberColor * 0.95, fire * 0.8);
  float lens = 1.0 - pow(clamp(1.0 - V.y, 0.0, 1.0), 3.0); vec3 deep = mix(vec3(0.030, 0.082, 0.105), uSeaDeep, 0.35);
  vec3 under = mix(rock * vec3(0.72, 0.92, 0.95), deep, 1.0 - exp(-depth * (1.7 + 2.6 * far)));
  float film = smoothstep(stone.a * 0.075 + 0.004, stone.a * 0.075 - 0.012, depth - 0.02 + (big - 0.5) * 0.05); // 1 where the crown is dry
  float shine = mix(0.97, 0.20, lens) * mix(1.0, mix(0.42, 0.9, far), film); shine *= 1.0 - uDry * mix(0.9, 0.55, film < 0.5 ? 1.0 : 0.0);
  vec3 c = mix(mix(under, rock, film), mirror, shine); c = mix(c, mix(uEmberColor, vec3(0.95, 0.42, 0.12), 0.4), burn * 0.85 * (1.0 - film * 0.5));
  // Thin dashes of light on the crests, far off: the pen strokes of the picture.
  float crest = smoothstep(0.012, 0.004, abs(a * 0.5 + b * 0.5 - 0.555)) * smoothstep(5.0, 14.0, dist) * (1.0 - film) * (1.0 - uDry); c = mix(c, mix(c, uMistLow, 0.5), crest * 0.7);
  // Where it meets a wall: a pale line and its dark one, moving in and out.
  float lap = toWall + (b - 0.5) * 0.16 + sin(t * 0.9 + a * 9.0) * 0.02, lw = 0.012 + dist * 0.0016; float shore = (1.0 - uDry) * smoothstep(0.01, 0.05, depth);
  c = mix(c, c * 0.45, smoothstep(0.34, 0.1, lap) * 0.6 * shore); c = mix(c, uMistLow, smoothstep(lw * 1.6, lw * 0.6, abs(lap - 0.14)) * 0.65 * shore * step(0.4, c2)); c = mix(c, uMistLow, smoothstep(lw * 1.4, lw * 0.5, abs(lap - 0.33)) * 0.3 * shore * step(0.5, a));
  c = mix(c, uInk, smoothstep(0.0, 0.7, line) * 0.0 + clamp(line * 0.35, 0.0, 1.0)); c = mix(c, mix(uFoam, uEmberColor, clamp(fire, 0.0, 1.0) * 0.5), clamp(line, 0.0, 1.0) * 0.75);
  put(vec4(mist(c, vWorld, vDepth), glow), mat3(viewMatrix) * n, vDepth, 900.0);
}`;

export function createWater({ plan, cobbles, quality = 2 }) {
  const rings = Array.from({ length: RINGS }, () => new THREE.Vector4()), bodies = Array.from({ length: BODIES }, () => new THREE.Vector4()); let next = 0; const level = { value: 0 };
  const shared = { ...air, ...heavens, uPlan: { value: plan.texture }, uPlanAt: { value: new THREE.Vector4(plan.x, plan.z, plan.wide, plan.deep) }, uStones: { value: cobbles }, uRings: { value: rings }, uBodies: { value: bodies }, uDry: { value: 0 } };
  const make = (film, floor) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: AIR + FRAG, defines: { RINGS, BODIES, STEPS: quality > 1 ? 18 : 9, GROW: quality > 1 ? "1.26" : "1.6", ...(floor ? { FLOOR: "" } : {}) }, uniforms: { ...shared, uFilm: { value: film } }, ...(floor ? { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 } : {}) });
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(plan.wide, plan.deep, 1, 1).rotateX(-Math.PI / 2).translate(plan.x + plan.wide / 2, 0, plan.z + plan.deep / 2), make(0, false)); surface.name = "water";
  const mouths = [];
  return {
    surface, bodies, shared,
    /** The ground itself, wet: the same shader with a skin of water. */
    floor: (geometry) => { const m = new THREE.Mesh(geometry, make(0.012, true)); m.name = "ground"; return m; },
    /** A wall of sea `wide` across, facing +z, 15 m high, less in an alley. `drop` 0 stands, 1 has fallen. */
    mouth(wide) {
      const high = wide > 9 ? 15 : 9.5, g = new THREE.PlaneGeometry(wide, high + 1.5, Math.ceil(wide), 14).translate(0, (high + 1.5) / 2, 0), at = g.attributes.position; // fixed: over the roofs of its street
      for (let i = 0; i < at.count; i++) { const v = at.getY(i) / high, u = at.getX(i) / wide; at.setZ(i, -0.55 + 0.75 * (1 - v) ** 3 + 0.5 * v ** 4 + 0.16 * Math.sin(u * 9 + v * 4)); } g.computeVertexNormals();
      const drop = { value: 0 }, material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...air, ...heavens, uDrop: drop, uFootAt: level }, vertexShader: "out vec3 vWorld, vNormalV; out float vDepth, vAt; void main() { vAt = position.x; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vNormalV = normalMatrix * normal; vec4 mv = viewMatrix * w; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }",
        fragmentShader: `${AIR}\nin vec3 vWorld, vNormalV; in float vDepth, vAt; uniform float uDrop, uFootAt; ${SKYNAMES}\n${SEA}
void main() { float high = ${high.toFixed(1)} * (1.0 - uDrop); vec4 s = standing(vAt + 31.0, vWorld.y + uDrop * 9.0, high + uDrop * 9.0, 0.3, -0.08); if (s.a < 0.0 || vWorld.y > high) discard; vec3 c = s.rgb;
  // Inside, dark shapes of the street still under it.
  float street = step(0.0, 0.5 + 0.5 * sin(vAt * 0.9 + 2.0) * 0.4 + texture(uPaint, vec2(floor(vAt * 0.45) * 0.17, 0.4)).r * 9.0 - vWorld.y + 1.0) ; c = mix(c, uSeaDeep * 0.8, street * 0.35);
  float fire = warm(vWorld, vec3(0.0, 0.3, 0.0), 0.5); c = mix(c, c * 0.5 + uEmberColor * 0.35, fire * 0.5);
  float puff = texture(uPaint, vec2(vAt * 0.07, vWorld.y * 0.05 - uTime * 0.05)).b, foot = vWorld.y - uFootAt - puff * 1.1 - texture(uPaint, vec2(vAt * 0.23 + 0.1, vWorld.y * 0.13 - uTime * 0.16)).r * 1.5 - texture(uPaint, vec2(vAt * 0.9, vWorld.y * 0.5 - uTime * 0.3)).r * 0.5 + 1.15, w = fwidth(foot) + 0.01; c = mix(c, mix(uSeaLit, uMistLow, 0.6), (1.0 - smoothstep(-w, w, foot - 0.45)) * 0.6); c = mix(c, uFoam * 0.8, (1.0 - smoothstep(-w, w, foot)) * 0.85);
  put(vec4(mist(c, vWorld, vDepth * 0.7), 0.0), vNormalV, vDepth, 904.0); }` });
      const mesh = new THREE.Mesh(g, material); mesh.drop = drop; mouths.push(mesh); return mesh;
    },
    ripple(x, z, strength = 1) { const r = rings[next = (next + 1) % RINGS]; r.set(x, z, 0.001, Math.min(1.5, strength)); },
    update(dt, height, dry) { surface.position.y = level.value = height; shared.uDry.value = dry ? 1 : 0; for (const r of rings) if (r.w > 0) { r.z += dt; if (r.z > LIFE) r.w = 0; } },
  };
}
