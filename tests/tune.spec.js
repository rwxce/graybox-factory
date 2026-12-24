import { expect, test } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const template = join(import.meta.dirname, "../skills/make-game/template");

function game(info, rules) {
  const dir = info.outputPath("game");
  cpSync(template, dir, { recursive: true, filter: (src) => !/node_modules|dist$|test-results/.test(src) });
  if (rules) writeFileSync(join(dir, "dev/goal.json"), JSON.stringify(rules));
  return {
    dir,
    tune: (...args) => {
      const { status, stdout, stderr } = spawnSync("node", ["dev/tune.mjs", ...args], { cwd: dir, encoding: "utf8" });
      return { status, text: stdout + stderr };
    },
    value: (name) => JSON.parse(readFileSync(join(dir, "src/tuning.json"), "utf8"))[name].value,
  };
}

test("tuning keeps what gets closer, undoes the rest, and stops", async ({}, info) => {
  // A pretend game: faster is quicker, above 10 it breaks, and at 14 it does not even run.
  const { dir, tune, value } = game(info, { goal: { seconds: [9, 11] }, limits: { falls: [0, 0] }, measure: "node pretend.mjs", passes: 6 });
  writeFileSync(join(dir, "pretend.mjs"), `import { readFileSync } from "node:fs";
    const { speed } = JSON.parse(readFileSync("src/tuning.json", "utf8"));
    if (speed.value === 14) throw new Error("boom");
    console.log("noise"); console.log(JSON.stringify({ seconds: 90 / speed.value, falls: speed.value > 10 ? 1 : 0 }));`);
  expect(tune("try", "speed=7").text).toContain("run `start` first");
  expect(tune("start").text).toContain("6 passes left");

  expect(tune("try", "speed=7", "too slow").text).toContain("| kept | too slow |");
  expect(value("speed")).toBe(7);
  expect(tune("try", "speed=5").text).toContain("undone: no closer");
  const saved = readFileSync(join(dir, "src/tuning.json"), "utf8");
  expect(tune("try", "speed=12").text).toMatch(/breaks the limit on falls[\s\S]*Two in a row/);
  expect(tune("try", "speed=14").text).toContain("undone: the game failed");
  expect(readFileSync(join(dir, "src/tuning.json"), "utf8"), "undone to the letter").toBe(saved);

  for (const [change, message] of [["speed=99", "should be between"], ["speed=7", "already"], ["nope=1", "not in"], ["speed", "one change"]]) {
    const { status, text } = tune("try", change);
    expect(status).toBe(1);
    expect(text).toContain(message);
  }
  expect(tune("try", "speed=9", "further").text).toContain("GOAL REACHED");
  expect(tune("try", "speed=10").text).toContain("GOAL REACHED already");
  expect(readFileSync(join(dir, "design/tuning-log.md"), "utf8")).toContain("| 5 | speed: 7 → 9 | seconds 10, falls 0 | kept | further |");
});

test("when the measure changes, the journal shows both numbers and nothing starts from a clean page", async ({}, info) => {
  const rules = { goal: { seconds: [9, 11] }, limits: { falls: [0, 0] }, measure: "node dev/pretend.mjs", passes: 3, measureFiles: ["src/bots.mjs"] };
  const { dir, tune, value } = game(info, rules);
  const goal = (more) => writeFileSync(join(dir, "dev/goal.json"), JSON.stringify({ ...rules, ...more }));
  // Three files make the measure: the command's, one it imports, and one that goal.json names.
  writeFileSync(join(dir, "dev/pretend.mjs"), `import { readFileSync } from "node:fs"; import { count } from "./count.mjs"; import { hand } from "../src/bots.mjs";
    const { speed } = JSON.parse(readFileSync("src/tuning.json", "utf8")); console.log(JSON.stringify({ seconds: count(90 / speed.value) + hand, falls: 0 }));`);
  writeFileSync(join(dir, "dev/count.mjs"), "export const count = (s) => s;");
  writeFileSync(join(dir, "src/bots.mjs"), "export const hand = 0;");
  tune("start");
  tune("start"); // the same measure: a clean page, as always
  expect(tune("try", "speed=5").text).toContain("| 1 | speed: 6 → 5 | seconds 18, falls 0 | undone");

  for (const [file, text] of [["dev/count.mjs", "export const count = (s) => s - 4;"], ["src/bots.mjs", "export const hand = 1;"]]) {
    const old = readFileSync(join(dir, file), "utf8");
    writeFileSync(join(dir, file), text);
    expect(tune("try", "speed=7").text, file).toContain("the measure changed since `start`");
    writeFileSync(join(dir, file), old);
  }
  goal({ limits: { falls: [0, 5] } });
  expect(tune("try", "speed=7").text).toContain("the measure changed since `start`");
  goal({});

  // Counting another way gets there at once: said, with what the first way gives, in this line and in the next.
  writeFileSync(join(dir, "dev/count.mjs"), "export const count = (s) => s - 4;");
  const again = tune("start").text;
  expect(again).toContain("| 2 | start | seconds 11, falls 0. **The measure changed:** the first one says seconds 15, falls 0 | kept");
  expect(again).toContain("GOAL REACHED. Stop here. The measure changed on the way");
  goal({ goal: { seconds: [5, 6] } });
  expect(tune("start").text).toContain("3 passes left");
  expect(tune("try", "speed=9", "faster").text).toContain("| 4 | speed: 6 → 9 | seconds 6, falls 0. **The measure changed:** the first one says seconds 10, falls 0 | kept | faster |");
  expect(value("speed")).toBe(9);
  const journal = readFileSync(join(dir, "design/tuning-log.md"), "utf8");
  expect(journal).toContain("Goal: seconds between 5 and 6. **At the first start it was:** seconds between 9 and 11");
  expect(journal).toContain("| 1 | speed: 6 → 5 | seconds 18");
  expect(readdirSync(join(dir, "dev")).filter((f) => f.startsWith("old-measure"))).toEqual([]);

  // Back to the first way of measuring: the lines of the other one stay.
  writeFileSync(join(dir, "dev/count.mjs"), "export const count = (s) => s;");
  goal({});
  expect(tune("start").text).toContain("| 5 | start | seconds 10, falls 0 | kept");
});

test("the starter measures itself by playing", async ({}, info) => {
  const { dir, tune } = game(info);
  const { text } = tune("start");
  expect(text).toMatch(/\| 0 \| start \| seconds [\d.]+, won 1, errors 0, mainPays 100, clumsyReachesEnd 1 \| kept/);
  expect(existsSync(join(dir, "design/tuning-log.json"))).toBe(true);
  info.annotations.push({ type: "result", description: text });
  console.log(text);
});
