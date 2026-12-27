// The people: Oda, Corb, Elna, the folk of the city below, a crowd, and Nil out of the fight.
//
//   const people = await createPeople({ quality }), oda = people.spawn("oda");  scene.add(oda.group)
//   oda.pose("Stand", seconds, dt)     seconds only grow: loops go round by themselves; a new pose arrives in 0.35 s, pose(name, t, 0) cuts
//   oda.dispose()
//
// kind: "nil" "oda" "corb" "elna" "folk0".."folk3" (a man, a woman, an old man, a child) "crowd" (ten people in one still mesh).
// Feet at the origin, facing +z, true height. Poses: Stand for all; folk also Afraid and Walk (0.9 m/s); nil Stand, Kneel, Walk and
// every clip of the Drowned, bare head; spawn("nil", { helmet: true }) for the helmet. An unknown pose is Stand.
//
// Models and faces: models/people.build.py. Every bone is upright at rest, so a pose here is a list of plain angles.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { dress } from "./ink.js";
import file from "../assets/models/people.glb?url";

export const KINDS = ["nil", "oda", "corb", "elna", "folk0", "folk1", "folk2", "folk3", "iria", "brother", "diver", "crowd"];
/** How hair, cloth and faces are drawn; skin is Nil's alone, who is seen from nearer: the light goes further round it. */
export const PERSON = { rim: 0.35, quiet: 0.55, edge: -0.05, contour: 0.0014, lantern: 1 }, SKIN = { rim: 0.25, quiet: 0.95, edge: -0.28, contour: 0.0014, lantern: 1 };

let loading = null;
/** Smaller copies of a picture, each one step sharper than the usual ones: lids and mouths keep their line when a face is 30 pixels high. */
function crisp(map) {
  const from = map.image, draw = (image, w, h, smooth) => { const c = document.createElement("canvas"), g = Object.assign(c, { width: w, height: h }).getContext("2d"); Object.assign(g, { imageSmoothingEnabled: smooth, imageSmoothingQuality: "high" }); g.drawImage(image, 0, 0, w, h); return c; };
  let w = from.width, h = from.height, big = draw(from, w, h, false); const list = [big];
  while (w > 1 || h > 1) { const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1); list.push(draw(big, W, H, false)); big = draw(big, W, H, true); w = W; h = H; }
  map.mipmaps = list; map.generateMipmaps = false;
}
/** The file, read once whoever asks. The picture of the faces is in display colours like everything else. */
const load = () => (loading ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(file).then((g) => { g.scene.traverse((n) => { if (n.material?.map) { n.material.map.colorSpace = THREE.NoColorSpace; n.material.map.anisotropy = 4; crisp(n.material.map); n.material.map.needsUpdate = true; } }); return g.scene; }));
/** Head and sash of Nil, for drowned.js to hang on its bones. */
export async function nilParts() {
  const all = await load(), root = new THREE.Group();
  for (const name of ["NilHead", "NilSash"]) { const from = all.getObjectByName(name); (from.isMesh ? [from] : [...from.children]).forEach((k, i) => { const m = new THREE.Mesh(k.geometry, k.material); m.name = `${name}${i || ""}`; root.add(m); }); }
  return { root };
}

// Poses: radians [x, y, z] by bone. x < 0 lifts a limb forward, x > 0 bows the chest and the head. t is seconds, s is 1 for one kind of person and -1 for the next.
const wave = (t, seconds, at = 0) => Math.sin((t / seconds + at) * Math.PI * 2);
const POSES = {
  Stand: (t, s) => ({ Chest: [0.012 * wave(t, 3.8), 0.02 * wave(t, 9), 0], Head: [0.02 * wave(t, 3.8, 0.4), 0.10 * wave(t, 11, 0.2) * s, 0], ArmL: [0.02 * wave(t, 3.8), 0, 0.02], ArmR: [0.02 * wave(t, 3.8, 0.1), 0, -0.02] }),
  // Turned away from it: a man and a child cover their heads, a woman and an old man hold themselves.
  Afraid: (t, s) => { const shake = 0.012 * wave(t, 0.13) * (0.6 + 0.4 * wave(t, 1.7)), up = s > 0; return {
    Hips: [0, 0.55 * s, 0], Chest: [0.42 + shake, 0.35 * s, 0], Head: [0.42, 0.25 * s, 0.1 * s], ThighL: [-0.42, 0, 0.05], ThighR: [-0.30, 0, -0.05], ShinL: [0.62, 0, 0], ShinR: [0.52, 0, 0], drop: 0.055,
    ArmL: up ? [-2.25 + shake, 0, 0.30] : [-0.55 + shake, 0, 0.12], ArmR: up ? [-2.05 - shake, 0, -0.35] : [-0.62 - shake, 0, -0.12], ForeL: up ? [-1.0, 0, -1.05] : [-1.15, 0, -1.0], ForeR: up ? [-1.1, 0, 1.0] : [-1.05, 0, 1.0] }; },
  Walk: (t) => { const a = wave(t, 1.1), b = -a, lift = (at) => Math.max(0, wave(t, 1.1, at)); return { Chest: [0.05, -0.08 * a, 0], Head: [0, 0.06 * a, 0], ThighL: [-0.42 * a, 0, 0], ThighR: [-0.42 * b, 0, 0], ShinL: [0.10 + 0.6 * lift(0.25), 0, 0], ShinR: [0.10 + 0.6 * lift(0.75), 0, 0], ArmL: [-0.35 * b, 0, 0.03], ArmR: [-0.35 * a, 0, -0.03], ForeL: [-0.25, 0, 0], ForeR: [-0.25, 0, 0], drop: 0.02 * Math.abs(a) }; },
}; // fixed: they are drawings, not tuning
const TURN = 0.35, NIL = { Stand: "Idle" }; // fixed: seconds from one pose to the next; what the Drowned call it
const FREE = new Set(["folk0", "folk1", "folk2", "folk3", "iria", "brother", "diver"]);

/** quality 1 (phones) leaves out the outer ink lines of the folk; the lines of the frame stay. */
export async function createPeople({ quality = 2 } = {}) {
  const [all, { createDrowned }] = await Promise.all([load(), import("./drowned.js")]), drowned = await createDrowned({ quality }), masters = new Map();
  for (const kind of KINDS) {
    if (kind === "nil") continue; const from = all.getObjectByName(`${kind}Rig`) ?? all.getObjectByName(kind), master = clone(from), line = kind === "crowd" || (quality < 2 && FREE.has(kind)) ? 0 : PERSON.contour;
    dress(master, { looks: { person: { ...PERSON, contour: line } } }); const root = new THREE.Group(); root.add(master); masters.set(kind, root);
  }
  function nil(o) {
    const foe = drowned.spawn({ captain: true, helmet: !!o?.helmet }), length = drowned.clips; let clock = 0, name = null;
   
    return { ...foe, pose(asked, t, dt = 0) { const clip = length[NIL[asked] ?? asked] ? (NIL[asked] ?? asked) : "Idle"; if (clip !== name) { name = clip; clock = t; } const p = (t - clock) / length[clip]; foe.pose(clip, clip === "Idle" || clip === "Walk" ? ((p % 1) + 1) % 1 : clip === "Kneel" ? 1 : p, dt); } };
  }
  function spawn(kind, o) {
    if (kind === "nil") return nil(o); if (!masters.has(kind)) kind = "folk0";
    const group = clone(masters.get(kind)), bones = {}, now = {}, side = kind === "folk1" || kind === "folk2" ? -1 : 1; group.name = kind;
    group.traverse((n) => { if (n.isBone) { const b = n.name.slice(kind.length + 1); bones[b] = n; now[b] = [0, 0, 0]; } });
    const all = Object.keys(bones), hips = bones.Hips, home = hips ? hips.position.y : 0; let was = null, left = 0, drop = 0;
    return { group, bones,
      pose(name, t, dt = 0) {
        if (!hips) return; if (!POSES[name] || (!FREE.has(kind) && name !== "Stand")) name = "Stand"; if (name !== was) { left = was && dt > 0 ? TURN : 0; was = name; }
        const want = POSES[name](t, side), k = left > 0 ? Math.min(1, (dt / left) * 1.6) : 1; left = Math.max(0, left - dt);
        for (const b of all) { const a = want[b], n = now[b]; for (let i = 0; i < 3; i++) n[i] += ((a ? a[i] : 0) - n[i]) * k; bones[b].rotation.set(n[0], n[1], n[2]); }
        drop += ((want.drop ?? 0) - drop) * k; hips.position.y = home - drop;
      },
      dispose() { group.removeFromParent(); group.traverse((n) => n.skeleton?.dispose()); } };
  }
  return { spawn, kinds: KINDS, dispose() { for (const m of masters.values()) m.traverse((n) => { n.geometry?.dispose(); n.material?.dispose?.(); }); masters.clear(); } };
}
