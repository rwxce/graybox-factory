// Builds the models again from their Blender scripts, without a window.   node tools/models.mjs [city hands hands-lite drowned people places grip]
// BLENDER=/path/to/blender if it is not in the usual place.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, ".."), mac = "/Applications/Blender.app/Contents/MacOS/Blender", blender = process.env.BLENDER ?? (existsSync(mac) ? mac : "blender");
const MODELS = { city: ["city"], hands: ["hands"], "hands-lite": ["hands", "--lite"], drowned: ["drowned"], people: ["people"], places: ["places"], grip: ["grip"] }, asked = process.argv.slice(2);
for (const name of asked.length ? asked : Object.keys(MODELS)) {
  if (!MODELS[name]) { console.log(`no model "${name}": ${Object.keys(MODELS).join(" ")}`); process.exit(1); } const [script, ...more] = MODELS[name], t = Date.now();
  const r = spawnSync(blender, ["--background", "--python-exit-code", "1", "--python", `models/${script}.build.py`, "--", `src/assets/models/${name}.glb`, ...more], { cwd: root, encoding: "utf8" });
  console.log(name, r.status === 0 ? `ok, ${((Date.now() - t) / 1000).toFixed(0)} s` : `FAILED\n${r.error?.message ?? ""}${r.stdout?.slice(-1500)}${r.stderr?.slice(-1500)}`); if (r.status !== 0) process.exit(1);
}
