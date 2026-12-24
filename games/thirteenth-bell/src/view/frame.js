// The picture of each frame: the world drawn once into colour and (normal, depth, id), then the ink lines, the glow of what burns,
// and the paper. Colours are display colours from beginning to end.
import * as THREE from "three";
import { air, hex3 } from "./ink.js";

THREE.ColorManagement.enabled = false;

const QUAD = "out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader: `precision highp float; in vec2 vUv; layout(location = 0) out highp vec4 o;\n${fragmentShader}`, uniforms, depthTest: false, depthWrite: false });

/** quality: 2 computer, 1 phone. */
export function createFrame(canvas, { quality = 2 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;
  const target = new THREE.WebGLRenderTarget(4, 4, { count: 2, samples: quality > 1 ? 4 : 2, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  // Both are read between pixels: a line found on hard steps would be stepped too.
  const small = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene().add(quad), eye = new THREE.Camera();
  quad.frustumCulled = false;

  // Only what says it glows (alpha): embers, lit windows, the moon. Never stone, however bright.
  const pick = pass("uniform sampler2D t; void main() { vec4 c = texture(t, vUv); o = vec4(min(c.rgb, vec3(1.2)) * clamp(c.a, 0.0, 1.0), 1.0); }", { t: { value: null } });
  const blur = pass("uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture(t, vUv).rgb * 0.227; float w[4] = float[4](0.194, 0.121, 0.054, 0.016); for (int i = 0; i < 4; i++) { vec2 s = d * float(i + 1); c += (texture(t, vUv + s).rgb + texture(t, vUv - s).rgb) * w[i]; } o = vec4(c, 1.0); }", { t: { value: null }, d: { value: new THREE.Vector2() } });
  const look = {
    uLine: { value: 1 }, // strength of the lines drawn from the world itself
    uAfar: { value: 1 }, // how soon distance takes them away; less from high above, where everything is far
    uGlowAmount: { value: 0.85 }, uVignette: { value: 0.4 }, uGrain: { value: 0.05 },
    uFade: { value: new THREE.Vector4(0, 0, 0, 0) }, // a flat colour over everything: rgb, amount
    uBlood: { value: 0 }, uBlind: { value: 0 }, uDrown: { value: 0 }, // a wound, a lantern put out, under water: 0 to 1
    uSide: { value: new THREE.Vector2(0, 0) }, // ink running in from the left and from the right: somebody unseen is there
  };
  const last = pass(/* glsl */ `
uniform sampler2D tColor, tInk, tGlow, tGlow2, uPaint; uniform vec2 px; uniform float uTime, uLine, uAfar, uGlowAmount, uVignette, uGrain, uBlood, uBlind, uDrown; uniform vec4 uFade; uniform vec3 uInk; uniform vec2 uSide;
// How much ink at a point: where depth breaks (a silhouette) and, near by, where a surface turns. Far away only silhouettes are left, thin and pale.
float edge(vec2 uv, vec2 s) {
  vec4 c = texture(tInk, uv), a = texture(tInk, uv + vec2(s.x, 0.0)), b = texture(tInk, uv - vec2(s.x, 0.0)), d = texture(tInk, uv + vec2(0.0, s.y)), e = texture(tInk, uv - vec2(0.0, s.y));
  vec4 z4 = vec4(a.z, b.z, d.z, e.z); z4 = mix(vec4(400.0), z4, step(0.01, z4)); float cz = c.z < 0.01 ? 400.0 : c.z, z = max(min(cz, min(min(z4.x, z4.y), min(z4.z, z4.w))), 0.3);
  float curve = abs(z4.x + z4.y - 2.0 * cz) + abs(z4.z + z4.w - 2.0 * cz), away = smoothstep(6.0, 40.0, z), at = mix(0.02, 0.14, away);
  float dep = smoothstep(at, at * 3.0, curve / z) * mix(1.0, 0.42, smoothstep(9.0, 34.0, z * uAfar)) * (1.0 - smoothstep(45.0, 85.0, z * uAfar));
  float nor = smoothstep(0.32, 0.85, length(a.xy - b.xy) * 0.6 + length(d.xy - e.xy) * 0.6) * 0.8 * (1.0 - smoothstep(5.0, 19.0, z));
  vec4 front = a.z > 0.01 && a.z < c.z ? a : c; if (b.z > 0.01 && b.z < front.z) front = b; if (d.z > 0.01 && d.z < front.z) front = d; if (e.z > 0.01 && e.z < front.z) front = e; // water has no contour: where a wall of sea is what stands in front, no line
  return max(dep, nor) * (abs(front.w - 904.0) < 0.5 ? 0.08 : 1.0);
}
void main() {
  vec2 uv = vUv;
  if (uDrown > 0.0) uv += vec2(sin(uv.y * 14.0 + uTime * 1.7), cos(uv.x * 11.0 + uTime * 1.3)) * 0.006 * uDrown;
  vec3 c = texture(tColor, uv).rgb; vec4 g = texture(tInk, uv);
  float hand = texture(uPaint, uv * vec2(3.1, 2.3)).r; // the line is drawn by a hand: it presses more here than there
  float wide = mix(1.35, 0.7, smoothstep(2.0, 20.0, g.z)) * (0.7 + 0.6 * hand);
  // Asked at four points inside the pixel, so the line has a soft edge like the drawn contour of the hands.
  // What sits on something else throws a small flat shadow on it, down and away from the moon: coral on cloth, shells on stone.
  if (g.z > 1.3 && g.z < 26.0 && g.w < 899.5) { vec2 to = vec2(0.030 * px.x / px.y, 0.045) / g.z; float dark = 0.0; for (int i = 0; i < 2; i++) { vec2 at = uv + to * (i == 0 ? 1.0 : 0.5); vec4 h = texture(tInk, at); float d = g.z - h.z, whole = step(abs(h.z - texture(tInk, at - 1.6 * px).z), 0.05) * step(abs(h.z - texture(tInk, at + 1.6 * px).z), 0.05); /* the edge of somebody far in front is half them and half the wall: no shadow falls from it */ dark += 0.5 * whole * step(0.5, abs(h.w - g.w)) * smoothstep(0.004, 0.02, d) * (1.0 - smoothstep(0.22, 0.34, d)); } c *= 1.0 - 0.52 * dark * (1.0 - smoothstep(12.0, 26.0, g.z)); }
  vec2 s = px * wide; float line = 0.25 * (edge(uv + px * vec2(0.18, 0.42), s) + edge(uv + px * vec2(-0.42, 0.18), s) + edge(uv + px * vec2(0.42, -0.18), s) + edge(uv + px * vec2(-0.18, -0.42), s));
  line *= uLine * (0.72 + 0.4 * hand);
  c = mix(c, mix(uInk, c * 0.3, mix(0.3, 0.85, smoothstep(5.0, 30.0, g.z))), clamp(line, 0.0, 1.0));
  c += (texture(tGlow, uv).rgb * 0.6 + texture(tGlow2, uv).rgb * 0.75) * uGlowAmount;
  float grain = texture(uPaint, uv * vec2(5.0, 2.8)).g - 0.5; c *= 1.0 + grain * uGrain * 2.0;
  vec2 q = vUv - 0.5; float v = dot(q, q);
  c *= 1.0 - uVignette * smoothstep(0.18, 0.62, v);
  { float own = smoothstep(0.42, 0.75, max(c.r, c.g)); c = mix(c, c * mix(vec3(0.16, 0.24, 0.31), vec3(0.8), own), uBlind * (0.62 + 0.38 * smoothstep(0.0, 0.3, v))); } // in the dark only what shines by itself is left: windows, a blade, foam
  float drip = texture(uPaint, vUv * vec2(1.5, 0.6) + vec2(0.0, uTime * 0.02)).r;
  c = mix(c, vec3(0.64, 0.157, 0.227), uBlood * smoothstep(0.16, 0.5, v + (drip - 0.5) * 0.3) * 0.85);
  float l = uSide.x * smoothstep(0.16, 0.0, vUv.x + (drip - 0.5) * 0.12), r = uSide.y * smoothstep(0.84, 1.0, vUv.x + (drip - 0.5) * 0.12);
  c = mix(c, uInk, max(l, r) * 0.9);
  c = mix(c, mix(c, vec3(0.12, 0.29, 0.34), 0.6) , uDrown);
  o = vec4(mix(c, uFade.rgb, uFade.a), 1.0);
}`, { tColor: { value: target.textures[0] }, tInk: { value: target.textures[1] }, tGlow: { value: small[1].texture }, tGlow2: { value: small[3].texture }, px: { value: new THREE.Vector2() }, uPaint: air.uPaint, uTime: air.uTime, uInk: air.uInk, ...look });

  const draw = (material, to) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(flat, eye); };
  const soften = (from, a, b, size) => { for (const [src, dst, x, y] of [[from, a, 1, 0], [a, b, 0, 1]]) { blur.uniforms.t.value = src.texture; blur.uniforms.d.value.set((x * 1.4) / size.x, (y * 1.4) / size.y); draw(blur, dst); } };
  const clear = hex3("#000000"), s1 = new THREE.Vector2(), s2 = new THREE.Vector2();
  let ratio = 1, sharp = 1, slow = 0, seen = 0, sum = 0;

  return {
    renderer, look, target,
    size(width, height, dpr = devicePixelRatio) {
      ratio = Math.min(dpr, quality > 1 ? 1.5 : 1.25) * sharp;
      renderer.setPixelRatio(ratio); renderer.setSize(width, height, false);
      const w = Math.round(width * ratio), h = Math.round(height * ratio); target.setSize(w, h);
      last.uniforms.px.value.set(Math.max(1, h / 900) / w, Math.max(1, h / 900) / h);
      s1.set(w >> 2, h >> 2); s2.set(w >> 4, h >> 4); small[0].setSize(s1.x, s1.y); small[1].setSize(s1.x, s1.y); small[2].setSize(s2.x, s2.y); small[3].setSize(s2.x, s2.y);
    },
    /** Seconds since the last picture. A machine that cannot keep up for two seconds running gets fewer pixels, never a slower game. True: call size() again. */
    pace(real) {
      if (real > 0.09) { sum = seen = 0; return false; } sum += real; if (++seen < 60) return false; const ms = (sum / seen) * 1000; sum = seen = 0;
      slow = ms > 20 ? slow + 1 : 0; if (slow < 2 || sharp <= 0.6) return false; slow = 0; sharp = Math.max(0.6, sharp * 0.85); return true;
    },
    get sharp() { return sharp; },
    render(scene, camera) {
      renderer.setRenderTarget(target); renderer.setClearColor(new THREE.Color(clear.x, clear.y, clear.z), 0); renderer.clear(); renderer.render(scene, camera);
      pick.uniforms.t.value = target.textures[0]; draw(pick, small[1]);
      soften(small[1], small[0], small[1], s1); soften(small[1], small[2], small[3], s2);
      draw(last, null);
    },
  };
}
