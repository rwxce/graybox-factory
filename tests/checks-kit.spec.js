import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// The two checks that compare what the rules say with what is drawn, on a small room with the faults they are for.
const KIT = join(import.meta.dirname, "../skills/make-game/kit");

function room(info, checks) {
  const dir = info.outputPath("room");
  mkdirSync(join(dir, "dev"), { recursive: true });
  writeFileSync(join(dir, "package.json"), '{ "type": "module" }');
  writeFileSync(join(dir, "index.html"), `<!doctype html><body style="margin:0"><canvas></canvas><script type="module" src="/main.js"></script>`);
  // Three walls: one plain, one among many in a single mesh, one merged with others. And a rope for the hand.
  writeFileSync(join(dir, "main.js"), `import * as THREE from "three";
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1.6, 0.05, 50), renderer = new THREE.WebGLRenderer({ canvas: document.querySelector("canvas") });
    renderer.setSize(innerWidth, innerHeight); scene.add(new THREE.HemisphereLight());
    const paint = new THREE.MeshLambertMaterial(), box = new THREE.BoxGeometry(1, 2, 1), put = (x, z) => new THREE.Matrix4().makeTranslation(x, 1, z);
    const plain = new THREE.Mesh(box, paint); plain.name = "plain"; plain.position.set(2, 1, 0);
    const many = new THREE.InstancedMesh(box, paint, 2); many.name = "many"; many.setMatrixAt(0, put(-2, 0)); many.setMatrixAt(1, put(-20, 0));
    const merged = new THREE.BatchedMesh(2, 100, 200, paint); merged.name = "merged"; const id = merged.addGeometry(box); merged.setMatrixAt(merged.addInstance(id), put(0, 2)); const off = merged.addInstance(id); merged.setMatrixAt(off, put(0, -1.5)); merged.setVisibleAt(off, false);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3), paint); rope.name = "rope"; rope.position.set(3, 1.5, 3);
    scene.add(plain, many, merged, rope);
    const state = { ready: true, frame: 0 }, eye = { x: 0, z: 0 };
    window.__game = { state, scene, eye, rope };
    renderer.setAnimationLoop(() => { state.frame++; camera.position.set(eye.x, 1.6, eye.z); camera.lookAt(3, 1.3, 3); renderer.render(scene, camera); });`);
  writeFileSync(join(dir, "dev/checks.js"), checks);
  return (tool, ...args) => new Promise((ok) => { let text = ""; const c = spawn(process.execPath, [join(KIT, tool), ...args], { cwd: dir }); for (const s of [c.stdout, c.stderr]) s.on("data", (d) => (text += d)); c.on("close", (code) => ok({ code, text })); });
}

const ROOM = (walls, rope) => `const g = window.__game, WALLS = ${JSON.stringify(walls)}, R = 0.3; g.rope.visible = ${rope};
  export const places = () => [{ name: "middle", x: 0, y: 0, z: 0 }];
  export const walk = (p, dx, dz) => WALLS.some(([x, z]) => Math.abs(p.x + dx - x) < 0.5 + R && Math.abs(p.z + dz - z) < 0.5 + R) ? p : { x: p.x + dx, z: p.z + dz };
  export const uses = () => [{ name: "rope", x: 3, y: 1.2, z: 3, stand(m) { g.eye.x = 3 - m; g.eye.z = 3; }, answers: () => Math.hypot(g.eye.x - 3, g.eye.z - 3) < 2 }];`;

test("what is drawn and not solid is red, one by one, and so is what the hand can use and nobody sees", async ({}, info) => {
  const all = [[2, 0], [-2, 0], [0, 2]];
  const good = await room(info, ROOM(all, true))("solid.mjs");
  expect(good.code, good.text).toBe(0);
  expect(good.text).toContain("nobody goes through anything drawn");
  expect(good.text).toMatch(/ok {3}rope: "rope" drawn at 0\.0\d m, answers from 1\.75 m/);

  const bad = await room(info, ROOM([[0, -1.5]], false))("solid.mjs");
  expect(bad.code).toBe(1);
  for (const wall of ["plain", "many", "merged"]) expect(bad.text).toContain(`RED  middle: walks through "${wall}"`);
  expect(bad.text, "a wall nobody sees is told, and is not red").toContain("look middle: stopped by something nobody sees");
  expect(bad.text).toContain("NOTHING IS DRAWN within 0.6 m of it");
});

test("a sign that comes too late to answer is red, and an earlier blow that missed does not count", async ({}, info) => {
  // It winds up twice: the first one misses. `early` is how long before the blow the sign is drawn.
  const run = room(info, `let from = 0; const t = () => (performance.now() - from) / 1000;
    const blow = (name, early, sign = true) => ({ name, start() { from = performance.now(); }, sign: () => sign && ((t() > 0.2 && t() < 0.5) || (t() > 1.6 - early && t() < 1.6)), answer: () => t() < 1.6, landed: () => t() >= 1.6 });
    export const threats = () => [blow("fair", 0.7), blow("sudden", 0.25), blow("silent", 0, false)];`);
  const { code, text } = await run("blows.mjs");
  expect(code, text).toBe(1);
  expect(Number(text.match(/fair .*?last moment ([\d.]+)/)[1])).toBeGreaterThan(0.6);
  expect(Number(text.match(/fair .*?last moment ([\d.]+)/)[1])).toBeLessThan(0.8);
  expect(text).toMatch(/ok .* fair/);
  expect(text).toMatch(/RED .* sudden .*TOO SHORT/);
  expect(text).toMatch(/RED .* silent .*NO SIGN/);
  expect((await run("blows.mjs", "--only", "fair")).code).toBe(0);
});
