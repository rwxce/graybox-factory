// The trench: one long canyon that steps down through four zones. A single height function drives the
// mesh, the collisions and where everything else is planted.
import * as THREE from 'three'
import { clamp, fbm, hash2, lerp, ridged, smooth, worley } from './noise'
import type { Surfaces } from './textures'

export const LENGTH = 1400
export const SURFACE = 0
// The sub may go this deep (world y) before each beacon is lit; lighting one opens the next step down.
export const LIMITS = [-62, -128, -258, -9999]
export const BEACON_Z = [258, 606, 956, 1322]
export const ZONE_Z = [0, 320, 680, 1030]
export const metres = (y: number) => Math.max(0, Math.round(-y * 2.5))
export const zoneAt = (z: number) => (z < ZONE_Z[1] ? 0 : z < ZONE_Z[2] ? 1 : z < ZONE_Z[3] ? 2 : 3)

export const centre = (z: number) => 60 * Math.sin(z * 0.006) + 28 * Math.sin(z * 0.017 + 1)
export const halfWidth = (z: number) => 54 + 15 * Math.sin(z * 0.011 + 2) + 7 * Math.sin(z * 0.031)
export const floorBase = (z: number) =>
  -28 - z * 0.06 - 70 * smooth(290, 350, z) - 110 * smooth(640, 720, z) - 120 * smooth(990, 1070, z) - 34 * smooth(1240, 1310, z)

export function heightAt(x: number, z: number) {
  const d = Math.abs(x - centre(z)), w = halfWidth(z)
  const wall = smooth(w - 12, w + 40, d)
  const ends = smooth(6, -40, z) + smooth(LENGTH - 24, LENGTH + 30, z)
  const big = fbm(x * 0.012, z * 0.012, 4, 5)
  const rough = fbm(x * 0.045, z * 0.045, 4, 9)
  const strata = ridged(x * 0.03, z * 0.03, 4, 14)
  // Boulders and stacks scattered on the floor: only some cells grow one.
  const cx = x * 0.03, cz = z * 0.03
  const [near] = worley(cx, cz, 23)
  const grows = hash2(Math.floor(cx + 0.5), Math.floor(cz + 0.5), 4) > 0.55 ? 1 : 0.25
  const stack = smooth(0.42, 0.05, near) * 11 * grows * (1 - wall)
  return floorBase(z) + big * lerp(7, 30, wall) + rough * lerp(1.6, 9, wall) + strata * wall * 16 + stack
    + (wall * wall * (3 - 2 * wall)) * 125 + Math.min(ends, 1) * 140
}

export function normalAt(x: number, z: number, out = new THREE.Vector3()) {
  const e = 0.9
  return out.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize()
}

// Shared clock and sun for every shader that draws caustics.
export const sea = { uTime: { value: 0 }, uSun: { value: 1 } }

export const CAUSTICS = /* glsl */ `
uniform float uTime;
uniform float uSun;
float caustic(vec2 uv, float time) {
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p;
  float c = 1.0;
  for (int n = 0; n < 4; n++) {
    float t = time * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + t) / 0.005), p.y / (cos(i.y + t) / 0.005)));
  }
  c = 1.17 - pow(c / 4.0, 1.4);
  return pow(abs(c), 8.0);
}
// Light rippling down from the surface; gone by the twilight zone.
vec3 seaLight(vec3 world, vec3 n) {
  float reach = exp(world.y * 0.022) * uSun;
  if (reach < 0.004) return vec3(0.0);
  vec2 uv = (world.xz + world.y * vec2(0.35, 0.2)) * 0.035;
  float c = caustic(uv, uTime * 0.55) + 0.6 * caustic(uv * 1.7 + 3.1, uTime * 0.4);
  return vec3(0.75, 1.0, 0.9) * c * reach * clamp(n.y * 0.8 + 0.35, 0.0, 1.0);
}`

// Adds the caustic light to any standard material (props, creatures, the sub).
export type Shader = Parameters<THREE.Material['onBeforeCompile']>[0]
export function lit<T extends THREE.Material>(material: T, patch?: (shader: Shader) => void): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sea)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSeaPos;\nvarying vec3 vSeaNormal;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 seaPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          seaPos = instanceMatrix * seaPos;
        #endif
        vSeaPos = (modelMatrix * seaPos).xyz;
        vSeaNormal = normalize(mat3(modelMatrix) * objectNormal);`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSeaPos;\nvarying vec3 vSeaNormal;\n' + CAUSTICS)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * seaLight(vSeaPos, normalize(vSeaNormal)) * 0.8;')
    patch?.(shader)
  }
  return material
}

export function buildTerrain(tex: Surfaces) {
  const NX = 132, NZ = 660, HALF = 155, Z0 = -60, Z1 = LENGTH + 60
  const count = (NX + 1) * (NZ + 1)
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3)
  const n = new THREE.Vector3()
  let p = 0
  for (let j = 0; j <= NZ; j++) {
    const z = lerp(Z0, Z1, j / NZ), c = centre(z)
    for (let i = 0; i <= NX; i++) {
      // Finer cells along the canyon floor, coarser on the far walls.
      const t = (i / NX) * 2 - 1, x = c + Math.sign(t) * Math.pow(Math.abs(t), 1.35) * HALF
      pos[p] = x; pos[p + 1] = heightAt(x, z); pos[p + 2] = z
      normalAt(x, z, n)
      nor[p] = n.x; nor[p + 1] = n.y; nor[p + 2] = n.z
      p += 3
    }
  }
  const index = new Uint32Array(NX * NZ * 6)
  let q = 0
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1
    index.set([a, c, b, b, c, d], q); q += 6
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  geo.setIndex(new THREE.BufferAttribute(index, 1))
  geo.computeBoundingSphere()

  const mesh = new THREE.Mesh(geo, groundMaterial(tex))
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  return mesh
}

// Rock and sand projected in world space, so boulders and arches share the seabed's skin without seams.
let ground: THREE.MeshStandardMaterial | null = null
export function groundMaterial(tex: Surfaces) {
  if (ground) return ground
  const mat = ground = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sea, {
      tRock: { value: tex.rock.map }, tRockN: { value: tex.rock.normalMap }, tRockO: { value: tex.rock.ormMap },
      tSand: { value: tex.sand.map }, tSandN: { value: tex.sand.normalMap }, tSandO: { value: tex.sand.ormMap },
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;\nvarying vec3 vN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          vW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
        #else
          vW = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vN = normalize(mat3(modelMatrix) * objectNormal);
        #endif`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vW;
        varying vec3 vN;
        uniform sampler2D tRock; uniform sampler2D tRockN; uniform sampler2D tRockO;
        uniform sampler2D tSand; uniform sampler2D tSandN; uniform sampler2D tSandO;
        ${CAUSTICS}
        float hashT(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noiseT(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hashT(i), hashT(i + vec2(1, 0)), f.x), mix(hashT(i + vec2(0, 1)), hashT(i + vec2(1, 1)), f.x), f.y);
        }
        vec3 triN;
        float triRough;
        float triOcc;`)
      .replace('#include <map_fragment>', `
        vec3 gN = normalize(vN);
        vec3 bw = pow(abs(gN), vec3(5.0)); bw /= bw.x + bw.y + bw.z;
        // Rock, projected from three sides so the walls do not smear. Two scales hide the repeat.
        float s1 = 0.1, s2 = 0.019;
        vec3 rx = texture2D(tRock, vW.zy * s1).rgb * (0.55 + 0.9 * texture2D(tRock, vW.zy * s2).g);
        vec3 ry = texture2D(tRock, vW.xz * s1).rgb * (0.55 + 0.9 * texture2D(tRock, vW.xz * s2).g);
        vec3 rz = texture2D(tRock, vW.xy * s1).rgb * (0.55 + 0.9 * texture2D(tRock, vW.xy * s2).g);
        vec3 rock = rx * bw.x + ry * bw.y + rz * bw.z;
        vec3 ro = texture2D(tRockO, vW.zy * s1).rgb * bw.x + texture2D(tRockO, vW.xz * s1).rgb * bw.y + texture2D(tRockO, vW.xy * s1).rgb * bw.z;
        vec3 tx = texture2D(tRockN, vW.zy * s1).xyz * 2.0 - 1.0;
        vec3 ty = texture2D(tRockN, vW.xz * s1).xyz * 2.0 - 1.0;
        vec3 tz = texture2D(tRockN, vW.xy * s1).xyz * 2.0 - 1.0;
        vec3 rockN = normalize(gN + vec3(0.0, tx.y, tx.x) * bw.x * 1.3 + vec3(ty.x, 0.0, ty.y) * bw.y * 1.3 + vec3(tz.x, tz.y, 0.0) * bw.z * 1.3);
        // Sand settles on anything flat enough, with a ragged edge.
        float patchy = noiseT(vW.xz * 0.09) * 0.6 + noiseT(vW.xz * 0.37) * 0.4;
        float sandy = smoothstep(0.80, 0.93, gN.y + (patchy - 0.5) * 0.22);
        vec2 su = vW.xz * 0.085;
        vec3 sand = texture2D(tSand, su).rgb * (0.7 + 0.6 * texture2D(tSand, su * 0.19 + 0.3).g);
        vec3 sn = texture2D(tSandN, su).xyz * 2.0 - 1.0;
        vec3 sandN = normalize(gN + vec3(sn.x, 0.0, sn.y) * 0.9);
        vec3 so = texture2D(tSandO, su).rgb;
        // Deeper rock is darker and colder; the abyss turns violet. Algae greens the sunlit ledges.
        float deep = smoothstep(-40.0, -300.0, vW.y);
        rock *= mix(vec3(1.15, 1.08, 0.95), vec3(0.5, 0.56, 0.78), deep);
        rock = mix(rock, rock * vec3(0.55, 1.05, 0.6), smoothstep(-70.0, -10.0, vW.y) * smoothstep(0.35, 0.75, gN.y) * patchy);
        rock = mix(rock, rock * vec3(0.85, 0.55, 1.25), smoothstep(-330.0, -420.0, vW.y) * 0.6);
        sand *= mix(vec3(1.0), vec3(0.42, 0.48, 0.62), deep);
        diffuseColor.rgb *= mix(rock, sand, sandy);
        triN = normalize(mix(rockN, sandN, sandy));
        triRough = mix(ro.g, so.g, sandy);
        triOcc = mix(ro.r, so.r, sandy);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * triRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(triN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * seaLight(vW, triN) * 0.9;')
  }
  return mat
}

// A solid ball the sub cannot pass through: stacks, arches, beacons.
export type Solid = { x: number; y: number; z: number; r: number }
export const solids: Solid[] = []

// Pushes a ball out of the seabed and the solids. Returns how hard it hit (0 if it did not).
const tmp = new THREE.Vector3()
export function collide(p: THREE.Vector3, v: THREE.Vector3, r: number) {
  let hit = 0
  const ground = heightAt(p.x, p.z)
  if (p.y - r < ground) {
    normalAt(p.x, p.z, tmp)
    const into = v.dot(tmp)
    p.addScaledVector(tmp, (ground + r - p.y) * tmp.y)
    if (into < 0) { v.addScaledVector(tmp, -into * 1.35); hit = Math.max(hit, -into) }
    v.multiplyScalar(0.985)
  }
  // The canyon rim: steep walls are a height field, so also push off them sideways.
  for (const s of solids) {
    const dx = p.x - s.x, dy = p.y - s.y, dz = p.z - s.z, rr = r + s.r
    const d2 = dx * dx + dy * dy + dz * dz
    if (d2 >= rr * rr || d2 < 1e-6) continue
    const d = Math.sqrt(d2)
    tmp.set(dx / d, dy / d, dz / d)
    p.addScaledVector(tmp, rr - d)
    const into = v.dot(tmp)
    if (into < 0) { v.addScaledVector(tmp, -into * 1.35); hit = Math.max(hit, -into) }
  }
  p.z = clamp(p.z, 4, LENGTH - 6)
  if (p.y > SURFACE - 2.2) { p.y = SURFACE - 2.2; if (v.y > 0) v.y *= -0.2 }
  return hit
}
