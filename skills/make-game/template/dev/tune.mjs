// One goal, one change at a time. It plays the game, and keeps the change only if it gets closer to the goal.
//   node dev/tune.mjs start                              measure the game as it is
//   node dev/tune.mjs try speed=8 "coins feel far away"  change one value, play, keep or undo
// If how it is measured changes (the measure's own files, the goal or its limits), `start` again: from then on every line of the journal
// carries both numbers, today's and the ones the first measure gives. A goal reached by counting another way is said, not hidden.
// The measure's files are the ones its command names and what they import from their own folder; goal.json can add others:
// "measureFiles": ["src/sim/bots.js"].
// Options: --goal dev/goal.json  --tuning src/tuning.json  --log design/tuning-log.json
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, normalize } from "node:path";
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
const { goal, limits = {}, measure, runs = 1, passes = 12, measureFiles = [] } = read(files.goal);
const inside = (value, [min, max]) => value >= min && value <= max;

/** What the numbers depend on that is not the game: kept whole in the log, so the first measure can still be run later. */
function ruler() {
  const kept = {}, isFile = (f) => existsSync(f) && statSync(f).isFile();
  const keep = (file) => {
    if (file in kept) return;
    kept[file] = readFileSync(file, "utf8");
    for (const [, from] of kept[file].matchAll(/(?:from|import)\s*\(?\s*["'](\.\/[^"']+)["']/g)) {
      const next = join(dirname(file), from);
      if (isFile(next)) keep(next);
    }
  };
  for (const file of [...measure.split(/\s+/), ...measureFiles].map((f) => normalize(f))) if (isFile(file)) keep(file);
  for (const file of measureFiles) if (!isFile(file)) stop(`measureFiles names ${file}, which is not there`);
  return { goal, limits, measure, runs, files: kept };
}
const now = ruler();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The numbers of the first measure on the game of today. Its files go beside the new ones, with another name, and away again. */
function playOld(old) {
  const names = Object.keys(old.files), other = (f) => join(dirname(f), `old-measure-${basename(f)}`);
  // Longest first, so that one name inside another is not cut.
  const renamed = (text) => [...names].sort((a, b) => b.length - a.length).reduce((t, f) => t.replace(new RegExp(`(?<=^|["'\\s/])${basename(f).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|["'\\s])`, "gm"), basename(other(f))), text);
  const taken = names.map(other).find((f) => existsSync(f));
  if (taken) stop(`${taken} is in the way: it is what an earlier run left. Delete it`);
  try {
    for (const f of names) writeFileSync(other(f), renamed(old.files[f]));
    return play({ ...old, measure: renamed(old.measure) });
  } catch (error) {
    return { "does not run on the game of today": String(error.message).split("\n")[0] };
  } finally { for (const f of names) rmSync(other(f), { force: true }); }
}

function play({ goal, limits, measure, runs } = now) {
  const results = Array.from({ length: runs }, () => JSON.parse(execSync(measure, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim().split("\n").at(-1)));
  // Several runs: the middle one, so one lucky run decides nothing.
  return Object.fromEntries([...Object.keys(goal), ...Object.keys(limits)].map((name) => {
    const all = results.map((r) => Number(r[name])).sort((a, b) => a - b);
    if (all.some(Number.isNaN)) throw new Error(`the measure does not report "${name}"`);
    return [name, all[Math.floor(all.length / 2)]];
  }));
}
// How far from the goal, as a share of it. 0 is there.
const distance = (numbers) => Object.entries(goal).reduce((sum, [name, [min, max]]) => {
  const off = Math.max(min - numbers[name], numbers[name] - max, 0);
  return sum + off / (Math.abs(min + max) / 2 || 1);
}, 0);
const broken = (numbers) => Object.entries(limits).filter(([name, range]) => !inside(numbers[name], range)).map(([name]) => name);

const wanted = (goal) => Object.entries(goal).map(([k, [a, b]]) => `${k} between ${a} and ${b}`).join(", ");
/** The tries since the last start: a new start gives the passes again. */
const tries = (log) => log.length - 1 - log.findLastIndex((t) => !t.change);

function finish(log) {
  mkdirSync(dirname(files.log), { recursive: true });
  writeFileSync(files.log, `${JSON.stringify(log, null, 2)}\n`);
  const list = (numbers) => Object.entries(numbers ?? {}).map(([k, v]) => `${k} ${v}`).join(", ") || "did not run";
  const row = (t, i) => `| ${i} | ${t.change ?? "start"} | ${list(t.numbers)}${t.first ? `. **The measure changed:** the first one says ${list(t.first)}` : ""} | ${t.kept ? "kept" : `undone: ${t.reason}`} | ${t.why ?? ""} |`;
  writeFileSync(files.log.replace(/\.json$/, ".md"), `# Tuning journal\n\nGoal: ${wanted(goal)}${log[0].ruler && !same(log[0].ruler.goal, goal) ? `. **At the first start it was:** ${wanted(log[0].ruler.goal)}` : ""}\n\n| # | Change | Result | Verdict | Why |\n|---|---|---|---|---|\n${log.map(row).join("\n")}\n`);
  const last = log.at(-1);
  console.log(row(last, log.length - 1));
  const best = log.filter((t) => t.kept).at(-1);
  const left = passes - tries(log);
  if (best.distance === 0 && !broken(best.numbers).length) console.log(`GOAL REACHED. Stop here.${last.first ? " The measure changed on the way: when you say so, give both numbers." : ""}`);
  else if (left <= 0) console.log(`OUT OF PASSES after ${passes}. Stop, and show the user the journal.`);
  else if (tries(log) > 1 && log.slice(-2).every((t) => !t.kept)) console.log(`Two in a row undone: the idea is wrong, not the amount. Try a different value. ${left} passes left.`);
  else console.log(`${(best.distance * 100).toFixed(1)}% away from the goal. ${left} passes left.`);
}

if (command === "start") {
  let before = [];
  try { before = read(files.log); } catch {}
  let numbers;
  try { numbers = play(); } catch (error) { stop(error.message); }
  const entry = { kept: true, numbers, distance: distance(numbers), goal, ruler: now };
  const first = before[0]?.ruler;
  if (first && !before.some((t) => t.ruler && !same(t.ruler, now))) finish([entry]); // measured the same way: a clean page
  else if (first) {
    if (!same(first, now)) entry.first = playOld(first);
    finish([...before, entry]);
    console.log(`The measure is not the one of the first start, so the journal goes on instead of beginning again. For another goal altogether, name another --log.`);
  } else finish([entry]);
} else if (command === "try") {
  let log;
  try { log = read(files.log); } catch { stop("run `start` first"); }
  const started = log.findLast((t) => !t.change);
  if (!same(started.goal, goal)) stop("the goal changed since `start`: run `start` again");
  if (!same(started.ruler, now)) stop("the measure changed since `start` (its files, its limits or its runs): run `start` again, and the journal will show both numbers");
  const best = log.filter((t) => t.kept).at(-1);
  if (best.distance === 0 && !broken(best.numbers).length) stop("GOAL REACHED already.");
  if (tries(log) >= passes) stop("OUT OF PASSES. Show the user the journal.");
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
    if (!same(log[0].ruler, now)) entry.first = playOld(log[0].ruler);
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
