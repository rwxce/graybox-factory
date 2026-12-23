// The place: lamp, table, mat and what is behind. Grey for now where art is still to come.
import * as THREE from 'three'
import { LAMP, scene } from './stage.ts'
export const lamp = new THREE.PointLight('#ffb648', 90, 30, 1.7); lamp.position.copy(LAMP).add(new THREE.Vector3(0.2, 1.6, 0.4)); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.002; lamp.shadow.radius = 4
const fill = new THREE.HemisphereLight('#6a5672', '#2a1a22', 1.5), rim = new THREE.DirectionalLight('#9cc53b', 0.25); rim.position.set(3, 4, -8)
const front = new THREE.DirectionalLight('#ffcf94', 0.75); front.position.set(-3, 3.2, 9) // from the player's side: the faces you tip towards must be readable
export function createSet() {
  scene.add(lamp, fill, rim, front, front.target)
  const table = new THREE.Mesh(new THREE.BoxGeometry(17, 0.6, 15), new THREE.MeshStandardMaterial({ color: '#5a3326', roughness: 0.85 })); table.position.set(0, -0.36, 3.2); table.receiveShadow = true
  const mat = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.08, 8), new THREE.MeshStandardMaterial({ color: '#43283f', roughness: 0.9 })); mat.position.set(0, -0.04, 0.2); mat.receiveShadow = true
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshStandardMaterial({ color: '#2a1c2e', roughness: 1 })); wall.position.set(0, 5, -9)
  scene.add(table, mat, wall)
}
/** The lamp shrinks as they grow suspicious. */
export function moveSet(t: number, suspicion: number, calm: boolean) { const k = 1 - suspicion / 100 * 0.45; lamp.intensity = 90 * k * (calm ? 1 : 1 + Math.sin(t * 11) * 0.02 + Math.sin(t * 27) * 0.015) }
