// How everything is drawn: two flat tones with a hard edge, painted surfaces, mist in layers, an ink line round it all.
// Colours are the ones you write: the whole view works in display colours, with no tone mapping (see frame.js).
//
//   ink({ color, map, ... })      a material that knows the moon, the ember, the lit windows, the mist and the water
//   dress(gltf.scene, opts)       turns what Blender exported into ink materials, by the name of each material
//   outline(mesh, width)          an ink contour that grows near and thins far, for figures and hands
//   air                           the uniforms everybody shares: write them once a frame
//
// Every material writes two pictures: the colour, whose alpha says how much it glows (0 for almost everything), and
// (normal, depth, id), from which frame.js draws the ink lines.
import * as THREE from "three";

export const LAMPS = 8; // fixed: the size of an array in the shaders

const v3 = (hex) => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
export const hex3 = v3;

/** What the whole world shares. */
export const air = {
  uTime: { value: 0 },
  uMoonDir: { value: new THREE.Vector3(0.35, 0.75, 0.55).normalize() }, // towards the moon
  uLight: { value: v3("#a9c4bd") }, // multiplies a surface in the light
  uShade: { value: v3("#31505f") }, // multiplies a surface in shadow
  uEmber: { value: new THREE.Vector4(0, 1, 0, 0) }, // the carried light: xyz, reach in metres
  uEmberColor: { value: v3("#ffab3d") },
  uLamps: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -100, 0, 0)) }, // lit windows near: xyz, reach
  uMist: { value: v3("#3f6a74") }, // the colour far things go to
  uMistLow: { value: v3("#7fa8a3") }, // the pale bank that lies on the ground
  uMistRange: { value: new THREE.Vector2(12, 95) },
  uMistBank: { value: new THREE.Vector2(2.2, 0.5) }, // height of the bank, strength
  uInk: { value: v3("#070d14") },
  uPaint: { value: null }, // brush noise, tiles
  uPen: { value: 1 }, // weight of the contours: a long lens would make them thicker
};

/** Brush noise: soft strokes in r, fine grain in g, wide blotches in b. Tiles, made once. */
function brush(size = 256) {
  const data = new Uint8Array(size * size * 4), rnd = mulberry(7), layers = [];
  const field = (cells) => { const g = Array.from({ length: cells * cells }, rnd); return (x, y) => { const X = x * cells, Y = y * cells, i = Math.floor(X), j = Math.floor(Y), f = X - i, h = Y - j, s = (t) => t * t * (3 - 2 * t), a = (p, q) => g[((q % cells) + cells) % cells * cells + ((p % cells) + cells) % cells]; return (a(i, j) * (1 - s(f)) + a(i + 1, j) * s(f)) * (1 - s(h)) + (a(i, j + 1) * (1 - s(f)) + a(i + 1, j + 1) * s(f)) * s(h); }; };
  for (const c of [4, 8, 16, 32, 64, 128]) layers.push(field(c));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, w = y / size, k = (y * size + x) * 4;
    data[k] = 255 * (0.5 * layers[1](u, w * 2) + 0.3 * layers[3](u, w * 3) + 0.2 * layers[4](u, w));
    data[k + 1] = 255 * (0.6 * layers[5](u, w) + 0.4 * layers[4](u * 2, w));
    data[k + 2] = 255 * (0.65 * layers[0](u, w) + 0.35 * layers[2](u, w));
    data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
  return t;
}
export function mulberry(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
air.uPaint.value = brush();

/** For any shader: the shared uniforms, the mist and the two outputs. */
export const AIR = /* glsl */ `
#define LAMPS ${LAMPS}
uniform float uTime;
uniform vec3 uMoonDir, uLight, uShade, uEmberColor, uMist, uMistLow, uInk;
uniform vec4 uEmber, uLamps[LAMPS];
uniform vec2 uMistRange, uMistBank;
uniform sampler2D uPaint;
layout(location = 0) out highp vec4 outColor;
layout(location = 1) out highp vec4 outInk;

// Mist in flat layers, as painted on glass one behind another, with a bank on the ground.
vec3 mist(vec3 c, vec3 world, float dist) {
  float wob = texture(uPaint, world.xz * 0.012 + uTime * 0.004).b - 0.5;
  float f = clamp((dist - uMistRange.x) / (uMistRange.y - uMistRange.x) + wob * 0.12, 0.0, 1.0);
  float steps = floor(f * 6.0) / 6.0, soft = smoothstep(0.55, 1.0, fract(f * 6.0)) / 6.0;
  f = 1.0 - pow(1.0 - min(1.0, steps + soft), 1.7);
  float low = exp(-max(world.y, 0.0) / uMistBank.x) * uMistBank.y * smoothstep(5.0, 40.0, dist);
  c = mix(c, uMist, f);
  return mix(c, uMistLow, clamp(low * (0.6 + wob), 0.0, 0.6));
}
// The warm lights: 0 dark, then a dim ring and a bright one, with edges you can see.
float warmth(vec3 world, vec3 n, float rough, int first) {
  float sum = 0.0;
  for (int i = first; i < LAMPS; i++) {
    vec4 l = i < 0 ? uEmber : uLamps[i];
    if (l.w <= 0.0) continue;
    vec3 d = l.xyz - world; float r = length(d);
    float a = max(0.0, 1.0 - r / l.w);
    sum += (i < 0 ? pow(a, 1.45) : a * a) * (i < 0 ? 0.3 + 0.7 * max(0.0, dot(n, d / max(r, 0.001))) : 0.06 + 0.94 * max(0.0, dot(n, d / max(r, 0.001))));
  }
  sum += (rough - 0.5) * 0.05 * step(0.001, sum);
  float w = fwidth(sum) * 0.75 + 0.002;
  return 0.4 * smoothstep(0.05 - w, 0.05 + w, sum) + 0.35 * smoothstep(0.17 - w, 0.17 + w, sum) + 0.25 * smoothstep(0.42 - w, 0.42 + w, sum) + 0.25 * sum;
}
float warm(vec3 world, vec3 n, float rough) { return warmth(world, n, rough, -1); }
// Firelight on a colour: warmer, never dyed. Stone loses its green before it takes the orange.
vec3 fired(vec3 base) { float l = dot(base, vec3(0.3, 0.59, 0.11)); return mix(base, vec3(l), 0.6) * vec3(1.12, 0.80, 0.52); }
void put(vec4 color, vec3 viewNormal, float viewDepth, float id) { outColor = color; outInk = vec4(normalize(viewNormal).xy, viewDepth, id); }
`;

const VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
#include <morphtarget_pars_vertex>
#include <batching_pars_vertex>
flat varying float vShift;
varying vec3 vWorld, vNormalW, vNormalV; varying vec2 vUv2; varying vec3 vTint; varying float vDepth;
uniform vec2 uRepeat; uniform float uNear, uSway, uTime, uHull, uPen, uTintLinear;
#ifdef HULL
attribute vec3 smoothNormal;
#endif
void main() {
  vUv2 = uv * uRepeat; vTint = vec3(1.0);
  #ifdef USE_COLOR
  vTint = mix(color.rgb, pow(max(color.rgb, vec3(0.0)), vec3(1.0 / 2.2)), uTintLinear);
  #endif
  #ifdef USE_INSTANCING_COLOR
  vTint *= instanceColor;
  #endif
  vShift = 0.0;
  #ifdef USE_BATCHING_COLOR
  vec4 own = getBatchingColor(getIndirectIndex(gl_DrawID)); vTint *= own.rgb; vShift = floor(fract(own.r * 41.0 + own.b * 17.0) * 16.0);
  #endif
  #ifdef HULL
  vec3 objectNormal = smoothNormal;
  #else
  vec3 objectNormal = normal;
  #endif
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
  #endif
  #ifdef USE_BATCHING
  M = modelMatrix * getBatchingMatrix(getIndirectIndex(gl_DrawID));
  #endif
  vec4 w = M * vec4(transformed, 1.0);
  // uSway: things that hang move as if the sea still pushed them. uv.y = 1 is held, 0 is free.
  if (uSway > 0.0) { float a = (1.0 - uv.y) * uSway; w.x += sin(uTime * 0.9 + w.z * 1.3 + w.y) * a; w.z += cos(uTime * 0.7 + w.x * 1.1) * a * 0.7; }
  vNormalW = normalize(mat3(M) * objectNormal);
  vec4 mv = viewMatrix * w;
  #ifdef HULL
  // Thick near, thin far, never thinner than a hair.
  float reach = -mv.z; float wide = uHull * uPen * (0.35 + 0.65 * reach) * mix(1.0, 0.45, smoothstep(2.0, 22.0, reach));
  w.xyz += vNormalW * wide; mv = viewMatrix * w;
  #endif
  vWorld = w.xyz; vNormalV = mat3(viewMatrix) * vNormalW; vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
  if (uNear > 0.0) gl_Position.z = mix(-gl_Position.w, gl_Position.z, 0.06); // hands are never inside a wall
}`;

const FRAG = /* glsl */ `
${AIR}
flat varying float vShift; uniform float uTile, uPatch, uPlaster, uDamp, uQuiet, uLantern; uniform vec4 uPale; uniform sampler2D uCoat; uniform vec4 uRich;
varying vec3 vWorld, vNormalW, vNormalV; varying vec2 vUv2; varying vec3 vTint; varying float vDepth;
uniform vec3 uColor, uGlow; uniform sampler2D uMap; uniform float uHasMap, uPainted, uRim, uId, uEdge, uCut, uWet, uFade, uGlowing;
// Going into the mist: whole patches leave, the feet first, with a pale edge.
float gone() { return 0.62 * smoothstep(0.28, 0.72, texture(uPaint, vWorld.xy * 0.55 + vWorld.zy * 0.31).r) + 0.38 * (1.0 - clamp(vWorld.y * 0.5, 0.0, 1.0)); }
void main() {
  float left = uFade < 1.0 ? gone() : 1.0; if (uFade < 1.0 && left >= uFade) discard;
  #ifdef HULL
  outColor = vec4(mist(uInk, vWorld, vDepth), 0.0); outInk = vec4(0.0, 0.0, vDepth, uId); return;
  #endif
  vec3 n = normalize(vNormalW); if (!gl_FrontFacing) n = -n;
  vec4 tex = mix(vec4(1.0), texture(uMap, vUv2), uHasMap);
  vec2 flatAt = abs(n.y) > 0.7 ? vWorld.xz : abs(n.x) > abs(n.z) ? vWorld.zy : vWorld.xy;
  if (uTile > 0.0) { // laid by position in the world: no seams, whatever the piece. Each house starts at another stone.
    vec3 gx = dFdx(vWorld) / uTile, gy = dFdy(vWorld) / uTile; bool up = abs(n.y) > 0.7, side = abs(n.x) > abs(n.z);
    tex = textureGrad(uMap, flatAt / uTile + vec2(vShift * 0.37, vShift * 0.125), up ? gx.xz : side ? gx.zy : gx.xy, up ? gy.xz : side ? gy.zy : gy.xy);
  }
  if (tex.a < uCut) discard;
  vec3 base = uColor * vTint * tex.rgb; base = mix(base, uPale.rgb * (0.55 + 0.75 * max(base.r, max(base.g, base.b))), uPale.a);
  // Three sides at once, so the brush never stretches.
  vec3 k = abs(n); k /= k.x + k.y + k.z;
  vec3 brush = texture(uPaint, vWorld.zy * 0.23).rgb * k.x + texture(uPaint, vWorld.xz * 0.23).rgb * k.y + texture(uPaint, vWorld.xy * 0.23).rgb * k.z;
  base *= 1.0 + uPainted * ((brush.r - 0.5) * 0.5 + (brush.b - 0.5) * 0.45);
  if (uPlaster > 0.0) { // old render, fallen off in pieces: a flat tone with a dark edge over the stones
    float m = texture(uPaint, flatAt * 0.045 + vShift * 0.13).b + (texture(uPaint, flatAt * 0.21).r - 0.5) * 0.15 + smoothstep(1.0, 5.0, vWorld.y) * 0.04, w = fwidth(m) + 0.002; vec2 in2 = step(uRich.xy, vWorld.xz) * step(vWorld.xz, uRich.zw); float at = 1.0 - mix(uPlaster, 0.66, in2.x * in2.y); // the rich kept theirs
    vec3 coat = uColor * vTint * textureGrad(uCoat, flatAt / 3.6 + vec2(vShift * 0.29, 0.0), dFdx(flatAt) / 3.6, dFdy(flatAt) / 3.6).rgb * 0.92;
    base = mix(base, coat, smoothstep(at - w, at + w, m)); base *= 1.0 - 0.4 * (1.0 - smoothstep(0.0, 0.004 + w, abs(m - at)));
  }
  if (uPatch > 0.0 && vUv2.y > 0.995) { // gouache: two flat patches with a thin dark edge; not on what hangs
    float m = texture(uPaint, flatAt * 0.31 + vShift * 0.21).r, w = fwidth(m) + 0.002;
    base *= mix(1.0, 0.76, uPatch * (1.0 - smoothstep(0.44 - w, 0.44 + w, m))) * mix(1.0, 1.16, uPatch * smoothstep(0.58 - w, 0.58 + w, m));
    base *= 1.0 - 0.28 * uPatch * (1.0 - smoothstep(0.0, 0.006 + w, abs(m - 0.44)));
  }
  if (uDamp > 0.0) { // how high the sea stood last, in two lines, and the green it left
    float rough = texture(uPaint, flatAt * vec2(0.35, 0.12)).r - 0.5, y = vWorld.y + rough * 1.5, w = fwidth(y) + 0.01;
    base *= mix(vec3(1.0), vec3(0.62, 0.74, 0.74), uDamp * (1.0 - smoothstep(1.35 - w, 1.35 + w, y))); base *= mix(vec3(1.0), vec3(0.64, 0.72, 0.70), uDamp * (1.0 - smoothstep(0.55 - w, 0.55 + w, y)));
  }
  float lit = dot(n, uMoonDir) + (brush.r - 0.5) * 0.7 * uPainted;
  float e = fwidth(lit) * 0.75 + 0.004 + 0.05 * uPainted;
  float day = smoothstep(uEdge - e, uEdge + e, lit); if (uPatch > 0.0 && vUv2.x > 0.5) day = max(day, 0.62); // shell is pale even in the shade
  // The side turned from the moon still has the light of the sea behind you: a weaker, bluer one, so stone, wood and weed stay apart.
  if (uTile + uPatch > 0.0) { float back = dot(n, vec3(0.74, 0.38, -0.55)) + (brush.r - 0.5) * 0.5; day = max(day, 0.34 * smoothstep(0.30 - e, 0.30 + e, back) + 0.16 * smoothstep(0.80 - e, 0.80 + e, back)); }
  vec3 c = base * mix(uShade, uLight, day);
  if (uLantern > 0.0) {
    // Figures: the lantern hangs low on her left, so it takes the side turned to it and leaves the other to the moon. The colour under it stays.
    vec3 d = uEmber.xyz - vWorld; float r = length(d), near = uEmber.w > 0.0 ? 1.0 - smoothstep(0.55, 2.3, r / uEmber.w) : 0.0;
    vec3 to = normalize(mat3(viewMatrix) * d / max(r, 0.001) + vec3(-1.7, -0.1, -0.5)); float s = dot(normalize(vNormalV) * (gl_FrontFacing ? 1.0 : -1.0), to), w = fwidth(s) * 0.75 + 0.006;
    float side = 0.72 * smoothstep(0.40 - w, 0.40 + w, s) + 0.28 * smoothstep(0.76 - w, 0.76 + w, s); c = mix(c * mix(vec3(0.62, 0.94, 1.03), vec3(0.80, 0.92, 0.98), smoothstep(0.25, 0.6, base.g)), c, side); float k = side * near * uLantern;
    c = mix(c, base * vec3(1.10, 0.90, 0.66) + vec3(0.085, 0.045, 0.016), k);
    c = mix(c, base * vec3(1.05, 0.88, 0.66), 0.45 * clamp(warmth(vWorld, n, 0.5, 0), 0.0, 1.0) * (1.0 - k));
  } else { float fire = warm(vWorld, n, mix(0.5, brush.r, 0.4 + uPainted)); c = mix(c, (uTile + uPatch > 0.0 ? fired(base) * 0.92 : base * mix(uEmberColor, vec3(1.0, 0.86, 0.66), 0.35) * 1.12) + c * 0.12, clamp(fire, 0.0, 1.0)); }
  // A hard edge of moonlight on figures.
  vec3 toEye = normalize(cameraPosition - vWorld);
  float rim = 1.0 - max(0.0, dot(n, toEye)), rw = fwidth(rim) + 0.01;
  c += uRim * uLight * 0.45 * smoothstep(0.66 - rw, 0.66 + rw, rim) * smoothstep(-0.1, 0.35, dot(n, uMoonDir));
  // Wet: one flat glint, cut with a knife.
  if (uWet > 0.0) { float s = dot(n, normalize(uMoonDir + toEye)) + (brush.g - 0.5) * 0.05; float sw = fwidth(s) + 0.002; c += uLight * uWet * 0.5 * smoothstep(0.965 - sw, 0.965 + sw, s); }
  c += uGlow * tex.rgb; if (uFade < 1.0) c = mix(c, uMistLow, max(1.0 - uFade, smoothstep(uFade - 0.09, uFade - 0.05, left)));
  put(vec4(mist(c, vWorld, vDepth), uGlowing * smoothstep(0.35, 0.9, tex.r)), vNormalV, vDepth, uId);
  if (uQuiet > 0.0) outInk.xy *= (1.0 - uQuiet) * mix(1.0, 0.45, smoothstep(8.0, 30.0, vDepth)) * (vUv2.y < 0.995 ? mix(1.0, 0.3, smoothstep(4.0, 12.0, vDepth)) : 1.0);
}`;

let nextId = 1;
const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;

/**
 * color "#rrggbb"; map; repeat [u, v]; painted 0 (figures: flat) to 1 (stone, wood: a brush);
 * rim 0-1 moon edge; edge -1..1 where shadow begins; glow "#rrggbb" its own light; wet 0-1 glint; sway metres;
 * tile: metres the map covers, laid by world position; plaster, patch, damp 0-1: old render, flat gouache patches, tide marks;
 * quiet 0-1: fewer ink lines from its own corners, for surfaces that come with their lines painted;
 * lantern 0-1: a figure, lit by the ember on one side only; pale ["#rrggbb", 0-1]: a colour laid over its own;
 * near: hands; vertexColors; linearTint: the colours come from Blender; cut: alpha test; id: same id, no ink line between.
 */
export function ink(o = {}) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT.replaceAll("varying", "out").replaceAll("attribute", "in"), fragmentShader: FRAG.replaceAll("varying", "in"),
    side: o.side ?? THREE.FrontSide, vertexColors: !!o.vertexColors, defines: o.hull ? { HULL: "" } : {},
    uniforms: {
      ...air,
      uColor: { value: v3(o.color ?? "#ffffff") }, uGlow: { value: o.glow ? v3(o.glow) : new THREE.Vector3() }, uMap: { value: o.map ?? white }, uHasMap: { value: o.map ? 1 : 0 },
      uRepeat: { value: new THREE.Vector2(...(o.repeat ?? [1, 1])) }, uPainted: { value: o.painted ?? 0 }, uRim: { value: o.rim ?? 0 }, uEdge: { value: o.edge ?? 0.12 }, uId: { value: o.id ?? (nextId = (nextId % 1000) + 1) },
      uCut: { value: o.cut ?? 0 }, uWet: { value: o.wet ?? 0 }, uSway: { value: o.sway ?? 0 }, uNear: { value: o.near ? 1 : 0 }, uHull: { value: o.hull ?? 0 }, uFade: { value: 1 }, uGlowing: { value: o.glow ? (o.bloom ?? 1) : 0 }, uTintLinear: { value: o.linearTint ? 1 : 0 },
      uTile: { value: o.tile ?? 0 }, uPatch: { value: o.patch ?? 0 }, uPlaster: { value: o.plaster ?? 0 }, uDamp: { value: o.damp ?? 0 }, uQuiet: { value: o.quiet ?? 0 }, uCoat: { value: o.coat ?? white }, uRich: { value: new THREE.Vector4(...(o.rich ?? [0, 0, 0, 0])) }, uLantern: { value: o.lantern ?? 0 }, uPale: { value: o.pale ? new THREE.Vector4(...v3(o.pale[0]).toArray(), o.pale[1]) : new THREE.Vector4(0, 0, 0, 0) },
    },
  });
  return m;
}

/** Normals that ignore hard edges, so the contour does not split at a corner. */
export function smoothNormals(geometry) {
  if (geometry.attributes.smoothNormal) return;
  const p = geometry.attributes.position, n = geometry.attributes.normal, sums = new Map(), out = new Float32Array(p.count * 3), key = (i) => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sums.get(k) ?? [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); sums.set(k, s); }
  for (let i = 0; i < p.count; i++) { const s = sums.get(key(i)), l = Math.hypot(...s) || 1; out.set([s[0] / l, s[1] / l, s[2] / l], i * 3); }
  geometry.setAttribute("smoothNormal", new THREE.BufferAttribute(out, 3));
}

/** Adds the contour beside the mesh (same skeleton if it has one). width: metres at one metre from the eye; 0.004 is a good line. */
export function outline(mesh, width = 0.004, o = {}) {
  smoothNormals(mesh.geometry);
  const material = ink({ hull: width, side: THREE.BackSide, near: o.near, id: o.id }), hull = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, material) : new THREE.Mesh(mesh.geometry, material);
  if (mesh.isSkinnedMesh) { hull.bind(mesh.skeleton, mesh.bindMatrix); hull.morphTargetInfluences = mesh.morphTargetInfluences; }
  hull.name = `${mesh.name}-ink`; hull.frustumCulled = mesh.frustumCulled; hull.position.copy(mesh.position); hull.quaternion.copy(mesh.quaternion); hull.scale.copy(mesh.scale);
  mesh.parent.add(hull);
  return hull;
}

const srgb = (x) => Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0");
/**
 * Blender's materials become ink ones. Its colour and vertex colours are kept; `looks` adds options by material name
 * ({ coral: { rim: 1 }, ember: { glow: "#ffab3d" } }), `all` to every one. contour: the ink width, 0 for none.
 */
export function dress(root, { looks = {}, all = {}, contour = 0 } = {}) {
  const made = new Map(), meshes = [];
  root.traverse((n) => { if (n.isMesh) meshes.push(n); });
  for (const mesh of meshes) {
    const from = mesh.material, tinted = !!mesh.geometry.attributes.color, key = `${from.name}|${tinted}`;
    if (!made.has(key)) made.set(key, ink({ color: `#${srgb(from.color.r)}${srgb(from.color.g)}${srgb(from.color.b)}`, map: from.map, vertexColors: tinted, linearTint: true, side: from.side, ...all, ...looks[from.name] }));
    mesh.material = made.get(key); mesh.material.name = from.name; mesh.frustumCulled = !mesh.isSkinnedMesh;
    const width = looks[from.name]?.contour ?? contour;
    if (width) outline(mesh, width, { near: all.near });
  }
  return Object.fromEntries([...made.values()].map((m) => [m.name, m]));
}
