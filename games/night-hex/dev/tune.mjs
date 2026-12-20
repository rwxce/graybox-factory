// One goal, one change at a time. It plays the game, and keeps the change only if it gets closer to the goal.
//   node dev/tune.mjs start                              measure the game as it is
//   node dev/tune.mjs try speed=8 "coins feel far away"  change one value, play, keep or undo
// Options: --goal dev/goal.json  --tuning src/tuning.json  --log design/tuning-log.json
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { format, valueProblem } from "./rules.js";

const { positionals: [command, change, why = ""], values: files } = parseArgs({
  allowPositionals: true,
  options: { goal: { type: "string", default: "dev/goal.json" }, tuning: { type: "string", default: "src/tuning.json" }, log: { type: "string", default: "design/tuning-log.json" } },
});
const stop = (message) => {
  console.error(message);
  process.exit(1);
};
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const { goal, limits = {}, measure, runs = 1, passes = 12 } = read(files.goal);
const inside = (value, [min, max]) => value >= min && value <= max;

function play() {
  const results = Array.from({ length: runs }, () => JSON.parse(execSync(measure, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim().split("\n").at(-1)));
  // Several runs: the middle one, so one lucky run decides nothing.
  return Object.fromEntries([...Object.keys(goal), ...Object.keys(limits)].map((name) => {
    const all = results.map((r) => Number(r[name])).sort((a, b) => a - b);
    if (all.some(Number.isNaN)) stop(`the measure does not report "${name}"`);
    return [name, all[Math.floor(all.length / 2)]];
  }));
}
// How far from the goal, as a share of it. 0 is there.
const distance = (numbers) => Object.entries(goal).reduce((sum, [name, [min, max]]) => {
  const off = Math.max(min - numbers[name], numbers[name] - max, 0);
  return sum + off / (Math.abs(min + max) / 2 || 1);
}, 0);
const broken = (numbers) => Object.entries(limits).filter(([name, range]) => !inside(numbers[name], range)).map(([name]) => name);

function finish(log) {
  mkdirSync(dirname(files.log), { recursive: true });
  writeFileSync(files.log, `${JSON.stringify(log, null, 2)}\n`);
  const row = (t, i) => `| ${i} | ${t.change ?? "start"} | ${Object.entries(t.numbers ?? {}).map(([k, v]) => `${k} ${v}`).join(", ") || "did not run"} | ${t.kept ? "kept" : `undone: ${t.reason}`} | ${t.why ?? ""} |`;
  writeFileSync(files.log.replace(/\.json$/, ".md"), `# Tuning journal\n\nGoal: ${Object.entries(goal).map(([k, [a, b]]) => `${k} between ${a} and ${b}`).join(", ")}\n\n| # | Change | Result | Verdict | Why |\n|---|---|---|---|---|\n${log.map(row).join("\n")}\n`);
  const last = log.at(-1);
  console.log(row(last, log.length - 1));
  const best = log.filter((t) => t.kept).at(-1);
  const left = passes - (log.length - 1);
  if (best.distance === 0 && !broken(best.numbers).length) console.log("GOAL REACHED. Stop here.");
  else if (left <= 0) console.log(`OUT OF PASSES after ${passes}. Stop, and show the user the journal.`);
  else if (log.slice(-2).length === 2 && log.slice(-2).every((t) => !t.kept)) console.log(`Two in a row undone: the idea is wrong, not the amount. Try a different value. ${left} passes left.`);
  else console.log(`${(best.distance * 100).toFixed(1)}% away from the goal. ${left} passes left.`);
}

if (command === "start") {
  const numbers = play();
  finish([{ kept: true, numbers, distance: distance(numbers), goal }]);
} else if (command === "try") {
  let log;
  try { log = read(files.log); } catch { stop("run `start` first"); }
  if (JSON.stringify(log[0].goal) !== JSON.stringify(goal)) stop("the goal changed since `start`: run `start` again");
  const best = log.filter((t) => t.kept).at(-1);
  if (best.distance === 0 && !broken(best.numbers).length) stop("GOAL REACHED already.");
  if (log.length - 1 >= passes) stop("OUT OF PASSES. Show the user the journal.");
  const match = change?.match(/^(\w+)=(.+)$/);
  if (!match) stop("one change: node dev/tune.mjs try name=value \"why\"");
  const before = readFileSync(files.tuning, "utf8");
  const list = JSON.parse(before);
  const [, name, raw] = match;
  if (!Object.hasOwn(list, name)) stop(`${name} is not in ${files.tuning}`);
  let value = raw;
  try { value = JSON.parse(raw); } catch {}
  const problem = valueProblem(list[name], value);
  if (problem) stop(`${name} ${problem}`);
  if (value === list[name].value) stop(`${name} is already ${value}`);

  const entry = { change: `${name}: ${list[name].value} → ${value}`, why, kept: false };
  const undo = () => writeFileSync(files.tuning, before);
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { undo(); process.exit(1); });
  list[name].value = value;
  writeFileSync(files.tuning, format(list));
  process.on("exit", (code) => code && undo());
  try {
    entry.numbers = play();
    entry.distance = distance(entry.numbers);
    const bad = broken(entry.numbers);
    // Getting back inside a limit counts as progress, whatever the goal says.
    const worse = bad.length > broken(best.numbers).length;
    const better = bad.length < broken(best.numbers).length || entry.distance < best.distance;
    entry.kept = !worse && better;
    if (!entry.kept) entry.reason = worse ? `breaks the limit on ${bad.join(", ")}` : "no closer";
  } catch (error) {
    entry.reason = `the game failed (${String(error.message).split("\n")[0]})`;
  }
  if (!entry.kept) undo();
  finish([...log, entry]);
} else stop("node dev/tune.mjs start | try name=value \"why\"");
