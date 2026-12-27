// A place to look at one thing in the real shading, without the game. Served by `vite`, never built.
//   stage.html?model=drowned&clip=Idle&t=0.4&from=0,1.5,3&look=0,1.1,0&fov=40&ember=0.6,1.2,1.4,5&near=1&contour=0.004
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { createFrame } from "../src/view/frame.js";
import { air, dress, ink } from "../src/view/ink.js";
const q = new URLSearchParams(location.search), nums = (k, d) => (q.get(k) ?? d).split(",").map(Number);
const frame = createFrame(document.getElementById("game")), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(Number(q.get("fov") ?? 45), innerWidth / innerHeight, 0.02, 300);
camera.position.set(...nums("from", "0,1.5,3.2")); camera.lookAt(...nums("look", "0,1,0"));
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), ink({ color: "#35565f", painted: 1 })), new THREE.Mesh(new THREE.BoxGeometry(40, 14, 1).translate(0, 7, -9), ink({ color: "#4a6c73", painted: 1 })));
air.uEmber.value.set(...nums("ember", "0.8,1.2,1.6,5"));
let mixer; const name = q.get("model");
if (name) {
  const module = await import(`../src/view/${name}.js`).catch(() => null);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`./src/assets/models/${name}.glb`);
  window.materials = dress(gltf.scene, { looks: module?.LOOKS ?? {}, contour: Number(q.get("contour") ?? 0.004), all: q.get("near") ? { near: true } : {} });
  scene.add(gltf.scene); window.model = gltf;
  const clip = q.get("clip") && THREE.AnimationClip.findByName(gltf.animations, q.get("clip"));
  if (clip) { mixer = new THREE.AnimationMixer(gltf.scene); mixer.clipAction(clip).play(); mixer.setTime(Number(q.get("t") ?? 0)); }
}
else { const { outline } = await import("../src/view/ink.js"); const m = new THREE.Mesh(new THREE.TorusKnotGeometry(0.45, 0.16, 160, 24).translate(0, 1.1, 0), ink({ color: "#d9cdb4", rim: 1, wet: 0.5 })); scene.add(m); outline(m, 0.004); const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8).translate(-1.6, 0.4, -0.5), ink({ color: "#7d5a46", painted: 1 })); scene.add(b); }
frame.size(innerWidth, innerHeight); window.stage = { frame, scene, camera, air, THREE };
const live = !q.has("t"); let was = performance.now();
frame.renderer.setAnimationLoop((now) => { const dt = (now - was) / 1000; was = now; air.uTime.value = now / 1000; if (live) mixer?.update(dt); frame.render(scene, camera); window.ready = true; });
