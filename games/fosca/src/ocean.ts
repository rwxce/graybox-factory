// The water itself: colour and murk by depth, the surface seen from below, light shafts and drifting snow.
import * as THREE from 'three'
import { clamp, mulberry } from './noise'
import { sea } from './terrain'

// depth (world y) -> water colour and fog density
const WATER: [number, number, number][] = [
  [0, 0x2ab0c0, 0.0085], [-45, 0x1483a2, 0.0095], [-110, 0x0a4f74, 0.0105], [-190, 0x062c4c, 0.0115],
  [-270, 0x04162e, 0.0125], [-360, 0x05091f, 0.013], [-440, 0x0a0620, 0.0135],
]
const ca = new THREE.Color(), cb = new THREE.Color()
export function waterAt(y: number, out: THREE.Color) {
  let i = 0
  while (i < WATER.length - 2 && y < WATER[i + 1][0]) i++
  const [y0, c0, d0] = WATER[i], [y1, c1, d1] = WATER[i + 1]
  const t = clamp((y - y0) / (y1 - y0))
  out.copy(ca.setHex(c0)).lerp(cb.setHex(c1), t)
  return d0 + (d1 - d0) * t
}

export function buildOcean(scene: THREE.Scene, dot: THREE.Texture) {
  const fog = new THREE.FogExp2(0x1483a2, 0.01)
  scene.fog = fog
  scene.background = fog.color

  const hemi = new THREE.HemisphereLight(0xbff4ff, 0x10323c, 1.2)
  const sun = new THREE.DirectionalLight(0xfff2cf, 2)
  sun.position.set(0.35, 1, 0.2)
  scene.add(hemi, sun, sun.target)

  // --- surface, from below: a bright window straight up, mirror-dark beyond it
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 1200, 1, 1).rotateX(Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uTime: sea.uTime, uFog: { value: fog.color }, uDensity: { value: 0.01 } },
      fog: false, depthWrite: false,
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vW; uniform float uTime; uniform vec3 uFog; uniform float uDensity;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float waves(vec2 p){ return n(p + uTime*0.35) * 0.5 + n(p*2.3 - uTime*0.5) * 0.3 + n(p*5.1 + uTime*0.8) * 0.2; }
        void main(){
          vec3 v = vW - cameraPosition; float dist = length(v); v /= dist;
          vec2 p = vW.xz * 0.11; float e = 0.35;
          float w0 = waves(p);
          vec2 g = vec2(waves(p + vec2(e,0.0)) - w0, waves(p + vec2(0.0,e)) - w0) / e;
          float up = v.y + dot(g, v.xz) * 0.9 + (w0 - 0.5) * 0.12;
          float window = smoothstep(0.60, 0.80, up);
          vec3 sky = mix(vec3(0.55, 0.9, 1.0), vec3(1.0, 0.98, 0.85), smoothstep(0.85, 1.0, up)) * 1.25;
          vec3 mirror = uFog * (0.55 + 0.9 * w0);
          vec3 col = mix(mirror, sky, window);
          col += pow(clamp(length(g) * 1.6, 0.0, 1.0), 6.0) * vec3(1.0, 1.0, 0.9) * (0.4 + window);
          float f = exp(-dist * 0.016) * exp(-pow(dist * uDensity * 0.7, 2.0));
          gl_FragColor = vec4(mix(uFog, col, f), 1.0);
        }`,
    }),
  )
  surface.renderOrder = -2
  scene.add(surface)

  // --- shafts of light, hung from the surface in a ring that follows the camera
  const SHAFTS = 46, TILE = 260
  const shaftGeo = new THREE.InstancedBufferGeometry()
  shaftGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0]), 3))
  shaftGeo.setIndex([0, 1, 2, 2, 1, 3])
  const sd = new Float32Array(SHAFTS * 4), rnd = mulberry(7)
  for (let i = 0; i < SHAFTS; i++) sd.set([rnd() * TILE, rnd() * TILE, 5 + rnd() * 13, rnd()], i * 4)
  shaftGeo.setAttribute('aShaft', new THREE.InstancedBufferAttribute(sd, 4))
  shaftGeo.instanceCount = SHAFTS
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uTime: sea.uTime, uStrength: { value: 1 }, uTile: { value: TILE } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aShaft; uniform float uTime; uniform float uTile; varying vec2 vUv; varying float vSeed; varying float vFade;
      void main(){
        vec2 base = mod(aShaft.xy - cameraPosition.xz + uTile * 0.5, uTile) - uTile * 0.5;
        vec3 top = vec3(cameraPosition.x + base.x, 0.0, cameraPosition.z + base.y);
        vec3 axis = normalize(vec3(-0.3, -1.0, -0.17));
        float len = 95.0 + aShaft.w * 60.0;
        vec3 at = top + axis * len * position.y;
        vec3 side = normalize(cross(axis, cameraPosition - at));
        at += side * position.x * aShaft.z * (0.6 + position.y * 1.1);
        vUv = vec2(position.x + 0.5, position.y); vSeed = aShaft.w;
        float d = length(base);
        vFade = smoothstep(uTile * 0.5, uTile * 0.3, d) * smoothstep(8.0, 30.0, d);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vSeed; varying float vFade; uniform float uTime; uniform float uStrength;
      void main(){
        float across = pow(sin(vUv.x * 3.14159), 2.0);
        float streak = 0.6 + 0.4 * sin(vUv.x * 23.0 + vSeed * 40.0 + uTime * 0.6) * sin(vUv.x * 9.0 - uTime * 0.37 + vSeed * 9.0);
        float along = smoothstep(0.0, 0.08, vUv.y) * pow(1.0 - vUv.y, 1.6);
        float flick = 0.7 + 0.3 * sin(uTime * (0.5 + vSeed) + vSeed * 30.0);
        gl_FragColor = vec4(vec3(0.75, 1.0, 0.92) * across * streak * along * flick * vFade * uStrength * 0.06, 1.0);
      }`,
  })
  const shafts = new THREE.Mesh(shaftGeo, shaftMat)
  shafts.frustumCulled = false
  shafts.renderOrder = 5
  scene.add(shafts)

  // --- marine snow: motes that wrap around the camera and flare inside the lamp beam
  const MOTES = 2600, BOX = 90
  const mp = new Float32Array(MOTES * 3), ms = new Float32Array(MOTES)
  for (let i = 0; i < MOTES; i++) { mp.set([rnd() * BOX, rnd() * BOX, rnd() * BOX], i * 3); ms[i] = rnd() }
  const snowGeo = new THREE.BufferGeometry()
  snowGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3))
  snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(ms, 1))
  const snowMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sea.uTime, uBox: { value: BOX }, uDot: { value: dot }, uScale: { value: 600 },
      uLampPos: { value: new THREE.Vector3() }, uLampDir: { value: new THREE.Vector3(0, 0, 1) }, uLamp: { value: 1 },
      uAmbient: { value: new THREE.Color(1, 1, 1) },
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: /* glsl */ `
      attribute float aSeed; uniform float uTime; uniform float uBox; uniform float uScale;
      uniform vec3 uLampPos; uniform vec3 uLampDir; uniform float uLamp; varying float vLight; varying float vSeed;
      void main(){
        vec3 p = position + vec3(sin(uTime * 0.3 + aSeed * 40.0) * 1.5, -uTime * (0.25 + aSeed * 0.5), cos(uTime * 0.23 + aSeed * 31.0) * 1.5);
        p = mod(p - cameraPosition + uBox * 0.5, uBox) - uBox * 0.5 + cameraPosition;
        vec3 toP = p - uLampPos; float d = length(toP);
        float cone = smoothstep(0.84, 0.96, dot(toP / max(d, 0.001), uLampDir));
        vLight = cone * uLamp * smoothstep(75.0, 4.0, d) * 2.4;
        vSeed = aSeed;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float fade = smoothstep(uBox * 0.5, uBox * 0.3, length(p - cameraPosition)) * smoothstep(1.0, 5.0, -mv.z);
        vLight = (vLight + 0.16) * fade;
        gl_PointSize = uScale * (0.05 + aSeed * 0.12) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uDot; uniform vec3 uAmbient; varying float vLight; varying float vSeed;
      void main(){
        float a = texture2D(uDot, gl_PointCoord).a;
        vec3 warm = mix(vec3(1.0, 0.86, 0.55), vec3(0.6, 1.0, 0.95), step(0.86, vSeed));
        gl_FragColor = vec4(mix(uAmbient, warm, clamp(vLight - 0.16, 0.0, 1.0)) * a * vLight, 1.0);
      }`,
  })
  const snow = new THREE.Points(snowGeo, snowMat)
  snow.frustumCulled = false
  snow.renderOrder = 6
  scene.add(snow)

  const tint = new THREE.Color()
  return {
    fog, hemi, sun, snowMat,
    // Follows the camera's depth: brighter and bluer near the top, black and violet at the bottom.
    update(camera: THREE.Camera, time: number, pixelHeight: number, gloom = 0) {
      sea.uTime.value = time
      const y = camera.position.y
      fog.density = waterAt(y, tint) * (1 + gloom * 0.5)
      fog.color.copy(tint).multiplyScalar(1 - gloom * 0.5)
      const day = Math.exp(y * 0.016)
      sea.uSun.value = day
      hemi.intensity = 0.1 + 0.75 * day
      hemi.color.copy(tint).lerp(cb.setHex(0xcff7ff), 0.55)
      hemi.groundColor.copy(tint).multiplyScalar(0.5)
      sun.intensity = 1.8 * day
      sun.target.position.copy(camera.position)
      sun.position.set(camera.position.x + 0.3, camera.position.y + 1, camera.position.z + 0.17)
      surface.position.set(camera.position.x, 0, camera.position.z)
      ;(surface.material as THREE.ShaderMaterial).uniforms.uDensity.value = fog.density
      surface.visible = y > -150
      shaftMat.uniforms.uStrength.value = clamp(day * 1.5)
      shafts.visible = day > 0.02
      snowMat.uniforms.uScale.value = pixelHeight
      snowMat.uniforms.uAmbient.value.copy(tint).lerp(cb.setHex(0xffffff), 0.5)
    },
  }
}
