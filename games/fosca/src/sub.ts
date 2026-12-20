// The Fanal: a one-seat research sub. Round hull, one big porthole, a lamp on a stalk, two ducted thrusters.
import * as THREE from 'three'
import { clamp } from './noise'
import { collide, lit } from './terrain'
import { surfaceMaterial, type Surfaces } from './textures'

// yaw: radians to turn right this step; pitch: radians to tilt the nose up. Both straight from the mouse.
export type Controls = { thrust: number; turn: number; lift: number; yaw: number; pitch: number; boost: boolean }
// how far the nose can tilt: near enough to straight up or down to dive a shaft, short of flipping over
export const MAX_PITCH = 1.35

const scaleUV = (g: THREE.BufferGeometry, u: number, v = u) => {
  const a = g.attributes.uv
  for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v)
  return g
}

const LAMP = 240

export function buildSub(tex: Surfaces) {
  const group = new THREE.Group()   // world position and heading
  const body = new THREE.Group()    // pitch and roll, for feel
  group.add(body)

  const paint = lit(surfaceMaterial(tex.hull, { envMapIntensity: 0.6 }))
  const steel = lit(surfaceMaterial(tex.steel))
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15191c, roughness: 0.85 })
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = body) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = true
    parent.add(m)
    return m
  }

  // hull
  const hull = add(scaleUV(new THREE.SphereGeometry(2, 56, 40), 3, 1.5), paint)
  hull.scale.set(1, 0.96, 1.12)
  // a darker orange belt and a keel band
  add(scaleUV(new THREE.TorusGeometry(1.86, 0.07, 10, 64), 8, 1), steel, 0, 0, -0.75).scale.set(1, 0.96, 1)

  // porthole: steel ring with bolts, glass dome, a lit cabin behind it
  const port = new THREE.Group()
  port.position.set(0, 0.1, 1.28)
  body.add(port)
  add(scaleUV(new THREE.TorusGeometry(1.32, 0.17, 14, 48), 6, 1), steel, 0, 0, 0.52, port)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    const bolt = add(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 8), steel, Math.cos(a) * 1.32, Math.sin(a) * 1.32, 0.68, port)
    bolt.rotation.x = Math.PI / 2
  }
  const cabin = add(new THREE.CircleGeometry(1.22, 40), new THREE.MeshBasicMaterial({ color: 0x1a0f08 }), 0, 0, 0.42, port)
  cabin.castShadow = false
  // the pilot: a helmet and shoulders, lit from the consoles
  const pilotMat = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.6, emissive: 0x3a1c05, emissiveIntensity: 0.8 })
  add(new THREE.SphereGeometry(0.34, 20, 16), pilotMat, -0.05, 0.12, 0.62, port)
  add(new THREE.CapsuleGeometry(0.36, 0.3, 6, 14), pilotMat, -0.05, -0.5, 0.56, port).rotation.z = Math.PI / 2
  const screen = new THREE.MeshBasicMaterial({ color: 0x57ffc9 })
  const amber = new THREE.MeshBasicMaterial({ color: 0xffa531 })
  add(new THREE.PlaneGeometry(0.34, 0.2), screen, 0.62, -0.38, 0.5, port).castShadow = false
  add(new THREE.PlaneGeometry(0.26, 0.16), amber, -0.72, -0.3, 0.5, port).castShadow = false
  add(new THREE.PlaneGeometry(0.5, 0.08), amber, 0, 0.82, 0.5, port).castShadow = false
  const glass = add(new THREE.SphereGeometry(1.24, 40, 20, 0, Math.PI * 2, 0, 1.1),
    new THREE.MeshPhysicalMaterial({ color: 0xbff3ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x2a5560, emissiveIntensity: 0.25 }), 0, 0, -0.02, port)
  glass.rotation.x = Math.PI / 2
  glass.castShadow = false
  const cabinGlow = new THREE.PointLight(0xffa64a, 6, 6, 2)
  cabinGlow.position.set(0, 0, 1)
  port.add(cabinGlow)

  // lamp on a bent stalk
  const lampHead = new THREE.Group()
  lampHead.position.set(0.95, 1.95, 1.05)
  body.add(lampHead)
  const stalk = new THREE.CatmullRomCurve3([new THREE.Vector3(0.4, 1.5, -0.3), new THREE.Vector3(0.55, 2.2, 0), new THREE.Vector3(0.8, 2.25, 0.5), new THREE.Vector3(0.95, 1.98, 0.85)])
  add(new THREE.TubeGeometry(stalk, 20, 0.09, 10), steel)
  const can = add(scaleUV(new THREE.CylinderGeometry(0.42, 0.34, 0.7, 24), 2, 1), paint, 0, 0, 0.15, lampHead)
  can.rotation.x = Math.PI / 2
  const rim = add(new THREE.TorusGeometry(0.42, 0.06, 10, 28), steel, 0, 0, 0.5, lampHead)
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xffd58a })
  const lens = add(new THREE.CircleGeometry(0.38, 28), lensMat, 0, 0, 0.51, lampHead)
  lens.castShadow = false; rim.castShadow = false
  // a little cage over the lens
  for (let i = -1; i <= 1; i++) {
    add(new THREE.BoxGeometry(0.035, 0.8, 0.035), steel, i * 0.2, 0, 0.56, lampHead).castShadow = false
    add(new THREE.BoxGeometry(0.8, 0.035, 0.035), steel, 0, i * 0.2, 0.56, lampHead).castShadow = false
  }
  const spot = new THREE.SpotLight(0xffdfa6, LAMP, 170, 0.46, 0.75, 1.15)
  spot.position.set(0, 0, 0.6)
  spot.target.position.set(0, -0.12, 10)
  spot.castShadow = true
  spot.shadow.mapSize.set(1024, 1024)
  spot.shadow.camera.near = 2; spot.shadow.camera.far = 110
  spot.shadow.bias = -0.0015
  lampHead.add(spot, spot.target)

  // the visible beam: a soft cone that fades along its length and at its edges
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 1 }, uTime: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; varying float vAlong; varying vec3 vP;
      void main(){ vAlong = uv.y; vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform float uPower; uniform float uTime; varying vec3 vN; varying vec3 vV; varying float vAlong; varying vec3 vP;
      void main(){
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.4);
        float along = pow(vAlong, 2.4);
        float dust = 0.85 + 0.15 * sin(vP.y * 1.3 + uTime * 1.7) * sin(vP.x * 2.1 - uTime);
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.5) * edge * along * dust * uPower * 0.5, 1.0);
      }`,
  })
  const BEAM = 62
  const beam = new THREE.Mesh(new THREE.ConeGeometry(Math.tan(0.4) * BEAM, BEAM, 40, 1, true).rotateX(-Math.PI / 2).translate(0, 0, BEAM / 2 + 0.5), beamMat)
  beam.rotation.x = 0.012
  beam.frustumCulled = false
  beam.renderOrder = 7
  lampHead.add(beam)

  // thrusters: duct, hub, four blades
  const props: THREE.Object3D[] = []
  for (const side of [-1, 1]) {
    const pod = new THREE.Group()
    pod.position.set(side * 2.55, -0.25, -0.35)
    body.add(pod)
    const duct = add(scaleUV(new THREE.CylinderGeometry(0.72, 0.62, 0.8, 28, 1, true), 3, 1), surfaceMaterial(tex.hull, { side: THREE.DoubleSide }), 0, 0, 0, pod)
    duct.rotation.x = Math.PI / 2
    add(new THREE.TorusGeometry(0.72, 0.07, 10, 28), steel, 0, 0, 0.4, pod)
    add(new THREE.TorusGeometry(0.62, 0.06, 10, 28), steel, 0, 0, -0.4, pod)
    const hub = add(new THREE.CapsuleGeometry(0.16, 0.4, 6, 12), steel, 0, 0, 0, pod)
    hub.rotation.x = Math.PI / 2
    const prop = new THREE.Group()
    pod.add(prop)
    for (let i = 0; i < 4; i++) {
      const blade = add(new THREE.BoxGeometry(0.5, 0.2, 0.03), rubber, 0, 0, 0, prop)
      blade.position.set(Math.cos(i * Math.PI / 2) * 0.33, Math.sin(i * Math.PI / 2) * 0.33, 0)
      blade.rotation.set(0.5, 0, i * Math.PI / 2, 'ZYX')
    }
    props.push(prop)
    const strut = add(new THREE.CylinderGeometry(0.12, 0.16, 0.9, 10), steel, -side * 0.55, 0.05, 0, pod)
    strut.rotation.z = Math.PI / 2
    add(new THREE.BoxGeometry(0.05, 1.2, 0.05), steel, 0, 0, -0.3, pod)
    add(new THREE.BoxGeometry(1.2, 0.05, 0.05), steel, 0, 0, -0.3, pod)
  }

  // belly: ballast tanks, skids, running lights
  for (const side of [-1, 1]) {
    const tank = add(scaleUV(new THREE.CapsuleGeometry(0.34, 1.9, 8, 16), 1, 2), steel, side * 1.0, -1.72, 0)
    tank.rotation.x = Math.PI / 2
    const skid = new THREE.CatmullRomCurve3([new THREE.Vector3(side * 1.25, -1.5, -1.5), new THREE.Vector3(side * 1.45, -2.3, -1.2), new THREE.Vector3(side * 1.45, -2.35, 1.1), new THREE.Vector3(side * 1.25, -1.7, 1.6)])
    add(new THREE.TubeGeometry(skid, 24, 0.08, 8), steel)
    add(new THREE.BoxGeometry(0.5, 0.06, 0.16), new THREE.MeshBasicMaterial({ color: 0x6bffe6 }), side * 0.55, -1.93, 0.9).castShadow = false
  }
  const belly = new THREE.PointLight(0x55ffe0, 5, 9, 2)
  belly.position.set(0, -2.4, 0.6)
  body.add(belly)

  // stern: equipment box, tail fin, hatch, mast with a blinking light
  // stern drive: a shrouded nozzle with a glowing throat, and a name plate above it
  const nozzle = add(scaleUV(new THREE.CylinderGeometry(0.78, 0.6, 0.9, 28, 1, true), 3, 1), surfaceMaterial(tex.steel, { side: THREE.DoubleSide }), 0, -0.25, -2.35)
  nozzle.rotation.x = Math.PI / 2
  add(new THREE.TorusGeometry(0.78, 0.08, 10, 28), steel, 0, -0.25, -2.8)
  const throatMat = new THREE.MeshBasicMaterial({ color: 0x06181c })
  add(new THREE.CircleGeometry(0.58, 24), throatMat, 0, -0.25, -2.3).rotation.y = Math.PI
  const sternProp = new THREE.Group()
  sternProp.position.set(0, -0.25, -2.6)
  body.add(sternProp)
  for (let i = 0; i < 5; i++) {
    const blade = add(new THREE.BoxGeometry(0.5, 0.18, 0.03), rubber, 0, 0, 0, sternProp)
    blade.position.set(Math.cos(i * 1.2566) * 0.32, Math.sin(i * 1.2566) * 0.32, 0)
    blade.rotation.set(0.5, 0, i * 1.2566, 'ZYX')
  }
  props.push(sternProp)
  const plate = document.createElement('canvas')
  plate.width = 256; plate.height = 96
  const pen = plate.getContext('2d')!
  pen.fillStyle = '#12181c'; pen.fillRect(0, 0, 256, 96)
  pen.strokeStyle = '#f2a516'; pen.lineWidth = 5; pen.strokeRect(6, 6, 244, 84)
  pen.fillStyle = '#f6efe0'; pen.font = '700 50px "Space Grotesk", system-ui, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'
  pen.fillText('FANAL 07', 128, 52)
  const plateTex = new THREE.CanvasTexture(plate)
  plateTex.colorSpace = THREE.SRGBColorSpace; plateTex.anisotropy = 8
  const sign = add(new THREE.PlaneGeometry(1.5, 0.56), new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5, metalness: 0.3 }), 0, 0.95, -2.2)
  sign.rotation.set(0.3, Math.PI, 0)
  add(new THREE.BoxGeometry(1.6, 0.66, 0.3), steel, 0, 0.93, -2.03).rotation.x = -0.3; sign.castShadow = false
  // port and starboard lights
  add(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.25, 0.2) }), -1.72, 0.55, -1.25).castShadow = false
  add(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 3, 0.6) }), 1.72, 0.55, -1.25).castShadow = false
  for (const side of [-1, 1]) {
    const fin = add(scaleUV(new THREE.BoxGeometry(0.09, 1.0, 1.2), 1), paint, side * 0.95, 0.95, -1.75)
    fin.rotation.set(-0.5, side * 0.25, side * -0.55)
  }
  add(scaleUV(new THREE.CylinderGeometry(0.55, 0.62, 0.3, 24), 2, 1), steel, -0.2, 1.9, -0.25)
  add(new THREE.TorusGeometry(0.3, 0.05, 8, 20), steel, -0.2, 2.08, -0.25).rotation.x = Math.PI / 2
  add(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), steel, -0.75, 2.5, -0.5)
  const blinkMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a })
  add(new THREE.SphereGeometry(0.1, 10, 8), blinkMat, -0.75, 3.28, -0.5).castShadow = false
  // grab rails
  for (const side of [-1, 1]) {
    const rail = new THREE.CatmullRomCurve3([new THREE.Vector3(side * 1.25, 1.35, -0.9), new THREE.Vector3(side * 1.6, 1.45, -0.3), new THREE.Vector3(side * 1.55, 1.4, 0.5), new THREE.Vector3(side * 1.2, 1.3, 0.95)])
    add(new THREE.TubeGeometry(rail, 16, 0.05, 8), steel)
  }

  // a soft fill so the hull never goes fully black in the abyss
  const fill = new THREE.PointLight(0x9fdcff, 9, 12, 2)
  fill.position.set(0, 3.2, -3.2)
  body.add(fill)

  const pos = group.position, vel = new THREE.Vector3()
  const forward = new THREE.Vector3(0, 0, 1), aim = new THREE.Vector3(0, 0, 1), lampPos = new THREE.Vector3(), lampDir = new THREE.Vector3(0, 0, 1)
  const q = new THREE.Quaternion()
  const state = { yaw: 0, pitch: 0, yawVel: 0, mouseTurn: 0, lamp: true, lampPower: 1, spin: 0, radius: 2.5, push: new THREE.Vector3() }

  return {
    group, body, pos, vel, forward, aim, lampPos, lampDir, state, spot,
    reset(x: number, y: number, z: number, yaw = 0) { pos.set(x, y, z); vel.set(0, 0, 0); state.yaw = yaw; state.pitch = state.yawVel = state.mouseTurn = 0 },
    // Moves the sub one step. Returns the hardest impact speed this step.
    update(dt: number, time: number, c: Controls) {
      state.yawVel += c.turn * -5.4 * dt
      state.yawVel *= Math.exp(-4.2 * dt)
      state.yaw += state.yawVel * dt - c.yaw
      state.mouseTurn += (-c.yaw / Math.max(dt, 1 / 120) - state.mouseTurn) * Math.min(1, dt * 6)
      state.pitch = clamp(state.pitch + c.pitch, -MAX_PITCH, MAX_PITCH)
      forward.set(Math.sin(state.yaw), 0, Math.cos(state.yaw))
      const cp = Math.cos(state.pitch), sp = Math.sin(state.pitch)
      aim.set(forward.x * cp, sp, forward.z * cp)
      // thrust drives along where the nose points; tilted with the motors idle, the ballast trims
      // the sub gently the same way, so aiming down sinks and aiming up rises
      const power = c.boost ? 36 : 21, push = c.thrust * (c.thrust < 0 ? 0.55 : 1) * power
      vel.addScaledVector(aim, push * dt)
      vel.y += (c.lift * 17 + sp * 9 * (1 - Math.abs(c.thrust))) * dt
      vel.addScaledVector(state.push, dt)
      // Water drags sideways motion hardest, so the sub goes where it points.
      const along = vel.x * forward.x + vel.z * forward.z
      const sx = vel.x - forward.x * along, sz = vel.z - forward.z * along
      const fa = Math.exp(-1.45 * dt), fs = Math.exp(-3.4 * dt), fy = Math.exp(-1.7 * dt)
      vel.x = forward.x * along * fa + sx * fs
      vel.z = forward.z * along * fa + sz * fs
      vel.y *= fy
      pos.addScaledVector(vel, dt)
      const hit = collide(pos, vel, state.radius)

      group.rotation.y = state.yaw
      const pitch = clamp(-state.pitch - vel.y * 0.012, -MAX_PITCH, MAX_PITCH), roll = clamp((state.yawVel + state.mouseTurn) * 0.32, -0.5, 0.5)
      body.rotation.x += (pitch - body.rotation.x) * Math.min(1, dt * 4)
      body.rotation.z += (roll - body.rotation.z) * Math.min(1, dt * 4)
      body.position.y = Math.sin(time * 1.3) * 0.08
      state.spin += dt * (4 + Math.abs(c.thrust) * (c.boost ? 46 : 24))
      props[0].rotation.z = state.spin; props[1].rotation.z = -state.spin; props[2].rotation.z = state.spin * 1.3
      throatMat.color.setRGB(0.02 + Math.abs(c.thrust) * (c.boost ? 1.2 : 0.2), 0.08 + Math.abs(c.thrust) * (c.boost ? 3 : 0.7), 0.1 + Math.abs(c.thrust) * (c.boost ? 2.8 : 0.65))

      state.lampPower += ((state.lamp ? 1 : 0) - state.lampPower) * Math.min(1, dt * 9)
      spot.intensity = LAMP * state.lampPower
      beamMat.uniforms.uPower.value = state.lampPower
      beamMat.uniforms.uTime.value = time
      beam.visible = state.lampPower > 0.02
      lensMat.color.setRGB(0.25 + 3.2 * state.lampPower, 0.2 + 2.3 * state.lampPower, 0.12 + 1.1 * state.lampPower)
      blinkMat.color.setRGB(time % 1.6 < 0.14 ? 6 : 0.5, time % 1.6 < 0.14 ? 2 : 0.15, 0.05)
      group.updateMatrixWorld()
      lampHead.getWorldPosition(lampPos)
      lampHead.getWorldQuaternion(q)
      lampDir.set(0, 0, 1).applyQuaternion(q)
      return hit
    },
  }
}
export type Sub = ReturnType<typeof buildSub>
