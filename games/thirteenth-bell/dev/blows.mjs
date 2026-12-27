// Is there time to answer a blow? Films one of each kind at real speed, with nothing pressed, and measures on the clock of the page: when the
// sign is first DRAWN, when the last frame comes at which a guard or a dodge still saves you, and when the blow lands.   node dev/blows.mjs [pc side tall]
import { chromium } from "@playwright/test";
import { quiet } from "../../../skills/make-game/template/dev/quiet.mjs";
import { createServer } from "vite";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, ".."), out = resolve(root, "shots/blows"), asked = process.argv.slice(2), SIZES = { pc: [1280, 720], side: [844, 390], tall: [390, 844] }; mkdirSync(out, { recursive: true });
const server = await createServer({ root, logLevel: "error", server: { port: 0, hmr: false, watch: null }, cacheDir: `node_modules/.vite-blows-${process.pid}` }); await server.listen();
const base = `http://localhost:${server.httpServer.address().port}/?panel=0&seed=7&lang=en`, browser = await quiet(chromium).launch({ channel: "chromium", args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])] });
async function film(size, kind, embers) {
  const touch = size !== "pc", [width, height] = SIZES[size], context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch }), page = await context.newPage(), name = `${size}-${kind}-${embers}`;
  await page.goto(base); await page.waitForFunction(() => window.__game?.state.ready); if (touch) await page.touchscreen.tap(width / 2, 40);
  const r = await page.evaluate(async ({ kind, embers }) => {
    const g = window.__game; g.fight({ embers, need: 9 }); const w = g.world, c = document.getElementById("game"), rec = new MediaRecorder(c.captureStream(60), { mimeType: "video/webm", videoBitsPerSecond: 8e6 }), parts = []; rec.ondataavailable = (e) => parts.push(e.data);
    Object.assign(w.player, { x: 0, z: -30 }); Object.assign(w.foes[0], { x: 0.2, z: -27.7, state: "circle", t: 0, length: 0.8, blow: 1, kind: kind === "heavy" ? "light" : "heavy" }); g.input.yaw = Math.PI; w.player.yaw = Math.PI; g.tune.heavyChance = kind === "heavy" ? 2 : -2;
    rec.start(); const from = performance.now(), t = {}; let frames = 0;
    await new Promise((done) => { const look = () => { const f = w.foes[0], now = performance.now() - from; frames++; const sign = g.viewer.scene.getObjectByName("sign");
      if (f.state === "wind" && t.wind == null) t.wind = now; if (sign.userData.shown() && t.sign == null) t.sign = now; if (["wind", "blow"].includes(f.state) && !f.hit && t.sign != null) t.last = now; if (f.hit && t.lands == null) t.lands = now; if (t.lands != null && now > t.lands + 500 || now > 8000) return done(); requestAnimationFrame(look); }; requestAnimationFrame(look); });
    await new Promise((ok) => { rec.onstop = ok; rec.stop(); }); const buffer = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = ""; for (let i = 0; i < buffer.length; i += 8192) s += String.fromCharCode(...buffer.subarray(i, i + 8192));
    return { t, kind: w.foes[0].kind, wounds: w.wounds, fps: frames / ((performance.now() - from) / 1000), film: btoa(s) };
  }, { kind, embers });
  await context.close(); writeFileSync(`${out}/${name}.webm`, Buffer.from(r.film, "base64")); return { name, ...r, film: undefined };
}
let bad = 0;
for (const size of asked.length ? asked : Object.keys(SIZES)) for (const r of [await film(size, "light", 0), await film(size, "light", 5), await film(size, "heavy", 0), await film(size, "heavy", 5)]) {
  const s = (a, b) => ((r.t[b] - r.t[a]) / 1000).toFixed(2), ok = (r.t.last - r.t.sign) / 1000 >= 0.4 && r.name.includes(r.kind); if (!ok) bad++;
  console.log(`${r.name.padEnd(16)} ${r.kind.padEnd(6)} body starts → sign ${s("wind", "sign")} s   sign → last moment ${s("sign", "last")} s   sign → lands ${s("sign", "lands")} s   ${r.fps.toFixed(0)} fps${ok ? "" : "   TOO SHORT"}`);
  try { execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", `${out}/${r.name}.webm`, "-vf", `fps=12,trim=start=${Math.max(0, r.t.wind / 1000)}:end=${r.t.lands / 1000 + 0.3},scale=${size === "tall" ? 200 : 420}:-1,tile=${size === "tall" ? 8 : 5}x${size === "tall" ? 3 : 5}`, "-frames:v", "1", `${out}/${r.name}.png`]); } catch (e) { console.log("no sheet:", String(e.message).slice(0, 200)); }
}
await browser.close(); await server.close(); process.exit(bad ? 1 : 0); void rmSync;
