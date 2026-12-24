// What flies: sparks, drops, shards of coral, motes of ember. Flat shapes in one draw, all from one pool. Never a gradient.
import * as THREE from "three";
import { AIR, air, hex3 } from "./ink.js";
const POOL = 420; // fixed: more than the busiest moment throws
const KIND = { spark: 0, drop: 1, shard: 2, mote: 3 };
export function createFx() {
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute("position", quad.attributes.position); g.setAttribute("uv", quad.attributes.uv);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4), dir = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4), tint = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4);
  g.setAttribute("aAt", at); g.setAttribute("aDir", dir); g.setAttribute("aTint", tint); g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...air }, side: THREE.DoubleSide,
    vertexShader: `in vec4 aAt, aDir, aTint; out vec2 vP; out vec4 vTint; out float vD, vKind; out vec3 vW;
      void main() { vP = uv * 2.0 - 1.0; vTint = aTint; vKind = aDir.w; vec4 c = viewMatrix * vec4(aAt.xyz, 1.0); vec2 d = (viewMatrix * vec4(aDir.xyz, 0.0)).xy; float s = length(d); vec2 u = s > 0.01 ? d / s : vec2(1.0, 0.0);
        float along = aAt.w * (vKind < 1.5 ? 1.0 + min(s, 9.0) * (vKind < 0.5 ? 0.9 : 0.25) : 1.0), across = aAt.w * (vKind < 0.5 ? 0.35 : 1.0); c.xy += u * position.x * along * 2.0 + vec2(-u.y, u.x) * position.y * across * 2.0; vD = -c.z; vW = aAt.xyz; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `${AIR} in vec2 vP; in vec4 vTint; in float vD, vKind; in vec3 vW;
      void main() { float r = vKind < 0.5 ? abs(vP.x) + abs(vP.y) : vKind > 1.5 && vKind < 2.5 ? max(abs(vP.x + vP.y * 0.4), abs(vP.y - vP.x * 0.3)) * 1.15 : length(vP); if (r > 1.0) discard;
        vec3 c = vTint.rgb; if (vKind > 1.5 && vKind < 2.5) c = r > 0.72 ? uInk : vP.x + vP.y > 0.1 ? c * uLight * 1.25 : c * uShade * 1.3; put(vec4(vTint.w > 0.0 ? c : mist(c, vW, vD), vTint.w), vec3(0.0, 0.0, 1.0), vD, 0.0); }` }));
  mesh.frustumCulled = false; const live = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  function throwOut(kind, p, n, { speed = 3, up = 1, size = 0.02, life = 0.6, fall = 9, color = "#fff2cf", glow = 0, spread = 0.05, to = null } = {}) { const c = hex3(color); for (let i = 0; i < n && live.length < POOL; i++) { const a = rnd(0, 6.28), e = rnd(-0.6, 1), v = speed * rnd(0.35, 1); live.push({ kind: KIND[kind], x: p.x + rnd(-spread, spread), y: p.y + rnd(-spread, spread), z: p.z + rnd(-spread, spread), vx: Math.cos(a) * v * (1 - Math.abs(e) * 0.4), vy: e * v * up + up * 0.6, vz: Math.sin(a) * v * (1 - Math.abs(e) * 0.4), size: size * rnd(0.5, 1.3), t: 0, life: life * rnd(0.5, 1.2), fall, c, glow, to }); } }
  return { mesh, throwOut, update(dt) {
    for (let i = live.length - 1; i >= 0; i--) { const q = live[i]; q.t += dt; if (q.t > q.life) { live[i] = live.at(-1); live.pop(); continue; } if (q.to) { const k = 1 - Math.exp(-dt * 9 * (q.t / q.life + 0.2)); q.x += (q.to.x - q.x) * k; q.y += (q.to.y - q.y) * k; q.z += (q.to.z - q.z) * k; } else q.vy -= q.fall * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
    live.forEach((q, i) => { const k = q.t / q.life; at.setXYZW(i, q.x, q.y, q.z, q.size * (k > 0.7 ? (1 - k) / 0.3 : 1)); dir.setXYZW(i, q.vx, q.vy, q.vz, q.kind); tint.setXYZW(i, q.c.x, q.c.y, q.c.z, q.glow); });
    g.instanceCount = live.length; mesh.visible = live.length > 0; at.needsUpdate = dir.needsUpdate = tint.needsUpdate = true;
  } };
}
