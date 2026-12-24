// "No finger" must be null: a finger's id can be any number, below zero too, and -1 or "id >= 0" leaves real phones without controls.
// No emulator shows it, so it is checked in the code.   node dev/check-fingers.mjs [folders]
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const folders = process.argv.length > 2 ? process.argv.slice(2) : [join(import.meta.dirname, "../src")];
const ID = String.raw`(?:\w*(?:stick|finger|touch|pointer|look|guard|fire|thumb|aim|drag|move)\w*\.?id|\b(?:pointerId|identifier|\w+\.id|id))`;
const BAD = [new RegExp(String.raw`${ID}\s*(?::\s*number\s*)?=\s*-1\b|[{,]\s*id:\s*-1\b`, "i"), new RegExp(String.raw`${ID}\s*(?:<=?|>=?|[!=]==?)\s*-?[01]\b`, "i")];
const problems = [];

for (const folder of folders) {
  if (!existsSync(folder)) throw new Error(`no folder ${folder}`);
  for (const file of readdirSync(folder, { recursive: true }).filter((f) => /\.[jt]sx?$/.test(f))) {
    const text = readFileSync(join(folder, file), "utf8");
    if (!/pointerId|identifier/.test(text)) continue; // only files that follow fingers
    text.split("\n").forEach((line, i) => {
      if (BAD.some((bad) => bad.test(line.replace(/\/\/.*/, "")))) problems.push(`${join(folder, file)}:${i + 1}  use null for "no finger", not a number: ${line.trim().slice(0, 100)}`);
    });
  }
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("fingers: no id is compared with a number");
