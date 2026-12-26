import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const [url = "http://localhost:4174", out = "clips/clip.webm", seconds = "8", script = "forward"] = process.argv.slice(2);
const size = { width: 1080, height: 1920 };
mkdirSync(dirname(resolve(out)), { recursive: true });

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

const dir = scratch("clip");

const plans = {
  forward: [{ ms: 6000, input: { forward: 1 } }],
  wander: [
    { ms: 2000, input: { forward: 1 } },
    { ms: 1200, input: { forward: 1, steer: 1 } },
    { ms: 2000, input: { forward: 1 } },
    { ms: 1200, input: { forward: 1, steer: -1 } },
  ],
};

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const context = await browser.newContext({ viewport: size, recordVideo: { dir, size } });
const page = await context.newPage();
await page.goto(url);
await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60_000 });
const deadline = Date.now() + Number(seconds) * 1000;
const plan = existsSync(script) ? JSON.parse(readFileSync(script, "utf8")) : plans[script];
if (!plan) throw new Error(`unknown plan "${script}": pass a preset (${Object.keys(plans)}) or a JSON file of {ms, input} steps`);
for (const step of plan) {
  if (Date.now() > deadline) break;
  await page.evaluate((i) => window.__game.setInput(i), step.input);
  await page.waitForTimeout(Math.min(step.ms, deadline - Date.now()));
}
await page.waitForTimeout(Math.max(0, deadline - Date.now()));
const video = page.video();
await context.close();
await browser.close();
copyFileSync(await video.path(), out);
console.log(`clip saved: ${out}`);
