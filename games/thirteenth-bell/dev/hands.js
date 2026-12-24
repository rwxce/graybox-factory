// The hands as the player sees them, in every pose. Served by `vite`, never built.
//   touch=1 draws the touch buttons and tells the hands; quality=1 the light model
//   dev/hands.html?pose={"guard":1}&embers=3&zoom=x,y,w,h (part of the 1672x941 picture)&bg=picture&live=1&yaw=1
// The pose is run for a second first; `before` is what came earlier, for the blows: before={"guard":1}&pose={"swing":0.3}
import * as THREE from "three";
import { createFrame } from "../src/view/frame.js";
import { air, ink } from "../src/view/ink.js";
import { createHands } from "../src/view/hands.js";
const q = new URLSearchParams(location.search), frame = createFrame(document.getElementById("game"), { quality: Number(q.get("quality") ?? 2) }), scene = new THREE.Scene(), aspect = q.has("zoom") ? 1672 / 941 : innerWidth / innerHeight;
const camera = new THREE.PerspectiveCamera(Number(q.get("fov") ?? Math.min(74, Math.max(38, (360 / Math.PI) * Math.atan(Math.tan((75 * Math.PI) / 360) / aspect)))), aspect, 0.05, 300); camera.position.set(0, 1.6, 0); camera.rotation.order = "YXZ"; camera.rotation.set(Number(q.get("pitch") ?? 0), Number(q.get("yaw") ?? 0), 0);
scene.add(camera, new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), ink({ color: "#1f4a57", painted: 1 })), new THREE.Mesh(new THREE.BoxGeometry(60, 14, 1).translate(0, 7, -24), ink({ color: "#4a6c73", painted: 1 })), new THREE.Mesh(new THREE.BoxGeometry(1, 9, 30).translate(-5, 4.5, -12), ink({ color: "#4a6068", painted: 1 })), new THREE.Mesh(new THREE.BoxGeometry(1, 9, 30).translate(5, 4.5, -12), ink({ color: "#4a6068", painted: 1 })));
const hands = await createHands({ quality: Number(q.get("quality") ?? 2) }); camera.add(hands.group);
const pose = { embers: Number(q.get("embers") ?? 1), covered: false, guard: 0, parry: null, swing: null, swingSide: 1, reach: 0, dodge: 0, wounded: 0, breath: 1, walk: { phase: 0, amount: 0 }, coral: 0, time: 0, aspect, drown: 0, touch: q.has("touch") };
if (q.has("touch")) for (const [x, y, r] of [[66, 66, 42], [170, 73, 29], [136, 143, 29], [62, 170, 29], [198, 177, 29]]) { const b = document.createElement("i"); b.style.cssText = `position:fixed;right:${x - r}px;bottom:${y - r}px;width:${2 * r}px;height:${2 * r}px;border-radius:50%;background:#0b162299;box-shadow:inset 0 0 0 2px #d9cdb4`; document.body.append(b); }
const run = (extra, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) { pose.time += 1 / 60; hands.update(1 / 60, Object.assign(pose, extra)); } };
if (q.has("before")) run(JSON.parse(q.get("before")), 1); run(JSON.parse(q.get("pose") ?? "{}"), Number(q.get("run") ?? 1));
if (q.has("zoom")) { const [x, y, w, h] = q.get("zoom").split(",").map(Number); camera.setViewOffset(1672, 941, x, y, w, h); }
frame.size(innerWidth, innerHeight); let was = performance.now(); window.hands = hands; window.pose = pose; window.info = frame.renderer.info; frame.renderer.info.autoReset = false;
frame.renderer.setAnimationLoop((now) => {
  const dt = (now - was) / 1000; was = now; if (q.has("live")) { pose.time += dt; hands.update(dt, pose); }
  air.uEmber.value.set(hands.light.x, hands.light.y, hands.light.z, pose.embers && !pose.covered ? 2.5 + pose.embers : 0); frame.renderer.info.reset(); frame.render(scene, camera); window.ready = true;
});
