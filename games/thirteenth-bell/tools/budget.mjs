// The models against their budget, the line "under N MB in all for models" of design/contract.md. Over it, nothing is built or tested.
//   node tools/budget.mjs [game folder]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.argv[2] ?? join(import.meta.dirname, "..")), MB = (bytes) => `${(bytes / 1e6).toFixed(2)} MB`;
const stop = (text) => { console.error(text); process.exit(1); };
const budget = Number(readFileSync(join(root, "design/contract.md"), "utf8").match(/under (\d+(?:\.\d+)?) MB in all for models/)?.[1]) * 1e6;
if (!budget) stop('models: design/contract.md no longer says "under N MB in all for models", so there is no budget to check against. Put the line back, or change tools/budget.mjs with it.');

const files = ["src", "public"].flatMap((dir) => readdirSync(join(root, dir), { recursive: true }).filter((f) => /\.(glb|gltf|bin)$/i.test(f)).map((f) => ({ name: join(dir, f), size: statSync(join(root, dir, f)).size }))).sort((a, b) => b.size - a.size);
if (!files.length) stop("models: none found in src/ or public/, so nothing was checked. If they moved, change tools/budget.mjs.");
const total = files.reduce((sum, f) => sum + f.size, 0);
if (total >= budget) stop(`The models weigh ${MB(total)} and the budget in design/contract.md is under ${MB(budget)}: ${MB(total - budget)} too much.\n${files.map((f) => `  ${MB(f.size).padStart(8)}  ${f.name}`).join("\n")}\nMake the biggest lighter. One fresh from Blender may not be packed yet: npm run models packs it.`);
console.log(`models: ${MB(total)} in ${files.length} files, under the ${MB(budget)} of design/contract.md`);
