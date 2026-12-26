// The free parts of a cinematic: check and price a shot list, render its frames from the game, and join the takes.
//   node cinema.mjs check  shots.json
//   node cinema.mjs frames shots.json http://localhost:4173     needs @playwright/test in the game, and ffmpeg
//   node cinema.mjs cut    shots.json public/cinematics         needs ffmpeg
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const [command, file, target] = process.argv.slice(2);
if (!["check", "frames", "cut"].includes(command) || !file || (command !== "check" && !target)) {
  console.error("usage: cinema.mjs check <shots.json> | frames <shots.json> <url> | cut <shots.json> <folder>");
  process.exit(2);
}
const { title = "cinematic", size = [1280, 720], fps = 24, budget = 0, rates = {}, shots = [] } = JSON.parse(readFileSync(file, "utf8"));
const folder = (shot) => join(dirname(resolve(file)), shot.id);
const ffmpeg = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: ["ignore", "ignore", "inherit"] });

/** The folder for temporary things of this worktree. Outside git there is no worktree: then it is in the system's temporary folder. */
function testing() {
  let root = process.cwd();
  while (!existsSync(join(root, ".git")) && dirname(root) !== root) root = dirname(root);
  const home = existsSync(join(root, ".git")) ? join(root, ".context/testing") : join(tmpdir(), "graybox-testing");
  mkdirSync(home, { recursive: true });
  if (!existsSync(join(home, ".gitignore"))) writeFileSync(join(home, ".gitignore"), "*\n");
  return home;
}

/** A new folder that goes when this program ends, also when it fails or is stopped. KEEP_FRAMES=1 keeps it, and says where it is. */
function scratch(name, home = testing()) {
  const dir = mkdtempSync(join(home, `${name}-`));
  process.on("exit", () => (process.env.KEEP_FRAMES ? console.error(`kept: ${dir}`) : rmSync(dir, { recursive: true, force: true, maxRetries: 5 })));
  for (const [signal, code] of [["SIGHUP", 129], ["SIGINT", 130], ["SIGTERM", 143]]) process.once(signal, () => process.exit(code));
  return dir;
}

const faults = [];
if (!/^[\w-]+$/.test(title)) faults.push(`title "${title}": use letters, numbers and dashes`);
if (!shots.length) faults.push("the list has no shots");
let total = 0, length = 0;
const lines = [];
for (const [i, s] of shots.entries()) {
  const name = s.id ?? `shot ${i + 1}`;
  if (!/^[\w-]+$/.test(s.id ?? "")) faults.push(`${name}: needs an id of letters, numbers and dashes`);
  if (shots.findIndex((o) => o.id === s.id) !== i) faults.push(`${name}: that id is used twice`);
  if (!(s.seconds > 0)) faults.push(`${name}: needs its length in seconds`);
  if (!s.see || !s.camera) faults.push(`${name}: say what we see and what the camera does`);
  if (!["game", "blender", "video"].includes(s.how)) faults.push(`${name}: how must be game, blender or video`);
  if (s.trim && !(s.trim[0] >= 0 && s.trim[1] > s.trim[0])) faults.push(`${name}: trim must be [from, to] in seconds`);
  for (const r of s.references ?? []) if (!existsSync(r)) faults.push(`${name}: missing reference ${r}`);
  let cost = 0;
  if (s.how === "video") {
    if (!(rates[s.model] > 0)) faults.push(`${name}: no price for "${s.model}" in rates`);
    else cost = s.seconds * rates[s.model] * (s.tries ?? 3);
    if (!s.references?.length) faults.push(`${name}: a generated shot needs references`);
  }
  total += cost;
  length += s.trim ? s.trim[1] - s.trim[0] : s.seconds || 0;
  lines.push(`${name.padEnd(20)} ${String(s.seconds).padStart(4)} s  ${String(s.how).padEnd(8)} ${cost ? `$${cost.toFixed(2)} for ${s.tries ?? 3} tries` : "free"}`);
}
if (total > budget) faults.push(`$${total.toFixed(2)} is over the budget of $${Number(budget).toFixed(2)}`);

if (command === "check") {
  console.log(`${lines.join("\n")}\n${title}: ${length.toFixed(1)} s, up to $${total.toFixed(2)} of $${Number(budget).toFixed(2)}`);
  for (const f of faults) console.error(`- ${f}`);
  process.exit(faults.length ? 1 : 0);
}

if (command === "frames") {
  const { chromium } = createRequire(join(process.cwd(), "package.json"))("@playwright/test");
  const browser = await chromium.launch({ args: process.platform === "darwin" ? ["--use-angle=metal"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
    await page.goto(target);
    await page.waitForFunction(() => typeof window.__game?.shot === "function", null, { timeout: 60_000 })
      .catch(() => { throw new Error("the game has no window.__game.shot(id, t); see step 2 of the skill"); });
    const shoot = async (shot, t, path) => {
      await page.evaluate(([id, at]) => window.__game.shot(id, at), [shot.id, t]);
      await page.screenshot({ path });
    };
    for (const shot of shots) {
      if (shot.how === "blender") continue;
      mkdirSync(folder(shot), { recursive: true });
      await shoot(shot, 0, join(folder(shot), "first.png"));
      await shoot(shot, 1, join(folder(shot), "last.png"));
      if (shot.how === "game") {
        const work = scratch(`shot-${shot.id}`);
        const count = Math.max(2, Math.round(shot.seconds * fps));
        for (let i = 0; i < count; i++) await shoot(shot, i / (count - 1), join(work, `${String(i).padStart(5, "0")}.png`));
        ffmpeg("-framerate", String(fps), "-i", join(work, "%05d.png"), "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", join(folder(shot), "take.mp4"));
        if (!process.env.KEEP_FRAMES) rmSync(work, { recursive: true }); // now, and not when the last shot is done
      }
      console.log(`${shot.id}: ${folder(shot)}`);
    }
  } finally {
    await browser.close();
  }
}

if (command === "cut") {
  const missing = shots.filter((s) => !existsSync(join(folder(s), "take.mp4")));
  if (missing.length) {
    console.error(`no take.mp4 yet for: ${missing.map((s) => s.id).join(", ")}`);
    process.exit(1);
  }
  mkdirSync(target, { recursive: true });
  const out = join(target, title);
  const [w, h] = size;
  const parts = shots.map((s, i) => `[${i}:v]${s.trim ? `trim=${s.trim[0]}:${s.trim[1]},setpts=PTS-STARTPTS,` : ""}scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1,fps=${fps},format=yuv420p[v${i}]`);
  ffmpeg(...shots.flatMap((s) => ["-i", join(folder(s), "take.mp4")]),
    "-filter_complex", `${parts.join(";")};${shots.map((_, i) => `[v${i}]`).join("")}concat=n=${shots.length}:v=1[v]`,
    "-map", "[v]", "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-movflags", "+faststart", `${out}.mp4`);
  ffmpeg("-i", `${out}.mp4`, "-frames:v", "1", "-q:v", "3", `${out}.jpg`);
  console.log(`${out}.mp4`);
}
