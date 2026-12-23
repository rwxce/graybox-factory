import * as THREE from 'three'
import { AXIS, rightOf, type Lie } from '../sim/dice.ts'
export function quatFor(lie: Lie): THREE.Quaternion {
  const m = new THREE.Matrix4(), a = (f: 1|2|3|4|5|6) => new THREE.Vector3(...AXIS[f])
  // Columns are the body axes; the transpose sends them to the world's right, up and towards you.
  return new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(a(rightOf(lie)), a(lie.top), a(lie.front)).transpose())
}
