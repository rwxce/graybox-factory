// Builds the models again from their Blender scripts, without a window.   node tools/models.mjs [city hands hands-lite drowned people places grip]
// BLENDER=/path/to/blender if it is not in the usual place.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
const root = resolve(import.meta.dirname, ".."), mac = "/Applications/Blender.app/Contents/MacOS/Blender", blender = process.env.BLENDER ?? (existsSync(mac) ? mac : "blender");
// Packed after Blender, close to exactly: places and joints stay in metres (-vpf), places in a picture stay as they are (-vtf: ink.js reads them itself),
// every track is kept (-ac: a clip that leaves one out would keep the pose of the clip before). city and places pack themselves in their own scripts.
const PACK = ["-cc", "-kn", "-km", "-kv", "-vpf", "-vp", "16", "-vn", "12", "-vc", "16", "-vtf", "-af", "0", "-ac", "-ar", "16"], PACKED = ["hands", "hands-lite", "drowned", "people", "grip"];
const pack = (from, to, more = []) => { const p = spawnSync(process.execPath, [join(root, "node_modules/gltfpack/cli.js"), ...PACK, ...more, "-i", from, "-o", to], { encoding: "utf8" }); if (p.status !== 0) { console.log(to, `NOT PACKED\n${p.stderr}`); process.exit(1); } console.log(to.split("/").at(-1), `${(statSync(to).size / 1e6).toFixed(2)} MB`); };
/** The Drowned for phones: the same without its clips, which drowned.js reads from the big file, and with four triangles in ten. */
function lighter(file) {
  const b = readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), rest = b.subarray(20 + n), head = Buffer.alloc(20), to = file.replace(".glb", "-lite.glb"); delete j.animations;
  let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 32)]); head.write("glTF"); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + t.length + rest.length, 8); head.writeUInt32LE(t.length, 12); head.write("JSON", 16);
  writeFileSync(to, Buffer.concat([head, t, rest])); pack(to, to, ["-vp", "14", "-vn", "8", "-vc", "8", "-si", "0.4", "-se", "0.02"]);
  pack(to, file.replace(".glb", "-least.glb"), ["-vp", "14", "-vn", "8", "-vc", "8", "-si", "0.25", "-se", "0.2"]); // for the last of a crowd and whoever is far
}
const MODELS = { city: ["city"], hands: ["hands"], "hands-lite": ["hands", "--lite"], drowned: ["drowned"], people: ["people"], places: ["places"], grip: ["grip"] }, asked = process.argv.slice(2);
for (const name of asked.length ? asked : Object.keys(MODELS)) {
  if (!MODELS[name]) { console.log(`no model "${name}": ${Object.keys(MODELS).join(" ")}`); process.exit(1); } const [script, ...more] = MODELS[name], t = Date.now();
  const r = spawnSync(blender, ["--background", "--python-exit-code", "1", "--python", `models/${script}.build.py`, "--", `src/assets/models/${name}.glb`, ...more], { cwd: root, encoding: "utf8" });
  if (r.status === 0 && PACKED.includes(name)) { const file = join(root, `src/assets/models/${name}.glb`); if (name === "drowned") lighter(file); pack(file, file); }
  console.log(name, r.status === 0 ? `ok, ${((Date.now() - t) / 1000).toFixed(0)} s` : `FAILED\n${r.error?.message ?? ""}${r.stdout?.slice(-1500)}${r.stderr?.slice(-1500)}`); if (r.status !== 0) process.exit(1);
}
