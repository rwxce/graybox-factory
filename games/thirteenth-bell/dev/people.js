// The people judged in pictures, through their real code.  Served by vite, never built.
//   dev/people.html?cells=oda:Stand:0,oda:Stand:150&w=400&h=560&cols=4&from=0,1.5,3&look=0,1.4,0&fov=20&ember=-1.2,1.1,1.8,5&portrait=oda
//   a cell is kind:pose:turn in degrees:seconds; portrait puts the picture they come from in the last column
import * as THREE from "three";
import { createFrame } from "../src/view/frame.js";
import { air, ink } from "../src/view/ink.js";
import { createPeople } from "../src/view/people.js";
const q = new URLSearchParams(location.search), nums = (k, d) => (q.get(k) ?? d).split(",").map(Number), num = (k, d) => Number(q.get(k) ?? d);
const frame = createFrame(document.getElementById("game"), { quality: num("quality", 2) }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(num("fov", 20), 1, 0.05, 300), ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), ink({ color: "#35565f", painted: 1 })); scene.add(ground);
const people = await createPeople({ quality: num("quality", 2) }), w = num("w", 400), h = num("h", 560), cells = (q.get("cells") ?? "oda").split(",").map((s) => s.split(":")), cols = num("cols", cells.length), sheet = document.getElementById("sheet"), wide = cols + (q.has("portrait") ? 1 : 0); sheet.width = wide * w; sheet.height = Math.ceil(cells.length / cols) * h;
const g = sheet.getContext("2d"), black = new THREE.MeshBasicMaterial({ color: 0 }); frame.size(w, h, 1); camera.aspect = w / h; air.uMoonDir.value.set(...nums("moon", ".35,.6,.7")).normalize(); air.uEmber.value.set(...nums("ember", "-1.2,1.1,1.8,5")); camera.position.set(...nums("from", "0,1.5,3")); camera.lookAt(...nums("look", "0,1.4,0")); camera.updateProjectionMatrix();
cells.forEach(([kind, pose = "Stand", turn = 0, t = 0], i) => { const p = people.spawn(kind); scene.add(p.group); p.group.rotation.y = Number(turn) * Math.PI / 180; p.pose(pose, Number(t), 0); frame.render(scene, camera); g.drawImage(frame.renderer.domElement, (i % cols) * w, Math.floor(i / cols) * h, w, h); p.dispose(); });
if (q.has("portrait")) { const im = new Image(); im.src = `../design/art/${q.get("portrait")}.png`; await im.decode(); const k = Math.min(w / im.width, h / im.height); g.drawImage(im, cols * w + (w - im.width * k) / 2, 0, im.width * k, im.height * k); }
window.people = people; window.scene = scene; window.frame = frame; window.ready = true;
