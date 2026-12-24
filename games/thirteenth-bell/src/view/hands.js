// What the player always sees: the lantern in the left hand, the blade in the right one, and the open hand that takes an ember.
// Models: models/hands.build.py, drawn in the space of the style picture's camera, so at rest the arms are where the picture has them.
//
//   const hands = await createHands(); camera.add(hands.group); scene.add(camera); each frame: hands.update(dt, s)
//   s.touch: true where the touch buttons are shown: the right arm works clear of them (THUMBS).
//   hands.light: world position of the embers, for air.uEmber.
//
// Moves are held poses with very fast changes between them. The numbers of the poses are drawings, not settings.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import url from "../assets/models/hands.glb?url";
import lite from "../assets/models/hands-lite.glb?url";
import { air, dress, hex3, ink, mulberry } from "./ink.js";

/** Ink options by material name. */
export const LOOKS = {
  skin: { edge: 0.24, rim: 0.18 },
  sleeve: { edge: 0.12, rim: 0.07, side: THREE.DoubleSide },
  sash: { edge: 0.05, rim: 0.08, side: THREE.DoubleSide },
  iron: { edge: 0.2, rim: 0.35 },
  steel: { edge: 0.1, rim: 0.4, wet: 0.5 },
  leather: { edge: 0.1 },
  coral: { edge: 0.1, contour: 0.0009 },
  glass: { contour: 0, glow: "#000000", bloom: 0.2 },
  ember: { contour: 0, glow: "#000000", bloom: 1 },
  line: { contour: 0, side: THREE.DoubleSide },
};
const CONTOUR = 0.0011; // fixed: the weight of the line in the style picture
const PICTURE = { x: 0.767, y: 0.4317, z: 0.48 }; // half sizes of the style picture at one metre, and how far the hands are

// Poses: [x, y, z, turn x, turn y, turn z] away from rest, metres and radians.
const REST = [0, 0, 0, 0, 0, 0];
const POSES = {
  rest: REST, open: REST,
  guard: [-0.135, 0.1, 0.065, 0.1, -0.1, 1.1],
  guardLeft: [-0.05, -0.035, 0.03, 0, 0.1, 0.12],
  parry: [-0.1, 0.085, 0.12, -0.05, -0.2, 1.24],
  lowered: [-0.09, 0.035, -0.02, 0.1, 0.1, 1.95], // the blade let down: a Drowned is spared
  away: [0.12, -0.3, 0.1, -0.5, 0, -0.3],
  openAway: [0.1, -0.24, 0.1, -0.5, 0, -0.2],
  ready: [-0.07, -0.085, 0.03, 0.1, 0.1, 0.16], // somebody is close: the lantern goes down, out of the way of the eyes
  cover: [0.02, -0.045, 0.02, 0.05, 0.1, -0.05],
  wind: { 1: [0.01, 0.17, 0.03, -0.2, -0.3, -0.5], "-1": [-0.2, 0.01, 0.03, 0.1, 0.4, 1.6] },
  end: { 1: [-0.17, -0.01, 0.04, 0.2, 0.35, 1.75], "-1": [0.02, 0.14, 0.02, -0.2, -0.3, -0.4] },
};
// With touch buttons on the screen the right arm has poses of its own, clear of them. Where the fist is, in css pixels from the
// right and bottom edges; its distance; its turn; and which way the forearm leaves (right, up, back).
const THUMBS = {
  wide: {
    rest: [262, 62, 0.52, 0.05, 0, -0.2, 0.75, -0.42, 0.5], guard: [196, 246, 0.5, 0.1, -0.1, 1.0, 0.9, 0.02, 0.4], parry: [206, 238, 0.45, -0.05, -0.2, 1.14, 0.9, 0.02, 0.4], lowered: [262, 130, 0.52, 0.1, 0.1, 1.95, 0.6, -0.8, 0.35],
    wind: { 1: [176, 262, 0.5, -0.1, -0.2, -0.3, 0.9, 0.0, 0.4], "-1": [330, 74, 0.5, 0.1, 0.35, 1.6, 0.7, -0.66, 0.35] }, end: { 1: [350, 60, 0.5, 0.2, 0.35, 1.75, 0.7, -0.66, 0.35], "-1": [184, 256, 0.5, -0.1, -0.2, -0.2, 0.9, 0.0, 0.4] }, open: [330, 110, 0.5],
  },
  tall: {
    rest: [96, 250, 0.52, 0.05, 0, -0.1, 0.45, -0.75, 0.5], guard: [92, 330, 0.5, 0.1, -0.1, 1.0, 0.75, -0.35, 0.5], parry: [100, 322, 0.45, -0.05, -0.2, 1.14, 0.75, -0.35, 0.5], lowered: [110, 290, 0.52, 0.1, 0.1, 1.95, 0.7, -0.5, 0.5],
    wind: { 1: [62, 400, 0.5, -0.1, -0.2, -0.3, 0.6, -0.6, 0.5], "-1": [140, 318, 0.5, 0.1, 0.35, 1.6, 0.7, -0.6, 0.4] }, end: { 1: [146, 310, 0.5, 0.2, 0.35, 1.75, 0.7, -0.6, 0.4], "-1": [66, 390, 0.5, -0.1, -0.2, -0.2, 0.6, -0.6, 0.5] }, open: [110, 290, 0.5],
  },
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const toward = (out, to, k) => { for (let i = 0; i < 6; i++) out[i] += (to[i] - out[i]) * k; return out; };

/** Flames as an animator draws them: a few whole shapes, changed on the beat. */
function flames() {
  const shapes = [
    [[-0.42, 0], [-0.55, 0.25], [-0.3, 0.6], [-0.34, 0.95], [-0.05, 0.72], [0.12, 1.35], [0.3, 0.75], [0.5, 0.85], [0.52, 0.3], [0.38, 0]],
    [[-0.4, 0], [-0.52, 0.35], [-0.46, 0.7], [-0.2, 0.55], [-0.12, 1.2], [0.14, 0.8], [0.26, 1.05], [0.42, 0.55], [0.55, 0.25], [0.4, 0]],
    [[-0.4, 0], [-0.58, 0.2], [-0.4, 0.5], [-0.22, 1.05], [0.02, 0.66], [0.2, 0.95], [0.24, 0.6], [0.56, 0.62], [0.5, 0.22], [0.36, 0]],
    [[-0.38, 0], [-0.5, 0.3], [-0.26, 0.5], [-0.3, 0.8], [0.02, 1.5], [0.1, 0.85], [0.36, 0.7], [0.4, 0.95], [0.54, 0.3], [0.4, 0]],
  ];
  return shapes.map((points) => {
    const position = [], color = [];
    for (const [scale, z, hex] of [[1, 0, "#e8501c"], [0.72, 0.03, "#ff9a30"], [0.42, 0.06, "#fff0b0"]]) {
      const c = hex3(hex), p = points.map(([x, y]) => new THREE.Vector2(x * scale, y * scale));
      for (const tri of THREE.ShapeUtils.triangulateShape(p, [])) for (const i of tri) { position.push(p[i].x, p[i].y, z); color.push(c.x, c.y, c.z); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
    return g;
  });
}

/** The trail of a cut: one flat crescent, pale in front and dark behind, with loose strokes at its tail. */
function crescent() {
  const position = [], color = [], pale = hex3("#dfe9df"), mid = hex3("#7fa8a3"), dark = hex3("#0b1622"), n = 26; // fixed: enough points for a round edge
  const at = (t, k) => { const a = 2.75 - t * 2.35, r = 0.245 + k * 0.045 * Math.sin(Math.PI * Math.pow(t, 0.6)); return [Math.cos(a) * r * 1.35, Math.sin(a) * r * 0.6 - 0.09, -0.05 * Math.sin(Math.PI * t)]; };
  for (const [k0, k1, c, from, to] of [[-1, -0.4, dark, 0.1, 1], [-0.4, 0.2, mid, 0.05, 1], [0.2, 1, pale, 0, 0.86], [-1.5, -1.25, mid, 0.2, 0.75], [1.2, 1.36, pale, 0.12, 0.6], [-2, -1.9, pale, 0.35, 0.8]]) for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, u = from + (to - from) * a, w = from + (to - from) * b, m = (k0 + k1) / 2, thin = (t) => Math.min(1, Math.sin(Math.PI * t) * 2.2), q = [at(u, m + (k0 - m) * thin(a)), at(w, m + (k0 - m) * thin(b)), at(w, m + (k1 - m) * thin(b)), at(u, m + (k1 - m) * thin(a))];
    for (const j of [0, 1, 2, 0, 2, 3]) { position.push(...q[j]); color.push(c.x, c.y, c.z); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  return g;
}

/** quality 1: the light model, for phones. */
export async function createHands({ quality = 2 } = {}) {
  const gltf = await new GLTFLoader().loadAsync(quality > 1 ? url : lite), root = gltf.scene, find = (name) => root.getObjectByName(name), group = new THREE.Group();
  group.name = "hands";
  dress(root, { looks: quality > 1 ? LOOKS : { ...LOOKS, leather: { ...LOOKS.leather, contour: 0 }, coral: { ...LOOKS.coral, contour: 0 } }, contour: CONTOUR, all: { near: true } });

  // The hands keep a light of their own: the moon's follows the eye, so they are always lit as drawn, and the ember's is small enough to draw its edge.
  const lit = { moon: { value: new THREE.Vector3() }, light: { value: new THREE.Vector3(1, 1, 1) }, shade: { value: new THREE.Vector3() }, ember: { value: new THREE.Vector4() }, iron: { value: new THREE.Vector4() }, glass: { value: new THREE.Vector3() }, glow: { value: new THREE.Vector3(1, 1, 1) }, one: { value: new THREE.Vector3(1, 1, 1) }, none: { value: new THREE.Vector4() }, blush: { value: hex3("#ffc894") } };
  const light = (m, kind) => { const u = m.uniforms; u.uMoonDir = lit.moon; u.uLight = lit.light; u.uShade = lit.shade; u.uEmber = kind === "iron" ? lit.iron : lit.ember; if (kind === "skin" || kind === "sash" || kind === "sleeve" || kind === "line") u.uEmberColor = lit.blush; if (kind === "glass" || kind === "ember" || kind === "flat") { u.uLight = u.uShade = kind === "flat" ? lit.one : kind === "glass" ? lit.glass : lit.glow; u.uEmber = lit.none; u.uLamps = { value: air.uLamps.value.map(() => new THREE.Vector4()) }; } };
  root.traverse((n) => { if (n.isMesh) { n.frustumCulled = false; n.renderOrder = -1; if (n.material.name) light(n.material, n.material.name); } });

  const left = new THREE.Group(), right = new THREE.Group(); group.add(left, right);
  const armL = find("ArmL"), armR = find("ArmR"), open = find("ArmROpen"), lantern = find("Lantern"), tail = find("Tail"), cover = find("Cover"), corals = [find("CoralL"), find("CoralR")], embers = [1, 2, 3, 4, 5].map((i) => find(`Ember${i}`));
  const homes = new Map([armL, armR, open].map((a) => [a, a.position.clone()]));
  left.add(armL); right.add(armR, open); lantern.position.sub(armL.position); armL.add(lantern);

  const flat = ink({ vertexColors: true, near: true, side: THREE.DoubleSide, glow: "#000000", bloom: 0.9 }); light(flat, "ember");
  const shapes = flames(), fires = embers.map((e, i) => { const m = new THREE.Mesh(shapes[0], flat); m.scale.setScalar(i ? 0.0105 : 0.0125); m.position.set(0, 0.003, 0.004); m.frustumCulled = false; e.add(m); return m; });
  const SPARKS = 9; // fixed: a few, as in the picture
  const spark = ink({ color: "#ff9a3a", near: true, side: THREE.DoubleSide, glow: "#000000", bloom: 1 }); light(spark, "ember");
  const sparks = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0017, 4).scale(0.8, 1.35, 1), spark, SPARKS); sparks.frustumCulled = false; lantern.add(sparks);
  const pale = ink({ vertexColors: true, near: true, side: THREE.DoubleSide }); light(pale, "flat");
  const smear = new THREE.Mesh(crescent(), pale); smear.frustumCulled = false; smear.visible = false; group.add(smear);
  const starShape = new THREE.Shape(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 0.16 : i % 4 ? 0.55 : 1, a = (i / 16) * Math.PI * 2 + 0.2; starShape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); }
  const white = ink({ color: "#fff4d8", near: true, side: THREE.DoubleSide, glow: "#000000", bloom: 0.8 }); light(white, "flat");
  const star = new THREE.Mesh(new THREE.ShapeGeometry(starShape), white); star.frustumCulled = false; star.visible = false; right.add(star);
  // Where the arms come from, below the edges of the picture: the sleeves point there, whatever the hand does.
  const arms = [[armL, armL.getObjectByName("SleeveL"), new THREE.Vector3(-0.22, -0.14, -0.235)], [armR, armR.getObjectByName("SleeveR"), new THREE.Vector3(0.22, -0.136, -0.225)]].map(([arm, sleeve, shoulder]) => ({ arm, sleeve, shoulder, rest: shoulder.clone().sub(homes.get(arm)).normalize() }));
  const heart = new THREE.Vector3(0.194, -0.069, -0.58).sub(homes.get(armR)); // the middle of the steel, from the wrist

  const L = [...REST], R = [...POSES.away], O = [...POSES.openAway], want = [...REST];
  const swing = { x: 0, z: 0, vx: 0, vz: 0 }, tug = { x: 0, vx: 0, bend: 0.45 }, cloth = { v: 0 }, was = { yaw: 0, pitch: 0, set: false, lx: 0, ly: 0 }, turn = { yaw: 0, pitch: 0 };
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), m4 = new THREE.Matrix4(), hang = new THREE.Quaternion(), world = new THREE.Vector3(), cool = hex3("#31505f"), day = hex3("#a9c4bd");
  const luma = (c) => c.x * 0.3 + c.y * 0.59 + c.z * 0.11, base = luma(day), rnd = mulberry(5), grow = { v: 0 };
  const seeds = Array.from({ length: SPARKS }, () => [rnd(), rnd(), rnd(), rnd()]);

  const put = (arm, pose, extra) => { const h = homes.get(arm); arm.position.set(h.x + pose[0] + extra[0], h.y + pose[1] + extra[1], h.z + pose[2] + extra[2]); arm.quaternion.setFromEuler(e.set(pose[3] + extra[3], pose[4] + extra[4], pose[5] + extra[5])); };
  const add = [0, 0, 0, 0, 0, 0];

  // The same poses as offsets from the drawing at rest, worked out again whenever the screen changes.
  const FIST = new THREE.Vector3(0.226, -0.133, -0.485).sub(homes.get(armR)), PALM = new THREE.Vector3(-0.0157, 0.0185, -0.049), aim = new THREE.Vector3(0.75, -0.42, 0.5), aimed = new THREE.Vector3();
  let set = POSES, thumbs = "";
  function thumbPoses(tx, ty) {
    const height = globalThis.innerHeight || 390, key = `${tx.toFixed(3)} ${ty.toFixed(3)} ${height}`; if (key === thumbs) return; thumbs = key;
    const table = ty > tx ? THUMBS.tall : THUMBS.wide, px = (2 * ty) / height;
    const place = (arm, hold, [x, y, d, a = 0, b = 0, c = 0, ...elbow]) => { v.set((tx - x * px) * d, (y * px - ty) * d, -d).sub(right.position).divideScalar(right.scale.x).sub(homes.get(arm)).sub(aimed.copy(hold).applyEuler(e.set(a, b, c))); return [v.x, v.y, v.z, a, b, c, ...elbow]; };
    const fist = (row) => place(armR, FIST, row), both = (pair) => ({ 1: fist(pair[1]), "-1": fist(pair["-1"]) });
    set = { ...POSES, rest: fist(table.rest), guard: fist(table.guard), parry: fist(table.parry), lowered: fist(table.lowered), wind: both(table.wind), end: both(table.end), open: place(open, PALM, table.open) };
  }

  let tall = 0; // 1 on a phone held upright: the right hand works higher and does not cross the lantern
  function frame(s) { // keeps each arm in its corner, whatever the shape of the screen
    const cam = group.parent?.isCamera ? group.parent.projectionMatrix.elements : null, ty = cam ? 1 / cam[5] : PICTURE.y, tx = cam ? 1 / cam[0] : ty * (s.aspect ?? 16 / 9), size = clamp(tx / 0.62, 0.62, 1), z = PICTURE.z; tall = 1 - step(0.36, 0.66, tx);
    const touch = !!s.touch; if (!touch && thumbs) { set = POSES; thumbs = ""; }
    for (const [side, g] of [[-1, left], [1, right]]) { const ax = side * PICTURE.x * z, ay = -PICTURE.y * z, k = touch && side > 0 ? 0.74 : size; g.scale.setScalar(k); g.position.set(side * tx * z - ax * k, -ty * z - ay * k + tall * 0.05, -z + z * k); }
    if (touch) thumbPoses(tx, ty);
  }

  function update(dt, s) {
    dt = Math.min(dt, 0.05); const time = s.time ?? air.uTime.value, n = clamp(Math.round(s.embers ?? 0), 0, 5), drown = s.drown ?? 0, reach = s.reach ?? 0, guard = s.guard ?? 0;
    frame(s);
    // How the head turned since the last frame.
    group.updateWorldMatrix(true, false); const w = group.matrixWorld.elements, yaw = Math.atan2(w[8], w[10]), pitch = Math.asin(clamp(-w[9], -1, 1));
    if (!was.set) Object.assign(was, { yaw, pitch, set: true });
    let dy = yaw - was.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const dp = pitch - was.pitch; was.yaw = yaw; was.pitch = pitch;
    const rate = dt > 0 ? 1 / dt : 0, soft = 1 - Math.exp(-dt * 14); turn.yaw += (clamp(dy * rate, -6, 6) - turn.yaw) * soft; turn.pitch += (clamp(dp * rate, -4, 4) - turn.pitch) * soft;

    // Sways everybody shares.
    const walk = s.walk?.amount ?? 0, ph = s.walk?.phase ?? 0, tired = 1 - (s.breath ?? 1), breathe = Math.sin(time * (1.3 + tired * 3.2)) * (0.0018 + 0.006 * tired), hurt = s.wounded ?? 0, dodge = s.dodge ?? 0;
    const bx = Math.sin(ph) * 0.007 * walk, by = -Math.abs(Math.cos(ph)) * 0.010 * walk + breathe, float = drown * Math.sin(time * 0.9) * 0.02;
    const lagX = clamp(turn.yaw * 0.006, -0.03, 0.03), lagY = clamp(-turn.pitch * 0.006, -0.02, 0.02);

    // Left: the lantern.
    const covered = s.covered ? 1 : 0;
    for (let i = 0; i < 6; i++) want[i] = POSES.guardLeft[i] * guard * (1 - (s.ready ?? 0)) + POSES.ready[i] * (s.ready ?? 0) + POSES.cover[i] * covered;
    toward(L, want, 1 - Math.exp(-dt * 20));
    add[0] = bx + lagX - dodge * 0.035 - hurt * 0.03; add[1] = by + lagY - n * 0.0022 - hurt * 0.045 + drown * 0.05 + float - Math.abs(dodge) * 0.02; add[2] = hurt * 0.03 + drown * -0.03; add[3] = float * 2; add[4] = -dodge * 0.12; add[5] = -dodge * 0.14 + bx * 1.5 + hurt * 0.12;
    put(armL, L, add);

    // Right: the blade, or the open hand.
    const k = s.swing, home = set.rest; let speed = 24, cut = -1, elbow = guard > 0.5 ? set.guard : home;
    if (k != null) {
      const side = s.swingSide === -1 ? -1 : 1, a = set.wind[side], b = set.end[side];
      elbow = k < 0.2 ? a : k < 0.72 ? b : elbow;
      if (k < 0.2) { for (let i = 0; i < 6; i++) want[i] = a[i]; speed = 45; }
      else if (k < 0.44) { cut = (k - 0.2) / 0.24; const t = 1 - (1 - cut) ** 3; for (let i = 0; i < 6; i++) R[i] = want[i] = a[i] + (b[i] - a[i]) * t; R[2] -= Math.sin(Math.PI * t) * 0.1; }
      else if (k < 0.72) for (let i = 0; i < 6; i++) want[i] = b[i] * (s.touch ? 1 : 1 + 0.04 * (k - 0.44));
      else for (let i = 0; i < 6; i++) want[i] = home[i] + (set.guard[i] - home[i]) * guard;
    } else {
      const p = s.parry; for (let i = 0; i < 6; i++) want[i] = home[i] + (set.guard[i] - home[i]) * guard;
      if (p != null && p < 0.22) { for (let i = 0; i < 6; i++) want[i] = set.parry[i]; speed = 70; elbow = set.parry; }
    }
    const low = step(0, 0.6, s.lowered ?? 0); for (let i = 0; i < 6; i++) want[i] += (set.lowered[i] - want[i]) * low; if (low > 0.5) elbow = set.lowered;
    const gone = step(0, 0.35, reach); for (let i = 0; i < 6; i++) want[i] += (POSES.away[i] - want[i]) * gone;
    if (cut < 0) toward(R, want, 1 - Math.exp(-dt * speed));
    add[0] = -bx + lagX - dodge * 0.035 + hurt * 0.03; add[1] = by + lagY - hurt * 0.04 + drown * 0.04 - float - Math.abs(dodge) * 0.02; add[2] = hurt * 0.03 + drown * -0.02; add[3] = -float * 2; add[4] = -dodge * 0.12; add[5] = -dodge * 0.14 - bx * 1.5 - hurt * 0.15;
    if (!s.touch) add[0] -= Math.min(0, R[0]) * 0.75 * tall; if (!s.touch) add[1] += tall * (0.1 * clamp(-R[0] / 0.13));
    put(armR, R, add); armR.visible = gone < 0.97 || R[1] > -0.24;
    const out = step(0.15, 0.85, reach); for (let i = 0; i < 6; i++) want[i] = set.open[i] * out + POSES.openAway[i] * (1 - out);
    toward(O, want, 1 - Math.exp(-dt * 22)); const free = s.touch ? 0 : tall * out; add[0] = lagX * 0.5 + free * 0.11; add[1] = by + lagY + free * 0.1; add[2] = 0; put(open, O, add); open.visible = reach > 0.12 || O[1] > -0.22;

    // A cut leaves one flat shape for two or three frames; a perfect guard, a star.
    smear.visible = cut > 0.12 && cut < 0.85; if (smear.visible) { const d = cut < 0.35 ? [0.82, 1.25] : cut < 0.6 ? [1, 1] : [1.08, 0.45]; const fit = 1 - tall * 0.45; smear.position.set(0.02 * fit, -0.02 - tall * 0.07, -0.5); smear.scale.set((s.swingSide === -1 ? 1 : -1) * d[0] * fit, d[1] * fit, 1); smear.rotation.z = 0.42; }
    const p = s.parry; star.visible = p != null && p < 0.1; if (star.visible) { star.scale.setScalar(p < 0.035 ? 0.1 : p < 0.07 ? 0.065 : 0.035); star.rotation.z = p < 0.035 ? 0 : 0.5; star.position.copy(heart).applyQuaternion(armR.quaternion).add(armR.position); star.position.z += 0.03; }
    tug.bend += ((k == null ? 0.45 : 0.08) - tug.bend) * (1 - Math.exp(-dt * 30)); // a guard bends half at the elbow and half at the wrist; a blow keeps the arm down
    if (s.touch) aim.lerp(aimed.set(elbow[6], elbow[7], elbow[8]), 1 - Math.exp(-dt * (cut < 0 ? 40 : 90)));
    for (const { arm, sleeve, shoulder, rest } of arms) { const own = s.touch && arm === armR; if (own) v.copy(aim).normalize(); else v.copy(shoulder).sub(arm.position).normalize(); sleeve.quaternion.copy(q.copy(arm.quaternion).invert()).multiply(q2.setFromUnitVectors(rest, v)).slerp(q.identity(), own ? 0.05 : tug.bend); }

    // The lantern hangs: a pendulum pushed by steps, turns and the arm itself.
    const ax = dt > 0 ? (armL.position.x - was.lx) * rate : 0, ay = dt > 0 ? (armL.position.y - was.ly) * rate : 0; was.lx = armL.position.x; was.ly = armL.position.y;
    const heavy = 1 + n * 0.12, stiff = 62 / heavy, damp = 3.2;
    swing.vz += (-stiff * swing.z - damp * swing.vz - clamp(turn.yaw, -5, 5) * 5 - clamp(ax, -2, 2) * 14 + Math.sin(ph) * walk * 3.2) * dt; swing.z = clamp(swing.z + swing.vz * dt, -0.55, 0.55);
    swing.vx += (-stiff * swing.x - damp * swing.vx + clamp(turn.pitch, -4, 4) * 3 + clamp(ay, -2, 2) * 6 + Math.cos(ph * 2) * walk * 2) * dt; swing.x = clamp(swing.x + swing.vx * dt, -0.4, 0.4);
    lantern.quaternion.copy(q.copy(armL.quaternion).invert()).multiply(hang.setFromEuler(e.set(swing.x - clamp(pitch, -0.6, 0.6) * 0.45 - tall * 0.22, 0, swing.z + Math.sin(time * 1.1) * 0.012)));
    tug.vx += (-40 * tug.x - 4 * tug.vx - turn.yaw * 7 - clamp(ax, -2, 2) * 12 + Math.sin(ph + 0.6) * walk * 3) * dt; tug.x = clamp(tug.x + tug.vx * dt, -0.7, 0.7); tail.rotation.set(Math.sin(time * 1.4) * 0.03 + drown * 0.5, 0, tug.x - L[5] * 0.8 + Math.sin(time * 0.9) * 0.025 + drown * 0.6);

    // The cloth falls in three drawings.
    cloth.v = clamp(cloth.v + (covered ? 1 : -1) * dt * 7); cover.visible = cloth.v > 0.01; const c = cloth.v < 0.34 ? 0.35 : cloth.v < 0.7 ? 0.75 : cloth.v < 0.95 ? 1.08 : 1; cover.scale.set(cloth.v < 0.7 ? 1.12 : 1, c, cloth.v < 0.7 ? 1.12 : 1);

    // Fire: whole drawings on the beat, never noise.
    const beat = Math.floor(time * 9), dim = 1 - 0.85 * cloth.v, tick = [1, 0.9, 1.05, 0.95, 1.08, 0.88, 1][(beat * 5) % 7];
    for (let i = 0; i < 5; i++) { embers[i].visible = i < n; fires[i].geometry = shapes[(beat + i * 3 + ((beat * 7 + i) % 3)) % 4]; fires[i].scale.y = (i ? 0.0105 : 0.0125) * (0.95 + n * 0.09); fires[i].scale.x = ((beat + i) % 2 ? -1 : 1) * fires[i].scale.y; }
    sparks.visible = n > 0 && cloth.v < 0.5;
    if (sparks.visible) for (let i = 0; i < SPARKS; i++) { const [a, b, d, f] = seeds[i], t = (Math.floor((time * (0.35 + b * 0.3) + a) * 14) / 14) % 1, on = i < 3 + n && t < 0.9 ? 1 - t * 0.6 : 0; m4.makeScale(on, on, on); m4.setPosition(homeEmber.x + (d - 0.5) * 0.035 + Math.sin(t * 7 + f * 6) * 0.004, homeEmber.y + 0.012 + t * 0.075, homeEmber.z + (f - 0.5) * 0.03 + 0.008); sparks.setMatrixAt(i, m4); }
    if (sparks.visible) sparks.instanceMatrix.needsUpdate = true;

    grow.v += ((s.coral ?? 0) - grow.v) * Math.min(1, dt * 3); for (const x of corals) { x.visible = grow.v > 0.02; x.scale.setScalar(Math.max(0.01, grow.v)); }

    // Light.
    group.updateMatrixWorld(true); embers[0].getWorldPosition(world); out3.copy(world); const strong = n ? dim * tick : 0;
    lit.ember.value.set(world.x, world.y + 0.03, world.z, strong * (0.14 + 0.03 * n)); lit.iron.value.set(world.x, world.y + 0.012, world.z, strong * (0.1 + 0.012 * n));
    lit.glow.value.setScalar(0.9 + 0.12 * tick); const heat = n ? (0.5 + 0.17 * n) * tick : 0; lit.glass.value.set(0.13 + heat, 0.17 + heat * 0.88, 0.24 + heat * 0.72);
    v.set(-0.36, 0.82, 0.44).transformDirection(group.matrixWorld); lit.moon.value.copy(air.uMoonDir.value).multiplyScalar(0.3).addScaledVector(v, 0.8).normalize();
    const sky = luma(air.uLight.value) / base; lit.light.value.copy(air.uLight.value).multiplyScalar(0.22).add(v.set(0.8, 0.76, 0.74)).multiplyScalar(0.45 + 0.55 * sky); lit.shade.value.copy(air.uShade.value).multiplyScalar(0.55).add(v.set(0.42, 0.33, 0.33)).multiplyScalar(0.45 + 0.55 * sky);
  }
  const out3 = new THREE.Vector3(), homeEmber = embers[0].position.clone();
  update(0, {}); R.splice(0, 6, ...REST);
  return { group, update, light: out3 };
}
