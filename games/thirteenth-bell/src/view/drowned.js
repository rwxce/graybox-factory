// The Drowned: one body, one of three coral sets, a sword. Loads once, then spawn() gives as many as you want.
//
//   const drowned = await createDrowned(), foe = drowned.spawn({ armour: 0 });  scene.add(foe.group)
//   spawn({ captain: true })  Nil: bare head and red sash, always in the first set; with helmet: true the helmet stays and the sash too
//   foe.pose("LightWind", 0.4, dt)      the sim says which clip and how far (0-1); a new clip snaps in 0.08 s (pose(..., 0) cuts)
//   foe.flash("hit" | "guard" | "break")   "break" also throws off plates: first the left shoulder, then chest and crown
//   spared: "Yield" (on his feet) or "Spared" (from his knees), then "Calm" and "Carry" (a walk): no sword, the head bowed, a warm light in his hands
//   foe.rank(0-3)   how much of him is drawn: 0 the whole body and its outline, 1 the light body (on phones there is no other) and the outline, 2 without the outline, 3 the least
//   foe.cost(0-3)   the triangles of each
//   foe.fade(0-1)  1 is whole, 0 is mist   foe.eyes(0-1)   foe.mend()  all plates back   foe.dispose()
//
// All of them share geometry and materials; what differs (fade, flash, eyes) is written just before each one is drawn.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { air, dress, hex3, ink, LAMPS, smoothNormals } from "./ink.js";
import { nilParts, PERSON, SKIN } from "./people.js";
import file from "../assets/models/drowned.glb?url";
import lite from "../assets/models/drowned-lite.glb?url";
import least from "../assets/models/drowned-least.glb?url";

export const LOOKS = {
  cloth: { rim: 0.35, quiet: 0.25, edge: 0.1, contour: 0.0018, lantern: 1 },
  helm: { rim: 0.9, wet: 0.35, edge: 0.14, contour: 0.0018, lantern: 1 },
  coral: { rim: 0.6, quiet: 0.6, edge: 0.14, contour: 0.0016, lantern: 1 },
  sword: { rim: 0.9, quiet: 0.8, wet: 0.5, edge: -0.35, contour: 0.0008, lantern: 1, pale: ["#e4dfd0", 0.75] },
  eyes: { color: "#8fa8a4", glow: "#7f9f9b", contour: 0 },
};
const LOOK_UP = { Spine: [-0.6, 0.38], Neck: [0, -0.1], Head: [-0.3, -0.12] }; // fixed: radians up and to his left; on his knees he straightens and lifts his face to Iria, who stands
export const CLIPS = ["Idle", "Walk", "Search", "LightWind", "LightBlow", "HeavyWind", "HeavyBlow", "Open", "Kneel", "End", "Spared", "Yield", "Calm", "Carry"];
const RELEASE = { Spared: 36 / 57.6, Yield: 14 / 28.8, Calm: 0, Carry: 0 }; // fixed: how far into the clip he lets go of the sword, as in models/drowned.build.py
const LEAVES = 2.6, GIFT = [0, 1.385, 0.30], REACH = 2.2, GLIM = 0.16; // fixed: seconds the planted sword takes to go to mist; where the light is on the breast at rest, and how far it lights, in metres; how much of it all of him gives back
const WARM = hex3("#ffb347");
const SNAP = 0.08; // fixed: seconds between two poses, a frame or two of film
const SETS = ["ArmourA", "ArmourB", "ArmourC"];
const PLATES = [["Break1a", "Break1b"], ["Break2a", "Break2b"]]; // what each opening tears off
const FLASHES = { hit: ["#ffffff", 0.1, 0.5], guard: ["#cfe6df", 0.12, 0.35], break: ["#e9f4ee", 0.2, 0.7], heavy: ["#3f9f96", 0.9, 0.55] }; // colour, seconds, strength

/** The same mesh without some of its triangles: what a bare head must not wear. */
function without(mesh, bones, dark) {
  const g = mesh.geometry, joints = g.attributes.skinIndex, weights = g.attributes.skinWeight, color = g.attributes.color, index = g.index, keep = [], ids = new Set(mesh.skeleton.bones.map((b, i) => (bones.includes(b.name) ? i : -1)).filter((i) => i >= 0));
  const off = (v) => { let best = 0; for (let k = 1; k < 4; k++) if (weights.getComponent(v, k) > weights.getComponent(v, best)) best = k; return ids.has(joints.getComponent(v, best)) || (dark && color.getX(v) + color.getY(v) + color.getZ(v) < 0.01); };
  for (let i = 0; i < index.count; i += 3) { const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; if (!t.some(off)) keep.push(...t); }
  const out = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a); out.setIndex(keep); return out;
}

/** The parts of the body with fewer triangles, on the same bones: `lite` has four in ten, `least` one in ten; a part it leaves out for being small (the eyes) stays as in `or`. The clips stay in the big file. */
async function lighter(master, file, or) {
  const light = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(file)).scene, out = new Map(), meshes = (root, name) => { const n = root.getObjectByName(name); return n.isMesh ? [n] : n.children.filter((m) => !m.name.endsWith("-ink")); };
  for (const name of ["Body", "Sword", ...SETS]) { const from = meshes(light, name); for (const m of meshes(master, name)) { const g = from.find((q) => q.material.name === m.material.name)?.geometry; if (g) smoothNormals(g); out.set(m.geometry, g ?? or.get(m.geometry)); } }
  return out;
}

let reading = null; // the file is read once: the fight and people.js each make their own from it, with materials of their own

/** quality 1 (phones) has the light body, but for Nil, and leaves out the hull lines of the cloth; the lines of the frame stay. */
export async function createDrowned({ quality = 2 } = {}) {
  const gltf = await (reading ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(file)), master = clone(gltf.scene), nil = await nilParts(), materials = dress(master, { looks: quality > 1 ? LOOKS : { ...LOOKS, cloth: { ...LOOKS.cloth, contour: 0 } } });
  const light = await lighter(master, lite), few = await lighter(master, least, light);
  const tracks = Object.fromEntries(gltf.animations.map((c) => [c.name, { length: c.duration, tracks: c.tracks.filter((t) => !t.name.endsWith(".scale")).map((t) => { const dot = t.name.lastIndexOf("."); return { bone: t.name.slice(0, dot), path: t.name.slice(dot + 1), track: t }; }) }]));
  const noGlow = new THREE.Vector3();
  // What a spared one carries: a coal like those of her lantern, and its light on his own hands, breast and helmet.
  const coal = (r, up, k) => { const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.max(0, y / r), w = (1 - 0.8 * t * t) * (1 + 0.1 * Math.sin(Math.atan2(x, z) * 3 + k)); p.setXYZ(i, x * w + 0.25 * r * t * t, y + up * r * t, z * w); } return g; }; // fixed: the shape of a small flame
  const gift = [[coal(0.066, 1.1, 1), "#ff8a2b"], [coal(0.044, 0.9, 2).translate(-0.004, -0.014, 0.034), "#ffdc8e"]].map(([g, c]) => [g, ink({ color: "#000000", glow: c, bloom: 1 })]), lamps = Array.from(air.uLamps.value);

  dress(nil.root, { looks: { person: PERSON, skin: SKIN } }); let bare = null; // the body of Nil without the helmet, made the first time it is asked for

  function spawn({ armour = 0, captain = false, helmet = false } = {}) {
    if (captain) armour = 0;
    const group = new THREE.Group(), body = clone(master), bones = {}, meshes = [], me = { fade: 1, eyes: 1, warm: 0, sword: 1, lamp: new THREE.Vector4(0, -100, 0, 0), glim: new THREE.Vector3(), glow: new THREE.Vector3(), eye: new THREE.Vector3() };
    group.name = "Drowned"; group.add(body);
    const drop = []; body.traverse((n) => { if (n.isBone) bones[n.name] = n; if (n.isMesh) { const set = SETS.find((s) => n.name.startsWith(s) || n.parent.name === s); if (set && set !== SETS[armour]) drop.push(n); else meshes.push(n); } });
    for (const n of drop) n.removeFromParent();
    const bodies = captain && !helmet ? [] : meshes.map((m) => { const all = m.geometry, less = light.get(all); return [m, quality > 1 ? all : less, less, less, few.get(all)]; }); // Nil with his face bare is alone and near: he keeps all of his
    for (const [m, first] of bodies) m.geometry = first;
    if (captain && !helmet) {
      const no = new Set(["helm", "eyes"].flatMap((name) => meshes.filter((m) => m.material.name === name).flatMap((m) => [m.name, `${m.name}-ink`])));
      for (let i = meshes.length - 1; i >= 0; i--) if (no.has(meshes[i].name)) meshes.splice(i, 1)[0].removeFromParent();
      bare ??= new Map(meshes.map((m) => [m.geometry.uuid, m.name.startsWith("Sword") ? m.geometry : without(m, ["Head", "Break2b"], m.parent.name === "Body")]));
      for (const m of meshes) m.geometry = bare.get(m.geometry.uuid);
    }
    // Nil's own pieces are made round the same rest pose: they hang from a bone, stiff, so every clip fits them.
    const own = captain ? [["NilSash", "Chest"], ...(helmet ? [] : [["NilHead", "Head"], ["NilHead1", "Head"]])].flatMap(([name, bone]) => { const sk = meshes[0].skeleton, at = sk.boneInverses[sk.bones.findIndex((b) => b.name === bone)]; return [name, `${name}-ink`].map((k) => { const m = nil.root.getObjectByName(k).clone(); m.matrixAutoUpdate = false; m.matrix.copy(at); m.frustumCulled = false; bones[bone].add(m); return m; }); }) : [];
    const coals = captain ? [] : gift.map(([g, mat], i) => { const m = new THREE.Mesh(g, mat), sk = meshes[0].skeleton; m.position.set(...GIFT).applyMatrix4(sk.boneInverses[sk.bones.findIndex((b) => b.name === "Chest")]); m.frustumCulled = m.visible = false; if (i) m.renderOrder = 1; bones.Chest.add(m); return m; });
    const skeleton = meshes[0].skeleton, eyeGlow = hex3(LOOKS.eyes.glow);
    for (const m of [...meshes, ...own]) {
      if (m.skeleton && m.skeleton !== skeleton) m.bind(skeleton, m.bindMatrix);
      const u = m.material.uniforms, isEye = m.material.name === "eyes", isSword = m.name.startsWith("Sword"); if (u.uLamps === air.uLamps) u.uLamps = { value: lamps };
      m.onBeforeRender = () => { u.uFade.value = isSword ? me.fade * me.sword : me.fade; for (let i = 0; i < LAMPS; i++) lamps[i] = air.uLamps.value[i]; if (me.warm > 0) lamps[LAMPS - 1] = me.lamp; if (isEye) { u.uGlow.value = me.eye; u.uGlowing.value = me.eyes; } else u.uGlow.value = me.flash > 0 ? me.glow : me.warm > 0 && !isSword ? me.glim : noGlow; m.material.uniformsNeedUpdate = true; };
      if (isEye) me.eyeMesh = m;
    }
    // Clips are read straight into the bones: nothing is made while playing.
    const play = {}; for (const [name, c] of Object.entries(tracks)) play[name] = { length: c.length, list: c.tracks.filter((t) => bones[t.bone]).map((t) => ({ bone: bones[t.bone], turn: t.path === "quaternion", at: t.track.createInterpolant(new Float32Array(t.path === "quaternion" ? 4 : 3)) })) };
    const all = Object.values(bones), was = all.map((b) => ({ q: b.quaternion.clone(), p: b.position.clone() })), home = Object.fromEntries(PLATES.flat().map((n) => [n, bones[n]?.position.clone()]));
    const flying = []; let clip = null, snap = 0, broken = 0;
    // The sword he lets go of stays where he planted it, whatever he does next, and goes to mist. Whoever is met already spared has none.
    const planted = new THREE.Matrix4(), hand = new THREE.Matrix4(), size = new THREE.Vector3(), hilt = bones.Blade.position.clone(); let held = true;
    function letGo(name, phase, dt) {
      const at = RELEASE[name], past = at !== undefined && phase >= at; bones.Blade.position.copy(hilt);
      if (!past) { held = true; me.sword = 1; if (at !== undefined) { bones.Blade.updateWorldMatrix(true, false); planted.copy(bones.Blade.matrixWorld); } else planted.elements[15] = 0; return; }
      if (held) { held = false; if (planted.elements[15] === 0) me.sword = 0; }
      if (me.sword <= 0) return; if (phase >= 1 || !(at > 0)) me.sword = Math.max(0, me.sword - dt / LEAVES);
      bones.HandR.updateWorldMatrix(true, false); hand.copy(bones.HandR.matrixWorld).invert().multiply(planted).decompose(bones.Blade.position, bones.Blade.quaternion, size);
    }
    planted.elements[15] = 0;
    const lift = (x) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, 0)), up = lift(-0.3), upKneeling = lift(-0.8); // fixed: radians the face is lifted from where the helmet hangs; on his knees he looks up at her
    const raise = Object.entries(LOOK_UP).map(([b, [x, y]]) => [bones[b], new THREE.Euler(x, y, 0)]), arms = ["UpArmL", "UpArmR"].map((b) => [bones[b], new THREE.Quaternion()]), q = new THREE.Quaternion(), e = new THREE.Euler();
    /** His back and head rise; his arms keep the way they pointed, so the hands stay on the sword and the sword stays upright. */
    const lookUp = (k) => { group.updateWorldMatrix(true, true); for (const [b, was] of arms) b.getWorldQuaternion(was); for (const [b, by] of raise) b.quaternion.multiply(q.setFromEuler(e.set(by.x * k, by.y * k, 0))); group.updateWorldMatrix(false, true); for (const [b, was] of arms) b.quaternion.copy(b.parent.getWorldQuaternion(q).invert().multiply(was)); };
    const down = new THREE.Vector3(), turn = new THREE.Quaternion(), step = new THREE.Vector3();

    const drawn = [...meshes, ...own], hulls = drawn.filter((m) => m.name.endsWith("-ink")), count = (g) => (g.index ?? g.attributes.position).count / 3, carried = coals.reduce((a, m) => a + count(m.geometry), 0); let rank = 0;
    const costs = [0, 1, 2, 3].map((k) => carried + drawn.reduce((a, m) => a + (k > 1 && hulls.includes(m) ? 0 : count(bodies.find(([q]) => q === m)?.[k + 1] ?? m.geometry)), 0));
    const foe = {
      group, bones, get broken() { return broken; },
      pose(name, phase, dt = 0) {
        const c = play[name]; if (!c) return;
        if (name !== clip) { if (clip && dt > 0) { all.forEach((b, i) => { was[i].q.copy(b.quaternion); was[i].p.copy(b.position); }); snap = SNAP; } clip = name; }
        const t = Math.min(Math.max(phase, 0), 1) * c.length;
        for (const { bone, turn: isTurn, at } of c.list) { const v = at.evaluate(t); if (isTurn) bone.quaternion.fromArray(v).normalize(); else bone.position.fromArray(v); }
        if (captain && !helmet) bones.Head.quaternion.multiply(name === "Kneel" || name === "Spared" ? upKneeling : up); // he lets himself be seen
        if (captain && !helmet && name === "Kneel") lookUp(Math.min(1, Math.max(0, phase)));
        snap = Math.max(0, snap - dt);
        if (snap > 0) { const k = snap / SNAP; for (let i = 0; i < all.length; i++) if (!all[i].name.startsWith("Break")) { all[i].quaternion.slerp(was[i].q, k); all[i].position.lerp(was[i].p, k); } }
        letGo(name, phase, dt);
        const from = RELEASE[name]; me.warm = captain || from === undefined ? 0 : from === 0 ? 1 : Math.min(1, Math.max(0, (phase - from - 0.12) / (0.88 - from)));
        for (const m of coals) { m.visible = me.warm > 0; m.scale.setScalar(Math.max(0.001, me.warm)); } // fixed: too small to see, never zero
        me.glim.copy(WARM).multiplyScalar(GLIM * me.warm); if (me.warm > 0) { coals[0].updateWorldMatrix(true, false); const e = coals[0].matrixWorld.elements; me.lamp.set(e[12], e[13], e[14], REACH * me.warm); }
        if (me.flash > 0) { me.flash = Math.max(0, me.flash - dt / me.lasts); me.glow.copy(me.tone).multiplyScalar(me.flash * me.force); }
        for (const f of flying) { // torn plates fall and shrink into the water
          f.t += dt; const parent = f.bone.parent; parent.updateWorldMatrix(true, false); parent.getWorldQuaternion(turn).invert(); f.v.y -= 9.8 * dt;
          step.copy(f.v).multiplyScalar(dt).applyQuaternion(turn); f.off.add(step); f.bone.position.copy(home[f.bone.name]).add(f.off); f.bone.quaternion.setFromAxisAngle(f.axis, f.t * 9); f.bone.scale.setScalar(Math.max(0.001, 1 - Math.max(0, f.t - 0.35) / 0.3));
        }
      },
      flash(kind = "hit") {
        const f = FLASHES[kind] ?? FLASHES.hit; me.tone = hex3(f[0]); me.lasts = f[1]; me.force = f[2]; me.flash = 1; me.glow.copy(me.tone).multiplyScalar(me.force);
        if (kind !== "break" || broken >= PLATES.length) return;
        group.getWorldQuaternion(turn);
        PLATES[broken++].forEach((n, i) => { const bone = bones[n]; if (bone) flying.push({ bone, t: 0, off: new THREE.Vector3(), v: down.set(0.9 - i * 0.7, 2.2 + i * 0.5, 0.9 + i * 0.6).applyQuaternion(turn).clone(), axis: new THREE.Vector3(1, i, 0.4).normalize() }); });
      },
      mend() { broken = 0; flying.length = 0; for (const n of PLATES.flat()) { bones[n]?.scale.setScalar(1); bones[n]?.position.copy(home[n]); } },
      cost: (k) => costs[k],
      rank(k) { if (k === rank) return; rank = k; for (const [m, ...four] of bodies) m.geometry = four[k]; for (const m of hulls) m.visible = k < 2; },
      fade(k) { me.fade = k; group.visible = k > 0.001; },
      eyes(k) { k = Math.max(k * (1 - me.warm), me.warm); me.eyes = k; me.eye.copy(eyeGlow).lerp(WARM, me.warm).multiplyScalar(k); if (me.eyeMesh) me.eyeMesh.visible = k > 0.01; },
      dispose() { group.removeFromParent(); skeleton.dispose(); },
    };
    foe.eyes(1); foe.pose("Idle", 0, 0); return foe;
  }
  return { spawn, clips: Object.fromEntries(Object.entries(tracks).map(([k, c]) => [k, c.length])), materials, dispose() { for (const [g, m] of gift) { g.dispose(); m.dispose(); } for (const g of [...light.values(), ...few.values()]) g.dispose(); master.traverse((n) => { n.geometry?.dispose(); n.material?.dispose(); }); } };
}
