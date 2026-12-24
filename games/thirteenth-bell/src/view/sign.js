// The sign that a blow is about to land, on the blade itself and over everything else, so that no hand or lantern hides it.
//   somebody out of the picture: an arrow at that edge from the moment the blow is chosen, and the star with it when it is time.
//   light: the edge turns white and a star opens on it: guard now.     heavy: a cold double edge and a circle on the water: get out of it.
import * as THREE from "three";
import { hex3 } from "./ink.js";
const FROM = 0.1, TO = 0.9; // fixed: metres along the blade, from the hand, in models/drowned.build.py
export function createSign() {
  const group = new THREE.Group(); group.visible = false; group.name = "sign";
  const flat = (hex) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uTint: { value: hex3(hex) } }, side: THREE.DoubleSide, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 uTint; layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oData; void main() { oColor = vec4(uTint, 1.0); oData = vec4(0.0, 0.0, 1.0, 0.0); }" });
  const add = (g, m, order) => { const n = new THREE.Mesh(g, m); n.frustumCulled = false; n.renderOrder = order; group.add(n); return n; };
  group.userData.shown = () => group.visible && edge.visible; const dark = flat("#0b1622"), white = flat("#fbfff4"), cold = flat("#6fe0d2");
  const strip = () => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); return g; };
  const back = add(strip(), dark, 20), edge = add(strip(), white, 21), shape = new THREE.Shape();
  for (let i = 0; i < 16; i++) { const r = i % 2 ? 0.13 : i % 4 ? 0.46 : 1, a = (i / 16) * Math.PI * 2; shape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); }
  const starBack = add(new THREE.ShapeGeometry(shape), dark, 22), star = add(new THREE.ShapeGeometry(shape), white, 23);
  const ring = add(new THREE.RingGeometry(0.88, 1, 56).rotateX(-Math.PI / 2), cold, 19), ring2 = add(new THREE.RingGeometry(0.95, 1, 56).rotateX(-Math.PI / 2), cold, 19);
  const chevron = new THREE.Shape([[0.95, 0], [0.1, 0.95], [-0.35, 0.95], [0.42, 0], [-0.35, -0.95], [0.1, -0.95]].map(([x, y]) => new THREE.Vector2(x, y))), arrowBack = add(new THREE.ShapeGeometry(chevron), dark, 24), arrow = add(new THREE.ShapeGeometry(chevron), white, 25), bone = flat("#d9cdb4");
  const body = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), way = new THREE.Vector3(), eye = new THREE.Vector3(), side = new THREE.Vector3(), c = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion(); let id = "", t = 0;
  function lay(mesh, from, to, wide) { side.copy(to).sub(from).cross(way.copy(from).sub(eye)).normalize().multiplyScalar(wide); const p = mesh.geometry.attributes.position; p.setXYZ(0, from.x - side.x, from.y - side.y, from.z - side.z); p.setXYZ(1, from.x + side.x, from.y + side.y, from.z + side.z); p.setXYZ(2, to.x - side.x * 0.3, to.y - side.y * 0.3, to.z - side.z * 0.3); p.setXYZ(3, to.x + side.x * 0.3, to.y + side.y * 0.3, to.z + side.z * 0.3); p.needsUpdate = true; }
  return { group, get on() { return group.visible && edge.visible; }, update(dt, now, camera) {
    if (!now) { group.visible = false; id = ""; return; }
    if (now.id !== id) { id = now.id; t = 0; } else t += dt;
    const hilt = now.fig.bones?.Blade; group.visible = true; const heavy = now.kind === "heavy"; eye.copy(camera.position);
    if (hilt) { hilt.updateWorldMatrix(true, false); hilt.getWorldPosition(a); hilt.getWorldQuaternion(q); way.set(0, 1, 0).applyQuaternion(q); b.copy(a).addScaledVector(way, TO); a.addScaledVector(way, FROM); }
    else { a.set(now.x, now.ground + 1.5, now.z); b.set(now.x + 0.3, now.ground + 2.2, now.z); }
    // Behind her, or past the edge: the sign waits at that edge of the picture, so nobody is struck without being told.
    c.copy(a).lerp(b, 0.72); v.copy(c).applyMatrix4(camera.matrixWorldInverse); const ty = 1 / camera.projectionMatrix.elements[5], tx = 1 / camera.projectionMatrix.elements[0], depth = Math.max(0.01, -v.z), nx = v.x / (depth * tx), ny = v.y / (depth * ty), away = v.z > -0.3 || Math.abs(nx) > 0.86 || Math.abs(ny) > 0.86;
    // Which side: where he stands, as the words say, not where the point of his sword happens to be. While he is in the picture there is no arrow.
    body.set(now.x, now.ground + 1.2, now.z).applyMatrix4(camera.matrixWorldInverse); const bx = body.x / (Math.max(0.01, -body.z) * tx), there = body.z < -0.3 && Math.abs(bx) < 0.9, from = Math.sign(body.x || 1);
    if (away) { const sx = !there ? from * 0.74 : v.z > -0.3 ? Math.sign(v.x || 1) * 0.74 : Math.max(-0.74, Math.min(0.74, nx)), sy = v.z > -0.3 ? 0.3 : Math.max(-0.8, Math.min(0.8, ny)); c.set(sx * tx * 2, sy * ty * 2, -2).applyMatrix4(camera.matrixWorld); }
    const pop = t < 0.07 ? 1.45 : 1 + 0.12 * Math.sin(t * 40), far = eye.distanceTo(a); edge.material = heavy ? cold : white;
    lay(back, a, b, 0.05 * pop); lay(edge, a, b, (heavy ? 0.024 : 0.03) * pop);
    for (const [m, k] of [[star, 1], [starBack, 1.28]]) { m.material = m === star ? (heavy ? cold : white) : dark; m.visible = !now.early && (!heavy || away); m.position.copy(c); m.quaternion.copy(camera.quaternion); m.rotateZ(t < 0.07 ? 0.4 : 0); m.scale.setScalar((away ? 0.24 : 0.105 * far) * pop * k); }
    back.visible = edge.visible = !now.early; const beyond = !there, way2 = from, beat = now.early ? 1 + 0.12 * Math.sin(t * 14) : 1.25;
    for (const [m, k] of [[arrow, 1], [arrowBack, 1.35]]) { m.visible = beyond; if (m === arrow) m.material = now.early ? bone : heavy ? cold : white; m.position.set(way2 * tx * 2 * 0.9, 0.3 * ty * 2, -2).applyMatrix4(camera.matrixWorld); m.quaternion.copy(camera.quaternion); m.scale.set(0.13 * way2 * beat * k, 0.13 * beat * k, 1); }
    for (const [m, k] of [[ring, 1], [ring2, 0.8]]) { m.visible = heavy && !now.early; m.position.set(now.x, now.ground + 0.03, now.z); m.scale.setScalar(Math.min(1, 0.35 + t * 3) * 2.9 * k); }
  } };
}
