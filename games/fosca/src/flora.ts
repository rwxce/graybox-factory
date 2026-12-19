// Everything rooted to the seabed: reef, kelp, stone arches, vents, glowing stalks, crystals and old bones.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { fbm, mulberry, smooth } from './noise'
import { centre, groundMaterial, halfWidth, heightAt, lit, normalAt, sea, solids, LENGTH, ZONE_Z } from './terrain'
import { surfaceMaterial, type Surfaces } from './textures'

type Item = { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3; c?: THREE.Color }
const UP = new THREE.Vector3(0, 1, 0)
const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), nrm = new THREE.Vector3()

export function buildFlora(scene: THREE.Scene, tex: Surfaces) {
  const rnd = mulberry(2026)
  const range = (a: number, b: number) => a + (b - a) * rnd()
  const pick = <T>(list: T[]) => list[Math.floor(rnd() * list.length)]

  // Instanced in chunks along the canyon so far-off chunks are culled.
  const CHUNK = 175
  function plant(geo: THREE.BufferGeometry, mat: THREE.Material, items: Item[], shadow = true) {
    const groups = new Map<number, Item[]>()
    for (const it of items) {
      const k = Math.floor(it.p.z / CHUNK)
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k)!.push(it)
    }
    for (const list of groups.values()) {
      const mesh = new THREE.InstancedMesh(geo, mat, list.length)
      list.forEach((it, i) => {
        mesh.setMatrixAt(i, m4.compose(it.p, it.q, it.s))
        if (it.c) mesh.setColorAt(i, it.c)
      })
      mesh.castShadow = shadow
      mesh.receiveShadow = shadow
      mesh.computeBoundingSphere()
      scene.add(mesh)
    }
  }
  // A spot on the canyon floor: `spread` 0 is the centre line, 1 the foot of the walls.
  function spot(z0: number, z1: number, spreadMin = 0, spreadMax = 1, maxSlope = 0.62) {
    for (let tries = 0; tries < 40; tries++) {
      const z = range(z0, z1), side = rnd() < 0.5 ? -1 : 1
      const x = centre(z) + side * range(spreadMin, spreadMax) * (halfWidth(z) + 6)
      normalAt(x, z, nrm)
      if (nrm.y < maxSlope) continue
      return new THREE.Vector3(x, heightAt(x, z), z)
    }
    return null
  }
  function item(p: THREE.Vector3, scale: number, lean = 0.6, squash = 1, c?: THREE.Color): Item {
    normalAt(p.x, p.z, nrm)
    const tilt = new THREE.Quaternion().setFromUnitVectors(UP, v3.copy(UP).lerp(nrm, lean).normalize())
    const q = tilt.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rnd() * Math.PI * 2))
    return { p: p.clone(), q, s: new THREE.Vector3(scale, scale * squash, scale), c }
  }
  const hsl = (h: number, s: number, l: number) => new THREE.Color().setHSL(h, s, l)
  const reefColour = () => pick([hsl(range(0.92, 1.02) % 1, 0.75, 0.6), hsl(range(0.04, 0.1), 0.85, 0.58), hsl(range(0.75, 0.84), 0.55, 0.62), hsl(range(0.12, 0.16), 0.8, 0.6), hsl(range(0.45, 0.52), 0.6, 0.55), hsl(0.58, 0.5, 0.7)])

  // ---------- geometry
  function branching(seed: number) {
    const r = mulberry(seed), parts: THREE.BufferGeometry[] = []
    const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
      const g = new THREE.CylinderGeometry(rad * 0.62, rad, len, 6, 1, true)
      g.translate(0, len / 2, 0)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir))
      g.translate(from.x, from.y, from.z)
      parts.push(g)
      const tip = from.clone().addScaledVector(dir, len)
      if (depth === 0) {
        const cap = new THREE.SphereGeometry(rad * 0.66, 6, 4)
        cap.translate(tip.x, tip.y, tip.z)
        parts.push(cap)
        return
      }
      const kids = 2 + (r() < 0.5 ? 1 : 0)
      for (let i = 0; i < kids; i++) {
        const a = (i / kids) * Math.PI * 2 + r() * 1.2, spread = 0.45 + r() * 0.4
        const d = new THREE.Vector3(Math.cos(a) * spread, 1, Math.sin(a) * spread).normalize().lerp(dir, 0.35).normalize()
        grow(tip, d, len * (0.62 + r() * 0.2), rad * 0.66, depth - 1)
      }
    }
    grow(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3(0, 1, 0), 0.75, 0.2, 3)
    return mergeGeometries(parts.map((g) => g.toNonIndexed()))!
  }
  function lumpy(detail: number, amount: number, freq: number, seed: number, flat = 1) {
    const g = new THREE.IcosahedronGeometry(1, detail)
    const a = g.attributes.position
    for (let i = 0; i < a.count; i++) {
      v3.fromBufferAttribute(a, i).normalize()
      const d = 1 + amount * (fbm(v3.x * freq + v3.z * 1.7 + seed, v3.y * freq - v3.z * 1.3, 4, seed) + 0.6 * fbm(v3.z * freq * 0.7 + seed, v3.x * freq * 0.7 + v3.y, 3, seed + 5))
      a.setXYZ(i, v3.x * d, v3.y * d * flat, v3.z * d)
    }
    g.computeVertexNormals()
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 2)
    return g
  }
  function sponge(seed: number) {
    const r = mulberry(seed), parts: THREE.BufferGeometry[] = []
    for (let i = 0; i < 6; i++) {
      const h = 0.7 + r() * 1.3, rad = 0.16 + r() * 0.14, a = r() * 6.28, d = i === 0 ? 0 : 0.25 + r() * 0.35
      const pts = [new THREE.Vector2(rad * 0.55, 0), new THREE.Vector2(rad * 0.8, h * 0.4), new THREE.Vector2(rad, h * 0.92), new THREE.Vector2(rad * 0.86, h), new THREE.Vector2(rad * 0.6, h * 0.9), new THREE.Vector2(rad * 0.45, h * 0.5)]
      const g = new THREE.LatheGeometry(pts, 10)
      g.rotateZ((r() - 0.5) * 0.5)
      g.translate(Math.cos(a) * d, -0.05, Math.sin(a) * d)
      parts.push(g)
    }
    return mergeGeometries(parts)!
  }
  function table() {
    const pts = [new THREE.Vector2(0.14, 0), new THREE.Vector2(0.1, 0.5), new THREE.Vector2(0.3, 0.72), new THREE.Vector2(1.0, 0.86), new THREE.Vector2(1.04, 0.93), new THREE.Vector2(0.6, 0.9), new THREE.Vector2(0.02, 0.84)]
    const g = new THREE.LatheGeometry(pts, 22)
    const a = g.attributes.position
    for (let i = 0; i < a.count; i++) {
      v3.fromBufferAttribute(a, i)
      const w = 1 + 0.14 * Math.sin(Math.atan2(v3.z, v3.x) * 5) * smooth(0.3, 1, Math.hypot(v3.x, v3.z))
      a.setXYZ(i, v3.x * w, v3.y + 0.06 * Math.sin(Math.atan2(v3.z, v3.x) * 3) * Math.hypot(v3.x, v3.z), v3.z * w)
    }
    g.computeVertexNormals()
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 3)
    return g
  }

  // ---------- zone 1 and 2: reef
  const coralMat = lit(surfaceMaterial(tex.coral))
  const reef: [THREE.BufferGeometry, number, number, number][] = [
    [branching(1), 150, 1.6, 3.8], [branching(2), 130, 1.4, 3.4], [lumpy(3, 0.12, 2.2, 3, 0.7), 150, 0.9, 2.6], [sponge(4), 110, 1.2, 2.4], [sponge(9), 70, 1.0, 2.0], [table(), 110, 1.2, 3.2],
  ]
  for (const [geo, count, s0, s1] of reef) {
    const items: Item[] = []
    for (let i = 0; i < count; i++) {
      // most in the sunlit reef, thinning out through the twilight zone
      const deep = rnd() < 0.24
      const p = deep ? spot(ZONE_Z[1], ZONE_Z[2] - 40, 0.2, 1) : spot(8, ZONE_Z[1] - 20, 0.05, 1.05)
      if (p) items.push(item(p, range(s0, s1) * (deep ? 0.8 : 1), 0.5, 1, reefColour()))
    }
    plant(geo, coralMat, items)
  }

  // ---------- rocks and stacks, everywhere
  const rockMat = groundMaterial(tex)
  for (const [seed, count] of [[11, 150], [12, 150], [13, 120]] as const) {
    const geo = lumpy(3, 0.34, 1.5, seed, 0.8), items: Item[] = []
    for (let i = 0; i < count; i++) {
      const p = spot(6, LENGTH - 10, 0.25, 1.15, 0.4)
      if (!p) continue
      const s = rnd() < 0.12 ? range(4, 7.5) : range(0.7, 3)
      p.y += s * 0.15
      items.push(item(p, s, 0.3, range(0.7, 1.2)))
      if (s > 3.5) solids.push({ x: p.x, y: p.y, z: p.z, r: s * 0.86 })
    }
    plant(geo, rockMat, items)
  }

  // ---------- stone arches across the twilight canyon: fly under them
  const arches: THREE.Vector3[] = []
  for (const z of [392, 468, 548, 636, 792, 1118]) {
    const c = centre(z), w = halfWidth(z) * 0.72, base = heightAt(c, z), rise = 26 + rnd() * 10
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, a = Math.PI * t
      const x = c - Math.cos(a) * w
      pts.push(new THREE.Vector3(x, Math.max(heightAt(x, z) - 4, base - 6) + Math.sin(a) * rise + (rnd() - 0.5) * 2, z + Math.sin(a * 2) * 5 + (rnd() - 0.5) * 3))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    const geo = new THREE.TubeGeometry(curve, 60, 1, 14)
    const a = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv
    for (let i = 0; i < a.count; i++) {
      const t = uv.getX(i)
      const r = 3.2 + 2.6 * Math.pow(Math.abs(t - 0.5) * 2, 1.6) + fbm(a.getX(i) * 0.25 + z, a.getY(i) * 0.25 + a.getZ(i) * 0.2, 4, 3) * 2.6
      a.setXYZ(i, a.getX(i) + n.getX(i) * (r - 1), a.getY(i) + n.getY(i) * (r - 1), a.getZ(i) + n.getZ(i) * (r - 1))
      uv.setXY(i, t * 14, uv.getY(i) * 3)
    }
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, rockMat)
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
    for (let i = 0; i <= 26; i++) {
      const p = curve.getPoint(i / 26)
      solids.push({ x: p.x, y: p.y, z: p.z, r: 3.4 + 2.4 * Math.pow(Math.abs(i / 26 - 0.5) * 2, 1.6) })
    }
    arches.push(new THREE.Vector3(c, base + rise * 0.45, z))
  }

  // ---------- kelp: tall ribbons that sway, in stands along the walls
  const blade = new THREE.PlaneGeometry(1, 1, 2, 14).translate(0, 0.5, 0)
  {
    const a = blade.attributes.position, uv = blade.attributes.uv
    for (let i = 0; i < a.count; i++) {
      const t = a.getY(i)
      a.setX(i, a.getX(i) * (0.35 + 0.65 * Math.pow(Math.sin(Math.min(1, t * 1.1 + 0.08) * Math.PI), 0.6)))
      a.setZ(i, Math.abs(a.getX(i)) * 0.35)
      uv.setY(i, t * 6)
    }
    blade.computeVertexNormals()
  }
  const kelpMat = lit(surfaceMaterial(tex.leaf, { side: THREE.DoubleSide, roughness: 0.9 }), (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float kh = position.y * position.y;
      float kp = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.17;
      transformed.x += (sin(uTime * 0.7 + kp + position.y * 2.6) * 0.16 + sin(uTime * 1.9 + kp * 2.0 + position.y * 7.0) * 0.03) * kh / length(instanceMatrix[0].xyz) * length(instanceMatrix[1].xyz);
      transformed.z += cos(uTime * 0.55 + kp * 1.3 + position.y * 2.1) * 0.12 * kh / length(instanceMatrix[2].xyz) * length(instanceMatrix[1].xyz);`)
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
  })
  const kelp: Item[] = [], stands: THREE.Vector3[] = []
  const stand = (p: THREE.Vector3, tall: number) => {
    stands.push(p)
    const blades = 6 + Math.floor(rnd() * 7)
    for (let b = 0; b < blades; b++) {
      const a = rnd() * 6.28, d = rnd() * 3.2
      const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d
      const h = tall * range(0.5, 1.1)
      kelp.push({
        p: new THREE.Vector3(x, heightAt(x, z) - 0.3, z),
        q: new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6.28),
        s: new THREE.Vector3(range(1.1, 2), h, range(1.1, 2)),
        c: hsl(range(0.2, 0.3), range(0.5, 0.75), range(0.32, 0.5)),
      })
    }
  }
  for (let i = 0; i < 34; i++) { const p = spot(60, ZONE_Z[1], 0.55, 1.1); if (p) stand(p, range(9, 16)) }
  for (let i = 0; i < 120; i++) { const p = spot(ZONE_Z[1] + 30, ZONE_Z[2] + 10, 0.15, 1.1); if (p) stand(p, range(16, 34)) }
  plant(blade, kelpMat, kelp, false)

  // ---------- zone 3: vents. Chimneys with a hot throat, tube worms, a plume of embers.
  const chimney = (() => {
    const pts: THREE.Vector2[] = []
    for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(1.5 - 1.05 * Math.pow(t, 0.7) + 0.14 * Math.sin(t * 19), t * 7)) }
    pts.push(new THREE.Vector2(0.3, 6.7), new THREE.Vector2(0.24, 5.6))
    const g = new THREE.LatheGeometry(pts, 18)
    const a = g.attributes.position
    for (let i = 0; i < a.count; i++) {
      v3.fromBufferAttribute(a, i)
      const d = 1 + 0.22 * fbm(Math.atan2(v3.z, v3.x) * 2 + v3.y * 0.6, v3.y * 0.9, 3, 8)
      a.setXYZ(i, v3.x * d, v3.y, v3.z * d)
    }
    g.computeVertexNormals()
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 4)
    return g
  })()
  // Rock that glows where it is hottest (near the top of each chimney).
  const ventMat = lit(surfaceMaterial(tex.rock, { color: 0x6b6460 }), (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHot = position.y / 7.0;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHot;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float crack = smoothstep(0.42, 0.12, texture2D(map, vMapUv).g);
        totalEmissiveRadiance += vec3(2.4, 0.5, 0.08) * crack * crack * smoothstep(0.55, 1.0, vHot) * (0.7 + 0.3 * sin(uTime * 2.0 + vHot * 9.0));`)
  })
  const vents: THREE.Vector3[] = [], ventItems: Item[] = [], worms: Item[] = []
  for (let i = 0; i < 17; i++) {
    const p = spot(ZONE_Z[2] + 30, ZONE_Z[3] + 120, 0.1, 0.95, 0.75)
    if (!p || vents.some((v) => v.distanceTo(p) < 34)) continue
    const s = range(1.1, 2.1)
    const it = item(p, s, 0.15)
    it.p.y -= 0.6
    ventItems.push(it)
    vents.push(new THREE.Vector3(p.x, p.y + 6.6 * s, p.z))
    solids.push({ x: p.x, y: p.y + 2 * s, z: p.z, r: 1.6 * s }, { x: p.x, y: p.y + 4.6 * s, z: p.z, r: 1.0 * s })
    // two or three smaller chimneys around it
    for (let k = 0; k < 3; k++) {
      const a = rnd() * 6.28, d = range(3, 6) * s
      const q = new THREE.Vector3(p.x + Math.cos(a) * d, 0, p.z + Math.sin(a) * d)
      q.y = heightAt(q.x, q.z) - 0.5
      ventItems.push(item(q, s * range(0.3, 0.6), 0.2))
    }
    for (let k = 0; k < 46; k++) {
      const a = rnd() * 6.28, d = range(1.6, 7) * s
      const q = new THREE.Vector3(p.x + Math.cos(a) * d, 0, p.z + Math.sin(a) * d)
      q.y = heightAt(q.x, q.z) - 0.1
      worms.push(item(q, range(0.5, 1.3), 0.9, range(0.8, 1.6)))
    }
  }
  plant(chimney, ventMat, ventItems)
  const worm = mergeGeometries([
    new THREE.CylinderGeometry(0.07, 0.09, 1.4, 6, 1, true).translate(0, 0.7, 0),
    new THREE.SphereGeometry(0.12, 6, 5).scale(1, 1.8, 1).translate(0, 1.5, 0),
  ])!
  {
    // colour by height: pale tube, red plume
    const a = worm.attributes.position, col = new Float32Array(a.count * 3)
    for (let i = 0; i < a.count; i++) col.set(a.getY(i) > 1.3 ? [3.2, 0.25, 0.2] : [0.85, 0.82, 0.74], i * 3)
    worm.setAttribute('color', new THREE.BufferAttribute(col, 3))
  }
  plant(worm, lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })), worms, false)

  // the plumes
  const PER = 46
  const pv = new Float32Array(vents.length * PER * 3), ps = new Float32Array(vents.length * PER)
  vents.forEach((v, i) => { for (let k = 0; k < PER; k++) { pv.set([v.x, v.y, v.z], (i * PER + k) * 3); ps[i * PER + k] = rnd() } })
  const plumeGeo = new THREE.BufferGeometry()
  plumeGeo.setAttribute('position', new THREE.BufferAttribute(pv, 3))
  plumeGeo.setAttribute('aSeed', new THREE.BufferAttribute(ps, 1))
  const plumeMat = new THREE.ShaderMaterial({
    uniforms: { uTime: sea.uTime, uDot: { value: tex.dot }, uScale: { value: 600 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: /* glsl */ `attribute float aSeed; uniform float uTime; uniform float uScale; varying float vT;
      void main(){
        float t = fract(uTime * (0.05 + aSeed * 0.05) + aSeed * 17.0); vT = t;
        vec3 p = position + vec3(sin(aSeed * 60.0 + t * 5.0) * (0.4 + t * 5.0), t * 34.0, cos(aSeed * 43.0 + t * 4.0) * (0.4 + t * 5.0));
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_PointSize = uScale * (0.9 + t * 4.5) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `uniform sampler2D uDot; varying float vT;
      void main(){ float a = texture2D(uDot, gl_PointCoord).a; vec3 c = mix(vec3(1.6, 0.5, 0.1), vec3(0.16, 0.06, 0.1), smoothstep(0.0, 0.35, vT)); gl_FragColor = vec4(c * a * pow(1.0 - vT, 1.5) * 0.55, 1.0); }`,
  })
  const plumes = new THREE.Points(plumeGeo, plumeMat)
  plumes.frustumCulled = false
  plumes.renderOrder = 6
  scene.add(plumes)

  // ---------- zones 3 and 4: stalks with a glowing bulb, pulsing out of step
  const glow = (shader: Parameters<THREE.Material['onBeforeCompile']>[0]) => {
    shader.uniforms.uTime = sea.uTime
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vPulse;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 0.9;
        vPulse = 0.55 + 0.45 * sin(uTime * 1.3 + ph);
        transformed.x += sin(uTime * 0.6 + ph) * 0.12 * position.y;`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPulse;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vPulse;')
  }
  const bulbGeo = mergeGeometries([
    new THREE.SphereGeometry(0.34, 10, 8).scale(1, 1.25, 1).translate(0, 2.1, 0),
    new THREE.SphereGeometry(0.16, 8, 6).translate(0.3, 1.5, 0.1),
    new THREE.SphereGeometry(0.12, 8, 6).translate(-0.22, 1.2, -0.15),
  ])!
  const stalkGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.035, 0.07, 2, 5, 1, true).translate(0, 1, 0),
    new THREE.CylinderGeometry(0.02, 0.03, 0.5, 4, 1, true).rotateZ(-0.9).translate(0.16, 1.4, 0.05),
    new THREE.CylinderGeometry(0.02, 0.03, 0.4, 4, 1, true).rotateZ(0.9).translate(-0.12, 1.1, -0.08),
  ])!
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
  bulbMat.onBeforeCompile = glow
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x1c2b3a, roughness: 0.7 })
  const bulbs: Item[] = []
  const glowColour = (deep: boolean) => (deep
    ? pick([new THREE.Color(1.6, 0.4, 2.6), new THREE.Color(0.4, 1.2, 3), new THREE.Color(2.6, 0.5, 1.4)])
    : pick([new THREE.Color(0.3, 2.4, 2.1), new THREE.Color(0.5, 2.6, 1.1), new THREE.Color(0.4, 1.4, 2.8)]))
  for (let i = 0; i < 150; i++) {
    const deep = rnd() < 0.5
    const p = deep ? spot(ZONE_Z[3], LENGTH - 16, 0, 1.15, 0.5) : spot(ZONE_Z[2] - 60, ZONE_Z[3], 0, 1.15, 0.5)
    if (!p) continue
    const cluster = 2 + Math.floor(rnd() * 5), colour = glowColour(deep)
    for (let k = 0; k < cluster; k++) {
      const q = new THREE.Vector3(p.x + range(-2.2, 2.2), 0, p.z + range(-2.2, 2.2))
      q.y = heightAt(q.x, q.z) - 0.1
      bulbs.push(item(q, range(0.7, 2.2), 0.5, range(0.8, 1.5), colour))
    }
  }
  plant(bulbGeo, bulbMat, bulbs, false)
  plant(stalkGeo, stalkMat, bulbs.map((b) => ({ ...b, c: undefined })), false)

  // ---------- zone 4: crystal spires
  const crystalGeo = (() => {
    const g = new THREE.CylinderGeometry(0.0, 0.5, 1.2, 6, 1).translate(0, 2.6, 0)
    const shaft = new THREE.CylinderGeometry(0.5, 0.38, 2, 6, 1, true).translate(0, 1, 0)
    return mergeGeometries([g.toNonIndexed(), shaft.toNonIndexed()])!
  })()
  crystalGeo.computeVertexNormals()
  const crystalMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.1, flatShading: true, emissive: 0xffffff, emissiveIntensity: 1, clearcoat: 1 })
  crystalMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sea.uTime
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;\nvarying float vPh;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y / 3.2;\nvPh = instanceMatrix[3].x + instanceMatrix[3].z;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vUp;\nvarying float vPh;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = diffuseColor.rgb * (0.1 + 1.5 * pow(vUp, 2.0)) * (0.7 + 0.3 * sin(uTime * 0.9 + vPh));')
  }
  const crystals: Item[] = [], crystalFields: THREE.Vector3[] = []
  for (let i = 0; i < 78; i++) {
    const p = spot(ZONE_Z[3] - 10, LENGTH - 12, 0.1, 1.2, 0.35)
    if (!p) continue
    crystalFields.push(p)
    const colour = pick([new THREE.Color(0.75, 0.35, 1.5), new THREE.Color(0.3, 0.75, 1.6), new THREE.Color(0.35, 1.3, 1.25)])
    const n = 3 + Math.floor(rnd() * 6)
    for (let k = 0; k < n; k++) {
      const q = new THREE.Vector3(p.x + range(-2.6, 2.6), 0, p.z + range(-2.6, 2.6))
      q.y = heightAt(q.x, q.z) - 0.4
      const it = item(q, range(0.6, k === 0 ? 3.6 : 1.9), 0.4, range(0.9, 1.9), colour)
      it.q.multiply(new THREE.Quaternion().setFromAxisAngle(v3.set(rnd() - 0.5, 0, rnd() - 0.5).normalize(), rnd() * 0.5))
      crystals.push(it)
    }
  }
  plant(crystalGeo, crystalMat, crystals)

  // ---------- the bottom: the ribs of something that died here long ago
  const boneMat = lit(surfaceMaterial(tex.bone))
  const ribZ = 1268, ribs = 11
  for (let i = 0; i < ribs; i++) {
    const z = ribZ + i * 5.2, c = centre(z) - 6, t = i / (ribs - 1)
    const size = 13 + 9 * Math.sin(t * Math.PI)
    for (const side of [-1, 1]) {
      const pts: THREE.Vector3[] = []
      for (let k = 0; k <= 8; k++) {
        const a = (k / 8) * Math.PI * 0.62
        pts.push(new THREE.Vector3(c + side * Math.sin(a) * size * 0.9 + side * 1.5, 0, z + Math.sin(a * 1.4) * 2))
        pts[k].y = heightAt(c, z) + 1 + (1 - Math.cos(a)) * size * 0.95
      }
      pts.reverse()
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.75, 8)
      const a = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv
      for (let k = 0; k < a.count; k++) {
        const w = 0.35 + 0.65 * uv.getX(k) - 1
        a.setXYZ(k, a.getX(k) + n.getX(k) * w * 0.75, a.getY(k) + n.getY(k) * w * 0.75, a.getZ(k) + n.getZ(k) * w * 0.75)
        uv.setXY(k, uv.getX(k) * 6, uv.getY(k))
      }
      g.computeVertexNormals()
      const rib = new THREE.Mesh(g, boneMat)
      rib.castShadow = rib.receiveShadow = true
      scene.add(rib)
    }
    const spine = new THREE.Mesh(lumpy(2, 0.2, 2, 20 + i, 0.8), boneMat)
    spine.position.set(c, heightAt(c, z) + 1.4, z)
    spine.scale.set(2.6, 1.9, 2.3)
    spine.castShadow = true
    scene.add(spine)
  }

  return {
    vents, arches, stands, crystalFields,
    update(pixelHeight: number) { plumeMat.uniforms.uScale.value = pixelHeight },
  }
}
