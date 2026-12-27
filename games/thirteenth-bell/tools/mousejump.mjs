// After the map or the pause closes, does the first small movement of the mouse turn the view by more than it should?
// "the hand 3000 px away" is what only a simulated mouse can do: lie far outside the screen when the page takes it again.
// Trusted mouse events and a real pointer lock in Chromium.   node tools/mousejump.mjs
import { chromium } from "@playwright/test";
import { quiet } from "../../../skills/make-game/template/dev/quiet.mjs";
import { createServer } from "vite";
import { resolve } from "node:path";
import { rmSync } from "node:fs";
const root = resolve(import.meta.dirname, ".."), server = await createServer({ root, logLevel: "error", server: { port: 0, hmr: false, watch: null }, cacheDir: `node_modules/.vite-mouse-${process.pid}` }); await server.listen(); // its own, or somebody saving a file reloads the page
const url = `http://localhost:${server.httpServer.address().port}/`, args = ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])];
let bad = 0;
await Promise.all([["map, Tab", ["Tab"], ["Tab"]], ["map, Escape", ["Tab"], ["Escape"]], ["map, click", ["Tab"], "click"], ["pause, click", ["Escape"], "click"]].map(async ([how, open, close]) => { const b = await quiet(chromium).launch({ channel: "chromium", args }); for (const far of [0, 3000]) for (const wait of [30, 2500]) {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); await p.goto(`${url}?panel=0&seed=7&lang=en`); await p.waitForFunction(() => window.__game?.state.ready);
  await p.evaluate(() => { window.__game.start(2); window.__game.world.foes.length = 0; }); await p.mouse.move(640, 360); await p.waitForTimeout(500); await p.mouse.click(640, 360); await p.waitForTimeout(500);
  const yaw = () => p.evaluate(() => [window.__game.input.yaw, window.__game.input.pitch]), nudge = async (x, y) => { const a = await yaw(); await p.mouse.move(x, y); await p.waitForTimeout(60); const z = await yaw(); return Math.hypot(z[0] - a[0], z[1] - a[1]) * 57.3; };
  for (let i = 1; i <= far / 60; i++) await p.mouse.move(700 + i * 60, 380); await p.mouse.move(700 + far, 380); await p.waitForTimeout(300); const before = await nudge(710 + far, 380), locked = await p.evaluate(() => !!document.pointerLockElement);
  for (const k of open) await p.keyboard.press(k); await p.waitForTimeout(700); const during = await p.evaluate(() => [window.__game.menu.screen, !!document.pointerLockElement]); let x = 710 + far, y = 380;
  if (close === "click") { const q = await p.evaluate(() => { const e = [...document.querySelectorAll("#menu button")].find((n) => /close|continue|back|go on|resume/i.test(n.textContent)) ?? document.querySelector("#menu button"), r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); if (during[1]) { const at = [640, 108]; await p.mouse.move(x + q[0] - at[0], y + q[1] - at[1]); x += q[0] - at[0]; y += q[1] - at[1]; } else { await p.mouse.move(...q); [, y] = q; x = far ? 710 + far : q[0]; } await p.waitForTimeout(100); await p.mouse.down(); await p.waitForTimeout(40); await p.mouse.up(); } else for (const k of close) await p.keyboard.press(k);
  await p.waitForTimeout(wait); const screen = await p.evaluate(() => window.__game.menu.screen), a = await nudge(x + 10, y), c = await nudge(x + 20, y), jump = a > before * 2 + 1; if (jump) bad++;
  console.log(`${how.padEnd(13)} the hand ${String(far).padStart(4)} px away  wait ${String(wait).padStart(4)}  held ${locked}  during ${during}  after ${screen}  10 px before ${before.toFixed(1)}°  first after ${a.toFixed(1)}°  second ${c.toFixed(1)}°${jump ? "   JUMPS" : ""}`); await p.context().close();
} await b.close(); }));
await server.close(); rmSync(resolve(root, `node_modules/.vite-mouse-${process.pid}`), { recursive: true, force: true }); process.exit(bad ? 1 : 0);
