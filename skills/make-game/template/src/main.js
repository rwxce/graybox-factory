import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import { createFeel } from "./feel.js";
import { createMenu } from "./menu.js";
import { createTouch } from "./touch.js";
import { tune } from "./tuning.js";

// Opened with ?probe, the game writes on the screen what this device sends (the fix-reported-bug skill).
if (new URLSearchParams(location.search).has("probe")) import("./probe.js");

await RAPIER.init();

const canvas = document.getElementById("game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9a9a9a);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(8, 16, 6);
scene.add(sun);

const grey = (shade) => new THREE.MeshLambertMaterial({ color: shade });
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
const links = [];

function box(size, position, { dynamic = false, shade = 0xbbbbbb } = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), grey(shade));
  scene.add(mesh);
  const body = world.createRigidBody(
    (dynamic ? RAPIER.RigidBodyDesc.dynamic() : RAPIER.RigidBodyDesc.fixed()).setTranslation(...position),
  );
  world.createCollider(RAPIER.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2), body);
  links.push({ mesh, body });
  return { mesh, body };
}

box([40, 1, 40], [0, -0.5, 0], { shade: 0x7d7d7d });
const player = box([1, 1, 1], [0, 1, 0], { dynamic: true, shade: 0xeeeeee });
player.body.lockRotations(true, true);

const coins = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * Math.PI * 2;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), grey(0x555555));
  mesh.position.set(Math.cos(angle) * 8, 0.6, Math.sin(angle) * 8);
  scene.add(mesh);
  return mesh;
});

// Every event the player causes answers with a sound and something to see (feel.md in the make-game skill).
const feel = createFeel({ scene, camera });
feel.define("coin", { sound: { notes: [880, 1320], gap: 60, ms: 140 }, burst: { color: 0xffe066, count: 28 }, shake: 0.25, stop: 0.05 });
feel.define("win", { sound: { notes: [523, 659, 784, 1047], gap: 110, ms: 260, volume: 0.25 }, burst: { color: 0xffffff, count: 90, speed: 7, life: 1.2 }, shake: 0.6 });

const state = { ready: true, screen: "title", score: 0, total: coins.length, won: false, elapsed: 0 };

function restart() {
  player.body.setTranslation({ x: 0, y: 1, z: 0 }, true);
  player.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  for (const coin of coins) coin.visible = true;
  Object.assign(state, { score: 0, won: false, elapsed: 0 });
}

// The start screen, settings, pause and the end screen (menus.md). The world only moves while none is open.
const menu = createMenu({
  root: document.getElementById("menu"),
  title: document.title,
  onPlay: restart,
  onContinue: () => {}, // load the save here; Continue only shows when hasSave() says there is one
  onRestart: restart,
  hasSave: () => false,
});
const input = { x: 0, z: 0 };
const keys = new Set();
const axis = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0);
for (const type of ["keydown", "keyup"]) {
  addEventListener(type, (e) => {
    if (type === "keydown") keys.add(e.code);
    else keys.delete(e.code);
    input.x = axis("KeyD", "KeyA") || axis("ArrowRight", "ArrowLeft");
    input.z = axis("KeyS", "KeyW") || axis("ArrowDown", "ArrowUp");
  });
}

// On a phone or tablet (controls.md). Every verb on the keyboard needs a button here: buttons: [{ name: "jump", label: "Jump" }].
const updateTouch = createTouch({
  active: () => menu.screen === "play",
  onMove(x, y) {
    input.x = x;
    input.z = y;
  },
  onPause: () => menu.open("pause"),
});

window.__game = {
  state,
  input,
  // Tests and tools that skip the title screen. The playtest still clicks Play once, like a player.
  start() {
    menu.close();
    restart();
  },
  setInput(next) {
    Object.assign(input, next);
  },
  playerPosition() {
    const t = player.body.translation();
    return { x: t.x, y: t.y, z: t.z };
  },
  coinPositions() {
    return coins.filter((c) => c.visible).map((c) => ({ x: c.position.x, z: c.position.z }));
  },
  get aspect() {
    return camera.aspect; // for tests/squashed.js
  },
  menu,
  feel: feel.report,
};

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

const scoreEl = document.getElementById("score");
const hud = document.getElementById("hud");
renderer.setAnimationLoop(() => {
  state.screen = menu.screen;
  updateTouch();
  hud.hidden = state.screen === "title";
  const playing = state.screen === "play";
  const running = feel.update(1 / 60) && playing;
  const v = player.body.linvel();
  player.body.setLinvel({ x: input.x * tune.speed, y: v.y, z: input.z * tune.speed }, true);
  if (running) world.step(); // a hit-stop holds the world still for a few frames
  if (playing && !state.won) state.elapsed += 1 / 60; // game time, not the clock on the wall
  for (const { mesh, body } of links) {
    const t = body.translation();
    mesh.position.set(t.x, t.y, t.z);
  }
  const p = player.mesh.position;
  for (const coin of coins) {
    if (coin.visible && coin.position.distanceTo(p) < tune.reach) {
      coin.visible = false;
      state.score += 1;
      feel.emit("coin", coin.position);
    }
    coin.rotation.y += tune.spin / 60;
  }
  if (!state.won && state.score === state.total) {
    feel.emit("win", p);
    menu.end("You win");
  }
  state.won = state.score === state.total;
  scoreEl.textContent = state.won ? "You win" : `${state.score}/${state.total}`;
  if (state.screen === "title") {
    // The title screen shows the world itself, slowly turning: the game's first picture is the game.
    const a = performance.now() / 9000;
    camera.position.set(Math.cos(a) * 16, 9, Math.sin(a) * 16);
    camera.lookAt(0, 0, 0);
  } else {
    camera.position.set(p.x, p.y + tune.cameraHeight, p.z + tune.cameraDistance);
    camera.lookAt(p);
  }
  feel.shakeCamera();
  renderer.render(scene, camera);
});
