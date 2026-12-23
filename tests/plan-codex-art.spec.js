import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, isAbsolute, join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { expect, test } from "@playwright/test";

// The script runs against a pretend `codex` on PATH that leaves the same session file as the real one. No real calls.
const KIT = join(import.meta.dirname, "../skills/plan-codex-art/kit/draw.mjs");

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};
// A sheet on flat magenta with a grey square in each cell; `cells` says how big, as a part of the cell.
function sheet(width, height, cols, rows, cells = () => 0.5) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const [cw, ch] = [width / cols, height / rows];
    const part = cells(Math.floor(y / ch) * cols + Math.floor(x / cw) + 1) / 2;
    const inside = Math.abs((x % cw) / cw - 0.5) < part && Math.abs((y % ch) / ch - 0.5) < part;
    raw.set(inside ? [90, 90, 90] : [255, 0, 255], y * (width * 3 + 1) + 1 + x * 3);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const FAKE = `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path");
const args = process.argv.slice(2), home = process.env.CODEX_HOME, mode = process.env.FAKE_MODE;
const calls = path.join(home, "calls.json");
const all = fs.existsSync(calls) ? JSON.parse(fs.readFileSync(calls)) : [];
all.push({ args, files: fs.readdirSync(process.cwd()), prompt: fs.readFileSync(0, "utf8") });
fs.writeFileSync(calls, JSON.stringify(all));
const id = "thread-" + all.length;
console.log(JSON.stringify({ type: "thread.started", thread_id: id }));
const picture = fs.readFileSync(path.join(home, "picture.png"));
const used = (n) => ({ type: "event_msg", payload: { type: "token_count", rate_limits: { primary: { used_percent: n, resets_at: 4e9 }, secondary: { used_percent: 40, resets_at: 4e9 } } } });
const item = (i) => ({ type: "event_msg", payload: { type: "item_completed", item: i } });
const lines = [{ type: "session_meta", payload: { cwd: process.cwd() } }, used(10), item({ type: "AgentMessage" })];
if (mode === "image") lines.push(item({ type: "Extension", kind: "image_gen.generation", status: "completed", result: picture.toString("base64") }));
if (mode === "code" || mode === "no-session") fs.writeFileSync("made.png", picture);
if (mode === "quota") lines.push({ type: "event_msg", payload: { type: "task_complete", error: { message: "limit", codex_error_info: "usage_limit_exceeded" } } });
lines.push(used(12));
if (mode === "no-session") process.exit(0);
fs.mkdirSync(path.join(home, "sessions/2026/01/01"), { recursive: true });
fs.writeFileSync(path.join(home, "sessions/2026/01/01/rollout-2026-01-01T00-00-0" + all.length + "-" + id + ".jsonl"), lines.map((l) => JSON.stringify(l)).join("\\n"));
process.exit(mode === "quota" ? 1 : 0);
`;

const PLAN = {
  style: { words: "chunky", palette: ["#123456"] },
  sizesSeen: "seen.png",
  families: { foes: { sample: "ghoul" } },
  reserve: { calls: 1, why: "one edit" },
  pieces: [
    { id: "ghoul", role: "game", maker: "codex", family: "foes", size: [40, 40], frames: [2, 1], background: "#ff00ff", for: "enemy", why: "anatomy", draw: "a ghoul" },
    { id: "bat", role: "game", maker: "codex", family: "foes", size: [40, 40], for: "enemy", why: "anatomy", draw: "a bat" },
    { id: "logo", role: "title", maker: "codex", size: [90, 30], text: "BATS", for: "title", why: "lettering", draw: "a logo" },
    { id: "sizeless", role: "game", maker: "codex", for: "?", draw: "something" },
    { id: "strip", role: "game", maker: "codex", size: [48, 48], frames: [5, 1], for: "?", draw: "five swords" },
    { id: "crate", maker: "pack", size: [32, 32] },
  ],
};

function setUp(info, plan = PLAN) {
  const game = info.outputPath("the game");
  const home = info.outputPath("codex");
  const bin = info.outputPath("bin");
  for (const dir of [join(game, "design"), home, bin]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(bin, "codex"), FAKE);
  writeFileSync(join(bin, "package.json"), '{"type":"commonjs"}');
  chmodSync(join(bin, "codex"), 0o755);
  writeFileSync(join(game, "design/art-plan.json"), JSON.stringify(plan));
  writeFileSync(join(game, "seen.png"), "");
  const picture = (data) => writeFileSync(join(home, "picture.png"), data);
  picture(sheet(80, 40, 2, 1));
  return {
    game,
    picture,
    run(mode, ...args) {
      const done = spawnSync(process.execPath, [KIT, ...args], { cwd: game, encoding: "utf8", env: { ...process.env, CODEX_HOME: home, FAKE_MODE: mode, PATH: bin + delimiter + process.env.PATH } });
      return { status: done.status, text: done.stdout + done.stderr };
    },
    calls: () => (existsSync(join(home, "calls.json")) ? JSON.parse(readFileSync(join(home, "calls.json"), "utf8")) : []),
    log: () => (existsSync(join(game, "design/art-log.md")) ? readFileSync(join(game, "design/art-log.md"), "utf8") : ""),
    takes: () => (existsSync(join(game, "design/art/takes")) ? readdirSync(join(game, "design/art/takes")).sort() : []),
  };
}

test.skip(process.platform === "win32", "the pretend codex is a script with a shebang");

test("art plan: every refusal says why and calls nobody", ({}, info) => {
  const t = setUp(info);
  const refused = (words, ...args) => {
    const { status, text } = t.run("image", "draw", ...args);
    expect(text).toContain(words);
    expect(status).toBe(1);
  };
  refused("not in design/art-plan.json", "dragon");
  refused('"size" on screen is missing', "sizeless");
  refused('no approved sample: draw "ghoul"', "bat");
  refused("longer than 3:1", "strip");
  refused('gives this piece to "pack"', "crate");
  expect(t.calls()).toEqual([]);
  expect(t.log()).toBe("");

  writeFileSync(join(t.game, "design/art-plan.json"), JSON.stringify({ ...PLAN, sizesSeen: "I looked and it is fine" }));
  refused("must be a screenshot", "ghoul");
  const plan = t.run("image", "plan").text;
  expect(plan).toContain("0 used of an estimate of 5 + 1 in reserve (one edit)");
  expect(plan).toContain("sizeless");
  expect(t.calls()).toEqual([]);
});

test("art plan: a sample is drawn, approved in the game, and leads its family; a repeat edits it", ({}, info) => {
  const t = setUp(info);
  const dry = t.run("image", "draw", "ghoul", "--dry-run");
  expect(dry.text).toContain("exact grid of 2 columns by 1 rows");
  expect(dry.text).toContain("Nothing was spent");
  expect(t.calls()).toEqual([]);

  const first = t.run("image", "draw", "ghoul");
  expect(first.status).toBe(0);
  expect(first.text).not.toContain("Look at this");
  expect(t.takes()).toEqual(["ghoul-1.png", "ghoul-1.txt"]);
  expect(t.calls()[0].files).toEqual([]);
  expect(t.calls()[0].args).toContain("gpt-6.3-astra");
  expect(t.calls()[0].prompt).toContain("Never build the picture with code");
  expect(t.log()).toMatch(/\| draw \| ghoul \| take 1 \| gpt-6\.3-astra \| \? → 12% \| \? → 40% \|/);

  expect(t.run("image", "draw", "ghoul").text).toContain("needs a named fault");
  expect(t.run("image", "approve", "foes").text).toContain("approved in the running game");
  expect(t.run("image", "approve", "foes", "--shot", "seen.png").status).toBe(0);
  t.picture(sheet(60, 60, 1, 1));
  expect(t.run("image", "draw", "bat").status).toBe(0);
  expect(t.calls()[1].files).toEqual(["ref-1.png"]);
  expect(t.calls()[1].prompt).toContain("approved piece of the same family");
  // Seen with the real one: its image tool fails on a relative path.
  const sent = t.calls()[1].args[t.calls()[1].args.indexOf("-i") + 1];
  expect(isAbsolute(sent)).toBe(true);
  expect(t.calls()[1].prompt).toContain(`image 1 is ${sent}`);

  t.picture(sheet(80, 40, 2, 1));
  for (const n of [2, 3]) {
    expect(t.run("image", "draw", "ghoul", "--fault", "two lanterns").status).toBe(0);
    expect(t.takes()).toContain(`ghoul-${n}.png`);
  }
  expect(t.calls().at(-1).prompt).toContain("Image 1 has a fault: two lanterns");
  expect(t.run("image", "draw", "ghoul", "--fault", "three lanterns").text).toContain("change the approach");
  expect(t.run("image", "status").text).toContain("Codex calls: 4 used");
  expect(t.run("image", "draw", "logo").status).toBe(0);
  expect(t.calls().at(-1).args).not.toContain("-m");
  expect(t.calls().at(-1).prompt).toContain("spelled exactly: BATS");

  // A fresh copy of the repository, without the heavy takes, does not want to draw everything again.
  rmSync(join(t.game, "design/art/takes"), { recursive: true });
  expect(t.run("image", "status").text).toContain("most valuable first: sizeless strip");
  expect(t.run("image", "draw", "bat", "--fault", "three wings").text).toContain("ghoul-1.png is not in this copy");
});

test("art plan: --because goes ahead and the log keeps the reason", ({}, info) => {
  const t = setUp(info);
  expect(t.run("image", "draw", "bat", "--because", "it is the only | flying one\nin the game").status).toBe(0);
  expect(t.log()).toContain("drawn anyway because it is the only &#124; flying one in the game (its family has no approved sample");
  expect(t.run("image", "draw", "dragon", "--because", "asked just now").text).toContain("nothing to draw");
  expect(t.run("image", "draw", "dragon", "--because", "asked just now", "--text", "a dragon").status).toBe(0);
  expect(t.calls().at(-1).prompt).toContain("a dragon");
});

test("art plan: a picture made with code is kept apart and does not count as a take", ({}, info) => {
  const t = setUp(info);
  const { status, text } = t.run("code", "draw", "ghoul", "logo");
  expect(status).toBe(2);
  expect(text).toContain('Codex built "ghoul" with code');
  expect(t.calls()).toHaveLength(1);
  expect(t.takes()).toEqual(["ghoul-1.by-code.png", "ghoul-1.txt"]);
  expect(t.log()).toContain("| drawn with code |");
  expect(t.run("image", "draw", "ghoul").status).toBe(0);
  expect(t.takes()).toContain("ghoul-1.png");
});

test("art plan: without a session file the drawing is still kept, and said to be unsure", ({}, info) => {
  const t = setUp(info);
  const { status, text } = t.run("no-session", "draw", "ghoul");
  expect(status).toBe(0);
  expect(text).toContain("could not tell whether the image tool drew it");
  expect(t.takes()).toContain("ghoul-1.png");
  expect(t.log()).toContain("? → ?");
});

test("art plan: wrong shape, a painted background and bad cells are named", ({}, info) => {
  const t = setUp(info);
  const faults = (data) => {
    t.picture(data);
    return t.run("image", "draw", "ghoul", "--fault", "x", "--because", "test").text;
  };
  expect(faults(sheet(80, 80, 2, 1))).toContain("wrong shape: 80x80 is not 80:40");
  expect(faults(sheet(60, 30, 2, 1))).toContain("too small: 60x30");
  expect(faults(sheet(80, 40, 2, 1, (cell) => (cell === 1 ? 0 : 0.5)))).toContain("blank cell 1");
  expect(faults(sheet(80, 40, 2, 1, (cell) => (cell === 2 ? 1.1 : 0.5)))).toContain("touches the edge of cell 2");
  expect(faults(sheet(80, 40, 1, 1, () => 1.1))).toContain("the background is not flat #ff00ff");
});

test("art plan: when the quota ends it stops and leaves the list to go on with", ({}, info) => {
  const t = setUp(info);
  const { status, text } = t.run("quota", "draw", "ghoul", "logo");
  expect(status).toBe(3);
  expect(text).toContain("no quota left");
  expect(text).toContain("most valuable first: ghoul bat logo");
  expect(t.calls()).toHaveLength(1);
  expect(t.log()).toContain("| quota | ghoul | no quota |");
  expect(t.run("image", "status").text).toContain("Codex calls: 0 used");
  expect(t.run("image", "draw", "ghoul").status).toBe(0);
});

test("art plan: hostile names are refused and hostile words stay words", ({}, info) => {
  const t = setUp(info);
  for (const name of ["$(touch pwned)", "../../out", "a;touch pwned", "__proto__"]) expect(t.run("image", "draw", name, "--because", "x", "--text", "x").text).toContain("is not the id of a piece");
  expect(t.run("image", "approve", "__proto__", "--shot", "seen.png").text).toContain("no family");
  const plan = structuredClone(PLAN);
  plan.pieces[2].draw = "a logo $(touch pwned) `touch pwned`; touch pwned";
  writeFileSync(join(t.game, "design/art-plan.json"), JSON.stringify(plan));
  expect(t.run("image", "draw", "logo").status).toBe(0);
  expect(t.calls()[0].prompt).toContain("a logo $(touch pwned) `touch pwned`; touch pwned");
  expect(t.calls()[0].args.join(" ")).not.toContain("pwned");
  plan.pieces[2].id = "../logo";
  writeFileSync(join(t.game, "design/art-plan.json"), JSON.stringify(plan));
  expect(t.run("image", "plan").text).toContain("needs its own id");
  expect(readdirSync(t.game).sort()).toEqual(["design", "seen.png"]);
});

test("art plan: a copied skill folder works, and the guides that send there find it", ({}, info) => {
  const t = setUp(info);
  const skills = info.outputPath("elsewhere/.claude/skills");
  cpSync(join(import.meta.dirname, "../skills/plan-codex-art"), join(skills, "plan-codex-art"), { recursive: true });
  mkdirSync(join(t.game, "dev"));
  cpSync(join(skills, "plan-codex-art/kit/draw.mjs"), join(t.game, "dev/draw.mjs"));
  const done = spawnSync(process.execPath, ["dev/draw.mjs", "plan"], { cwd: t.game, encoding: "utf8" });
  expect(done.stdout).toContain("an estimate of 5 + 1");
  const read = (path) => readFileSync(join(import.meta.dirname, "..", path), "utf8");
  for (const file of ["CLAUDE.md", "INSTALL.md", ...["SKILL", "look", "generate", "team", "auto", "intake", "menus", "model-from-images"].map((name) => `skills/make-game/${name}.md`)]) {
    expect(read(file), file).toContain("plan-codex-art");
    expect(read(file), `${file} calls Codex on its own`).not.toMatch(/codex exec/);
  }
  // The plan in the guide is a plan the script takes.
  writeFileSync(join(t.game, "design/art-plan.json"), read("skills/plan-codex-art/SKILL.md").match(/```json\n([\s\S]+?)```/)[1]);
  mkdirSync(join(t.game, "design/art/seen"), { recursive: true });
  writeFileSync(join(t.game, "design/art/seen/sizes.png"), "");
  const example = spawnSync(process.execPath, ["dev/draw.mjs", "plan"], { cwd: t.game, encoding: "utf8" });
  expect(example.stdout).toContain("The plan is ready");
});
