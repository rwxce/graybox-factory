// The Drowned: one body, one of three coral sets, a sword. Loads once, then spawn() gives as many as you want.
//
//   const drowned = await createDrowned(), foe = drowned.spawn({ armour: 0 });  scene.add(foe.group)
//   foe.pose("LightWind", 0.4, dt)      the sim says which clip and how far (0-1); a new clip snaps in 0.08 s (pose(..., 0) cuts)
//   foe.flash("hit" | "guard" | "break")   "break" also throws off plates: first the left shoulder, then chest and crown
//   foe.fade(0-1)  1 is whole, 0 is mist   foe.eyes(0-1)   foe.mend()  all plates back   foe.dispose()
//
// All of them share geometry and materials; what differs (fade, flash, eyes) is written just before each one is drawn.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { dress, hex3 } from "./ink.js";
import file from "../assets/models/drowned.glb?url";

export const LOOKS = {
  cloth: { rim: 0.35, quiet: 0.25, edge: 0.1, contour: 0.0018 },
  helm: { rim: 0.9, wet: 0.35, edge: 0.14, contour: 0.0018 },
  coral: { rim: 0.8, quiet: 0.45, edge: 0.14, contour: 0.0012 },
  sword: { rim: 0.8, quiet: 0.6, wet: 0.5, edge: 0.05, contour: 0.0008 },
  eyes: { color: "#8fa8a4", glow: "#7f9f9b", contour: 0 },
};
export const CLIPS = ["Idle", "Walk", "Search", "LightWind", "LightBlow", "HeavyWind", "HeavyBlow", "Open", "Kneel", "End", "Spared"];
const SNAP = 0.08; // fixed: seconds between two poses, a frame or two of film
const SETS = ["ArmourA", "ArmourB", "ArmourC"];
const PLATES = [["Break1a", "Break1b"], ["Break2a", "Break2b"]]; // what each opening tears off
const FLASHES = { hit: ["#ffffff", 0.1, 0.5], guard: ["#cfe6df", 0.12, 0.35], break: ["#e9f4ee", 0.2, 0.7] }; // colour, seconds, strength

// Going into the mist: whole patches leave, the feet first, with a pale edge. If ink.js changes these lines, its own fade stays.
const GONE = "float gone = 0.62 * smoothstep(0.28, 0.72, texture(uPaint, vWorld.xy * 0.55 + vWorld.zy * 0.31).r) + 0.38 * (1.0 - clamp(vWorld.y * 0.5, 0.0, 1.0)); if (uFade < 1.0 && gone >= uFade) discard;";
function dissolve(m) {
  if (m.fragmentShader.includes("float gone")) return;
  m.fragmentShader = m.fragmentShader.replace("if (uFade < 1.0 && hash(floor(gl_FragCoord.xy * 0.5)) > uFade) discard;", GONE).replace("#ifdef HULL\n", `#ifdef HULL\n  { ${GONE} }\n`).replace("  c += uGlow * tex.rgb;", "  c += uGlow * tex.rgb; if (uFade < 1.0) c = mix(c, uMistLow, max(1.0 - uFade, smoothstep(uFade - 0.09, uFade - 0.05, gone)));");
}

/** quality 1 (phones) leaves out the hull lines of the cloth; the lines of the frame stay. */
export async function createDrowned({ quality = 2 } = {}) {
  const gltf = await new GLTFLoader().loadAsync(file), master = gltf.scene, materials = dress(master, { looks: quality > 1 ? LOOKS : { ...LOOKS, cloth: { ...LOOKS.cloth, contour: 0 } } });
  master.traverse((n) => { if (n.isMesh) dissolve(n.material); });
  const tracks = Object.fromEntries(gltf.animations.map((c) => [c.name, { length: c.duration, tracks: c.tracks.filter((t) => !t.name.endsWith(".scale")).map((t) => { const dot = t.name.lastIndexOf("."); return { bone: t.name.slice(0, dot), path: t.name.slice(dot + 1), track: t }; }) }]));
  const noGlow = new THREE.Vector3();

  function spawn({ armour = 0 } = {}) {
    const group = new THREE.Group(), body = clone(master), bones = {}, meshes = [], me = { fade: 1, eyes: 1, glow: new THREE.Vector3(), eye: new THREE.Vector3() };
    group.name = "Drowned"; group.add(body);
    const drop = []; body.traverse((n) => { if (n.isBone) bones[n.name] = n; if (n.isMesh) { const set = SETS.find((s) => n.name.startsWith(s) || n.parent.name === s); if (set && set !== SETS[armour]) drop.push(n); else meshes.push(n); } });
    for (const n of drop) n.removeFromParent();
    const skeleton = meshes[0].skeleton, eyeGlow = hex3(LOOKS.eyes.glow);
    for (const m of meshes) {
      if (m.skeleton !== skeleton) m.bind(skeleton, m.bindMatrix);
      const u = m.material.uniforms, isEye = m.material.name === "eyes";
      m.onBeforeRender = () => { u.uFade.value = me.fade; if (isEye) { u.uGlow.value = me.eye; u.uGlowing.value = me.eyes; } else u.uGlow.value = me.flash > 0 ? me.glow : noGlow; m.material.uniformsNeedUpdate = true; };
      if (isEye) me.eyeMesh = m;
    }
    // Clips are read straight into the bones: nothing is made while playing.
    const play = {}; for (const [name, c] of Object.entries(tracks)) play[name] = { length: c.length, list: c.tracks.filter((t) => bones[t.bone]).map((t) => ({ bone: bones[t.bone], turn: t.path === "quaternion", at: t.track.createInterpolant(new Float32Array(t.path === "quaternion" ? 4 : 3)) })) };
    const all = Object.values(bones), was = all.map((b) => ({ q: b.quaternion.clone(), p: b.position.clone() })), home = Object.fromEntries(PLATES.flat().map((n) => [n, bones[n]?.position.clone()]));
    const flying = []; let clip = null, snap = 0, broken = 0;
    const down = new THREE.Vector3(), turn = new THREE.Quaternion(), step = new THREE.Vector3();

    const foe = {
      group, bones, get broken() { return broken; },
      pose(name, phase, dt = 0) {
        const c = play[name]; if (!c) return;
        if (name !== clip) { if (clip && dt > 0) { all.forEach((b, i) => { was[i].q.copy(b.quaternion); was[i].p.copy(b.position); }); snap = SNAP; } clip = name; }
        const t = Math.min(Math.max(phase, 0), 1) * c.length;
        for (const { bone, turn: isTurn, at } of c.list) { const v = at.evaluate(t); if (isTurn) bone.quaternion.fromArray(v).normalize(); else bone.position.fromArray(v); }
        snap = Math.max(0, snap - dt);
        if (snap > 0) { const k = snap / SNAP; for (let i = 0; i < all.length; i++) if (!all[i].name.startsWith("Break")) { all[i].quaternion.slerp(was[i].q, k); all[i].position.lerp(was[i].p, k); } }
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
      fade(k) { me.fade = k; group.visible = k > 0.001; },
      eyes(k) { me.eyes = k; me.eye.copy(eyeGlow).multiplyScalar(k); if (me.eyeMesh) me.eyeMesh.visible = k > 0.01; },
      dispose() { group.removeFromParent(); skeleton.dispose(); },
    };
    foe.eyes(1); foe.pose("Idle", 0, 0); return foe;
  }
  return { spawn, clips: Object.fromEntries(Object.entries(tracks).map(([k, c]) => [k, c.length])), materials, dispose() { master.traverse((n) => { n.geometry?.dispose(); n.material?.dispose(); }); } };
}
