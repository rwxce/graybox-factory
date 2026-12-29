// The city below. createCity({ quality }) -> { group, ready, update(dt, view), home(id, state), sea(night), pull(), lamps, water, ripple(x, z, strength), bodies }
// Four batches hold every house (stone, roof, paint, inside): four draws, and only what is in sight and open tonight.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import cityUrl from "../assets/models/city.glb?url";
import { BLOCKS, HOMES, MOUTHS, SPACES } from "../sim/map.js";
import { AIR, air, hex3, ink } from "./ink.js";
import { cobbles, slates, wall as paintedWall } from "./city/paint.js";
import { HANGS, TALES, WAY, heightAt, layout, plan, random } from "./city/plan.js";
import { LAY, VEIL } from "./sky.js";
import { createWater } from "./water.js";

const coatUrl = Object.values(import.meta.glob("../assets/art/plaster.webp", { eager: true, query: "?url", import: "default" }))[0];
const handPainted = Object.values(import.meta.glob("../assets/art/wall.webp", { eager: true, query: "?url", import: "default" }))[0];
const WALL_TILE = 3.2; // fixed: metres one copy of the painted wall covers
const NEAR = 24; // fixed: from here the lighter version of a front is enough
const LEAST = 45; // fixed: metres; from here the houses that have one get the version for the distance, "_least", without the small things, which would be a few pixels
const PLUG = 30; // fixed: metres; nearer than this the houses behind are always drawn: they are what is seen through the cracks and the back windows of the front ones
const SOON = 25; // fixed: metres; the same on a phone, whose picture has half the points, and for the homes, which are the heaviest and keep their bars and their candles
const FAR = { bowl: 40, growth: 46, sign: 60, home: 90, house: 105, block: 80, step: 90, back: 260, far: 260, lamp: 260, rope: 260, door: 90, quay: 70, bed: 32 }; // fixed: beyond this the mist has them
const SHELF = { y: 1.635, z: -4.53, gap: 0.42 }; // fixed: where the bowls of embers stand in every home, over the highest sea; models/city.build.py
const FADE = 0.5; // fixed: seconds a home takes to go dark, from the contract
const EYE = 1.6; // fixed: the eye of the player, from the contract
const PAINTS = [[0.60, 0.88, 0.92], [0.98, 0.84, 0.62], [0.70, 0.92, 0.66], [0.74, 0.78, 0.98], [0.86, 0.90, 0.84]]; // the doors of the living city, each house its own
const ALIGHT = new Set(["lamp", "rope", "door", "quay"]); // what burns by itself, whoever is at home
const SLICES = 12; // fixed: frames to look over the whole city once
const PULL = 4; // fixed: seconds the sea takes to leave a street

/** Rooms and panes. uv.x: 0 a surface, 1 a pane, 2 a flame, 3 the lamp of the way out, which the mist hardly touches. The batch colour says how lit it is (r) and which way the room is turned (g). */
function insides() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...air, uAlive: { value: 0 }, uCoat: { value: new THREE.Texture() } },
    vertexShader: `#include <common>
#include <batching_pars_vertex>
in vec3 tint; out vec3 vWorld, vNormalV, vNormalW, vHere, vOwn, vTint; out vec2 vKind; out float vDepth, vLine;
void main() { float id = getIndirectIndex(gl_DrawID); mat4 M = modelMatrix * getBatchingMatrix(id); vOwn = getBatchingColor(id).rgb; vHere = vec3(position.x * (vOwn.g > 0.5 ? 1.0 : -1.0), position.yz); vKind = uv; vTint = tint;
  vec4 w = M * vec4(position, 1.0); vWorld = w.xyz; vNormalW = normalize(mat3(M) * normal); vNormalV = mat3(viewMatrix) * vNormalW; vec4 mv = viewMatrix * w; vDepth = -mv.z; gl_Position = projectionMatrix * mv;
  // From the street a room is a painting: its depth is pressed flat, or the ink would swallow the candles.
  float house = -(viewMatrix * M * vec4(2.0, 1.5, -2.5, 1.0)).z; vLine = mix(vDepth, mix(house, vDepth, 0.12), smoothstep(3.0, 6.0, house)); }`,
    fragmentShader: `${AIR}
in vec3 vWorld, vNormalV, vNormalW, vHere, vOwn, vTint; in vec2 vKind; in float vDepth, vLine; uniform sampler2D uCoat;
void main() {
  float lit = vOwn.r; vec3 n = normalize(vNormalW), toEye = normalize(cameraPosition - vWorld); if (!gl_FrontFacing) n = -n;
  vec2 at = abs(n.x) > abs(n.z) ? vWorld.zy : vWorld.xy; float brush = texture(uPaint, at * 0.4).r, blot = texture(uPaint, at * 0.17).b; vec3 c; float glow = 0.0;
  if (vKind.x > 1.5) { if (lit < 0.06) discard; float beat = 0.88 + 0.12 * sin(uTime * 7.0 + vWorld.x * 9.0 + vWorld.y * 13.0); c = mix(vec3(0.075, 0.085, 0.09), vTint * vec3(1.05, 1.0, 0.95) * beat, lit); glow = lit * 0.9; }
  else if (vKind.x > 0.5) { // a pane: night and a slanted glint, or a warm room somebody has behind a curtain
    float slant = fract((at.x + at.y * 0.8) * 0.55 + dot(toEye.xz, vec2(0.7, -0.4))), w = fwidth(slant) + 0.01; vec3 cold = mix(vec3(0.045, 0.085, 0.115), vec3(0.115, 0.205, 0.235), smoothstep(0.62 - w, 0.62 + w, slant) * (1.0 - smoothstep(0.80 - w, 0.80 + w, slant)));
    float fold = step(0.5, texture(uPaint, vec2(at.x * 0.9, 0.2)).r); vec3 hot = mix(vec3(0.78, 0.40, 0.17), vec3(1.0, 0.74, 0.36), floor(vKind.y * 4.0) / 4.0 + 0.12) * mix(0.88, 1.0, fold); c = mix(cold, hot, lit); glow = lit * 0.35;
  } else {
    // Two lights that belong to the room: the candles on the table and the hearth. Four flat tones.
    vec3 m = vHere - vec3(3.0, 2.3, -1.1), h = vHere - vec3(0.0, 0.75, -4.1); float a = max(0.0, 1.0 - length(m) / 4.6), b = max(0.0, 1.0 - length(h) / 4.4);
    // The normal in the room's own frame is not carried: the brush and the distance shape the light enough, with the top planes lifted.
    float sum = a * a * 1.15 + b * b * 0.95 + (brush - 0.5) * 0.05 + n.y * 0.05, w = fwidth(sum) * 0.7 + 0.004;
    float tone = 0.17 + 0.23 * smoothstep(0.10 - w, 0.10 + w, sum) + 0.26 * smoothstep(0.27 - w, 0.27 + w, sum) + 0.24 * smoothstep(0.50 - w, 0.50 + w, sum) + 0.16 * smoothstep(0.82 - w, 0.82 + w, sum);
    vec3 skin = vTint; if (vKind.y < 0.9) skin *= mix(vec3(1.0), texture(uCoat, vec2(at.x / 3.3, vHere.y / 3.3 + 0.02)).rgb / vec3(0.62, 0.58, 0.51), 0.85);
    vec3 hot = skin * mix(vec3(0.62, 0.36, 0.30), vec3(1.12, 0.88, 0.60), tone) * (0.28 + tone * 0.86);
    vec3 cold = skin * mix(vec3(0.085, 0.15, 0.185), vec3(0.15, 0.24, 0.275), step(0.52, brush + n.y * 0.15 - vHere.z * -0.02)); c = mix(cold, hot, lit);
    // Her lantern. In a room whose fire is gone it lights only what is near it, and the plaster stays grey: a dark home must look dark with a full lantern too.
    float lantern = clamp(warm(vWorld, n, brush), 0.0, 1.0), near = 1.0 - smoothstep(0.7, 2.6, distance(vWorld, uEmber.xyz) + (brush - 0.5) * 0.9);
    c = mix(c, mix(fired(skin) * 0.62, vTint * mix(uEmberColor, vec3(1.0, 0.86, 0.66), 0.35), lit), lantern * mix(0.12 + 0.63 * near, 0.12, lit));
    if (vKind.y > 2.0) { float side = dot(normalize(vNormalV), vec3(-0.62, 0.55, 0.56)) + (brush - 0.5) * 0.2, k = fwidth(side) + 0.01; c *= mix(vec3(0.42, 0.38, 0.46), vec3(1.0), smoothstep(0.42 - k, 0.42 + k, side)); c *= 1.0 + smoothstep(0.93 - k, 0.93 + k, side) * 0.45; }
  }
  if (vKind.x > 2.5) { c = mix(vec3(1.0, 0.62, 0.20), vec3(1.0, 0.90, 0.58), smoothstep(0.35, 0.75, abs(normalize(vNormalV).z)) * lit); glow = 1.0; }
  put(vec4(mist(c, vWorld, vDepth * (vKind.x > 2.5 ? 0.25 : 1.0)), glow), vNormalV * vec3(0.55, 0.55, 1.0), vLine, 905.0);
  outInk.xy *= vKind.x > 1.5 ? 0.0 : 0.7;
}`,
  });
}

const srgb = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);
/** What Blender gave, as plain arrays with colours already as they are seen. */
function read(mesh, inside) {
  const g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color, count = p.count, M = mesh.matrixWorld, N = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3(), pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(pos, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize().toArray(nor, i * 3); uv[i * 2] = u.getX(i); uv[i * 2 + 1] = 1 - u.getY(i); col[i * 3] = srgb(c.getX(i)); col[i * 3 + 1] = srgb(c.getY(i)); col[i * 3 + 2] = srgb(c.getZ(i)); }
  return { pos, nor, uv, col, index: Uint32Array.from(g.index.array), inside };
}
function toGeometry(list) { // [{ data, at: [x, y, z] }]
  const count = list.reduce((a, l) => a + l.data.pos.length / 3, 0), size = list.reduce((a, l) => a + l.data.index.length, 0), out = { pos: new Float32Array(count * 3), nor: new Float32Array(count * 3), uv: new Float32Array(count * 2), col: new Uint8Array(count * 3) }, index = new Uint32Array(size); let v = 0, k = 0;
  for (const { data, at = [0, 0, 0] } of list) { out.nor.set(data.nor, v * 3); out.uv.set(data.uv, v * 2); for (let i = 0; i < data.pos.length; i++) out.pos[v * 3 + i] = data.pos[i] + at[i % 3]; for (let i = 0; i < data.col.length; i++) out.col[v * 3 + i] = Math.round(data.col[i] * 255); for (const i of data.index) index[k++] = i + v; v += data.pos.length / 3; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(out.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(out.nor, 3)); g.setAttribute("uv", new THREE.BufferAttribute(out.uv, 2)); g.setAttribute(list[0].data.inside ? "tint" : "color", new THREE.BufferAttribute(out.col, 3, true)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g;
}
/** The same room seen in a mirror: its window on the other side of the door. */
function mirrored(g) { const m = g.clone(), p = m.attributes.position, n = m.attributes.normal, i = m.index.array; for (let k = 0; k < p.count; k++) { p.setX(k, -p.getX(k)); n.setX(k, -n.getX(k)); } for (let k = 0; k < i.length; k += 3) { const a = i[k]; i[k] = i[k + 1]; i[k + 1] = a; } return m; }

/** The floors of the streets and the rooms, without the canals. */
function groundOf() {
  const pos = [], nor = [], index = [], lay = (x0, x1, z0, z1, h) => { if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return; const k = pos.length / 3; for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) { pos.push(x, h(x, z), z); nor.push(0, 1, 0); } index.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (const s of SPACES) {
    if (s.id === "steps") continue; const h = (x, z) => heightAt(s, x, z), holes = BLOCKS.filter((b) => b.kind === "canal" && b.x[0] >= s.x[0] && b.x[1] <= s.x[1]).sort((a, b) => a.x[0] - b.x[0]); let x = s.x[0];
    for (const b of holes) { lay(x, b.x[0], ...s.z, h); lay(...b.x, s.z[0], b.z[0], h); lay(...b.x, b.z[1], s.z[1], h); x = b.x[1]; } lay(x, s.x[1], ...s.z, h);
  }
  for (const o of HOMES) for (const r of [o.room, o.sill]) lay(...r.x, ...r.z, () => o.y);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); return g;
}

/** The points of a piece that must be hidden for it to be hidden: over its front, a little out from the wall. */
function marksOf(it) {
  if (it.kind === "back" || it.kind === "far" || it.kind === "step" || it.kind === "lamp" || it.kind === "rope" || it.kind === "bed" || it.piece === "curb") return null;
  const fx = Math.sin(it.turn), fz = Math.cos(it.turn), out = it.kind === "block" || it.kind === "quay" ? 0 : 0.7, at = (side, y) => [it.x + fx * out + fz * side, y, it.z + fz * out - fx * side];
  if (it.kind === "house") return [at(0, 9.5), at(-1.5, 9.5), at(1.5, 9.5), at(-1.3, 3), at(1.3, 3)];
  if (it.kind === "home" || it.kind === "door") { const s = it.flip ?? it.side ?? 1; return [at(0, 8.5), at(4 * s, 8.5), at(-2, 5), at(5.5 * s, 3), at(0, 1.5)]; } // a door is seen whenever its house is
  return [at(0, Math.max(0.5, it.y) + (it.kind === "block" || it.kind === "quay" ? 1.8 : 0))];
}

/** The highest points over the ground a house of the second row stands on. When none of them is seen, nothing of it is. */
function topsOf(it, { min, max }) {
  const out = [], c = Math.cos(it.turn), s = Math.sin(it.turn);
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 2; j++) { const x = (min.x + ((max.x - min.x) * i) / 4) * it.sx, z = (min.z + ((max.z - min.z) * j) / 2) * it.sz; out.push([it.x + x * c + z * s, it.y + max.y * it.sy, it.z - x * s + z * c]); }
  return out;
}

/** What the places borrow: the pieces, the materials, the water and the group of the streets. Filled when the city is ready. */
export const kit = {};
export { toGeometry, read };

export function createCity({ quality = 2 } = {}) {
  const group = new THREE.Group(); group.name = "city";
  const { items, solid, homes } = layout(), small = plan(solid), chart = new THREE.DataTexture(small.data, small.w, small.h); Object.assign(chart, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true });
  const water = createWater({ plan: { ...small, texture: chart }, cobbles: cobbles(quality > 1 ? 1024 : 512), quality }), ground = water.floor(groundOf()); group.add(water.surface, ground); ground.frustumCulled = water.surface.frustumCulled = false;
  const stone = ink({ color: "#dccdc6", map: handPainted ? null : paintedWall(), vertexColors: true, tile: WALL_TILE, plaster: 0.24, rich: [-25, -128, 25, -82], damp: 1, painted: 0.12, edge: 0.05, quiet: 0.3 });
  stone.uniforms.uHasMap.value = 1;
  const art = handPainted ? new THREE.TextureLoader().loadAsync(handPainted).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; stone.uniforms.uMap.value = t; }) : null;
  const coat = coatUrl ? new THREE.TextureLoader().loadAsync(coatUrl).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; stone.uniforms.uCoat.value = materials.inside.uniforms.uCoat.value = t; }) : null;
  const materials = { stone, roof: ink({ color: "#c9d6d8", map: slates(quality > 1 ? 1024 : 512), vertexColors: true, painted: 0.15, edge: 0.45, quiet: 0.4 }), paint: ink({ color: "#d2cac4", vertexColors: true, patch: 0.5, damp: 0.6, painted: 0.1, sway: 0.09, side: THREE.DoubleSide, edge: 0.05, quiet: 0.42 }), inside: insides() };

  // The mist round the lamp of the way out, warm, laid on in broken dabs that thin out to nothing.
  const glow = (size, near = 6, k = 1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...VEIL, uniforms: air, vertexShader: `out vec2 vAt; out float vNear; void main() { vAt = uv * 2.0 - 1.0; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); vNear = smoothstep(${near.toFixed(1)}, ${(near * 2 + 1).toFixed(1)}, -mv.z) * ${k.toFixed(2)}; mv.xy += position.xy; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${AIR}\nin vec2 vAt; in float vNear; ${LAY}\nvoid main() { float r = length(vAt) + (texture(uPaint, vAt * 0.22 + uTime * 0.006).b - 0.5) * 0.34, dab = texture(uPaint, vec2(atan(vAt.y, vAt.x) * 0.16, r * 0.35 - uTime * 0.012)).r, beat = 0.94 + 0.06 * sin(uTime * 2.3); lay(vec3(0.98, 0.62, 0.26), (0.85 * pow(max(0.0, 1.0 - r), 2.0) * (0.72 + 0.56 * dab) + 0.10 * smoothstep(0.30, 0.0, r)) * beat * vNear); }` }));
  m.frustumCulled = false; m.renderOrder = 3; m.name = "halo"; return m; };
  const halo = glow(6.4), high = glow(5, 3), over = glow(2.8, 2, 0.9); halo.position.set(WAY.x, WAY.y, WAY.z - 0.1); high.visible = over.visible = false; group.add(halo, high, over);

  // A wall of sea in every mouth that is still closed.
  const mouths = MOUTHS.map((m) => {
    const s = SPACES.find((q) => q.id === m.space), upright = m.x[0] === m.x[1], wide = upright ? m.z[1] - m.z[0] : m.x[1] - m.x[0], x = (m.x[0] + m.x[1]) / 2, z = (m.z[0] + m.z[1]) / 2, cx = (s.x[0] + s.x[1]) / 2, cz = (s.z[0] + s.z[1]) / 2;
    const mesh = water.mouth(wide + (wide > 9 ? 5 : 0.3)); mesh.position.set(x, 0, z); mesh.rotation.y = upright ? (cx < x ? Math.PI / 2 : -Math.PI / 2) : cz < z ? 0 : Math.PI; mesh.translateZ(-0.8); /* it stands back between the corners */ mesh.userData = { night: s.night, gone: 0 }; group.add(mesh); return mesh;
  });

  const way = { ...WAY, reach: 8.5, way: true }, end = { x: 0, y: 0, z: 0, reach: 8, way: true }, lamps = [way], every = [], quay = [], rooms = new Map(), color = new THREE.Color(), dummy = new THREE.Object3D(), batches = {}; let hers = null, placed = [], hung = null, night = 1, alive = false, clock = 9, pulling = 0, view = { x: 0, z: 0 };
  const relamp = () => { lamps.length = 0; lamps.push(way); if (hung) lamps.push(end); for (const r of rooms.values()) if (r.lit > 0.03 && r.night <= night) for (const l of r.lamps) { l.reach = l.far * r.lit; lamps.push(l); } for (const l of quay) if (l.night <= night) lamps.push(l); if (alive && hers) lamps.push(hers); if (alive) for (const l of every) if (l.night <= night) lamps.push(l); };

  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const ready = Promise.all([loader.loadAsync(cityUrl), art, coat]).then(([gltf]) => {
    const pieces = new Map(); gltf.scene.updateMatrixWorld(true);
    for (const node of gltf.scene.children) { const parts = {}; node.traverse((m) => { if (m.isMesh) (parts[m.material.name] ??= []).push({ data: read(m, m.material.name === "inside") }); }); pieces.set(node.name, parts); }
    Object.assign(kit, { pieces, materials, water, group, sight, glow }); // for places.js
    // Every tale has its own room: the parlour is dressed before it goes in the batch.
    const made = new Map(), geometry = (key, material, build) => { const k = `${key}|${material}`; if (!made.has(k)) made.set(k, build()); return made.get(k); };
    const jobs = { stone: [], roof: [], paint: [], inside: [] };
    for (const it of items) {
      const key = it.kind === "home" ? `${it.piece}:${TALES[it.tale] ?? "table"}:${it.flip}` : it.piece, parts = pieces.get(it.piece); if (!parts) throw new Error(`no piece called ${it.piece}`);
      const lighter = pieces.get(`${it.piece}_far`);
      for (const material in parts) {
        const dressed = (list) => { if (it.kind === "home" && material === "inside") list = [...list, ...pieces.get(`prop_${TALES[it.tale] ?? "table"}`).inside.map((p) => ({ ...p, at: [3.04 + (["cradle", "oar"].includes(TALES[it.tale]) ? 0.58 : 0), 0.9, -1.12] }))]; const one = toGeometry(list); return it.flip === -1 ? mirrored(one) : one; };
        const g = geometry(key, material, () => dressed(parts[material]));
        const less = lighter?.[material] ? geometry(`${it.piece}_far`, material, () => toGeometry(lighter[material])) : null; const plain = pieces.get(`${it.piece.replace(/_far$/, "")}_least`)?.[material], least = plain ? geometry(`${key}_least:${it.flip}`, material, () => dressed(plain)) : null; // from far too, its table and its candles are what is seen in its window
        jobs[material].push({ it, g, less, least });
      }
    }
    const tone = random(31), shades = new Map();
    for (const material in jobs) {
      const used = new Set(jobs[material].flatMap((j) => [j.g, j.less, j.least].filter(Boolean))); let v = 0, i = 0; for (const g of used) { v += g.attributes.position.count; i += g.index.count; }
      const bowl = material === "inside" ? toGeometry(pieces.get("bowl").inside) : null, most = bowl ? homes.reduce((a, h) => a + h.embers, 0) : 0; if (bowl) { v += bowl.attributes.position.count; i += bowl.index.count; }
      const batch = new THREE.BatchedMesh(jobs[material].length + most, v, i, materials[material]), ids = new Map(); batch.name = material; batch.sortObjects = false; batch.frustumCulled = false; batches[material] = batch; group.add(batch);
      for (const g of used) ids.set(g, batch.addGeometry(g));
      for (const { it, g, less, least } of jobs[material]) {
        const id = batch.addInstance(ids.get(g)); dummy.position.set(it.x, it.y, it.z); dummy.rotation.set(0, it.turn, 0); dummy.scale.set(it.sx, it.sy, it.sz); dummy.updateMatrix(); batch.setMatrixAt(id, dummy.matrix);
        if (!shades.has(it)) { const k = it.kind === "house" || it.kind === "back" || it.kind === "home" ? 0.84 + tone() * 0.3 : 0.95 + tone() * 0.1, w = (tone() - 0.5) * 0.12; shades.set(it, it.kind === "door" && !it.own ? PAINTS[Math.floor(Math.abs(it.x * 3 + it.z)) % PAINTS.length] : [k * (1 + w), k, k * (1 - w)]); }
        if (material === "inside") batch.setColorAt(id, color.setRGB(ALIGHT.has(it.kind) ? 1 : 0, it.flip === -1 ? 0 : 1, 0.5)); else batch.setColorAt(id, color.setRGB(...shades.get(it)));
        if (it.kind === "back") g.computeBoundingBox(); placed.push({ batch, id, it, material, tops: it.kind === "back" ? topsOf(it, g.boundingBox) : null, x: it.x, z: it.z, night: it.night, far: FAR[it.kind], growth: it.kind === "growth", marks: marksOf(it), full: ids.get(g), less: less ? ids.get(less) : -1, least: least ? ids.get(least) : -1, now: -1, shown: null });
        if (it.home && material === "inside") {
          const r = rooms.get(it.home), full = ids.get(bowl) ?? ids.set(bowl, batch.addGeometry(bowl)).get(bowl); r.id = id;
          for (let k = 0; k < r.most; k++) { // one bowl for each ember of the house
            const one = batch.addInstance(full), M = new THREE.Matrix4().makeTranslation((k - (r.most - 1) / 2) * SHELF.gap, SHELF.y, SHELF.z).premultiply(dummy.matrix); batch.setMatrixAt(one, M); const b = { id: one, lit: k < r.left ? 1 : 0 }; r.bowls.push(b); paintBowl(b);
            placed.push({ batch, id: one, it, bowl: true, material, x: it.x, z: it.z, night: it.night, far: FAR.bowl, marks: marksOf(it), full, less: -1, now: -1, shown: null });
          }
        }
      }
      bowl?.dispose();
      for (const g of used) g.dispose();
    }
    for (const r of rooms.values()) paintRoom(r); clock = 9;
  });

  for (const h of homes) { // the light behind the window and the one at the door
    const { out, line } = h.wall, right = out[0] ? -out[0] : out[1], along = h.at + right * h.flip * 3.75, at = (m, f) => (out[0] ? { x: line + out[0] * f, z: m } : { x: m, z: line + out[1] * f });
    rooms.set(h.id, { bowls: [], most: h.embers, left: 0, night: h.night, lit: 0, want: 0, slow: FADE, id: -1, lamps: [{ ...at(along, -0.5), y: h.y + 2.5, reach: 0, far: 3.6 }, { ...at(h.at, -1.2), y: h.y + 1.3, reach: 0, far: 3.6 }] });
  }
  for (const it of items) if (it.kind === "house" && it.piece !== "pier" && it.wall) every.push({ x: it.x + it.wall.out[0] * 0.3, z: it.z + it.wall.out[1] * 0.3, y: it.y + 4, reach: 3.4, night: it.night });
  for (const it of items) if (it.shines) quay.push({ x: it.x, y: 1.92, z: it.z, reach: 4.4, night: it.night }); // the lamps at the bridge
  { const it = items.find((q) => q.own); if (it) { hers = { x: it.x + Math.sin(it.turn) * 0.75, y: it.y + 2.95, z: it.z + Math.cos(it.turn) * 0.75, reach: 4.2, night: it.night }; over.position.set(hers.x, hers.y, hers.z); } } // the lantern over her own door, in the living city
  const paintRoom = (r) => { const b = batches.inside; if (!b || r.id < 0) return; b.getColorAt(r.id, color); color.r = Math.max(r.lit, alive ? 1 : 0); b.setColorAt(r.id, color); };
  const paintBowl = (b) => batches.inside?.setColorAt(b.id, color.setRGB(alive ? 1 : b.lit, 1, 0.5));
  // What the mist, the calendar and the houses in between let you see. A slice of the list each frame, all of it five times a second.
  const roofAt = (x, z) => { const i = Math.floor(((x - small.x) / small.wide) * small.w), j = Math.floor(((z - small.z) / small.deep) * small.h); return i < 0 || j < 0 || i >= small.w || j >= small.h ? 0 : (small.data[(j * small.w + i) * 4] / 255) * 16; };
  const clear = (ex, ez, x, y, z) => { const d = Math.hypot(x - ex, z - ez), n = Math.ceil(d / 0.6); for (let i = 1; i < n; i++) { const t = i / n; if (roofAt(ex + (x - ex) * t, ez + (z - ez) * t) * 0.75 > EYE + (y - EYE) * t + 0.2) return false; } return true; };
  const inSight = (p, ex, ez) => { for (const [x, y, z] of p.marks) if (clear(ex, ez, x, y, z)) return true; return false; };
  // Only walls hide here, from her own height: a stall or a cart is seen through.
  const wallAt = (x, z) => { const i = Math.floor(((x - small.x) / small.wide) * small.w), j = Math.floor(((z - small.z) / small.deep) * small.h), k = (j * small.w + i) * 4; return i < 0 || j < 0 || i >= small.w || j >= small.h || !small.data[k + 3] ? 0 : (small.data[k] / 255) * 16; };
  const walled = (ex, eye, ez, x, y, z) => { const n = Math.ceil(Math.hypot(x - ex, z - ez) / 0.6); for (let i = 1; i < n; i++) { const t = i / n; if (wallAt(ex + (x - ex) * t, ez + (z - ez) * t) * 0.75 > eye + (y - eye) * t + 0.2) return true; } return false; };
  const topSeen = (p, ex, ez) => p.tops.some(([x, y, z]) => !walled(ex, view.eye, ez, x, y, z));
  const sight = { all: false, calm: false, open: false }; // open: her own door stands open, and places.js draws it
  let turn = 0, lastX = 0, lastZ = 0; const ahead = { x: 0, z: 0 };
  const see = (slices) => {
    const size = Math.ceil(placed.length / slices), from = slices === 1 ? 0 : (turn = (turn + 1) % slices) * size, k = quality > 1 ? 1 : 0.62, calm = !sight.calm ? 1 : quality > 1 ? 0.45 : 0.12, near = (quality > 1 ? NEAR : NEAR * 0.35) * calm; // a scene is seen from above and does not walk: less of the small things
    for (let i = from; i < Math.min(placed.length, from + size); i++) {
      const p = placed[i], d = Math.hypot(p.x - view.x, p.z - view.z); let show = p.night <= night && d < p.far * (p.far > 200 ? 1 : p.growth ? k * k * calm : sight.calm && quality < 2 ? k * (sight.far ? 1.7 : 0.65) : k) && !(p.growth && alive) && (alive || p.it.kind !== "door") && !(sight.open && p.it.own) && (p.it.rope ? !!hung && p.it.rope.includes(hung.n) : !(hung && p.growth && Math.hypot(p.x - hung.x, p.z - hung.z) < 1.1));
      if (show && d > 9 && p.marks && !sight.all && (view.y ?? 0) < 4) show = inSight(p, view.x, view.z) || inSight(p, ahead.x, ahead.z);
      if (show && d > PLUG && p.tops && view.eye !== undefined) show = topSeen(p, view.x, view.z) || topSeen(p, ahead.x, ahead.z); // eye: only while she walks; a scene looks from somewhere else
      if (show !== p.shown) p.batch.setVisibleAt(p.id, (p.shown = show));
      if (show && (p.less >= 0 || p.least >= 0)) { const g = d > (quality < 2 || p.it.kind === "home" ? SOON : LEAST) && p.least >= 0 ? p.least : d > near && p.less >= 0 ? p.less : p.full; if (g !== p.now) p.batch.setGeometryIdAt(p.id, (p.now = g)); }
    }
  };

  return {
    group, ready, lamps, water, sight, walled, bodies: water.bodies, ripple: water.ripple, materials,
    /** "lit" and "given" burn; "taken" goes dark over half a second; "cold" was dark already. */
    home(id, state, now, left, bright = 1) { const r = rooms.get(id); if (!r) return; r.left = state === "given" ? 1 : state === "lit" ? left ?? r.most : 0; if (now) r.bowls.forEach((b, i) => { b.lit = i < r.left ? 1 : 0; paintBowl(b); }); r.want = state === "lit" || state === "given" ? bright : 0; if (state === "cold" || state === "lit") r.lit = r.want; paintRoom(r); relamp(); },
    /** The streets that are open on that night; the sea stands in the mouths of the others. */
    sea(n) { night = n; for (const m of mouths) { m.visible = m.userData.night > n; m.userData.gone = 0; m.drop.value = 0; } clock = 9; relamp(); },
    /** The ropewalkers' rope of that night, with its lamp, or null when there is none. */
    rope(n) { const h = HANGS[n]; hung = h ? { ...h, n: Number(n) } : null; high.visible = !!h; if (h) { Object.assign(end, { x: h.x + h.out[0] * 1.2, y: h.y + 4.4, z: h.z + h.out[1] * 1.2 }); high.position.set(end.x, end.y, end.z); } clock = 9; relamp(); },
    /** The sea leaves the streets that open tonight: the walls of water that have just gone fall back over four seconds. */
    pull() { pulling = PULL; for (const m of mouths) if (m.userData.night === night) { m.visible = true; m.userData.gone = 1; m.drop.value = 0; } },
    update(dt, v = view) {
      view = v; if (v.night !== undefined && v.night !== night) this.sea(v.night);
      if (!!v.alive !== alive) { alive = !!v.alive; over.visible = alive && !!hers; stone.uniforms.uDamp.value = alive ? 0 : 1; materials.paint.uniforms.uDamp.value = alive ? 0 : 0.6; for (const r of rooms.values()) r.bowls.forEach(paintBowl); for (const p of placed) if (p.material === "inside" && !p.bowl && !ALIGHT.has(p.it.kind)) { p.batch.getColorAt(p.id, color); color.r = alive ? 1 : rooms.get(p.it.home)?.lit ?? 0; p.batch.setColorAt(p.id, color); } clock = 9; relamp(); }
      let moved = false; for (const r of rooms.values()) if (r.lit !== r.want) { r.lit = r.want > r.lit ? Math.min(1, r.lit + dt / FADE) : Math.max(0, r.lit - dt / FADE); paintRoom(r); moved = true; } if (moved) relamp();
      for (const r of rooms.values()) r.bowls.forEach((b, i) => { const want = i < r.left ? 1 : 0; if (b.lit !== want) { b.lit = want > b.lit ? Math.min(1, b.lit + dt / FADE) : Math.max(0, b.lit - dt / FADE); paintBowl(b); } });
      if (pulling > 0) { pulling -= dt; const k = 1 - Math.max(0, pulling) / PULL; for (const m of mouths) if (m.userData.gone) { m.drop.value = k * k; if (pulling <= 0) { m.visible = false; m.userData.gone = 0; } } }
      water.update(dt, alive ? -0.45 : Math.max(0, v.water ?? 0), alive); // fixed: on the living night only the canal holds water
      const jump = Math.hypot(view.x - lastX, view.z - lastZ) > 2; if (jump) Object.assign(ahead, { x: view.x, z: view.z }); /* put there, not walking */ else { ahead.x += (view.x + (view.x - lastX) * 24 - ahead.x) * 0.3; ahead.z += (view.z + (view.z - lastZ) * 24 - ahead.z) * 0.3; } lastX = view.x; lastZ = view.z; // fixed: where you will be in a moment
      see(clock > 5 || jump ? 1 : SLICES); clock = 0;
    },
  };
}
