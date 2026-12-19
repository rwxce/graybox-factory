// The panel's rule, checked before every playtest: every loose number is in tuning.json or says why it is fixed,
// and everything in tuning.json is valid and used.   node dev/check.mjs [src folder]
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { entryProblem } from "./rules.js";

const src = resolve(process.argv[2] ?? join(import.meta.dirname, "../src"));
const list = JSON.parse(readFileSync(join(src, "tuning.json"), "utf8"));
const problems = [];
let code = "";

for (const file of readdirSync(src, { recursive: true }).filter((f) => /\.[jt]sx?$/.test(f))) {
  const text = readFileSync(join(src, file), "utf8");
  code += text;
  text.split("\n").forEach((line, i) => {
    const loose = line.match(/^\s*(?:export )?const ([A-Z][A-Z0-9_]*)(?:: number)? = -?\.?\d/);
    if (loose && !/\/\/ fixed: \S/.test(line)) {
      problems.push(`${file}:${i + 1}  ${loose[1]} is a loose number. Move it to tuning.json, or end the line with "// fixed: why".`);
    }
  });
}
for (const [name, entry] of Object.entries(list)) {
  const problem = entryProblem(entry);
  if (problem) problems.push(`tuning.json  ${name} ${problem}`);
  if (!new RegExp(`\\btune\\.${name}\\b|["']${name}["']`).test(code)) problems.push(`tuning.json  ${name} is not used by the game. Use it or remove it.`);
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`control panel: ${Object.keys(list).length} values, all valid and used`);
