// The place: the lamp, the table, and the cellar behind, which changes with every rival.
import * as THREE from 'three'
import { Backdrop, lookOf } from './set/back.ts'
import { createLamp } from './set/lamp.ts'
import { contact, put } from './set/kit.ts'
import { jar } from './set/props.ts'
import { createTable, TOP } from './set/table.ts'
import { camera, LAMP, renderer, scene } from './stage.ts'
export const lamp = new THREE.PointLight('#ffb648', 90, 30, 1.7); lamp.position.copy(LAMP).add(new THREE.Vector3(0.2, 1.6, 0.4)); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.camera.far = 26; lamp.shadow.bias = -0.0015; lamp.shadow.normalBias = 0.02; lamp.shadow.radius = 4; lamp.shadow.intensity = 0.86
const fill = new THREE.HemisphereLight('#6a5672', '#3a2436', 2.6), rim = new THREE.DirectionalLight('#9cc53b', 0.1); rim.position.set(3, 4, -8)
const front = new THREE.DirectionalLight('#ffcf94', 0.75); front.position.set(-3, 3.2, 9) // from the player's side: the faces you tip towards must be readable
const STAND = new THREE.Vector3(-3.42, 0, -1.65) // fixed: whole on the narrowest phone, clear of both rows of dice
let brass: ReturnType<typeof createLamp>, back: Backdrop
const calmFill = new THREE.Color(), warm = new THREE.Color('#ffb648'), ember = new THREE.Color('#ff6a35')
export function createSet() {
  brass = createLamp(renderer); back = new Backdrop(renderer); brass.group.position.x = STAND.x; brass.group.position.z = STAND.z
  scene.add(lamp, fill, rim, front, front.target, createTable(), brass.group, back.card)
  const pickles = put(scene, jar(4, { bright: 0.34 }), 6.5, TOP + 0.02, -2.5, 0.4); pickles.rotation.z = 0.09; pickles.scale.setScalar(1.3); pickles.traverse((o) => { if (o.renderOrder === 6) o.castShadow = false }); put(scene, contact(3.6, 3.2, 1, TOP + 0.03), 6.55, TOP + 0.05, -2.3) // only wide screens reach it
  const green = contact(3.4, 2.2, 0.5, TOP + 0.06); (green.material as THREE.MeshBasicMaterial).color.set('#7f9a2c'); (green.material as THREE.MeshBasicMaterial).blending = THREE.AdditiveBlending; green.position.set(7.2, TOP + 0.06, -1.9); scene.add(green) // the lamp through the brine
  dress(0)
}
/** Which cellar this is: 0 to 6, each one a little deeper and stranger. */
export function dress(table: number) { back.dress(table); fill.color.set('#6a5672').lerp(calmFill.set(lookOf(table).fill), 0.45) }
/** The lamp shrinks and reddens as they grow suspicious. */
export function moveSet(t: number, suspicion: number, calm: boolean, lobby = false) {
  const s = suspicion / 100, size = 1 - s * 0.45, k = calm ? 1 : 1 + Math.sin(t * 11) * 0.02 + Math.sin(t * 27) * 0.015 + Math.max(0, Math.sin(t * 1.7) * Math.sin(t * 4.1)) * -0.03
  lamp.intensity = 90 * size * k; lamp.color.copy(warm).lerp(ember, s * 0.7); brass.light(t, size, s, calm ? 0 : 1, k, camera); back.update(camera, t, size * k * (lobby ? 0.38 : 1), s)
}
/** For the tools: what the set costs. */
export const setCost = () => ({ painted: back.triangles })
