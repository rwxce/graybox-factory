// Things to find and use: light pearls, lost probe capsules, the four beacons, flares, the ascent rings,
// plus the small effects (bubbles, sparks, pulses) they share.
import * as THREE from 'three'
import { mulberry } from './noise'
import { centre, halfWidth, heightAt, lit, sea, solids, BEACON_Z, LENGTH, ZONE_Z } from './terrain'
import { surfaceMaterial, type Surfaces } from './textures'

export const BEACON_COST = [16, 26, 36, 46]
const m4 = new THREE.Matrix4()

export function buildItems(scene: THREE.Scene, tex: Surfaces, hints: { vents: THREE.Vector3[]; arches: THREE.Vector3[] }) {
  const rnd = mulberry(404)
  const range = (a: number, b: number) => a + (b - a) * rnd()

  // ---------- effects: one pool of soft additive points
  const MAX = 700
  const fp = new Float32Array(MAX * 3), fc = new Float32Array(MAX * 3), fs = new Float32Array(MAX)
  const fv = new Float32Array(MAX * 3), life = new Float32Array(MAX), span = new Float32Array(MAX), base = new Float32Array(MAX), rise = new Float32Array(MAX)
  const fxGeo = new THREE.BufferGeometry()
  fxGeo.setAttribute('position', new THREE.BufferAttribute(fp, 3))
  fxGeo.setAttribute('color', new THREE.BufferAttribute(fc, 3))
  fxGeo.setAttribute('aSize', new THREE.BufferAttribute(fs, 1))
  const fxMat = new THREE.ShaderMaterial({
    uniforms: { uDot: { value: tex.dot }, uScale: { value: 600 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: /* glsl */ `attribute float aSize; attribute vec3 color; uniform float uScale; varying vec3 vC;
      void main(){ vC = color; vec4 mv = viewMatrix * vec4(position, 1.0); gl_PointSize = uScale * aSize / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform sampler2D uDot; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * texture2D(uDot, gl_PointCoord).a, 1.0); }`,
  })
  const fx = new THREE.Points(fxGeo, fxMat)
  fx.frustumCulled = false
  fx.renderOrder = 8
  scene.add(fx)
  let cursor = 0
  const colours: Record<string, [number, number, number]> = { bubble: [0.5, 0.8, 0.9], gold: [2.4, 1.6, 0.5], cyan: [0.5, 2.2, 2], red: [2.4, 0.5, 0.3], white: [1.6, 1.6, 1.6], pink: [2.6, 0.7, 1.8] }
  // kind decides colour; up is how fast it floats
  function spark(p: THREE.Vector3, kind: keyof typeof colours, spread: number, speed: number, size: number, seconds: number, up = 0) {
    const i = cursor = (cursor + 1) % MAX
    fp.set([p.x + (rnd() - 0.5) * spread, p.y + (rnd() - 0.5) * spread, p.z + (rnd() - 0.5) * spread], i * 3)
    fv.set([(rnd() - 0.5) * speed, (rnd() - 0.5) * speed, (rnd() - 0.5) * speed], i * 3)
    const c = colours[kind]
    fc.set(c, i * 3); base[i] = size * (0.6 + rnd() * 0.8); life[i] = span[i] = seconds * (0.6 + rnd() * 0.8); rise[i] = up
    ;(fx.userData.tint ??= new Float32Array(MAX * 3)).set(c, i * 3)
  }
  function burst(p: THREE.Vector3, kind: keyof typeof colours, count: number, spread = 1, speed = 6, size = 0.5, seconds = 1, up = 0) {
    for (let i = 0; i < count; i++) spark(p, kind, spread, speed, size, seconds, up)
  }

  // expanding shells for sonar and beacons
  const pulseMat = () => new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0.4, 1.6, 1.5) }, uFade: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uFade; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0); gl_FragColor = vec4(uColor * f * uFade, 1.0); }`,
  })
  const pulses = [0, 1, 2, 3].map(() => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), pulseMat())
    mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 9
    scene.add(mesh)
    return { mesh, t: 9, reach: 100, seconds: 2 }
  })
  let pulseCursor = 0
  function pulse(p: THREE.Vector3, reach: number, seconds: number, colour: [number, number, number]) {
    const pl = pulses[pulseCursor = (pulseCursor + 1) % pulses.length]
    pl.mesh.position.copy(p); pl.t = 0; pl.reach = reach; pl.seconds = seconds
    ;(pl.mesh.material as THREE.ShaderMaterial).uniforms.uColor.value.setRGB(...colour)
  }

  // ---------- pearls of light
  const spots: THREE.Vector3[] = []
  const put = (x: number, y: number, z: number) => {
    const floor = heightAt(x, z) + 3.2
    if (z > 12 && z < LENGTH - 14 && !solids.some((s) => Math.hypot(s.x - x, s.y - Math.max(y, floor), s.z - z) < s.r + 2.6)) spots.push(new THREE.Vector3(x, Math.max(y, floor), z))
  }
  // long wavy strings down the canyon, on alternating sides, broken into runs
  for (let zone = 0; zone < 4; zone++) {
    const z0 = ZONE_Z[zone] + (zone ? 54 : 34), z1 = (ZONE_Z[zone + 1] ?? LENGTH - 60) - 44
    for (const [phase, lift] of [[zone * 1.7, 9], [zone * 1.7 + 2.4, 17]]) {
      for (let z = z0; z < z1; z += 6.5) {
        if (Math.sin(z * 0.045 + phase * 3) < -0.25) continue // gaps between runs
        const side = 0.62 * Math.sin(z * 0.021 + phase)
        const x = centre(z) + side * halfWidth(z)
        put(x, heightAt(x, z) + lift + 4 * Math.sin(z * 0.06 + phase), z)
      }
    }
  }
  // a ring in every arch, a helix round every other vent
  for (const a of hints.arches) for (let i = 0; i < 8; i++) put(a.x + Math.cos(i / 8 * 6.283) * 7, a.y + Math.sin(i / 8 * 6.283) * 7, a.z)
  hints.vents.forEach((v, n) => { if (n % 2 === 0) for (let i = 0; i < 10; i++) put(v.x + Math.cos(i * 0.9) * 8, v.y - 6 + i * 3, v.z + Math.sin(i * 0.9) * 8) })
  const pearlGeo = new THREE.IcosahedronGeometry(0.55, 2)
  const pearlMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.6) })
  pearlMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sea.uTime
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float pp = instanceMatrix[3].x * 0.4 + instanceMatrix[3].z * 0.23;
        transformed *= 0.86 + 0.14 * sin(uTime * 3.0 + pp);
        transformed.y += sin(uTime * 1.4 + pp) * 0.5;
        vGlow = 0.75 + 0.25 * sin(uTime * 3.0 + pp);`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vGlow;')
  }
  const pearlMesh = new THREE.InstancedMesh(pearlGeo, pearlMat, spots.length)
  pearlMesh.frustumCulled = false
  const pearls = spots.map((p, i) => { pearlMesh.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)); return { p, taken: false } })
  scene.add(pearlMesh)
  // a soft halo around each pearl
  const haloGeo = new THREE.BufferGeometry()
  const haloPos = new Float32Array(spots.length * 3)
  spots.forEach((p, i) => haloPos.set([p.x, p.y, p.z], i * 3))
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPos, 3))
  const haloMat = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uDot: { value: tex.dot }, uScale: { value: 600 }, uTime: sea.uTime },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    vertexShader: /* glsl */ `uniform float uScale; uniform float uTime; varying float vD;
      void main(){ vec3 p = position; p.y += sin(uTime * 1.4 + p.x * 0.4 + p.z * 0.23) * 0.5; vec4 mv = viewMatrix * vec4(p, 1.0); vD = -mv.z; gl_PointSize = min(uScale * 0.09, uScale * 2.0 / max(1.0, -mv.z)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform sampler2D uDot; uniform float fogDensity; varying float vD;
      void main(){ float a = texture2D(uDot, gl_PointCoord).a; gl_FragColor = vec4(vec3(1.0, 0.72, 0.3) * a * 0.32 * exp(-fogDensity * fogDensity * vD * vD * 0.5), 1.0); }`,
  })
  const halos = new THREE.Points(haloGeo, haloMat)
  halos.frustumCulled = false
  halos.renderOrder = 6
  scene.add(halos)

  // ---------- capsules: three lost probes per zone, tucked against the walls
  const steel = lit(surfaceMaterial(tex.steel))
  const capsuleLight = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.5, 2.2) })
  const capsules: { p: THREE.Vector3; taken: boolean; g: THREE.Group }[] = []
  for (let zone = 0; zone < 4; zone++) for (let k = 0; k < 3; k++) {
    const z0 = ZONE_Z[zone] + 40, z1 = (ZONE_Z[zone + 1] ?? LENGTH) - 50
    const z = z0 + (z1 - z0) * ((k + 0.2 + rnd() * 0.6) / 3), side = (k + zone) % 2 ? 1 : -1
    const x = centre(z) + side * (halfWidth(z) + range(4, 12))
    const g = new THREE.Group()
    g.position.set(x, heightAt(x, z) + 3.4, z)
    const shell = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 1.5, 8, 18), steel)
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.1, 8, 24), new THREE.MeshStandardMaterial({ color: 0xd9a13a, metalness: 0.9, roughness: 0.3 }))
    band.rotation.x = Math.PI / 2
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), capsuleLight)
    lamp.position.y = 1.55
    const fins = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 0.06), steel), fins2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 1.9), steel)
    fins.position.y = fins2.position.y = -1.2
    g.add(shell, band, lamp, fins, fins2)
    g.rotation.set(range(-0.5, 0.5), rnd() * 6, range(-0.5, 0.5))
    g.traverse((o) => { o.castShadow = true })
    scene.add(g)
    capsules.push({ p: g.position, taken: false, g })
  }

  // ---------- beacons
  const beamMat = () => new THREE.ShaderMaterial({
    uniforms: { uTime: sea.uTime, uOn: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform float uTime; uniform float uOn; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float core = pow(abs(dot(normalize(vN), normalize(vV))), 2.5); float run = 0.75 + 0.25 * sin(vUv.y * 60.0 - uTime * 6.0); gl_FragColor = vec4(vec3(1.0, 0.8, 0.42) * core * run * pow(1.0 - vUv.y, 1.3) * uOn * 0.4, 1.0); }`,
  })
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a13a, metalness: 0.9, roughness: 0.32 })
  const beacons = BEACON_Z.map((z, i) => {
    const x = centre(z) + (i % 2 ? -8 : 8), y = heightAt(x, z)
    const g = new THREE.Group()
    g.position.set(x, y - 0.4, z)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * 6.283
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 7.4, 8), steel)
      leg.position.set(Math.cos(a) * 2.6, 3, Math.sin(a) * 2.6)
      leg.rotation.set(Math.sin(a) * 0.52, 0, -Math.cos(a) * 0.52)
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.4, 10), steel)
      foot.position.set(Math.cos(a) * 4.4, 0.1, Math.sin(a) * 4.4)
      g.add(leg, foot)
    }
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 5, 16), lit(surfaceMaterial(tex.hull)))
    column.position.y = 7.4
    const collar = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.22, 10, 28), gold)
    collar.position.y = 9.9; collar.rotation.x = Math.PI / 2
    const cage = new THREE.Group()
    cage.position.y = 11.6
    for (let k = 0; k < 6; k++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.08, 6, 20, Math.PI), steel)
      rib.rotation.y = (k / 6) * Math.PI
      cage.add(rib)
    }
    const lensMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.06, 0.04) })
    const lens = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 1), lensMat)
    lens.position.y = 11.6
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.16, 8, 40), gold)
    ring.position.y = 11.6
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 0.9, 260, 24, 1, true).translate(0, 130 + 12, 0), beamMat())
    beam.frustumCulled = false; beam.renderOrder = 7; beam.visible = false
    const light = new THREE.PointLight(0xffc873, 0, 120, 1.25)
    light.position.y = 13
    g.add(column, collar, cage, lens, ring, beam, light)
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o !== beam && o !== lens) o.castShadow = true })
    scene.add(g)
    solids.push({ x, y: y + 3, z, r: 2.6 }, { x, y: y + 8, z, r: 1.7 }, { x, y: y + 11.6, z, r: 2.1 })
    return { g, pos: new THREE.Vector3(x, y + 11.6, z), lit: false, glow: 0, lensMat, lens, ring, beam, light }
  })

  // ---------- flares: a falling star that eels cannot resist
  const flareMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.2, 2.8) })
  const flares = [0, 1].map(() => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), flareMat)
    const light = new THREE.PointLight(0xff6ad5, 0, 70, 1.5)
    mesh.add(light)
    mesh.visible = false
    scene.add(mesh)
    return { mesh, light, life: 0, vel: new THREE.Vector3() }
  })
  const live: THREE.Vector3[] = []

  // ---------- the way up, shown only at the end
  const ringGeo = new THREE.TorusGeometry(8, 0.35, 10, 56).rotateX(Math.PI / 2)
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.5, 1.3), fog: false })
  const rings: { mesh: THREE.Mesh; taken: boolean }[] = []
  const last = beacons[3].pos
  for (let y = last.y + 34, i = 0; y < -12; y += 30, i++) {
    const mesh = new THREE.Mesh(ringGeo, ringMat)
    mesh.position.set(last.x + Math.sin(i * 0.7) * 7, y, last.z - 10 + Math.cos(i * 0.9) * 7)
    mesh.visible = false
    scene.add(mesh)
    rings.push({ mesh, taken: false })
  }

  // ---------- the surface station where the dive begins
  {
    const g = new THREE.Group()
    const z = 22, x = centre(z)
    g.position.set(x, 0, z)
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(4.2, 16, 8, 20).rotateX(Math.PI / 2), surfaceMaterial(tex.steel))
    hull.position.y = 1.5; hull.scale.set(1, 0.55, 1)
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 5.4, 20, 1, true), surfaceMaterial(tex.hull, { side: THREE.DoubleSide }))
    const lampA = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 1) }))
    lampA.position.set(0, -2.9, 3.4)
    const lampB = lampA.clone(); lampB.position.z = -3.4
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 40, 6), surfaceMaterial(tex.steel))
    cable.position.set(0, -20, -9)
    const anchor = heightAt(x, z - 9)
    cable.scale.y = -anchor / 40; cable.position.y = anchor / 2
    g.add(hull, pool, lampA, lampB, cable)
    scene.add(g)
  }

  const state = { pearlsLeft: pearls.length }
  return {
    pearls, capsules, beacons, rings, flares: live, state, burst, pulse, spark,
    restore(taken: number[], caps: number[], litCount: number) {
      for (const i of taken) if (pearls[i]) { pearls[i].taken = true; pearlMesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); haloPos[i * 3 + 1] = 9999 }
      pearlMesh.instanceMatrix.needsUpdate = true; haloGeo.attributes.position.needsUpdate = true
      for (const i of caps) if (capsules[i]) { capsules[i].taken = true; capsules[i].g.visible = false }
      beacons.forEach((b, i) => { b.lit = i < litCount; b.glow = b.lit ? 1 : 0 })
    },
    // Pearls close to the sub are drawn in, so a near miss still counts.
    pullPearl(i: number, to: THREE.Vector3, amount: number) {
      const p = pearls[i].p
      p.lerp(to, amount)
      pearlMesh.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)); pearlMesh.instanceMatrix.needsUpdate = true
      haloPos.set([p.x, p.y, p.z], i * 3); haloGeo.attributes.position.needsUpdate = true
    },
    takePearl(i: number) {
      pearls[i].taken = true
      pearlMesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); pearlMesh.instanceMatrix.needsUpdate = true
      haloPos[i * 3 + 1] = 9999; haloGeo.attributes.position.needsUpdate = true
      burst(pearls[i].p, 'gold', 9, 0.6, 5, 0.42, 0.7)
    },
    dropFlare(from: THREE.Vector3, dir: THREE.Vector3) {
      const f = flares.find((x) => x.life <= 0) ?? flares[0]
      f.mesh.position.copy(from).addScaledVector(dir, 3)
      f.vel.copy(dir).multiplyScalar(22).setY(dir.y * 22 + 3)
      f.life = 10; f.mesh.visible = true
    },
    showRings() { for (const r of rings) r.mesh.visible = true },
    update(dt: number, time: number, pixelHeight: number) {
      fxMat.uniforms.uScale.value = pixelHeight
      haloMat.uniforms.uScale.value = pixelHeight
      const tintBuf = fx.userData.tint as Float32Array | undefined
      for (let i = 0; i < MAX; i++) {
        if (life[i] <= 0) { if (fs[i] !== 0) fs[i] = 0; continue }
        life[i] -= dt
        const k = Math.max(0, life[i] / span[i]), j = i * 3
        fv[j] *= 1 - 2.2 * dt; fv[j + 1] = fv[j + 1] * (1 - 2.2 * dt) + rise[i] * dt; fv[j + 2] *= 1 - 2.2 * dt
        fp[j] += fv[j] * dt; fp[j + 1] += fv[j + 1] * dt; fp[j + 2] += fv[j + 2] * dt
        fs[i] = base[i] * (0.4 + 0.6 * k)
        if (tintBuf) { fc[j] = tintBuf[j] * k; fc[j + 1] = tintBuf[j + 1] * k; fc[j + 2] = tintBuf[j + 2] * k }
      }
      fxGeo.attributes.position.needsUpdate = fxGeo.attributes.color.needsUpdate = fxGeo.attributes.aSize.needsUpdate = true
      for (const pl of pulses) {
        if (pl.t > pl.seconds) { pl.mesh.visible = false; continue }
        pl.t += dt
        const k = pl.t / pl.seconds
        pl.mesh.visible = true
        pl.mesh.scale.setScalar(1 + pl.reach * (1 - Math.pow(1 - k, 2.4)))
        ;(pl.mesh.material as THREE.ShaderMaterial).uniforms.uFade.value = Math.pow(1 - k, 1.5) * 1.6
      }
      live.length = 0
      for (const f of flares) {
        if (f.life <= 0) { f.mesh.visible = false; f.light.intensity = 0; continue }
        f.life -= dt
        f.vel.multiplyScalar(1 - 1.6 * dt); f.vel.y -= 2.2 * dt
        f.mesh.position.addScaledVector(f.vel, dt)
        const floor = heightAt(f.mesh.position.x, f.mesh.position.z) + 0.6
        if (f.mesh.position.y < floor) { f.mesh.position.y = floor; f.vel.set(0, 0, 0) }
        f.light.intensity = 160 * Math.min(1, f.life / 2) * (0.8 + 0.2 * Math.sin(time * 40))
        spark(f.mesh.position, 'pink', 0.3, 3, 0.5, 0.7, 2)
        live.push(f.mesh.position)
      }
      for (const c of capsules) if (!c.taken) c.g.rotation.y += dt * 0.4
      capsuleLight.color.setRGB(3 * (0.4 + 0.6 * Math.abs(Math.sin(time * 2.2))), 0.5, 2.2 * (0.4 + 0.6 * Math.abs(Math.sin(time * 2.2))))
      beacons.forEach((b, i) => {
        b.glow += ((b.lit ? 1 : 0) - b.glow) * Math.min(1, dt * 1.4)
        const blink = time % 2 < 0.18 ? 1 : 0.12
        b.lensMat.color.setRGB(0.9 * blink * (1 - b.glow) + 4.2 * b.glow, 0.1 * blink * (1 - b.glow) + 3 * b.glow, 0.06 * (1 - b.glow) + 1.3 * b.glow)
        b.lens.rotation.y = time * (0.4 + b.glow * 1.4); b.lens.rotation.x = time * 0.3
        b.ring.rotation.set(Math.sin(time * 0.7 + i) * 0.5 * b.glow, time * 0.5 * b.glow, Math.cos(time * 0.6 + i) * 0.5 * b.glow)
        b.beam.visible = b.glow > 0.01
        ;(b.beam.material as THREE.ShaderMaterial).uniforms.uOn.value = b.glow
        b.light.intensity = 130 * b.glow
      })
      for (const r of rings) if (r.mesh.visible) { const s = r.taken ? Math.max(0, r.mesh.scale.x - dt * 3) : 1 + Math.sin(time * 3 + r.mesh.position.y * 0.1) * 0.05; r.mesh.scale.setScalar(s) }
    },
  }
}
export type Items = ReturnType<typeof buildItems>
