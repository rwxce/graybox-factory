// The brass oil lamp: the only light down here, and the one that knows how suspicious they are.
import * as THREE from 'three'
import { bent, contact, glow, mesh, plank, plain, put, seeded, shared, tube, turned, wood } from './kit.ts'
import { TOP } from './table.ts'
export const FLAME = 1.72 // fixed: height of the wick over the table

/** A dim room with one warm window, only for the brass and the glass to mirror. */
function mirror(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), box = (c: string, k: number, x: number, y: number, z: number, w: number, h: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) }
  s.background = new THREE.Color('#2a1a2c'); box('#ffb648', 9, 2, 4, 1, 1.6, 1.6); box('#ffcf94', 3.2, -4, 2.4, 5, 1.2, 4); box('#ff9a3c', 1.6, 5, 0.5, 3, 1, 5); box('#7a4526', 1, 0, -5, 0, 14, 14); box('#9cc53b', 0.8, 3, 2, -6, 3, 2)
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); return t
}
const PASS = 'varying vec2 u; varying vec3 n, e; void main() { u = uv; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); e = -normalize(p.xyz); gl_Position = projectionMatrix * p; }'
const GLASS = `uniform float k; varying vec2 u; varying vec3 n, e;
void main() { vec3 m = normalize(n); float f = pow(1. - abs(dot(m, normalize(e))), 2.4), side = m.x; float streak = smoothstep(.07, .0, abs(side + .56)) * .9 + smoothstep(.035, .0, abs(side - .66)) * .5, warm = exp(-pow((u.y - .2) * 3.4, 2.));
  vec3 c = vec3(1., .62, .24) * (warm * (.05 + .42 * f) * k + f * .22) + vec3(1., .86, .66) * streak * (.14 + .3 * warm * k); gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`
// A drop with a white heart, a thin blue foot and a tip that wanders.
const FIRE = `uniform float t, size, red, live; varying vec2 u;
void main() { vec2 p = vec2(u.x * 2. - 1., u.y * 1.12 - .06); float y = p.y / size; p.x += live * (sin(t * 5.3 + y * 3.) * .05 + sin(t * 9.1 + y * 5.) * .03) * y * y;
  float w = .46 * mix(.75, 1., size) * pow(max(y, 0.), .42) * pow(max(1. - y, 0.), .82) * 1.75, d = abs(p.x) / max(w, .001), a = smoothstep(1., .72, d) * step(0., y) * step(y, 1.);
  float core = smoothstep(.85, .05, d + max(0., y - .3) * 1.3); vec3 edge = mix(vec3(1., .36, .04), vec3(.95, .13, .03), red), heart = mix(vec3(1., .9, .55), vec3(1., .56, .2), red);
  vec3 c = mix(edge, heart, core) * mix(1., .55, smoothstep(.2, .0, y)) + vec3(.1, .2, .8) * smoothstep(.16, .0, y) * .7; gl_FragColor = vec4(c * a, a);
  #include <colorspace_fragment>
}`

// The air inside the glass: amber near the flame, so that whatever is behind does not muddle it.
const AIR = `uniform float k, red; varying vec2 u; varying vec3 n, e;
void main() { float near = exp(-pow((u.y - .22) * 2.9, 2.)), mid = pow(abs(dot(normalize(n), normalize(e))), .8), a = clamp(.36 + near * .6, 0., .95); vec3 c = mix(mix(vec3(.2, .075, .03), vec3(1., .43, .07) * k, near * (.3 + .55 * mid)), vec3(.5, .08, .03), red * .35 * near); gl_FragColor = vec4(c * a, a);
  #include <colorspace_fragment>
}`
const OVER = { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const

export function createLamp(renderer: THREE.WebGLRenderer) {
  const g = new THREE.Group(), brass = shared('brass', () => new THREE.MeshStandardMaterial({ color: '#c98a35', metalness: 1, roughness: 0.3, envMap: mirror(renderer), envMapIntensity: 1.1 })), dark = shared('brass-dark', () => { const m = brass.clone(); m.color.set('#7d5222'); m.roughness = 0.5; return m })
  const dent = (p: THREE.Vector3) => { const a = Math.atan2(p.z, p.x), k = 1 - Math.max(0, Math.cos(a - 1.1)) ** 14 * 0.05 * Math.max(0, 1 - Math.abs(p.y - 0.5) * 5); p.x *= k; p.z *= k }
  g.add(mesh(bent(turned([[0, 0], [0.5, 0], [0.62, 0.02], [0.645, 0.07], [0.6, 0.115], [0.52, 0.14], [0.42, 0.2], [0.41, 0.25], [0.5, 0.34], [0.545, 0.47], [0.52, 0.6], [0.4, 0.73], [0.25, 0.81], [0.185, 0.87], [0.18, 0.92]], 40, 60), dent), brass))
  g.add(mesh(turned([[0.18, 0.9], [0.25, 0.92], [0.26, 0.97], [0.2, 1], [0.19, 1.05], [0.27, 1.08], [0.29, 1.13], [0.24, 1.17]], 30, 34), dark))
  g.add(mesh(turned([[0.548, 0.44], [0.562, 0.455], [0.562, 0.485], [0.548, 0.5]], 40, 6), dark)) // a band round the belly
  const crown = mesh(bent(new THREE.CylinderGeometry(0.36, 0.25, 0.24, 72, 3, true), (p) => { if (p.y > 0.1) { p.y += Math.abs(Math.sin(Math.atan2(p.z, p.x) * 9)) * 0.1 - 0.03; const k = 1.04; p.x *= k; p.z *= k } }), shared('crown', () => { const m = brass.clone(); m.side = THREE.DoubleSide; return m })); crown.position.y = 1.27; g.add(crown)
  const wheel = new THREE.Group(); wheel.add(mesh(tube([[0, 0, 0], [0.28, 0, 0]], 0.022, 4, 6), brass)); const rim = mesh(bent(new THREE.CylinderGeometry(0.105, 0.105, 0.035, 36), (p) => { const a = Math.atan2(p.z, p.x), r = Math.hypot(p.x, p.z); if (r > 0.05) { const k = 1 + Math.sin(a * 12) * 0.07; p.x *= k; p.z *= k } }), brass); rim.rotation.z = Math.PI / 2; rim.position.x = 0.3; wheel.add(rim); wheel.position.set(0.19, 1.05, 0.08); wheel.rotation.y = -0.45; g.add(wheel)
  const handle = mesh(tube([[0.44, 0.62, 0], [0.66, 0.76, 0], [0.87, 0.66, 0], [0.9, 0.42, 0], [0.76, 0.24, 0], [0.55, 0.2, 0], [0.43, 0.24, 0]], 0.045, 34, 8), brass); handle.rotation.y = Math.PI * 1.32; g.add(handle)
  const glassU = { k: { value: 1 } }, glass = new THREE.Mesh(turned([[0.23, 1.2], [0.25, 1.32], [0.37, 1.55], [0.405, 1.76], [0.36, 2], [0.24, 2.26], [0.185, 2.5], [0.178, 2.86], [0.205, 3.02]], 32, 28), new THREE.ShaderMaterial({ vertexShader: PASS, fragmentShader: GLASS, uniforms: glassU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glass.renderOrder = 6; g.add(glass)
  const airU = { k: { value: 1 }, red: { value: 0 } }, air = new THREE.Mesh(glass.geometry, new THREE.ShaderMaterial({ vertexShader: PASS, fragmentShader: AIR, uniforms: airU, side: THREE.FrontSide, ...OVER })); air.renderOrder = 4; g.add(air)
  const lip = mesh(new THREE.TorusGeometry(0.205, 0.011, 6, 32), new THREE.MeshBasicMaterial({ color: '#d99a55' })); lip.rotation.x = Math.PI / 2; lip.position.y = 3.02; lip.renderOrder = 6; g.add(lip)
  const fireU = { t: { value: 0 }, size: { value: 1 }, red: { value: 0 }, live: { value: 1 } }, fire = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.9), new THREE.ShaderMaterial({ vertexShader: PASS, fragmentShader: FIRE, uniforms: fireU, ...OVER })); fire.position.y = FLAME + 0.12; fire.renderOrder = 5; g.add(fire)
  const wick = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), plain('#2a1614', 1)); wick.position.y = FLAME - 0.36; g.add(wick)
  const near = glow(2.3, '#ff9a3a', 0.3), wide = glow(8.5, '#ff8a2c', 0.17); for (const s of [near, wide]) { s.position.y = FLAME + 0.1; s.renderOrder = 3; s.material.depthTest = false; g.add(s) } // over the painted person behind, as light is
  const foot = contact(2.3, 2.1, 0.95, 0.03); foot.position.x = 0.12; g.add(foot); g.traverse((o) => { o.castShadow = false }) // the light hangs over the flame, so the lamp must not shade its own table
  // Three matches that nobody has bet yet.
  const r = seeded(4), heads = plain('#c8392a', 0.7)
  for (const [x, z, a, y] of [[0.5, 1.02, 0.42, 0.05], [0.72, 1.12, 0.16, 0.1], [0.42, 1.36, -0.05, 0.05]]) { const m = new THREE.Group(), stick = mesh(plank(0.92, 0.075, 0.075, { seed: Math.floor(r() * 99), seg: 5, wear: 0.01, bend: 0.01, shade: 1.5 }), wood('#ffd9a0')), head = mesh(bent(new THREE.SphereGeometry(0.075, 10, 8), (p) => { p.x *= 1.45 }), heads); head.position.x = 0.47; m.add(stick, head); put(m, contact(1.1, 0.3, 0.6, -y + 0.02), 0.03, -y + 0.02, 0.05); put(g, m, x, y, z, a) }
  g.position.y = TOP + 0.02
  return { group: g, light(t: number, size: number, red: number, live: number, k: number, camera: THREE.Camera) {
    fireU.t.value = t; fireU.size.value = size * (1 + (k - 1) * 1.6); fireU.red.value = red; fireU.live.value = live; glassU.k.value = airU.k.value = size ** 1.6 * k; airU.red.value = red; near.material.opacity = 0.3 * size * k; wide.material.opacity = 0.17 * size * k; near.material.color.setHSL(0.075 - red * 0.045, 1, 0.61); wide.material.color.copy(near.material.color)
    fire.rotation.y = Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z)
  } }
}
