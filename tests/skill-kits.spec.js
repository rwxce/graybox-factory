import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import * as THREE from "three";
import { createTalkingFace, createVolumeMouth, parseFaceCsv } from "../skills/talking-characters/kit/talking-face.js";

// The face kit only touches morph influences, so a plain three.js mesh in Node is enough.
// The CSV has the columns NVIDIA's Audio2Face-3D sample client writes (pandas, with a row number).
const CSV = ",timeCode,blendShapes.JawOpen,blendShapes.MouthSmileLeft,blendShapes.TongueOut\n0,0.0,0.0,0.2,0.0\n1,0.1,1.0,0.2,0.0\n2,0.2,0.0,0.2,0.0\n";

function head(...names) {
  const geometry = new THREE.BoxGeometry();
  geometry.morphAttributes.position = names.map((name) => Object.assign(geometry.attributes.position.clone(), { name }));
  const root = new THREE.Group();
  root.add(new THREE.Mesh(geometry));
  return [root, root.children[0].morphTargetInfluences];
}

test("a face CSV becomes a steady track without the shapes that never move", () => {
  const track = parseFaceCsv(CSV, 10);
  expect(track).toEqual({ fps: 10, frames: 3, shapes: { JawOpen: [0, 100, 0], MouthSmileLeft: [20, 20, 20] } });
  expect(parseFaceCsv(CSV, 20).shapes.JawOpen).toEqual([0, 50, 100, 50, 0]);
  expect(() => parseFaceCsv("a,b\n1,2\n3,4")).toThrow("not a face CSV");
  expect(() => parseFaceCsv(CSV.replace("1,0.1,", "1,0.0,"))).toThrow("go up");
});

test("the track drives matching morph targets whatever their naming, then rests", () => {
  const [root, weights] = head("mouthSmile_L", "jawOpen");
  const face = createTalkingFace(root, parseFaceCsv(CSV, 10));
  face.update(0.05);
  expect(weights[1]).toBeCloseTo(0.5);
  expect(weights[0]).toBeCloseTo(0.2);
  face.update(face.duration);
  expect(weights[0]).toBeCloseTo(0.2);
  face.update(9);
  expect(weights).toEqual([0, 0]);

  const [jawOnly] = head("jawOpen");
  expect(createTalkingFace(jawOnly, parseFaceCsv(CSV, 10)).missing).toEqual(["MouthSmileLeft"]);
  expect(() => createTalkingFace(head("hat")[0], parseFaceCsv(CSV, 10))).toThrow("no morph target");
});

test("without a track, loudness opens the jaw and silence closes it", () => {
  const [root, weights] = head("jawOpen");
  let level = 0.2;
  const mouth = createVolumeMouth(root, { fftSize: 64, getFloatTimeDomainData: (out) => out.fill(level) });
  for (let i = 0; i < 30; i++) mouth(1 / 60);
  expect(weights[0]).toBeGreaterThan(0.7);
  level = 0;
  for (let i = 0; i < 60; i++) mouth(1 / 60);
  expect(weights[0]).toBeLessThan(0.01);
});

test("make-loop cuts on the tempo it measures, not the one asked for", ({}, info) => {
  test.skip(Boolean(spawnSync("ffmpeg", ["-version"]).error), "needs ffmpeg");
  // A 117.3 bpm click track, as raw 16-bit mono WAV.
  const rate = 44100;
  const pcm = new Int16Array(rate * 45);
  for (let beat = 0; ; beat++) {
    const at = Math.round((beat * 60 * rate) / 117.3);
    if (at >= pcm.length) break;
    for (let i = 0; i < 2000 && at + i < pcm.length; i++) pcm[at + i] = Math.sin(i * 0.9) * (beat % 4 ? 9000 : 20000) * Math.exp(-i / 300);
  }
  const wav = Buffer.alloc(44 + pcm.byteLength);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + pcm.byteLength, 4);
  wav.write("WAVEfmt ", 8);
  [[16, 4], [1, 2], [1, 2], [rate, 4], [rate * 2, 4], [2, 2], [16, 2]].reduce((at, [value, bytes]) => wav.writeUIntLE(value, at, bytes), 16);
  wav.write("data", 36);
  wav.writeUInt32LE(pcm.byteLength, 40);
  Buffer.from(pcm.buffer).copy(wav, 44);
  const take = info.outputPath("take.wav");
  const out = info.outputPath("loop.mp3");
  writeFileSync(take, wav);
  const script = join(import.meta.dirname, "../skills/game-music/kit/make-loop.mjs");
  const run = (...args) => spawnSync(process.execPath, [script, take, out, "--bpm", "120", ...args], { encoding: "utf8" });

  expect(run("--bars", "99").stderr).toContain("the take is 45.0 s");
  expect(existsSync(out)).toBe(false);
  expect(run("--bars", "16", "--start", "1").status).toBe(0);
  const loop = JSON.parse(readFileSync(out.replace(".mp3", ".json"), "utf8"));
  expect(Math.abs(loop.loopSeconds - (64 * 60) / 117.3)).toBeLessThan(0.02);
});

test("the look gate passes only on fresh scores of 4 or more with no serious fault", ({}, info) => {
  const dir = info.outputPath("look");
  const kit = join(import.meta.dirname, "../skills/make-game/kit/look.mjs");
  const look = join(dir, "design/look");
  mkdirSync(join(look, "check"), { recursive: true });
  writeFileSync(join(look, "shots.json"), JSON.stringify({ shots: [{ id: "start", ref: "refs/start.png" }, { id: "end", ref: "refs/end.png" }] }));
  const gate = () => spawnSync("node", [kit, "gate"], { cwd: dir, encoding: "utf8" });
  const score = (end, faults = []) => {
    const good = { reads: 4, palette: 5, light: 4, depth: 4, finish: 4, faults: [] };
    writeFileSync(join(look, "score.json"), JSON.stringify({ shots: { start: good, end: { ...good, ...end, faults } } }));
  };

  expect(gate().stderr).toContain("run look.mjs shots first");
  writeFileSync(join(look, "check/sheet.png"), "");
  score({});
  expect(gate().status).toBe(0);
  score({ light: 3 });
  expect(gate().stderr).toContain("end: light is 3, needs 4");
  score({}, [{ what: "the floor is one flat grey", serious: true }]);
  expect(gate().stderr).toContain("serious fault left: the floor is one flat grey");
  score({});
  const later = new Date(Date.now() + 5000);
  utimesSync(join(look, "check/sheet.png"), later, later);
  expect(gate().stderr).toContain("older than the pictures");

  // The phone's list is judged apart: its own pictures and its own scores.
  writeFileSync(join(look, "shots-phone.json"), JSON.stringify({ shots: [{ id: "start", see: "the path down" }] }));
  const phone = () => spawnSync("node", [kit, "gate", "design/look/shots-phone.json"], { cwd: dir, encoding: "utf8" });
  expect(phone().stderr).toContain("run look.mjs shots first");
  mkdirSync(join(look, "check/phone"));
  writeFileSync(join(look, "check/phone/sheet.png"), "");
  expect(phone().stderr).toContain("score-phone.json: the critic has not scored");
  writeFileSync(join(look, "score-phone.json"), JSON.stringify({ shots: { start: { reads: 4, palette: 4, light: 4, depth: 4, finish: 4 } } }));
  expect(phone().status).toBe(0);
  expect(phone().stdout).toContain("one list alone");

  // Without a name, both count: either one red is red, and both are told.
  expect(gate().stderr).toContain("score.json is older than the pictures");
  expect(gate().stdout).toContain("shots-phone.json: every shot scores 4");
  expect(gate().status).toBe(1);
  utimesSync(join(look, "check/sheet.png"), new Date(0), new Date(0));
  expect(gate().status).toBe(0);
  writeFileSync(join(look, "score-phone.json"), JSON.stringify({ shots: { start: { reads: 4, palette: 4, light: 4, depth: 2, finish: 4 } } }));
  const red = gate();
  expect(red.status).toBe(1);
  expect(red.stdout).toContain("shots.json: every shot scores 4");
  expect(red.stderr).toContain("start: depth is 2, needs 4");
});
