// The fight with real input on the real graphics card: a held mouse and keys, then fingers on an emulated phone. Nothing is scripted
// but the eyes: it reads the pose from the game's state, waits like a person, and presses real buttons.   node dev/hands-on.mjs [grey]
import { chromium } from "@playwright/test";
import { quiet } from "../../../skills/make-game/template/dev/quiet.mjs";
import { createServer } from "vite";
import { resolve } from "node:path";
const grey = process.argv.includes("grey") ? "&grey" : "", server = await createServer({ root: resolve(import.meta.dirname, ".."), logLevel: "error", server: { port: 0, hmr: false, watch: null }, cacheDir: `node_modules/.vite-hands-${process.pid}` }); await server.listen();
const base = `http://localhost:${server.httpServer.address().port}/?panel=0&seed=7${grey}`, browser = await quiet(chromium).launch({ channel: "chromium", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const look = (page) => page.evaluate(() => { const g = window.__game, w = g.world; if (!w) return null; const p = w.player, f = w.foes.filter((q) => !["gone", "spared", "ending"].includes(q.state)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; return { mode: g.state.mode, wounds: w.wounds, spared: w.spared, outcome: w.outcome, embers: w.embers, counts: g.feel.counts, ms: g.frameMs, f: f && { state: f.state, kind: f.kind, left: f.length - f.t, t: f.t, missed: f.missed, d: Math.hypot(f.x - p.x, f.z - p.z), off: Math.atan2(Math.sin(Math.atan2(-(f.x - p.x), -(f.z - p.z)) - p.yaw), Math.cos(Math.atan2(-(f.x - p.x), -(f.z - p.z)) - p.yaw)) } }; });
async function play(name, page, hands) {
  const errors = []; page.on("pageerror", (e) => errors.push(e.message)); await page.goto(base); await page.waitForFunction(() => window.__game?.state.ready); await hands.start(); await page.evaluate(() => window.__game.fight()); await page.waitForTimeout(120); await hands.ready?.();
  let shot = 0, answered = ""; const from = Date.now(); let s;
  while (Date.now() - from < 45_000) {
    s = await look(page); if (!s || s.outcome || s.spared) break; const f = s.f; if (!f) break;
    if (Math.abs(f.off) > 0.12) { await hands.turn(f.off); if (process.argv.includes("-v")) console.log(name, "turn", f.off.toFixed(2), "->", (await look(page)).f?.off.toFixed(2)); }
    if (f.state === "wind") { const key = `${f.kind}${Math.round((Date.now() + f.left * 1000) / 400)}`; if (f.kind === "light" && f.left < 0.24 && answered !== key) { answered = key; await hands.tap("guard"); } else if (f.kind === "heavy" && f.left < 0.2 && answered !== key) { answered = key; await hands.tap("dodge"); } }
    else if ((f.state === "open" || (f.state === "rest" && f.missed)) && f.d < 2.9) { await hands.tap("strike"); if (process.argv.includes("-v")) console.log(name, JSON.stringify(f)); if (!shot) { shot = 1; await page.screenshot({ path: `shots/hands-on-${name}.png` }); } }
    else if (f.state === "kneel") { if (f.d > 2.3) await hands.walk(200); else await hands.hold("hand", 1100); }
    else if (f.d > 3 && ["open", "rest"].includes(f.state)) await hands.walk(150);
    await page.waitForTimeout(12);
  }
  console.log(name, JSON.stringify({ seconds: (Date.now() - from) / 1000, wounds: s?.wounds, spared: s?.spared, outcome: s?.outcome, parries: s?.counts.parry, breaks: s?.counts.break, slips: s?.counts.slip, blocks: s?.counts.block, guards: s?.counts.guard, dodges: s?.counts.dodge, swings: s?.counts.swing, clangs: s?.counts.clang, off: s?.f?.off, errors })); return s?.spared === 1 && !errors.length;
}
async function computer() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); let x = 640; const KEY = { guard: "right", strike: "left" };
  return play("computer", page, { async start() { await page.mouse.click(640, 360); }, async turn(off) { x -= off * 1000 / 2.1; await page.mouse.move(x, 360); }, async tap(b) { if (KEY[b]) { await page.mouse.down({ button: KEY[b] }); await page.waitForTimeout(70); await page.mouse.up({ button: KEY[b] }); } else { await page.keyboard.down("KeyD"); await page.keyboard.press("Space", { delay: 50 }); await page.keyboard.up("KeyD"); } }, async hold(b, ms) { await page.keyboard.down("KeyE"); await page.waitForTimeout(ms); await page.keyboard.up("KeyE"); }, async walk(ms) { await page.keyboard.down("KeyW"); await page.waitForTimeout(ms); await page.keyboard.up("KeyW"); } });
}
async function phone() {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), page = await context.newPage(), cdp = await context.newCDPSession(page);
  const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
  const spots = {}, at = async (b) => { if (spots[b]) return spots[b]; const q = await page.locator(`#touch button[data-name="${b}"]`).boundingBox(); if (!q) { await page.screenshot({ path: "shots/hands-on-lost.png" }); console.log("no buttons:", await page.evaluate(() => [window.__game.menu.screen, window.__game.state.mode, document.getElementById("touch").hidden, document.pointerLockElement?.id])); } return (spots[b] = [q.x + q.width / 2, q.y + q.height / 2, 3]); };
  const drag = async (x, y, dx, dy, ms = 0) => { await touch("touchStart", [[x, y, 1]]); await touch("touchMove", [[x + dx / 2, y + dy / 2, 1]]); await touch("touchMove", [[x + dx, y + dy, 1]]); if (ms) await page.waitForTimeout(ms); await touch("touchEnd", []); };
  return play("phone", page, { async start() {}, async ready() { for (const b of ["guard", "strike", "dodge", "hand"]) await at(b); }, async turn(off) { const w = -off * 1000 / 5.2; await drag(520, 150, Math.max(-150, Math.min(150, w)), 0); }, async tap(b) { const p = await at(b); if (b === "dodge") { await touch("touchStart", [[120, 280, 1]]); await touch("touchMove", [[165, 280, 1]]); await touch("touchStart", [[165, 280, 1], p]); await page.waitForTimeout(60); await touch("touchEnd", []); } else { await touch("touchStart", [p]); await page.waitForTimeout(70); await touch("touchEnd", []); } }, async hold(b, ms) { await touch("touchStart", [await at(b)]); await page.waitForTimeout(ms); await touch("touchEnd", []); }, async walk(ms) { await drag(120, 290, 0, -44, ms); } });
}
const ok = await Promise.all([computer(), phone()]); await browser.close(); await server.close(); console.log(ok.every(Boolean) ? "both hands win the fight" : "FAILED"); process.exit(ok.every(Boolean) ? 0 : 1);
