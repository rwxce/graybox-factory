// The Drowned judged in pictures, through his real code.  Served by vite, never built.
//   dev/drowned.html?cells=Idle:0:0,LightWind:.6:1&w=320&h=400&cols=5&from=0,1.4,4.2&look=0,1,0&fov=34&ember=.8,1.2,2,5&black=1&yaw=0&fade=1&broken=0
//   sheet=clips every clip at five moments · sheet=winds both wind-ups at 8 m and 3 m
import * as THREE from "three";
import { createFrame } from "../src/view/frame.js";
import { air, ink } from "../src/view/ink.js";
import { createDrowned, CLIPS } from "../src/view/drowned.js";
const q = new URLSearchParams(location.search), nums = (k, d) => (q.get(k) ?? d).split(",").map(Number), num = (k, d) => Number(q.get(k) ?? d);
const frame = createFrame(document.getElementById("game"), { quality: num("quality", 2) }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(num("fov", 34), 1, 0.05, 300);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), ink({ color: "#35565f", painted: 1 })), wall = new THREE.Mesh(new THREE.BoxGeometry(80, 24, 1).translate(0, 12, -34), ink({ color: "#4a6c73", painted: 1 })); scene.add(ground, wall);
const side = new THREE.Mesh(new THREE.BoxGeometry(1, 9, 40).translate(-4.5, 4.5, -14), ink({ color: "#2a434c", painted: 1 })); if (!q.has("clear")) scene.add(side);
const drowned = await createDrowned({ quality: num("quality", 2) }), w = num("w", 320), h = num("h", 400);
let cells = [];
const common = { from: nums("from", "0,1.35,4.6"), look: nums("look", "0,1.0,0"), fov: num("fov", 34), ember: nums("ember", "0.8,1.2,2.2,5"), yaw: num("yaw", 0), black: q.has("black") };
if (q.get("sheet") === "clips") for (const c of (q.get("only")?.split(",") ?? CLIPS)) for (const t of [0, 0.25, 0.5, 0.75, 1]) cells.push({ ...common, clip: c, t, armour: num("armour", 0), look: [0, c === "HeavyWind" || c === "HeavyBlow" ? 1.5 : 1.0, 0], from: [0.9, 1.5, c === "HeavyWind" || c === "HeavyBlow" ? 7 : 5.6] });
else if (q.get("sheet") === "winds") for (const d of [8, 3]) for (const c of ["LightWind", "HeavyWind"]) cells.push({ ...common, clip: c, t: num("t", 0.7), armour: num("armour", 0), from: [0, 1.6, d], look: [0, d === 8 ? 1.6 : 1.75, 0], fov: num("fov", 75), ember: d === 8 ? [0.4, 1.2, 7.4, 4] : [0.4, 1.2, 2.5, 4] });
else cells = (q.get("cells") ?? "Idle:0:0").split(",").map((s) => { const [clip, t, a] = s.split(":"); return { ...common, clip, t: Number(t), armour: a === "nil" || a === "helm" ? a : Number(a ?? 0) }; });
if (q.has("moon")) air.uMoonDir.value.set(...nums("moon")).normalize();
const cols = num("cols", 5), rows = Math.ceil(cells.length / cols), sheet = document.getElementById("sheet"), scale = 1; sheet.width = cols * w; sheet.height = rows * h; sheet.style.width = `${sheet.width / scale}px`;
const g = sheet.getContext("2d"), foes = {}, black = new THREE.MeshBasicMaterial({ color: 0 }); frame.size(w, h, 1); camera.aspect = w / h;
cells.forEach((c, i) => {
  const foe = (foes[c.armour] ??= drowned.spawn(typeof c.armour === "string" ? { captain: true, helmet: c.armour === "helm" } : { armour: c.armour })); for (const f of Object.values(foes)) f.group.removeFromParent(); scene.add(foe.group);
  foe.mend(); for (let b = 0; b < num("broken", 0); b++) foe.flash("break"); foe.pose(c.clip, c.t, 0); for (let k = 0; k < (q.has("broken") ? 30 : 0); k++) foe.pose(c.clip, c.t, 1 / 30);
  foe.fade(num("fade", 1)); foe.eyes(num("eyes", 1)); foe.group.rotation.y = c.yaw * Math.PI / 180; ground.visible = wall.visible = side.visible = !c.black;
  camera.fov = c.fov; camera.position.set(...c.from); camera.lookAt(...c.look); camera.updateProjectionMatrix(); air.uEmber.value.set(...(c.black ? [0, 0, 0, 0] : c.ember));
  if (c.black) { frame.renderer.setRenderTarget(null); frame.renderer.setClearColor(0xcfdedc, 1); frame.renderer.clear(); scene.overrideMaterial = black; frame.renderer.render(scene, camera); scene.overrideMaterial = null; } else frame.render(scene, camera);
  g.drawImage(frame.renderer.domElement, (i % cols) * w, Math.floor(i / cols) * h, w, h);
  if (!q.has("clear") || q.has("sheet")) { g.fillStyle = c.black ? "#000" : "#fff"; g.font = "13px sans-serif"; g.fillText(`${c.clip} ${c.t}`, (i % cols) * w + 6, Math.floor(i / cols) * h + 16); }
});
if (q.has("portrait")) { const im = new Image(); im.src = "../design/art/nil.png"; await im.decode(); const k = Math.max(w / im.width, h / im.height); g.drawImage(im, w * (cols - 1) + (w - im.width * k) / 2, 0, im.width * k, im.height * k); }
if (q.has("ref")) { const im = new Image(); im.src = "../design/look/refs/street.png"; await im.decode(); g.drawImage(im, 730, 190, 370, 490, w * (cols - 1), 0, w, h); } // the figure of the picture, in the last column
window.drowned = drowned; window.foes = foes; window.air = air; window.ready = true;
