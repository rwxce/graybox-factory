// The opening as a sheet of pictures, held still at each time.   node dev/film.mjs <out.png> [--size 960x540] [--shots ebb,grip | all] [--at 0.1,0.5,0.9] [--cols 3] [--touch] [--port 5197]
import { chromium } from "@playwright/test";
import { quiet } from "../../../skills/make-game/template/dev/quiet.mjs";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SHOTS } from "../src/film.js";
const args = process.argv.slice(2), flag = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args.splice(i, 2)[1]; };
const [width, height] = flag("size", "960x540").split("x").map(Number), which = flag("shots", "all"), at = flag("at", "0.08,0.5,0.95").split(",").map(Number), cols = Number(flag("cols", at.length)), port = flag("port", "5197"), touch = args.includes("--touch");
const dir = mkdtempSync(join(tmpdir(), "tb-film-")), browser = await quiet(chromium).launch({ channel: "chromium", args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])] });
const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch }); let bad = 0, n = 0; page.on("pageerror", (e) => { bad++; console.log("ERROR", e.stack.slice(0, 700)); }); page.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 1500)));
await page.goto(`http://localhost:${port}/?panel=0`); await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60000 });
for (const s of SHOTS.filter((q) => which === "all" || which.split(",").includes(q.id))) for (const k of at) {
  await page.evaluate(([id, t]) => window.__game.film(id, t), [s.id, s.long * k]); if (touch) await page.evaluate(() => window.__game.thumbs()); await page.waitForTimeout(350); await page.screenshot({ path: join(dir, `${String(n++).padStart(3, "0")}.png`) });
}
await browser.close(); execFileSync("ffmpeg", ["-v", "error", "-y", "-i", join(dir, "%03d.png"), "-vf", `tile=${cols}x${Math.ceil(n / cols)}:padding=6:color=white`, "-frames:v", "1", args[0]]); console.log(args[0], n); process.exit(bad ? 1 : 0);
