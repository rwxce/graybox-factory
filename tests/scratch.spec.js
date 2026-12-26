import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// What the capture tools need only while they run goes when they end, however they end.
const root = join(import.meta.dirname, ".."), read = (file) => readFileSync(join(root, file), "utf8");
const TOOL = "skills/make-game/template/dev/scratch.mjs";
const left = (game) => readdirSync(join(game, ".context/testing")).filter((f) => f !== ".gitignore");

/** A worktree of the test's own, and a program in it that films something. */
function setUp(info) {
  const game = info.outputPath("game"), file = join(game, "film.mjs");
  mkdirSync(join(game, ".git"), { recursive: true });
  mkdirSync(join(game, "deep/er"), { recursive: true });
  const write = (end) => writeFileSync(file, `import { writeFileSync } from "node:fs"; import { join } from "node:path"; import { scratch } from ${JSON.stringify(join(root, TOOL))};
const dir = scratch("film"); writeFileSync(join(dir, "00001.png"), "x"); console.log(dir); ${end}`);
  return { game, file, write, env: { ...process.env, KEEP_FRAMES: "" } };
}

test("the frames go when a tool ends, fails or is stopped, and stay with KEEP_FRAMES=1", async ({}, info) => {
  const t = setUp(info), run = (env = {}) => spawnSync(process.execPath, [t.file], { cwd: join(t.game, "deep/er"), env: { ...t.env, ...env }, encoding: "utf8" });
  t.write("");
  expect(run().stdout).toContain(join(t.game, ".context/testing/film-"));
  expect(left(t.game)).toEqual([]);
  t.write('throw new Error("on purpose")');
  expect(run().status).toBe(1);
  expect(left(t.game)).toEqual([]);

  t.write("setInterval(() => {}, 1000)");
  for (const signal of process.platform === "win32" ? [] : ["SIGINT", "SIGTERM", "SIGHUP"]) {
    const child = spawn(process.execPath, [t.file], { cwd: t.game, env: t.env });
    await new Promise((ok) => child.stdout.once("data", ok));
    expect(left(t.game)).toHaveLength(1);
    const ended = new Promise((ok) => child.on("close", ok));
    child.kill(signal);
    expect(await ended).toBeGreaterThan(128);
    expect(left(t.game), signal).toEqual([]);
  }

  t.write("");
  expect(run({ KEEP_FRAMES: "1" }).stderr).toContain("kept: ");
  expect(readdirSync(join(t.game, ".context/testing", left(t.game)[0]))).toEqual(["00001.png"]);
  expect(readFileSync(join(t.game, ".context/testing/.gitignore"), "utf8")).toBe("*\n");
});

test("the kits that are copied alone carry the same code", () => {
  const code = read(TOOL).slice(read(TOOL).indexOf("/** The folder")).replaceAll("export function", "function").trim();
  for (const kit of ["skills/plan-codex-art/kit/draw.mjs", "skills/game-cinematics/kit/cinema.mjs", "skills/make-game/kit/record-clip.mjs"]) expect(read(kit), kit).toContain(code);
});

test("a cinematic that fails half way leaves no frames", async ({}, info) => {
  const t = setUp(info), shots = join(t.game, "shots.json");
  writeFileSync(shots, JSON.stringify({ title: "x", size: [160, 90], fps: 4, budget: 0, shots: [{ id: "sea", seconds: 2, how: "game", see: "the sea", camera: "still" }] }));
  // The same scene breaks at the middle of the shot.
  const server = createServer((_, res) => res.end("<script>let n=0;window.__game={shot(){if(++n>5)throw new Error('on purpose')}}</script>"));
  await new Promise((ok) => server.listen(0, ok));
  try {
    const { code, text } = await new Promise((ok) => {
      let text = "";
      const child = spawn(process.execPath, [join(root, "skills/game-cinematics/kit/cinema.mjs"), "frames", shots, `http://localhost:${server.address().port}`], { cwd: t.game, env: t.env });
      child.stderr.on("data", (d) => (text += d));
      child.on("close", (code) => ok({ code, text }));
    });
    expect(code, text).toBe(1);
    expect(text).toContain("on purpose");
  } finally { server.close(); }
  expect(existsSync(join(t.game, "sea/first.png"))).toBe(true);
  expect(left(t.game)).toEqual([]);
});

test("a recorded clip is one file where it was asked for, and nothing if it fails", async ({}, info) => {
  const t = setUp(info), out = join(t.game, "clips"), server = createServer((_, res) => res.end("<script>window.__game={state:{ready:true},setInput(){}}</script>"));
  await new Promise((ok) => server.listen(0, ok));
  const record = (plan) => new Promise((ok) => spawn(process.execPath, [join(root, "skills/make-game/kit/record-clip.mjs"), `http://localhost:${server.address().port}`, join(out, "a.webm"), "1", plan], { cwd: t.game, env: t.env }).on("close", ok));
  try {
    expect(await record("no such plan")).toBe(1);
    expect(readdirSync(out)).toEqual([]);
    expect(await record("forward")).toBe(0);
    expect(readdirSync(out)).toEqual(["a.webm"]);
    expect(readFileSync(join(out, "a.webm")).length).toBeGreaterThan(100);
  } finally { server.close(); }
  expect(left(t.game)).toEqual([]);
});
