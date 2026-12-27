// Pictures of any page of the dev server on the real graphics card.   node dev/shot.mjs <out.png> "<path?query>" [--size 1280x720] [--port 5199] [--wait ms] [--eval "js"]
// Several at once: repeat out and path. Starts its own server (no reload when somebody else saves), closes it at the end.
import { chromium } from "@playwright/test";
import { quiet } from "../../../skills/make-game/template/dev/quiet.mjs";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createServer } from "vite";
const args = process.argv.slice(2), flag = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args.splice(i, 2)[1]; };
const [width, height] = flag("size", "1280x720").split("x").map(Number), wait = Number(flag("wait", "300")), code = flag("eval", ""), url = flag("url", "");
let server, base = url; if (!base) { server = await createServer({ root: resolve(import.meta.dirname, ".."), logLevel: "error", server: { port: 0, hmr: false, watch: null }, cacheDir: `node_modules/.vite-${process.pid}` }); await server.listen(); base = `http://localhost:${server.httpServer.address().port}/`; }
const browser = await quiet(chromium).launch({ channel: "chromium", args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])] });
let bad = 0;
for (let i = 0; i + 1 < args.length; i += 2) {
  const page = await browser.newPage({ viewport: { width, height } }); page.on("pageerror", (e) => { bad++; console.log("ERROR", e.message); }); page.on("console", (m) => { if (["error", "warning"].includes(m.type())) console.log(m.type(), m.text().slice(0, 900)); });
  await page.goto(base + args[i + 1]); await page.waitForFunction(() => window.ready || window.__game?.state.ready, null, { timeout: 60000 }).catch(() => { bad++; console.log("never ready:", args[i + 1]); });
  if (code) console.log(JSON.stringify(await page.evaluate(code)) ?? ""); await page.waitForTimeout(wait);
  mkdirSync(dirname(resolve(args[i])), { recursive: true }); await page.screenshot({ path: args[i] }); console.log(args[i]); await page.close();
}
await browser.close(); await server?.close(); process.exit(bad ? 1 : 0);
