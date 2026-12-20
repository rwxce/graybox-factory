// Everything that swims: schools, mantas, jellyfish, squid, the lantern eels that hunt light, and the leviathan.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clamp, mulberry, smooth } from './noise'
import { centre, halfWidth, heightAt, LENGTH, lit, sea, type Shader } from './terrain'
import { surfaceMaterial, type Surfaces } from './textures'

export type Species = 'sardina' | 'manta' | 'medusa' | 'calamar' | 'peixllum' | 'fanalera' | 'leviatan'
export const SPECIES: Species[] = ['sardina', 'manta', 'medusa', 'peixllum', 'calamar', 'fanalera', 'leviatan']
export type Target = { id: Species; pos: THREE.Vector3; r: number }
export type Watcher = { pos: THREE.Vector3; vel: THREE.Vector3; lamp: boolean; lampPos: THREE.Vector3; lampDir: THREE.Vector3 }

const UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3()
const m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), s1 = new THREE.Vector3()

const tile = <T extends THREE.BufferGeometry>(g: T, u: number, v: number) => {
  const a = g.attributes.uv
  for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v)
  return g
}
const tint = (g: THREE.BufferGeometry, r: number, gr: number, b: number) => {
  const c = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < c.length; i += 3) c.set([r, gr, b], i)
  g.setAttribute('color', new THREE.BufferAttribute(c, 3))
  return g
}
// Vertex colours brighter than white are light organs: they glow instead of being lit.
const organs = (shader: Shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    float organ = step(3.2, vColor.r + vColor.g + vColor.b);
    totalEmissiveRadiance += vColor.rgb * organ * 0.5;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0), organ);`)
}
// A point above the canyon floor: side is -1..1 across the canyon.
const along = (z: number, side: number, lift: number, out = new THREE.Vector3()) => {
  const x = centre(z) + side * halfWidth(z) * 0.7
  return out.set(x, heightAt(x, z) + lift, z)
}
// Body that follows where its head has been, like a snake.
class Trail {
  pts: THREE.Vector3[] = []
  constructor(head: THREE.Vector3, back: THREE.Vector3, public step: number, count: number) {
    for (let i = 0; i < count; i++) this.pts.push(head.clone().addScaledVector(back, i * step))
  }
  push(head: THREE.Vector3) {
    let guard = 0
    while (this.pts[0].distanceTo(head) > this.step && guard++ < 40) {
      const p = this.pts.pop()!
      p.copy(this.pts[0]).add(v1.copy(head).sub(this.pts[0]).setLength(this.step))
      this.pts.unshift(p)
    }
  }
}
// Turn a heading toward a goal at a limited rate.
function steer(dir: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, rate: number, dt: number) {
  v1.copy(to).sub(from)
  if (v1.lengthSq() < 1e-6) return
  v1.normalize()
  const angle = dir.angleTo(v1)
  if (angle < 1e-4) return
  dir.lerp(v1, Math.min(1, (rate * dt) / angle)).normalize()
}
const face = (pos: THREE.Vector3, dir: THREE.Vector3, scale: THREE.Vector3) => m4.lookAt(dir, ZERO, UP).scale(scale).setPosition(pos)

// One continuous skin stretched over a trail: rings of vertices re-posed every frame.
// `shape(t)` gives the body radius from head (0) to tail (1); `fluke` flattens the tail into a fin.
function serpent(rings: number, radial: number, material: THREE.Material, shape: (t: number) => number, opts: { ridge: number; fluke: number; tile: number; dots: number }) {
  const count = rings * (radial + 1)
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), body = new Float32Array(count * 2), col = new Float32Array(count * 3)
  for (let i = 0; i < rings; i++) for (let j = 0; j <= radial; j++) {
    const k = i * (radial + 1) + j, a = (j / radial) * Math.PI * 2
    uv.set([(i / rings) * opts.tile * 3, (j / radial) * 4], k * 2)
    body.set([(i / rings) * opts.dots, j / radial], k * 2)
    // pale belly, dark back
    const belly = smooth(-0.2, -0.7, Math.sin(a))
    col.set([0.1 + 0.3 * belly, 0.14 + 0.28 * belly, 0.17 + 0.22 * belly], k * 3)
  }
  const index: number[] = []
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1
    // wound so the faces point out of the body: the other way round, the outer skin is culled and
    // you see straight through the near side to the inside of the far wall
    index.push(a, b, a + 1, a + 1, b, b + 1)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geo.setAttribute('aBody', new THREE.BufferAttribute(body, 2))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.setIndex(index)
  const mesh = new THREE.Mesh(geo, material)
  mesh.frustumCulled = false
  const side = new THREE.Vector3(), up = new THREE.Vector3(), tan = new THREE.Vector3()
  return {
    mesh,
    // `at(i)` returns the centre of ring i; it may reuse one vector.
    pose(at: (i: number, out: THREE.Vector3) => THREE.Vector3) {
      const c = v1, next = v2
      for (let i = 0; i < rings; i++) {
        const t = i / (rings - 1)
        at(Math.min(i + 1, rings - 1), next); at(Math.max(i - 1, 0), c)
        tan.copy(c).sub(next).normalize()
        at(i, c)
        side.crossVectors(UP, tan)
        if (side.lengthSq() < 1e-4) side.set(1, 0, 0)
        side.normalize(); up.crossVectors(tan, side)
        const r = shape(t), fl = opts.fluke ? smooth(0.86, 1, t) : 0
        const wide = r * (1 + fl * opts.fluke), tall = r * 1.12 * (1 - fl * 0.8)
        for (let j = 0; j <= radial; j++) {
          const k = (i * (radial + 1) + j) * 3, a = (j / radial) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a)
          // a crest along the back
          const crest = opts.ridge * r * Math.pow(Math.max(0, sa), 14) * (0.6 + 0.4 * Math.sin(t * 40)) * (1 - fl)
          const x = ca * wide, y = sa * tall + crest
          pos[k] = c.x + side.x * x + up.x * y; pos[k + 1] = c.y + side.y * x + up.y * y; pos[k + 2] = c.z + side.z * x + up.z * y
          const nx = ca * tall, ny = sa * wide, l = 1 / Math.hypot(nx, ny)
          nor[k] = (side.x * nx + up.x * ny) * l; nor[k + 1] = (side.y * nx + up.y * ny) * l; nor[k + 2] = (side.z * nx + up.z * ny) * l
        }
      }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true
    },
  }
}
// Rows of light organs along a serpent's flanks, drawn in the shader so they stay round and sharp.
const flanks = (colour: string, big: string) => (shader: Shader) => {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aBody;\nvarying vec2 vBody;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBody = aBody;')
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBody;')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float around = min(abs(vBody.y - 0.045), abs(vBody.y - 0.455));
      float alongDot = fract(vBody.x) - 0.5;
      float small = smoothstep(0.2, 0.08, length(vec2(alongDot, around * 16.0)));
      float low = min(abs(vBody.y - 0.93), abs(vBody.y - 0.57));
      float largeDot = smoothstep(0.3, 0.14, length(vec2(fract(vBody.x * 0.25) - 0.5, low * 6.0) * vec2(4.0, 1.0)));
      float breathe = 0.7 + 0.3 * sin(uTime * 1.6 - vBody.x * 0.5);
      totalEmissiveRadiance += (${colour} * small + ${big} * largeDot) * breathe;`)
}

export function buildFauna(scene: THREE.Scene, tex: Surfaces) {
  const rnd = mulberry(99)
  const range = (a: number, b: number) => a + (b - a) * rnd()
  const targets: Target[] = []

  // ================= schools
  // dark back, bright belly, a stripe along the flank, a dark eye
  const shade = (g: THREE.BufferGeometry) => {
    const a = g.attributes.position, c = new Float32Array(a.count * 3)
    for (let i = 0; i < a.count; i++) {
      const y = a.getY(i) / 0.36, z = a.getZ(i)
      let k = y > 0.35 ? 0.3 : y < -0.2 ? 1.15 : 0.8
      if (Math.abs(y - 0.12) < 0.14) k = 1.3
      if (z > 0.72 && Math.abs(y - 0.1) < 0.3) k = 0.08
      c.set([k, k, k], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    return g
  }
  const fishGeo = mergeGeometries([
    shade(new THREE.SphereGeometry(1, 14, 10).scale(0.16, 0.36, 1)),
    tint(new THREE.ConeGeometry(0.42, 0.7, 4).rotateX(Math.PI / 2).scale(0.12, 1, 1).translate(0, 0, -1.2), 0.8, 0.8, 0.8),
    tint(new THREE.ConeGeometry(0.2, 0.5, 4).scale(0.15, 1, 1.6).translate(0, 0.42, -0.1), 0.8, 0.8, 0.8),
  ])!
  const wiggle = (shader: Shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.x += sin(uTime * 11.0 + instanceMatrix[3].x * 3.0 + instanceMatrix[3].y * 5.0 + position.z * 2.6) * 0.16 * (0.5 - position.z);`)
  }
  const fishMat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.7, envMapIntensity: 2.5 }), wiggle)
  const glowFishMat = new THREE.MeshBasicMaterial({ vertexColors: true })
  // a dark body carrying one line of light along the flank, not a solid glowing fish
  glowFishMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sea.uTime
    wiggle(shader)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = smoothstep(0.24, 0.04, abs(position.y / 0.36 - 0.1)) * smoothstep(-1.0, -0.6, position.z) * smoothstep(0.8, 0.5, position.z);')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.05 + 0.85 * vGlow * vGlow;')
  }

  type School = { id: Species; mesh: THREE.InstancedMesh; anchor: THREE.Vector3; centre: THREE.Vector3; radius: number; speed: number; phase: number; fish: { off: THREE.Vector3; lag: number; size: number }[]; scare: number; flee: THREE.Vector3 }
  const schools: School[] = []
  const school = (z: number, side: number, lift: number, count: number, glow: boolean, colours: THREE.Color[]) => {
    const mesh = new THREE.InstancedMesh(fishGeo, glow ? glowFishMat : fishMat, count)
    mesh.frustumCulled = false
    mesh.castShadow = !glow
    const fish = []
    for (let i = 0; i < count; i++) {
      fish.push({ off: new THREE.Vector3(range(-1, 1), range(-0.5, 0.5), range(-1, 1)).multiplyScalar(range(2, 7)), lag: rnd() * 0.5, size: range(0.5, 0.85) * (glow ? 0.6 : 0.72) })
      mesh.setColorAt(i, colours[Math.floor(rnd() * colours.length)])
    }
    scene.add(mesh)
    const s: School = { id: glow ? 'peixllum' : 'sardina', mesh, anchor: along(z, side, lift), centre: new THREE.Vector3(), radius: range(14, 24), speed: range(0.22, 0.34) * (rnd() < 0.5 ? -1 : 1), phase: rnd() * 6.28, fish, scare: 0, flee: new THREE.Vector3() }
    schools.push(s)
    targets.push({ id: s.id, pos: s.centre, r: 9 })
  }
  const gold = [new THREE.Color(1.5, 1.05, 0.35), new THREE.Color(1.6, 0.8, 0.25), new THREE.Color(1.3, 1.2, 0.6)]
  const blue = [new THREE.Color(0.45, 0.8, 1.5), new THREE.Color(0.7, 0.95, 1.4), new THREE.Color(0.9, 0.9, 1.1)]
  const lantern = [new THREE.Color(0.25, 1.5, 1.25), new THREE.Color(0.35, 1.2, 1.7), new THREE.Color(0.8, 1.5, 0.9)]
  for (const [z, side, lift, n, k] of [[46, 0.3, 9, 60, 0], [96, -0.5, 12, 70, 1], [150, 0.5, 8, 55, 0], [206, -0.2, 14, 80, 1], [262, 0.6, 10, 50, 0], [384, 0, 26, 70, 1], [470, -0.5, 16, 60, 0], [560, 0.4, 20, 60, 1]] as const) school(z, side, lift, n, false, k ? blue : gold)
  for (const [z, side, lift, n] of [[720, 0.2, 22, 46], [810, -0.5, 14, 40], [900, 0.5, 18, 46], [1000, 0, 30, 40], [1100, -0.3, 16, 46], [1190, 0.4, 22, 40], [1280, -0.5, 26, 36]] as const) school(z, side, lift, n, true, lantern)

  const pathAt = (s: School, t: number, out: THREE.Vector3) => {
    const a = t * s.speed + s.phase
    out.set(s.anchor.x + Math.cos(a) * s.radius, s.anchor.y + Math.sin(a * 1.7) * 3.5, s.anchor.z + Math.sin(a) * s.radius * 1.5)
    return out
  }

  // ================= jellyfish
  const jellyGeo = (() => {
    const pts: THREE.Vector2[] = []
    for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector2(Math.pow(Math.sin(t * Math.PI / 2), 0.75), Math.cos(t * Math.PI / 2))) }
    pts.push(new THREE.Vector2(0.9, -0.08), new THREE.Vector2(0.55, 0.12), new THREE.Vector2(0.0, 0.3))
    const parts: THREE.BufferGeometry[] = [new THREE.LatheGeometry(pts, 26).toNonIndexed()]
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.283, len = 2.2 + (i % 3) * 0.7
      parts.push(new THREE.PlaneGeometry(0.05, len, 1, 12).translate(0, -len / 2, 0).rotateY(a).translate(Math.cos(a) * 0.82, -0.02, Math.sin(a) * 0.82).toNonIndexed())
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 6.283 + 0.4
      parts.push(new THREE.PlaneGeometry(0.24, 1.7, 1, 10).translate(0, -0.75, 0).rotateY(a).translate(Math.cos(a) * 0.16, 0.1, Math.sin(a) * 0.16).toNonIndexed())
    }
    return mergeGeometries(parts)!
  })()
  const jellyMat = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: sea.uTime },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true,
    vertexShader: /* glsl */ `
      uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vP; varying float vDepth;
      void main(){
        float ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.3;
        float beat = sin(uTime * 1.7 + ph);
        vec3 p = position;
        float rim = 1.0 - clamp(p.y, 0.0, 1.0);
        p.xz *= 1.0 + beat * 0.2 * rim;
        p.y += beat * 0.07;
        if (p.y < 0.0) {
          p.x += sin(uTime * 1.3 + p.y * 2.4 + ph) * 0.16 * -p.y;
          p.z += cos(uTime * 1.1 + p.y * 2.0 + ph * 1.7) * 0.16 * -p.y;
          p.y *= 1.0 - beat * 0.1;
        }
        vP = position; vC = instanceColor;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vV = normalize(-mv.xyz); vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float fogDensity; varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vP; varying float vDepth;
      void main(){
        float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        float a = atan(vP.z, vP.x);
        float ribs = 0.5 + 0.5 * sin(a * 16.0);
        float ring = smoothstep(0.34, 0.3, abs(length(vP.xz) - 0.36)) * step(0.5, vP.y);
        vec3 c = vC * (0.07 + fres * 0.8 + ribs * 0.1 * step(0.0, vP.y) + ring * 0.7);
        if (vP.y < 0.0) c = vC * (0.5 + 0.5 * sin(vP.y * 9.0 - uTime * 3.0)) * 0.3;
        float fog = exp(-fogDensity * fogDensity * vDepth * vDepth);
        gl_FragColor = vec4(c * fog, 1.0);
      }`,
  })
  type Jelly = { base: THREE.Vector3; pos: THREE.Vector3; size: number; phase: number }
  const jellies: Jelly[] = []
  const jellyColours = [new THREE.Color(0.25, 1.1, 1.3), new THREE.Color(0.55, 0.6, 1.5), new THREE.Color(1.2, 0.45, 1.2), new THREE.Color(0.35, 1.3, 0.9)]
  const bloom = (z: number, side: number, lift: number, count: number, spread: number) => {
    const c = along(z, side, lift)
    for (let i = 0; i < count; i++) {
      const base = new THREE.Vector3(c.x + range(-spread, spread), c.y + range(-spread * 0.55, spread * 0.55), c.z + range(-spread, spread))
      base.y = Math.max(base.y, heightAt(base.x, base.z) + 5)
      jellies.push({ base, pos: base.clone(), size: range(1.0, 2.6), phase: rnd() * 6.28 })
    }
  }
  bloom(214, -0.6, 14, 5, 12)
  for (const [z, side, lift, n, spread] of [[372, 0.5, 30, 9, 16], [432, -0.4, 16, 10, 15], [512, 0.1, 22, 12, 18], [588, 0.6, 14, 9, 14], [662, -0.2, 40, 12, 20], [756, 0.4, 20, 10, 16], [868, -0.5, 18, 10, 16], [1010, 0.2, 44, 12, 20], [1160, 0.5, 20, 9, 16]] as const) bloom(z, side, lift, n, spread)
  const jellyMesh = new THREE.InstancedMesh(jellyGeo, jellyMat, jellies.length)
  jellies.forEach((j, i) => jellyMesh.setColorAt(i, jellyColours[i % jellyColours.length]))
  jellyMesh.frustumCulled = false
  jellyMesh.renderOrder = 4
  scene.add(jellyMesh)
  const nearestJelly = new THREE.Vector3(0, -9999, 0)
  targets.push({ id: 'medusa', pos: nearestJelly, r: 4 })

  // ================= mantas
  const mantaGeo = (() => {
    const g = new THREE.SphereGeometry(1, 36, 14)
    const a = g.attributes.position, col = new Float32Array(a.count * 3)
    for (let i = 0; i < a.count; i++) {
      v1.fromBufferAttribute(a, i)
      const wing = Math.abs(v1.x)
      const chord = (1 - Math.pow(wing, 1.5) * 0.86) * (v1.z > 0 ? 1 : 1.25)
      const sweep = -wing * wing * 0.55
      a.setXYZ(i, v1.x * 3.6, v1.y * 0.34 * (1 - wing * 0.8), v1.z * 1.5 * chord + sweep)
      col.set(v1.y > 0.05 ? [0.16, 0.2, 0.28] : [0.95, 0.95, 0.9], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    const tail = tint(new THREE.CylinderGeometry(0.02, 0.07, 3.4, 5).rotateX(Math.PI / 2).translate(0, 0, -3), 0.16, 0.2, 0.28)
    const lobes = [-1, 1].map((s) => tint(new THREE.CapsuleGeometry(0.09, 0.5, 4, 8).rotateX(Math.PI / 2).rotateY(s * 0.3).translate(s * 0.42, -0.05, 1.55), 0.16, 0.2, 0.28))
    return mergeGeometries([g, tail, ...lobes])!
  })()
  const mantaMat = lit(surfaceMaterial(tex.skin, { vertexColors: true, roughness: 0.5 }), (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float mw = abs(position.x) / 3.6;
        transformed.y += sin(uTime * 2.1 + instanceMatrix[3].z * 0.4 - mw * 2.2) * mw * mw * 1.5;
        if (position.z < -1.6) transformed.x += sin(uTime * 1.6 + position.z) * 0.12 * (-position.z - 1.6);`)
  })
  const mantas = [[420, 0.0, 18, 62], [520, 0.3, 26, 58], [610, -0.2, 20, 50], [290, 0.1, 16, 44]].map(([z, side, lift, reach]) => ({ z, side, lift, reach, pos: new THREE.Vector3(), phase: rnd() * 6.28, speed: range(0.1, 0.14) }))
  const mantaMesh = new THREE.InstancedMesh(mantaGeo, mantaMat, mantas.length)
  mantaMesh.frustumCulled = false
  mantaMesh.castShadow = true
  scene.add(mantaMesh)
  for (const m of mantas) targets.push({ id: 'manta', pos: m.pos, r: 6 })
  const mantaAt = (m: (typeof mantas)[number], t: number, out: THREE.Vector3) => {
    const a = t * m.speed + m.phase
    return along(m.z + Math.sin(a) * m.reach, m.side + Math.cos(a) * 0.55, m.lift + Math.sin(a * 2) * 6, out)
  }

  // ================= squid: glass bodies with light organs, jetting in bursts
  const squidGeo = (() => {
    const mantle = new THREE.LatheGeometry([new THREE.Vector2(0, 1.7), new THREE.Vector2(0.14, 1.45), new THREE.Vector2(0.32, 0.7), new THREE.Vector2(0.36, 0.05), new THREE.Vector2(0.3, -0.3), new THREE.Vector2(0.22, -0.42), new THREE.Vector2(0, -0.42)], 14).rotateX(Math.PI / 2)
    const parts = [tint(mantle, 0.75, 0.8, 0.95)]
    for (const s of [-1, 1]) parts.push(tint(new THREE.ConeGeometry(0.5, 0.9, 3).scale(1, 1, 0.08).rotateX(Math.PI / 2).rotateZ(s * 1.2).translate(s * 0.34, 0, 1.15), 0.75, 0.8, 0.95))
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283, long = i % 4 === 0
      parts.push(tint(new THREE.CylinderGeometry(0.008, 0.055, long ? 2.6 : 1.5, 5, 8).rotateX(Math.PI / 2).translate(Math.cos(a) * 0.14, Math.sin(a) * 0.14, -0.4 - (long ? 1.3 : 0.75)), 0.75, 0.8, 0.95))
    }
    for (const s of [-1, 1]) {
      parts.push(tint(new THREE.SphereGeometry(0.1, 8, 6).translate(s * 0.25, 0.05, -0.28), 0.4, 3.4, 3))
      for (let k = 0; k < 4; k++) parts.push(tint(new THREE.SphereGeometry(0.04, 6, 4).translate(s * (0.33 - k * 0.04), -0.08, 0.2 + k * 0.3), 0.4, 3.4, 3))
    }
    return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!
  })()
  const squidMat = lit(surfaceMaterial(tex.skin, { vertexColors: true, roughness: 0.25, transparent: true, opacity: 0.86, emissive: 0x1a3a55, emissiveIntensity: 0.5 }), (shader) => {
    organs(shader)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float arm = max(0.0, -position.z - 0.4);
        float sq = instanceMatrix[3].x + instanceMatrix[3].y;
        transformed.x += sin(uTime * 3.0 + sq + position.z * 2.4) * 0.09 * arm;
        transformed.y += cos(uTime * 2.6 + sq + position.z * 2.0) * 0.09 * arm;`)
  })
  const squids = [[730, 0.3, 16], [790, -0.4, 22], [850, 0.1, 12], [930, -0.3, 20], [984, 0.5, 16], [1090, 0.0, 24], [1210, -0.4, 14]].map(([z, side, lift]) => ({ home: along(z, side, lift), pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), phase: rnd() * 6.28, size: range(1.5, 2.4) }))
  const squidMesh = new THREE.InstancedMesh(squidGeo, squidMat, squids.length)
  squidMesh.frustumCulled = false
  scene.add(squidMesh)
  for (const s of squids) targets.push({ id: 'calamar', pos: s.pos, r: 5 })

  // ================= lantern eels and the leviathan share one body plan: a head and a train of segments
  const hideMat = lit(surfaceMaterial(tex.skin, { vertexColors: true, roughness: 0.6, metalness: 0 }), organs)

  function eelHead() {
    const g = new THREE.Group()
    const skull = new THREE.Mesh(tint(new THREE.SphereGeometry(1, 20, 14).scale(1.05, 0.95, 1.9), 0.3, 0.34, 0.38), hideMat)
    const jaw = new THREE.Group()
    jaw.position.set(0, -0.35, -0.6)
    const jawMesh = new THREE.Mesh(tint(new THREE.SphereGeometry(1, 16, 10, 0, 6.283, Math.PI / 2, Math.PI / 2).scale(0.95, 0.6, 1.9).translate(0, 0, 0.9), 0.5, 0.5, 0.46), hideMat)
    jaw.add(jawMesh)
    const toothMat = new THREE.MeshStandardMaterial({ color: 0xf2efe2, roughness: 0.3, emissive: 0x99aa99, emissiveIntensity: 0.25 })
    for (let i = 0; i < 12; i++) {
      const s = i % 2 ? 1 : -1, t = Math.floor(i / 2) / 5
      const up = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5 + (1 - t) * 0.35, 5), toothMat)
      up.position.set(s * (0.75 - t * 0.5), -0.42, 0.5 + t * 1.2); up.rotation.x = Math.PI
      g.add(up)
      const low = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.4 + (1 - t) * 0.3, 5), toothMat)
      low.position.set(s * (0.68 - t * 0.45), 0.1, 1.2 + t * 1.3)
      jaw.add(low)
    }
    const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.8, 1.2) })
    for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), eyeMat); eye.position.set(s * 0.8, 0.32, 1.0); g.add(eye) }
    const stalk = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.85, 0.6), new THREE.Vector3(0, 2.1, 1.3), new THREE.Vector3(0, 2.3, 2.7), new THREE.Vector3(0, 1.5, 3.6)]), 16, 0.045, 6), hideMat)
    const lureMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 5, 4.2) })
    const lure = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), lureMat)
    lure.position.set(0, 1.5, 3.6)
    const light = new THREE.PointLight(0x66ffe0, 30, 30, 1.4)
    light.position.copy(lure.position)
    g.add(skull, jaw, stalk, lure, light)
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o !== lure) o.castShadow = true })
    return { g, jaw, lureMat, light }
  }

  const EEL_RINGS = 30
  const eelSkin = lit(surfaceMaterial(tex.skin, { vertexColors: true, color: 0x566a70, roughness: 0.7, metalness: 0 }), flanks('vec3(0.25, 1.8, 1.5)', 'vec3(0.0)'))
  type Eel = { head: ReturnType<typeof eelHead>; body: ReturnType<typeof serpent>; pos: THREE.Vector3; dir: THREE.Vector3; trail: Trail; home: number; side: number; state: 'patrol' | 'hunt' | 'lured' | 'retreat'; timer: number; lost: number; speed: number; wp: THREE.Vector3 }
  const eels: Eel[] = []
  for (const [home, side] of [[838, 0.4], [1004, -0.3], [1176, 0.2]] as const) {
    const head = eelHead()
    head.g.scale.setScalar(1.25)
    scene.add(head.g)
    const pos = along(home, side, 14)
    const body = serpent(EEL_RINGS, 12, eelSkin, (t) => 1.25 * (0.55 + 0.45 * smooth(0, 0.1, t)) * Math.pow(1 - t, 0.55) + 0.06, { ridge: 0.9, fluke: 0, tile: 4, dots: 22 })
    body.mesh.castShadow = true
    scene.add(body.mesh)
    const e: Eel = { head, body, pos, dir: new THREE.Vector3(0, 0, 1), trail: new Trail(pos, new THREE.Vector3(0, 0, -1), 0.5, EEL_RINGS * 2 + 6), home, side, state: 'patrol', timer: 0, lost: 0, speed: 7, wp: along(home + 40, -side, 12) }
    eels.push(e)
    targets.push({ id: 'fanalera', pos: e.pos, r: 6 })
  }

  // ================= the leviathan
  const LEV_RINGS = 72, LEV_STEP = 1.6, LEV_EVERY = 2
  const levSkin = lit(surfaceMaterial(tex.skin, { vertexColors: true, roughness: 0.6, metalness: 0 }), flanks('vec3(0.3, 2.2, 1.9)', 'vec3(2.4, 1.5, 0.4)'))
  const levRadius = (t: number) => 0.4 + 12.5 * Math.pow(1 - t, 0.62) * (0.72 + 0.28 * smooth(0, 0.1, t))
  const levBody = serpent(LEV_RINGS, 28, levSkin, levRadius, { ridge: 0.5, fluke: 7, tile: 9, dots: 46 })
  const levMesh = levBody.mesh
  levMesh.visible = false
  scene.add(levMesh)
  const levHead = new THREE.Group()
  {
    const skull = new THREE.Mesh(tint(tile(new THREE.SphereGeometry(1, 28, 20), 9, 5).scale(12.5, 11, 21), 0.3, 0.34, 0.4), hideMat)
    const brow = new THREE.Mesh(tint(tile(new THREE.SphereGeometry(1, 20, 14), 7, 4).scale(9.5, 5.5, 13).translate(0, 6.6, 5), 0.24, 0.28, 0.34), hideMat)
    const jaw = new THREE.Mesh(tint(tile(new THREE.SphereGeometry(1, 24, 14, 0, 6.283, Math.PI / 2, Math.PI / 2), 8, 3).scale(11.5, 7, 21).translate(0, -3.2, 3.5), 0.66, 0.64, 0.6), hideMat)
    levHead.add(skull, brow, jaw)
    const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.6, 1.0) })
    const spotMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 3.2, 2.9) })
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) { const eye = new THREE.Mesh(new THREE.SphereGeometry(1.1 - k * 0.25, 14, 10), eyeMat); eye.position.set(s * (9.6 - k * 1.3), 2.6 + k * 0.7, 9 + k * 3.4); levHead.add(eye) }
      for (let k = 0; k < 9; k++) { const dot = new THREE.Mesh(new THREE.SphereGeometry(0.5 + (k % 3) * 0.22, 8, 6), spotMat); dot.position.set(s * (11 - k * 0.5), -1.5 + Math.sin(k) * 1.6, -9 + k * 2.6); levHead.add(dot) }
      // barbels trailing from the jaw
      for (let k = 0; k < 3; k++) {
        const c = new THREE.CatmullRomCurve3([new THREE.Vector3(s * (5 + k * 1.6), -6, 12 - k * 4), new THREE.Vector3(s * (7 + k * 2), -13, 6 - k * 4), new THREE.Vector3(s * (8 + k * 2), -17, -8 - k * 4), new THREE.Vector3(s * (7 + k * 2), -18, -24 - k * 4)])
        levHead.add(new THREE.Mesh(tint(new THREE.TubeGeometry(c, 20, 0.5, 6), 0.3, 0.34, 0.38), hideMat))
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), spotMat); tip.position.copy(c.getPoint(1)); levHead.add(tip)
      }
      // pectoral fins
      const fin = new THREE.Mesh(tint(tile(new THREE.SphereGeometry(1, 16, 10), 6, 3).scale(17, 0.9, 7).translate(s * 17, 0, 0), 0.24, 0.28, 0.34), hideMat)
      fin.position.set(s * 6, -3, -14); fin.rotation.set(0, s * 0.5, s * -0.35)
      fin.name = 'fin' + s
      levHead.add(fin)
    }
    const glow = new THREE.PointLight(0x7fffe6, 220, 170, 1.25)
    glow.position.set(0, 4, 26)
    levHead.add(glow)
  }
  levHead.visible = false
  scene.add(levHead)
  const lev = { active: false, mode: 'hidden' as 'hidden' | 'pass' | 'rise', t: 0, pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), trail: null as Trail | null, goal: new THREE.Vector3(), origin: new THREE.Vector3(), speed: 26 }
  targets.push({ id: 'leviatan', pos: lev.pos, r: 30 })

  function wake(mode: 'pass' | 'rise', origin: THREE.Vector3) {
    lev.active = true; lev.mode = mode; lev.t = 0; lev.origin.copy(origin)
    if (mode === 'pass') { lev.pos.set(centre(1070) - 30, origin.y + 14, 1010); lev.dir.set(0.1, -0.05, 1).normalize() }
    else { lev.pos.set(centre(origin.z - 90), origin.y + 110, origin.z - 90); lev.dir.set(0, -0.6, 1).normalize() }
    lev.trail = new Trail(lev.pos, lev.dir.clone().negate(), LEV_STEP, LEV_RINGS * LEV_EVERY + 16)
    levMesh.visible = levHead.visible = true
  }

  const events = { sting: null as THREE.Vector3 | null, bite: null as THREE.Vector3 | null, hunted: 0, nearEel: 999, startle: false }

  function update(dt: number, time: number, sub: Watcher, flares: THREE.Vector3[]) {
    events.sting = events.bite = null
    events.hunted = 0; events.nearEel = 999; events.startle = false

    // schools: follow a loop, scatter when the sub barges in
    for (const s of schools) {
      pathAt(s, time, s.centre)
      const near = s.centre.distanceTo(sub.pos)
      if (near > 190) { s.mesh.visible = false; continue }
      s.mesh.visible = true
      const scared = near < 15 ? 1 : 0
      if (scared && s.scare < 0.2) events.startle = true
      s.scare += (scared - s.scare) * Math.min(1, dt * (scared ? 6 : 0.8))
      s.fish.forEach((f, i) => {
        const t = time - f.lag * 3
        pathAt(s, t, v1); pathAt(s, t + 0.3, v2)
        const swirl = t * 0.5 + i
        v1.x += f.off.x * (1 + s.scare * 1.6) + Math.sin(swirl) * 0.8
        v1.y += f.off.y * (1 + s.scare * 1.6) + Math.cos(swirl * 1.3) * 0.5
        v1.z += f.off.z * (1 + s.scare * 1.6)
        v2.sub(pathAt(s, t, v3)).normalize()
        if (s.scare > 0.05) v2.addScaledVector(v3.copy(v1).sub(sub.pos).normalize(), s.scare * 1.5).normalize()
        v1.y = Math.max(v1.y, heightAt(v1.x, v1.z) + 1.5)
        s.mesh.setMatrixAt(i, face(v1, v2, s1.setScalar(f.size)))
      })
      s.mesh.instanceMatrix.needsUpdate = true
    }

    // jellyfish: drift and pulse; touching one stings
    let best = 1e9
    jellies.forEach((j, i) => {
      j.pos.set(j.base.x + Math.sin(time * 0.13 + j.phase) * 3, j.base.y + Math.sin(time * 0.31 + j.phase * 2) * 2.4, j.base.z + Math.cos(time * 0.11 + j.phase) * 3)
      const d = j.pos.distanceTo(sub.pos)
      if (d < best) { best = d; nearestJelly.copy(j.pos) }
      if (d < j.size * 1.15 + 2.2) events.sting = v3.copy(sub.pos).sub(j.pos).normalize().clone()
      q1.setFromAxisAngle(v1.set(1, 0, 0), Math.sin(time * 0.3 + j.phase) * 0.22)
      jellyMesh.setMatrixAt(i, m4.compose(j.pos, q1, s1.setScalar(j.size)))
    })
    jellyMesh.instanceMatrix.needsUpdate = true

    mantas.forEach((m, i) => {
      mantaAt(m, time, m.pos); mantaAt(m, time + 0.4, v2)
      v2.sub(m.pos).normalize()
      mantaMesh.setMatrixAt(i, face(m.pos, v2, s1.setScalar(1.7)))
    })
    mantaMesh.instanceMatrix.needsUpdate = true

    squids.forEach((s, i) => {
      const a = time * 0.22 + s.phase, jet = 0.5 + 0.5 * Math.sin(time * 1.9 + s.phase)
      v1.set(s.home.x + Math.cos(a) * 15, s.home.y + Math.sin(a * 2.3) * 5, s.home.z + Math.sin(a) * 19)
      // shy: slide away from the sub
      const d = v1.distanceTo(sub.pos)
      if (d < 20) v1.addScaledVector(v2.copy(v1).sub(sub.pos).normalize(), (20 - d) * 0.6)
      v1.y = Math.max(v1.y, heightAt(v1.x, v1.z) + 3)
      v2.copy(v1).sub(s.pos)
      if (v2.lengthSq() > 1e-5) s.dir.lerp(v2.normalize(), Math.min(1, dt * 3)).normalize()
      s.pos.copy(v1)
      squidMesh.setMatrixAt(i, face(s.pos, s.dir, s1.set(s.size * (1.05 - jet * 0.12), s.size * (1.05 - jet * 0.12), s.size * (0.92 + jet * 0.16))))
    })
    squidMesh.instanceMatrix.needsUpdate = true

    // eels: patrol; a lit lamp draws them, darkness or a flare shakes them off
    eels.forEach((e, n) => {
      const d = e.pos.distanceTo(sub.pos)
      events.nearEel = Math.min(events.nearEel, d)
      v1.copy(e.pos).sub(sub.lampPos).normalize()
      const inBeam = sub.lamp && v1.dot(sub.lampDir) > 0.8
      const sees = sub.lamp ? d < (inBeam ? 100 : 52) : d < 15 && sub.vel.lengthSq() > 30
      let flare: THREE.Vector3 | null = null
      for (const f of flares) if (f.distanceTo(e.pos) < 85 && (!flare || f.distanceTo(e.pos) < flare.distanceTo(e.pos))) flare = f
      e.timer -= dt
      if (e.state === 'retreat') { if (e.timer <= 0) e.state = 'patrol' }
      else if (flare) { e.state = 'lured'; e.timer = 1.5 }
      else if (e.state === 'lured') { if (e.timer <= 0) e.state = 'patrol' }
      else if (sees && Math.abs(sub.pos.z - e.home) < 190) { e.state = 'hunt'; e.lost = 0 }
      else if (e.state === 'hunt') { e.lost += dt; if (e.lost > 3.2) e.state = 'patrol' }
      let goal = e.wp, want = 7, rate = 1.1
      if (e.state === 'hunt') { goal = sub.pos; want = 18.2; rate = 1.9; events.hunted = Math.max(events.hunted, clamp(1.15 - d / 90)) }
      else if (e.state === 'lured') { goal = flare ?? e.wp; want = 15; rate = 2.2 }
      else if (e.state === 'retreat') { goal = along(e.home, e.side, 30, v2); want = 14 }
      else if (e.pos.distanceTo(e.wp) < 9) along(e.home + range(-70, 70), range(-0.8, 0.8), range(8, 26), e.wp)
      e.speed += (want - e.speed) * Math.min(1, dt * 1.6)
      steer(e.dir, e.pos, goal, rate, dt)
      e.pos.addScaledVector(e.dir, e.speed * dt)
      const floor = heightAt(e.pos.x, e.pos.z) + 3
      if (e.pos.y < floor) { e.pos.y = floor; e.dir.y = Math.abs(e.dir.y) + 0.2; e.dir.normalize() }
      if (e.state === 'hunt' && d < 5.2) {
        events.bite = v3.copy(sub.pos).sub(e.pos).normalize().clone()
        e.state = 'retreat'; e.timer = 7
      }
      e.trail.push(e.pos)
      // head: sways as it swims, jaw gapes when hunting
      const sway = Math.sin(time * (2 + e.speed * 0.25) + n * 2) * 0.16
      e.head.g.position.copy(e.pos)
      e.head.g.quaternion.setFromRotationMatrix(m4.lookAt(e.dir, ZERO, UP))
      e.head.g.rotateY(sway)
      e.head.jaw.rotation.x = e.state === 'hunt' ? 0.35 + 0.25 * Math.sin(time * 7) : 0.08 + 0.05 * Math.sin(time * 1.5)
      const pulse = e.state === 'hunt' ? 1.5 + Math.sin(time * 9) * 0.5 : 1
      e.head.lureMat.color.setRGB(1.2 * pulse, 5 * pulse * (e.state === 'hunt' ? 0.5 : 1), 4.2 * (e.state === 'hunt' ? 0.4 : 1))
      e.head.light.color.setHex(e.state === 'hunt' ? 0xff9a55 : 0x66ffe0)
      e.head.g.visible = d < 260
      e.body.mesh.visible = e.head.g.visible
      if (e.body.mesh.visible) e.body.pose((i, out) => {
        const pt = e.trail.pts[2 + i * 2], t = i / (EEL_RINGS - 1), w = Math.sin(time * 4 - i * 0.45 + n) * 0.5 * t
        return out.set(pt.x + w * e.dir.z, pt.y, pt.z - w * e.dir.x)
      })
    })

    // leviathan: scripted, slow, enormous
    if (lev.active && lev.trail) {
      lev.t += dt
      const o = lev.origin
      let rate = 0.45
      if (lev.mode === 'pass') {
        lev.goal.set(centre(1400) + 40, o.y + 40, 1700)
        lev.speed = 30
        if (lev.t > 26) { lev.active = false; levMesh.visible = levHead.visible = false }
      } else {
        // dive to the beacon, circle it, then climb in a spiral toward the light. The loop is stretched
        // along the canyon a little short of the beacon, where it is wide, and kept off the walls: a
        // round one at the beacon itself went through the rock and the end of the canyon.
        const back = o.z - 70
        if (lev.t < 7) lev.goal.set(centre(back), o.y + 40, back)
        else {
          const climbing = Math.max(0, lev.t - 20)
          const a = lev.t * 0.42, z = Math.min(LENGTH - 110, back + Math.sin(a) * 40)
          lev.goal.set(centre(z) + Math.cos(a) * Math.max(4, halfWidth(z) - 30), Math.min(-26, o.y + 44 + climbing * 15 + 10 * Math.sin(lev.t * 0.2)), z)
        }
        lev.speed = 30; rate = 1.1
      }
      // never aim into the ground, and feel ahead: where rock rises in front, bend up and back toward
      // the middle of the canyon. (Checked in a sim of the finale: the head stays 11 m or more off the rock.)
      lev.goal.y = Math.max(lev.goal.y, heightAt(lev.goal.x, lev.goal.z) + 22)
      steer(lev.dir, lev.pos, lev.goal, rate, dt)
      for (const reach of [14, 30, 46]) {
        v3.copy(lev.pos).addScaledVector(lev.dir, reach)
        const clear = v3.y - heightAt(v3.x, v3.z) - 18
        if (clear < 0) {
          if (lev.mode === 'rise') v2.set(centre(lev.pos.z - 30) - lev.pos.x, 40, -30).normalize()
          else v2.set(0, 1, 0)
          lev.dir.addScaledVector(v2, Math.min(1, -clear / 20) * 6 * dt).normalize()
        }
      }
      lev.pos.addScaledVector(lev.dir, lev.speed * dt)
      lev.trail.push(lev.pos)
      levHead.position.copy(lev.pos)
      levHead.quaternion.setFromRotationMatrix(m4.lookAt(lev.dir, ZERO, UP))
      levHead.rotateY(Math.sin(time * 0.9) * 0.1)
      for (const s of [-1, 1]) { const fin = levHead.getObjectByName('fin' + s)!; fin.rotation.z = s * (-0.35 + Math.sin(time * 0.8) * 0.3) }
      levBody.pose((i, out) => {
        const pt = lev.trail!.pts[6 + i * LEV_EVERY], t = i / (LEV_RINGS - 1)
        return out.set(pt.x, pt.y + Math.sin(time * 1.1 - i * 0.16) * 3.2 * t, pt.z)
      })
    }
    return events
  }

  return { update, targets, wake, lev, eels }
}
export type Fauna = ReturnType<typeof buildFauna>
