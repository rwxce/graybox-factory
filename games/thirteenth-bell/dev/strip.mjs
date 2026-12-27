// A film strip of what the hands do, at real speed, from the running game.   node dev/strip.mjs <out.png> [--url http://localhost:5197/] [--size 1280x720] [--keys "q@300,q@4600"] [--from 0.2] [--to 6] [--fps 5] [--cols 6] [--night 1] [--touch]
// Keys: which, and at how many milliseconds. The film itself stays beside the picture (.webm).
import { chromium } from "@playwright/test";
import { quiet } from "../../../skills/make-game/template/dev/quiet.mjs";
import { execFileSync } from "node:child_process";
import { renameSync } from "node:fs";
import { dirname, resolve } from "node:path";
const args = process.argv.slice(2), flag = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args.splice(i, 2)[1]; }, has = (k) => { const i = args.indexOf(`--${k}`); if (i >= 0) args.splice(i, 1); return i >= 0; };
const touch = has("touch"), url = flag("url", "http://localhost:5197/"), [width, height] = flag("size", "1280x720").split("x").map(Number), keys = flag("keys", "q@300,q@4600").split(",").map((k) => k.split("@")), from = Number(flag("from", "0")), to = Number(flag("to", "6")), fps = Number(flag("fps", "5")), cols = Number(flag("cols", "6")), night = flag("night", "1"), setup = flag("eval", ""), out = resolve(args[0]);
const browser = await quiet(chromium).launch({ channel: "chromium", args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])] });
const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, recordVideo: { dir: dirname(out), size: { width, height } } }), page = await context.newPage(), born = Date.now(); page.on("pageerror", (e) => console.log("ERROR", e.message));
await page.goto(url); await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60000 }); await page.evaluate((n) => window.__game.start(Number(n) || n), night); if (setup) await page.evaluate(setup); if (touch) await page.touchscreen.tap(width * 0.7, height * 0.3); await page.addStyleTag({ content: "#control-panel { display: none !important; }" }); await page.waitForTimeout(1500);
const zero = Date.now(); for (const [key, at] of keys) { await page.waitForTimeout(Math.max(0, Number(at) - (Date.now() - zero))); if (touch) { const box = await page.locator({ q: '#touch [data-name="lamp"]', e: '#touch [data-name="hand"]', space: '#touch [data-name="dodge"]' }[key]).boundingBox(); await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); continue; }
  await page.evaluate((k) => { const code = { q: "KeyQ", e: "KeyE", space: "Space" }[k]; for (const type of ["keydown", "keyup"]) dispatchEvent(new KeyboardEvent(type, { code, bubbles: true })); }, key); }
await page.waitForTimeout(Math.max(0, to * 1000 - (Date.now() - zero) + 300)); const film = page.video(); await context.close(); await browser.close();
const raw = await film.path(), webm = out.replace(/\.png$/, ".webm"); renameSync(raw, webm); const start = (zero - born) / 1000 + from, count = Math.ceil((to - from) * fps);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(start), "-t", String(to - from), "-i", webm, "-vf", `fps=${fps},scale=${Math.round(1900 / cols)}:-1,tile=${cols}x${Math.ceil(count / cols)}:padding=3`, "-frames:v", "1", out]); console.log(out);
