import { execFile, execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const kit = join(import.meta.dirname, "../skills/game-cinematics/kit/cinema.mjs");
const shot = { id: "01-sea", seconds: 1, how: "game", see: "the sea", camera: "still" };
const made = [];
test.afterEach(() => { for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true }); });
function list(extra) {
  made.push(mkdtempSync(join(tmpdir(), "cinema-")));
  const file = join(made.at(-1), "shots.json");
  writeFileSync(file, JSON.stringify({ title: "intro", size: [320, 180], fps: 12, budget: 1, rates: { fake: 0.1 }, shots: [shot], ...extra }));
  return file;
}
const run = (...args) => spawnSync(process.execPath, [kit, ...args], { encoding: "utf8" });

test("a shot list is priced with its retries, and stops over budget", () => {
  expect(run("check", list({})).status).toBe(0);
  const paid = { ...shot, id: "02-face", seconds: 4, how: "video", model: "fake", tries: 3, references: [kit] };
  const over = run("check", list({ shots: [shot, paid] }));
  expect(over.status).toBe(1);
  expect(over.stderr).toContain("$1.20 is over the budget of $1.00");
  const faults = run("check", list({ shots: [shot, { ...paid, id: "01-sea", tries: 1, model: "other", references: ["nope.png"] }] })).stderr;
  for (const text of ["used twice", 'no price for "other"', "missing reference nope.png"]) expect(faults).toContain(text);
});

test("in-game shots are filmed and joined at the right length", async () => {
  test.skip(spawnSync("ffmpeg", ["-version"]).status !== 0, "needs ffmpeg");
  const server = createServer((_, res) => res.end(`<style>body{margin:0}</style><body><script>window.__game={shot:(id,t)=>{document.body.style.background=id==="01-sea"?"rgb(0,0,"+Math.round(255*t)+")":"red"}}</script>`));
  await new Promise((done) => server.listen(0, done));
  const file = list({ shots: [shot, { ...shot, id: "02-sun", seconds: 2, trim: [0.5, 1.5] }] });
  const out = join(file, "../out");
  try {
    await new Promise((done, fail) =>
      execFile(process.execPath, [kit, "frames", file, `http://localhost:${server.address().port}`], (error) => error ? fail(error) : done()));
  } finally {
    server.close();
  }
  expect(run("cut", file, out).status).toBe(0);
  const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", join(out, "intro.mp4")], { encoding: "utf8" }));
  expect(seconds).toBeCloseTo(2, 1);
  expect(readFileSync(join(out, "intro.jpg")).length).toBeGreaterThan(100);
});
