#!/usr/bin/env node
// A worker's brief: the task, every preference of the person whole, and "The way we work" of CLAUDE.md.
//   node brief.mjs --task <file> --out <file outside git> [--strike "name: reason"]… [--add name]…
// Takes every memory of type user and feedback. --strike marks one that does not touch the task, and the worker sees it and the
// reason; --add brings one of another type. The memory is Claude Code's for this repository; --memory and --rules name others.
// It also gives the worker a scratch folder of its own, and says how to write in a file somebody else has open.
// The memory is private and the repository may not be: it does not write inside a git working tree.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

const stop = (why) => { console.error(why); process.exit(1); };
const many = { type: "string", multiple: true, default: [] }, one = { type: "string" };
let values;
try { ({ values } = parseArgs({ options: { task: one, out: one, memory: one, rules: one, strike: many, add: many } })); } catch (e) { stop(e.message); }
if (!values.task || !values.out) stop('node brief.mjs --task <file> --out <file outside git> [--strike "name: reason"]… [--add name]… [--memory <folder>] [--rules <CLAUDE.md>]');
if (!existsSync(values.task)) stop(`no task in ${values.task}`);

/** Where a path really ends, through links, also when the last folders do not exist yet. */
function real(path) {
  if (lstatSync(path, { throwIfNoEntry: false })) try { return realpathSync(path); } catch { stop(`${path} is a link to nowhere`); }
  return join(real(dirname(path)), basename(path));
}
const out = real(resolve(values.out));
for (let dir = out; ; dir = dirname(dir)) {
  if (existsSync(join(dir, ".git"))) stop(`${out} is inside the git working tree ${dir}. The brief carries private memory: write it outside, in a temporary folder.`);
  if (dir === dirname(dir)) break;
}
if (out === realpathSync(values.task)) stop("--out would overwrite the task");

const git = (...args) => { try { return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return stop("not in a git repository: name --memory and --rules"); } };
// Claude Code keeps one memory for all the worktrees, under the name of the main checkout: the first of the list.
const folder = values.memory ?? join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"), "projects",
  git("worktree", "list", "--porcelain").split("\n")[0].replace("worktree ", "").replace(/[^a-zA-Z0-9]/g, "-"), "memory");
const rulesFile = values.rules ?? join(git("rev-parse", "--show-toplevel"), "CLAUDE.md");
if (!existsSync(folder)) stop(`no memory folder in ${folder}`);

function read(file) {
  const text = readFileSync(join(folder, file), "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const [, front, body] = text.match(/^---\n([\s\S]*?)\n---[ \t]*(?:\n([\s\S]*))?$/) ?? [];
  const field = (key, from = front) => from?.match(new RegExp(`^${key}:[ \\t]*(.+)$`, "m"))?.[1].trim().replace(/^(["'])(.*)\1$/, "$2");
  const under = front?.match(/^metadata:[ \t]*\n((?:[ \t]+.*(?:\n|$))+)/m)?.[1].replace(/^[ \t]+/gm, "");
  const type = (under && field("type", under)) ?? field("type");
  const known = ["user", "feedback", "project", "reference"].includes(type);
  // One that cannot be read goes in as it is written: better too much than a preference lost.
  return { name: file.slice(0, -3), type: known ? type : "", text: known ? [field("description"), body?.trim()].filter(Boolean).join("\n\n") : text.trim() };
}
// MEMORY.md is only the index of the others.
const all = readdirSync(folder).filter((f) => f.endsWith(".md") && f !== "MEMORY.md").sort().map(read);
if (!all.length) stop(`no memories in ${folder}`);

const known = (name) => all.some((m) => m.name === name) ? name : stop(`no memory called "${name}". There are: ${all.map((m) => m.name).join(", ")}`);
const struck = new Map(values.strike.map((s) => {
  const [, name, why] = s.match(/^([^:]+):\s*(\S[\s\S]*)$/) ?? stop(`--strike "${s}": say why, as "name: reason"`);
  return [known(name.trim()), why.trim()];
}));
const added = new Set(values.add.map(known));
const unreadable = all.filter((m) => !m.type);
const inside = all.filter((m) => !m.type || ["user", "feedback"].includes(m.type) || added.has(m.name) || struck.has(m.name));
const left = all.filter((m) => !inside.includes(m));

const rules = existsSync(rulesFile) ? readFileSync(rulesFile, "utf8").replace(/\r\n/g, "\n").match(/^## The way we work[ \t]*\n([\s\S]*?)(?=^#{1,2} |$(?![\s\S]))/m)?.[1].trim() : "";
const memory = (m) => [`### ${m.name}`, struck.has(m.name) && `**Struck out for this task:** ${struck.get(m.name)}`, !m.type && "**Its type could not be read, so it is here as it was written.**", m.text].filter(Boolean).join("\n\n");

// The same name in the same /tmp: one agent wrote over the files of another, and then deleted them.
const scratch = join(realpathSync(tmpdir()), `work-${basename(out).replace(/\.[^.]+$/, "")}-${randomBytes(3).toString("hex")}`);
mkdirSync(scratch, { mode: 0o700 });
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${readFileSync(values.task, "utf8").trim()}

## Beside others

Your scratch folder is \`${scratch}\`: write nowhere else in the temporary folder, and delete only what you made. An agent you start gets a folder of its own inside it. In a file somebody else also edits, change your lines; never write the whole file back from a copy.

## What the person has said

Their preferences, whole, from a private memory: do not copy them into the repository, a commit or a pull request. One that is struck out has the reason beside it; if the reason looks wrong to you, or the task asks for something else than a preference, ask whoever sent you before you choose.

${inside.map(memory).join("\n\n")}
${rules ? `\n## The way we work\n\n${rules}\n` : ""}`, { mode: 0o600 });

console.log(`${out}: ${inside.length} of ${all.length} memories, ${struck.size} of them struck out`);
if (left.length) console.log(`left out for their type (--add <name> brings one): ${left.map((m) => `${m.name} (${m.type})`).join(", ")}`);
for (const m of unreadable) console.error(`${m.name}: its frontmatter has no type that can be read. It went in whole; repair the file`);
if (!rules) console.error(`no "The way we work" in ${rulesFile}: the brief goes without it`);
if (unreadable.length || !rules) process.exitCode = 1;
