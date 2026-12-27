// The look check: the game's target shots next to their references, on the real graphics card,
// and a gate on the critic's scores. Run it from the game's folder (it uses the game's @playwright/test).
//
//   node dev/look.mjs shots <url> [design/look/shots.json]   pictures and side-by-sides in design/look/check/
//   node dev/look.mjs gate                                   passes only if every list clears the bar: shots.json and, if there is one, shots-phone.json
//   node dev/look.mjs gate design/look/shots-phone.json      one list alone, on the way
//
// Another list has folder and scores of its own, so the phone and the computer can run at once: shots-phone.json saves its
// pictures in check/phone/ and is scored in score-phone.json.
//
// The game exposes window.__game.view(id): it puts the camera, the player and the world in that shot's moment,
// may return a promise, and leaves the scene ready to draw. The rules are in the make-game skill, look.md.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { quiet } from "./quiet.mjs";

const [command, ...args] = process.argv.slice(2);
const CRITERIA = ["reads", "palette", "light", "depth", "finish"];

function load(file) {
  const plan = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(plan.shots) || plan.shots.length === 0) throw new Error(`${file}: needs a "shots" list`);
  for (const shot of plan.shots) if (!shot.id || !(shot.ref || shot.see)) throw new Error(`${file}: every shot needs an "id", and a "ref" picture or the words in "see"`);
  return plan;
}

/** Where a list keeps its things. shots.json is the main one and has them where they always were. */
function places(file) {
  const list = basename(file, ".json").replace(/^shots(-|$)/, "");
  return { out: join(dirname(file), "check", list), scoreFile: join(dirname(file), list ? `score-${list}.json` : "score.json") };
}

const dataUrl = (file) => `data:image/${extname(file).slice(1).replace("jpg", "jpeg")};base64,${readFileSync(file).toString("base64")}`;

// The real GPU per system. Headless Chromium's default is SwiftShader: fine for rules, wrong for judging a look.
const ANGLE = { darwin: "metal", win32: "d3d11", linux: "vulkan" };

async function shots(url, file) {
  if (!url) throw new Error("usage: look.mjs shots <url> [design/look/shots.json]");
  const plan = load(file);
  const [width, height] = plan.size ?? [1280, 720];
  const { out } = places(file);
  mkdirSync(out, { recursive: true });

  const browser = await quiet(chromium).launch({
    channel: "chromium",
    args: ["--enable-gpu", "--ignore-gpu-blocklist", `--use-angle=${ANGLE[process.platform] ?? "default"}`],
  });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60_000 });

  const gpu = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown";
  });
  const software = /swiftshader|llvmpipe|software/i.test(gpu);
  console.log(`graphics: ${gpu}`);
  if (software && !args.includes("--software")) {
    await browser.close();
    throw new Error("this browser draws without the graphics card, so the pictures would not show the real look. Run it on a machine with a GPU, or pass --software to go on anyway and say so to the critic.");
  }

  const ids = await page.evaluate(() => typeof window.__game.view);
  if (ids !== "function") throw new Error("the game has no window.__game.view(id): add it first (look.md)");

  for (const shot of plan.shots) {
    await page.evaluate((id) => window.__game.view(id), shot.id);
    // Two frames, so the shot's camera and any post-processing have drawn at least once.
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.screenshot({ path: join(out, `${shot.id}.game.png`) });
  }

  // One side-by-side per shot, reference on the left, and one sheet with all of them.
  // A shot written only in words is shown next to the style picture, if there is one.
  const reference = (shot) => {
    const picture = shot.ref ?? plan.style;
    return picture ? `<figure><img src="${dataUrl(resolve(picture))}"><figcaption>${shot.ref ? "reference" : "style of the game, another moment: compare light and colour, and the scene with the words above"}</figcaption></figure>` : "";
  };
  const row = (shot) => `
    <section><h2>${shot.id}</h2><p>${shot.see ?? ""}</p>
      <div>${reference(shot)}
      <figure><img src="${dataUrl(join(out, `${shot.id}.game.png`))}"><figcaption>game</figcaption></figure></div>
    </section>`;
  const style = `<style>body{margin:0;padding:24px;background:#1b1b1b;color:#eee;font:15px system-ui}
    section{margin-bottom:28px}h2{margin:0 0 4px}p{margin:0 0 10px;color:#bbb}
    div{display:grid;grid-template-columns:1fr 1fr;gap:12px}figure{margin:0}img{width:100%;display:block}
    figcaption{color:#999;margin-top:4px}</style>`;
  const sheet = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  for (const shot of plan.shots) {
    await sheet.setContent(style + row(shot));
    await sheet.screenshot({ path: join(out, `${shot.id}.side.png`), fullPage: true });
  }
  await sheet.setContent(style + plan.shots.map(row).join(""));
  await sheet.screenshot({ path: join(out, "sheet.png"), fullPage: true });
  await browser.close();

  writeFileSync(join(out, "graphics.txt"), `${gpu}\n${software ? "SOFTWARE: the critic must not judge light or finish from these.\n" : ""}`);
  if (errors.length) console.warn(`page errors:\n${errors.join("\n")}`);
  console.log(`saved ${plan.shots.length} side-by-sides and sheet.png in ${out}`);
}

function gate(file) {
  const plan = load(file);
  const bar = plan.pass ?? 4;
  const { out, scoreFile } = places(file);
  const sheet = join(out, "sheet.png");
  const problems = [];
  if (!existsSync(sheet)) problems.push("no pictures yet: run look.mjs shots first");
  if (!existsSync(scoreFile)) problems.push(`no ${scoreFile}: the critic has not scored this build`);
  else if (existsSync(sheet) && statSync(scoreFile).mtimeMs < statSync(sheet).mtimeMs) problems.push(`${basename(scoreFile)} is older than the pictures: the critic must score the new ones`);
  if (problems.length === 0) {
    const score = JSON.parse(readFileSync(scoreFile, "utf8"));
    for (const shot of plan.shots) {
      const s = score.shots?.[shot.id];
      if (!s) {
        problems.push(`${shot.id}: not scored`);
        continue;
      }
      for (const c of CRITERIA) if (!(s[c] >= bar)) problems.push(`${shot.id}: ${c} is ${s[c] ?? "missing"}, needs ${bar}`);
      for (const f of s.faults ?? []) if (f.serious) problems.push(`${shot.id}: serious fault left: ${f.what}`);
    }
  }
  const name = basename(file);
  if (problems.length) console.error(`look gate, ${name}: not yet\n${problems.join("\n")}`);
  else console.log(`look gate, ${name}: every shot scores ${bar} or more on ${CRITERIA.join(", ")}, no serious fault left`);
  return problems.length === 0;
}

const MAIN = "design/look/shots.json", PHONE = "design/look/shots-phone.json";
const named = (i) => args.filter((a) => !a.startsWith("--"))[i];
if (command === "shots") await shots(args[0], resolve(named(1) ?? MAIN));
else if (command === "gate") {
  const lists = named(0) ? [named(0)] : [MAIN, PHONE].filter((f, i) => i === 0 || existsSync(f));
  const passed = lists.map((f) => gate(resolve(f))); // all of them, so one red list does not hide the other
  if (passed.includes(false)) process.exitCode = 1;
  else if (named(0) && resolve(named(0)) !== resolve(MAIN) || existsSync(PHONE) && lists.length === 1) console.log("this is one list alone: the gate is look.mjs gate, without a name");
} else {
  console.error("usage: look.mjs shots <url> [shots.json] | look.mjs gate [shots.json]");
  process.exit(1);
}
