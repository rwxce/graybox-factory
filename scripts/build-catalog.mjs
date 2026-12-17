// Writes site/catalog.json, the home page's searchable list of every skill in this repo:
// our own (skills/*/SKILL.md) and the library's (skills/game-library/INDEX.md, written by vendor.mjs).
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const skills = join(root, "skills");
const read = (path) => readFileSync(path, "utf8");
// The first sentence says what it does; the rest is for the agent.
const first = (text) => text.replace(/^["']|["']$/g, "").match(/^.*?[^.\d]\.(?=\s|$)|^.+$/)[0].trim();

// Small engines share one chip on the page.
const GROUPS = { ebitengine: "other-engines" };

const own = readdirSync(skills)
  .filter((name) => existsSync(join(skills, name, "SKILL.md")))
  .map((name) => ({ name, group: "own", about: first(read(join(skills, name, "SKILL.md")).match(/^description:\s*(.+)$/m)[1]), path: `skills/${name}/SKILL.md` }));

const library = [];
let group = "";
for (const line of read(join(skills, "game-library/INDEX.md")).split("\n")) {
  if (line.startsWith("## ")) group = line.slice(3).trim();
  const entry = line.match(/^- \[([^\]]+)\]\(([^)]+)\): (.+)$/);
  if (!entry) continue;
  const [, name, path, about] = entry;
  if (!existsSync(join(skills, "game-library", path))) throw new Error(`build-catalog: INDEX.md lists ${path}, which is not there`);
  library.push({ name, group: GROUPS[group] ?? group, about: first(about), path: `skills/game-library/${path}` });
}
if (!own.length || !library.length) throw new Error("build-catalog: found no skills");

writeFileSync(join(root, "site/catalog.json"), JSON.stringify([...own, ...library]));
console.log(`build-catalog: wrote site/catalog.json (${own.length} own, ${library.length} in the library)`);
