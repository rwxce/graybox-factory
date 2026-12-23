// The dice on a bare table under the lamp. Open /dev/dice.html and press Space; dev/dice-shots.mjs drives it for the pictures.
import * as THREE from 'three'
import { DieMesh, quatFor } from '../src/view/dice.ts'
import { checkThrow, initPhysics, planThrow, type Plan, type ThrowOptions } from '../src/view/throw.ts'
import { lie, plain, rng, threeSixes, type Die, type Lie } from '../src/sim/dice.ts'

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; document.body.append(renderer.domElement)
scene.background = new THREE.Color('#1d1420')
const lamp = new THREE.SpotLight('#ffb866', 260, 40, 0.9, 0.7, 2); lamp.position.set(-6.5, 5.5, 1.5); lamp.target.position.set(0, 0, 1); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.radius = 3; lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.02
const rim = new THREE.DirectionalLight('#8fb04a', 0.35); rim.position.set(4, 3, -6)
scene.add(lamp, lamp.target, rim, new THREE.HemisphereLight('#a98a8c', '#4a2c34', 1.5))
const mat = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#43283f', roughness: 0.8 })); mat.rotation.x = -Math.PI / 2; mat.receiveShadow = true; scene.add(mat)

let dice: DieMesh[] = [], plan: Plan | null = null, t = 0, options: ThrowOptions | null = null, live = true
const clear = () => { dice.forEach((d) => d.dispose()); dice = []; plan = null }
const size = (w: number, h: number, ratio: number) => { renderer.setPixelRatio(ratio); renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix() }
const draw = () => renderer.render(scene, camera)
const seat = () => { camera.fov = camera.aspect < 1 ? 50 : 32; camera.position.set(0, 8, 11.5); camera.lookAt(0, 0, 0.6); camera.updateProjectionMatrix() }

const p6 = (f: number, n: number) => plain(0).pips.map((x, i) => (i === f ? n : x))
export const KINDS: [string, Die, Lie, boolean?][] = [
  ['plain', plain(1), { top: 6, front: 2 }], ['plain', plain(2), { top: 5, front: 3 }], ['plain', plain(3), { top: 1, front: 4 }], ['his', plain(4), { top: 6, front: 3 }, true],
  ['file 6', { ...plain(5), file: [6] }, { top: 6, front: 2 }], ['file 1+3', { ...plain(6), file: [1, 3] }, { top: 1, front: 2 }], ['lead 6', { ...plain(7), lead: 6 }, { top: 6, front: 2 }], ['lead 1', { ...plain(8), lead: 1 }, { top: 1, front: 2 }],
  ['5 to 6', { ...plain(9), pips: p6(5, 6), paint: [5] }, { top: 5, front: 3 }], ['1 to 2', { ...plain(10), pips: p6(1, 2), paint: [1] }, { top: 1, front: 2 }], ['three sixes', threeSixes(11), { top: 1, front: 5 }], ['seven', { ...plain(12), pips: p6(6, 7), part: 'seven' }, { top: 6, front: 2 }],
  ['twin', { ...plain(13), part: 'twin' }, { top: 5, front: 3 }], ['mirror', { ...plain(14), pips: p6(1, 0), part: 'mirror' }, { top: 1, front: 2 }], ['hiccup', { ...plain(15), part: 'hiccup' }, { top: 1, front: 2 }], ['soap', { ...plain(16), part: 'soap' }, { top: 5, front: 2 }],
  ['ice 3', { ...plain(17), part: 'ice', hands: 3 }, { top: 6, front: 2 }], ['ice 2', { ...plain(17), part: 'ice', hands: 2 }, { top: 6, front: 2 }], ['ice 1', { ...plain(17), part: 'ice', hands: 1 }, { top: 6, front: 2 }], ['cat', { ...plain(18), part: 'cat' }, { top: 1, front: 2 }],
  ['egg', { ...plain(19), part: 'egg' }, { top: 5, front: 2 }], ['gold', { ...plain(20), pips: [0, 6, 6, 6, 6, 6, 6], paint: [1, 2], gold: true }, { top: 1, front: 2 }], ['his gold', { ...plain(21), pips: [0, 6, 6, 6, 6, 6, 6], paint: [1, 2], gold: true }, { top: 1, front: 2 }, true], ['the lot', { ...plain(22), pips: [0, 3, 2, 3, 4, 5, 7], paint: [1, 1], part: 'seven', lead: 6, file: [6, 2] }, { top: 6, front: 2 }],
]
const lab = {
  /** One kind of die alone, `px` wide on screen. `turn` shows it from another side. */
  kind(k: number, px: number, ratio: number, turn = 0.35) {
    clear(); live = false; const [, die, how, his] = KINDS[k], d = new DieMesh(die, his), s = his ? 0.7 : 1; dice = [d]; scene.add(d.group)
    d.group.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn).multiply(quatFor(how)); d.group.position.set(0, s / 2, 0)
    size(Math.round(px * 1.7), Math.round(px * 1.7), ratio); camera.fov = 12; camera.position.set(0, 5.9, 7.2).setLength(8.2 * s); camera.position.y += s * 0.45; camera.lookAt(0, s * 0.45, 0); camera.updateProjectionMatrix(); draw()
    return KINDS[k][0]
  },
  count: () => KINDS.length,
  throw(o: Partial<ThrowOptions> & { n?: number; w?: number; h?: number; ratio?: number; kinds?: Die[] } = {}) {
    clear(); live = false; const his = o.size === 0.7, n = o.n ?? 5, seed = o.seed ?? 1, rnd = rng(seed)
    options = { size: 1, seconds: his ? 1.1 : 1.6, seed, from: his ? [0.5, 2, -4.6] : [1.2, 2.4, 4.8], box: his ? { x: 2.6, z0: -3.4, z1: -1.4 } : { x: 3.1, z0: -0.6, z1: 3.2 }, lies: Array.from({ length: n }, () => lie((1 + Math.floor(rnd() * 6)) as 1, rnd)), heavy: Array.from({ length: n }, () => false), ...o }
    plan = planThrow(options); dice = options.lies.map((_, i) => new DieMesh(o.kinds?.[i] ?? { ...plain(i), lead: options!.heavy[i] ? 1 : 0 }, his)); for (const [x, z] of options.keep ?? []) { const d = new DieMesh(plain(9)); d.group.position.set(x, 0.5, z); dice.push(d) } dice.forEach((d) => scene.add(d.group))
    size(o.w ?? innerWidth, o.h ?? innerHeight, o.ratio ?? Math.min(2, devicePixelRatio)); seat(); lab.at(0)
    return { hits: plan.hits, tries: plan.tries, check: checkThrow(options, plan) }
  },
  at(s: number) { t = s; options!.lies.forEach((_, i) => plan!.pose(i, s, dice[i].group.position, dice[i].group.quaternion)); draw() },
  info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, each: dice.map((d) => { let n = 0; d.group.traverse((x) => { const g = (x as THREE.Mesh).geometry; if (g) n += g.index!.count / 3 }); return n }) }),
}
declare global { interface Window { lab: typeof lab; labReady: boolean } }
window.lab = lab

await initPhysics(); window.labReady = true
let seed = 1, n = 5, his = false, lead = false
const go = () => { lab.throw({ n, seed: seed++, size: his ? 0.7 : 1, heavy: Array.from({ length: n }, (_, i) => lead && !i) }); live = true }
addEventListener('keydown', (e) => { if (e.code === 'Space') go(); else if (+e.key >= 1 && +e.key <= 5) n = +e.key; else if (e.key === 'h') his = !his; else if (e.key === 'l') lead = !lead })
if (!navigator.webdriver) go()
let was = performance.now(); renderer.setAnimationLoop((now) => { const dt = Math.min(0.05, (now - was) / 1000); was = now; if (live && plan) lab.at(t + dt) })
