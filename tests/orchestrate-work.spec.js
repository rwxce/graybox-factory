import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const KIT = join(import.meta.dirname, "../skills/orchestrate-work/kit/chats.mjs");
const at = (minute) => `2026-12-23T10:${String(minute).padStart(2, "0")}:00.000Z`;
const said = (uuid, minute, content, more = {}) => ({ type: "user", uuid, timestamp: at(minute), message: { role: "user", content }, ...more });
const did = (uuid, minute, ...content) => ({ type: "assistant", uuid, timestamp: at(minute), message: { role: "assistant", content } });
const use = (id, command) => ({ type: "tool_use", id, name: "Bash", input: { command } });
const got = (id, content, is_error = false) => [{ type: "tool_result", tool_use_id: id, content, is_error }];

test("the chats of a job come out whole: the person, the helpers, the failures and the waits", ({}, info) => {
  const home = info.outputPath("claude"), out = info.outputPath("out"), tree = info.outputPath("my.tree");
  const chats = join(home, "projects", tree.replace(/[^a-zA-Z0-9]/g, "-"));
  mkdirSync(join(chats, "aaaaaaaa-1/subagents"), { recursive: true });
  const write = (file, lines, end = "") => writeFileSync(join(chats, file), lines.map((l) => JSON.stringify(l)).join("\n") + end);
  const first = said("u0", 1, "fes un joc <system-reminder>not theirs</system-reminder>");
  write("aaaaaaaa-1.jsonl", [
    first,
    said("m", 1, "loaded by a skill", { isMeta: true }),
    did("a1", 2, { type: "thinking", thinking: "quiet" }, { type: "text", text: "Hi vaig." }, use("t1", "npm test")),
    said("r1", 5, got("t1", "it broke with ghp_abcdefghijklmnopqrstuvwxyz", true)),
    did("a2", 6, use("t2", "npm test")),
    said("r2", 6, got("t2", "it broke again", true)),
    { type: "attachment", uuid: "q", timestamp: at(7), attachment: { type: "queued_command", prompt: "no m'agrada" } },
    said("n", 8, "──── From: WORKER ────\ndone"),
    { type: "system", subtype: "compact_boundary", uuid: "c", timestamp: at(9) },
    said("s", 9, "a summary", { isCompactSummary: true }),
  ], '\n{"half a li');
  write("bbbbbbbb-2.jsonl", [first, said("u9", 20, "i ara?")]); // carried on: repeats the first message
  write("aaaaaaaa-1/subagents/agent-x1.jsonl", [said("h", 3, "judge this", { isSidechain: true })]);
  write("aaaaaaaa-1/subagents/agent-x1.meta.json", [{ description: "Look | critic" }]);

  const run = (...args) => spawnSync(process.execPath, [KIT, "--out", out, ...args], { encoding: "utf8", env: { ...process.env, CLAUDE_CONFIG_DIR: home } });
  expect(run(tree)).toMatchObject({ status: 0, stderr: "" });
  expect(readdirSync(out).sort()).toEqual(["index.md", "my.tree-aaaaaaaa-agent-x1.md", "my.tree-aaaaaaaa-main.md", "my.tree-bbbbbbbb-main.md"]);
  const main = readFileSync(join(out, "my.tree-aaaaaaaa-main.md"), "utf8");
  for (const text of ["fes un joc", "Hi vaig.", "FAILED · Bash · 180 s", "it broke with [secret]", "no m'agrada", "· mail\n\n──── From", "COMPACTED", "· summary\n\na summary"]) expect(main).toContain(text);
  for (const text of ["not theirs", "quiet", "loaded by a skill", "ghp_"]) expect(main).not.toContain(text);
  expect(readFileSync(join(out, "my.tree-bbbbbbbb-main.md"), "utf8")).not.toContain("fes un joc");

  const index = readFileSync(join(out, "index.md"), "utf8");
  expect(index).toContain("Look / critic");
  expect(index).toMatch(/my\.tree-aaaaaaaa-main\.md \|  \| 1 \| 2026-12-23 10:01:00 \| 2026-12-23 10:09:00 \| 2 \| 2 \| 2 \| 0 \| 1 \|/);
  expect(index).toContain("failed 2 times: `npm test`");
  expect(index).toContain("180 s: Bash `npm test`");
  expect(index).toContain("1 lines could not be read");

  // A folder without chats is said out loud: a review must not look complete when it is not.
  const gap = run(tree, info.outputPath("nobody"));
  expect(gap.status).toBe(1);
  expect(gap.stderr).toContain("no chats for");
  expect(readFileSync(join(out, "index.md"), "utf8")).toContain("No Claude Code chats found");
  expect(run("--since", "2026-12-24", tree).status).toBe(1);
});

test("a brief carries every preference whole, says what is struck out, and stays out of git", () => {
  const dir = mkdtempSync(join(tmpdir(), "brief-")); // not info.outputPath: that is inside this repository
  try {
    const memory = join(dir, "memory"), out = join(dir, "new/brief.md"), task = join(dir, "task.md"), rules = join(dir, "CLAUDE.md");
    mkdirSync(memory);
    const write = (name, text) => writeFileSync(join(memory, `${name}.md`), text);
    write("MEMORY", "- [Tea](tea.md) the index");
    write("tea", '---\nname: tea\ndescription: "Tea: always green"\nmetadata:\n  node_type: memory\n  type: feedback\n---\n\nFirst line.\n\n---\n\nLast line about tea.\n');
    write("who", "---\r\nname: who\r\ntype: user\r\n---\r\nPaints boats.\r\n");
    write("harbour", "---\nname: harbour\ndescription: the type: feedback of a sentence\nmetadata:\n  type: project\n---\nOpens in May.\n");
    writeFileSync(task, "Goal: a boat that floats.");
    writeFileSync(rules, "# X\n\n## The way we work\n\n- Row together.\n- Rest.\n\n## Other\n\nnot this\n");
    const KIT_BRIEF = join(import.meta.dirname, "../skills/orchestrate-work/kit/brief.mjs");
    const run = (to, ...more) => spawnSync(process.execPath, [KIT_BRIEF, "--task", task, "--memory", memory, "--rules", rules, "--out", to, ...more], { encoding: "utf8", env: { ...process.env, TMPDIR: dir, TMP: dir, TEMP: dir } });
    const brief = () => readFileSync(out, "utf8");

    const plain = run(out);
    expect(plain).toMatchObject({ status: 0, stderr: "" });
    expect(plain.stdout).toContain("2 of 3 memories");
    expect(plain.stdout).toContain("harbour (project)");
    for (const text of ["Goal: a boat that floats.", "Tea: always green\n\nFirst line.\n\n---\n\nLast line about tea.", "Paints boats.", "- Row together.\n- Rest."]) expect(brief()).toContain(text);
    for (const text of ["Opens in May", "the index", "not this"]) expect(brief()).not.toContain(text);

    // Two workers, two scratch folders, both there already.
    const scratch = () => brief().match(/Your scratch folder is `([^`]+)`/)[1], one = scratch();
    run(out);
    expect(scratch()).not.toBe(one);
    for (const folder of [one, scratch()]) expect(existsSync(folder)).toBe(true);

    expect(run(out, "--strike", "tea: nobody drinks here", "--add", "harbour").status).toBe(0);
    for (const text of ["**Struck out for this task:** nobody drinks here", "Last line about tea.", "Opens in May."]) expect(brief()).toContain(text);
    for (const wrong of ["tea", "tea: ", "coffee: not here"]) expect(run(out, "--strike", wrong).status).toBe(1);

    // One that cannot be read is said out loud, and is there.
    write("torn", "---\nname: torn\nHates fog.");
    const torn = run(out);
    expect(torn.status).toBe(1);
    expect(torn.stderr).toContain("torn");
    expect(brief()).toContain("Hates fog.");

    // Never in a working tree: this one, a linked one (.git is a file), or through a link.
    const inside = join(import.meta.dirname, "private-brief.md"), tree = join(dir, "tree");
    mkdirSync(tree);
    writeFileSync(join(tree, ".git"), "gitdir: elsewhere");
    symlinkSync(tree, join(dir, "link"));
    for (const to of [inside, join(tree, "a/b.md"), join(dir, "link/b.md")]) {
      expect(run(to).stderr).toContain("inside the git working tree");
      expect(existsSync(to)).toBe(false);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
