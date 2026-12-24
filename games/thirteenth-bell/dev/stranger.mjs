// The hands of a stranger: plays the one-file build with a held mouse and keys, or with fingers, and time stands still between commands,
// so whoever plays can think. While a command runs, the game runs at its real speed.
//   node dev/stranger.mjs open <name> pc|side|tall [ca|es|en] [--run "js"]     opens dist/ThirteenthBell.html (a copy)
//   node dev/stranger.mjs do <name> <commands…>                                 node dev/stranger.mjs close <name>
// Every `do` prints the picture of the moment where time stopped.
import { chromium } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, openSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
const HELP = `commands, as many as you like in one line; they happen one after another while the game runs:
  press "words on a button"     click or tap it
  wait <ms>                     let time pass
  film <pictures> <ms apart>    let time pass and get all those moments in one numbered sheet: the way to see movement
 computer:
  click x,y                     take the pointer there and click
  look <right> <down>           move the mouse, in pixels (about 750 is a quarter turn); negative is left and up
  left [ms]   right [ms]        a mouse button, a click or held
  key <KeyA+KeyB> [ms]          keys, tapped or held together (KeyA to KeyZ, Digit1, Space, Escape, Enter, ShiftLeft, ControlLeft, ArrowUp…)
  down <KeyA | left | right>    keep it down while the next commands happen        up    let everything go
 phone:
  tap x,y [ms]                  a finger, tapped or held
  slide x,y x,y [ms]            a finger that moves in that time and lets go
  down x,y [x,y]                a finger that stays down (moved to the second place) while the next commands happen     up`;
const HOME = join(tmpdir(), "thirteenth-strangers"), [cmd, name, ...rest] = process.argv.slice(2), file = (n) => join(HOME, `${n}.json`), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function session() {
  const [kind, lang = "en", js = ""] = rest, page0 = join(HOME, `${name}.html`), out = resolve(import.meta.dirname, "../shots/strangers", name); mkdirSync(out, { recursive: true });
  const size = { pc: [1280, 720], side: [844, 390], tall: [390, 844] }[kind], touch = kind !== "pc";
  // The browser remembers between two sessions of the same name, as a phone does.
  const context = await chromium.launchPersistentContext(join(HOME, `${name}-memory`), { viewport: { width: size[0], height: size[1] }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1, locale: lang, channel: "chromium", args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])] });
  const browser = context, page = await context.newPage(), cdp = await context.newCDPSession(page), news = [];
  page.on("pageerror", (e) => news.push(`page error: ${e.message}`)); page.on("console", (m) => { if (m.type() === "error") news.push(`console: ${m.text()}`); });
  await page.addInitScript(() => {
    const clock = performance.now.bind(performance), ask = window.requestAnimationFrame.bind(window); let off = 0, held = null, queue = [];
    performance.now = () => (held ?? clock()) - off; window.requestAnimationFrame = (f) => { if (held == null) return ask(() => (held == null ? f(performance.now()) : queue.push(f))); queue.push(f); return 0; };
    window.__time = (run) => { if (run && held != null) { off += clock() - held; held = null; const q = queue; queue = []; for (const f of q) window.requestAnimationFrame(f); } else if (!run && held == null) held = clock(); };
  });
  await page.goto(`file://${page0}`); await page.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60000 }); if (js) await page.evaluate(js); await sleep(1500);
  let n = 0, mx = 640, my = 360; const fingers = new Map(), keys = new Set(), buttons = new Set();
  const time = (run) => page.evaluate((r) => window.__time(r), run), shot = async (p) => { await page.screenshot({ path: p, scale: "css" }); return p; }, touchAt = (type, list) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: list });
  const point = (s) => { const p = String(s).split(",").map(Number); if (p.length !== 2 || p.some(Number.isNaN)) throw new Error(`"${s}" is not x,y`); return { x: p[0], y: p[1] }; }, needTouch = (yes) => { if (yes !== touch) throw new Error(yes ? "that is for a phone" : "that is for a computer"); };
  const finger = async (from, to, ms) => { const id = 1 + fingers.size; const f = { ...from, id }; fingers.set(id, f); await touchAt("touchStart", [...fingers.values()]); const steps = to ? Math.max(4, Math.round(ms / 16)) : 0; for (let i = 1; i <= steps; i++) { f.x = from.x + ((to.x - from.x) * i) / steps; f.y = from.y + ((to.y - from.y) * i) / steps; await touchAt("touchMove", [...fingers.values()]); await sleep(12); } if (!to) await sleep(ms); return id; };
  const lift = async (id) => { const f = fingers.get(id); fingers.delete(id); await touchAt("touchEnd", [f]); };
  // While the game holds the mouse it draws a pointer of its own: that one is moved, as a person would.
  const click = async (p) => { const own = await page.evaluate(() => { const m = document.getElementById("pointer"); if (!document.pointerLockElement || !m) return null; const r = m.getBoundingClientRect(); return { x: r.x, y: r.y }; }); if (own) { mx += p.x - own.x; my += p.y - own.y; } else { mx = p.x; my = p.y; } await page.mouse.move(mx, my, { steps: 4 }); await sleep(60); await page.mouse.down(); await sleep(60); await page.mouse.up(); };
  const DO = {
    async press(q) { const words = q.shift(), b = page.getByRole("button", { name: words }).filter({ visible: true }).first(); const r = await b.boundingBox({ timeout: 1500 }).catch(() => null); if (!r) throw new Error(`no button says "${words}"`); const p = { x: r.x + r.width / 2, y: r.y + r.height / 2 }; if (touch) await lift(await finger(p, null, 60)); else await click(p); await sleep(350); },
    async wait(q) { await sleep(Math.min(20000, Number(q.shift()))); },
    async film(q) { const many = Math.min(12, Number(q.shift())), gap = Number(q.shift()), files = []; for (let i = 0; i < many; i++) { const t = Date.now(); await time(false); files.push(await shot(join(out, `film-${i + 1}.png`))); void t; if (i < many - 1) { await time(true); await sleep(gap); } } const sheet = join(out, `${String(n++).padStart(3, "0")}-film.png`), cols = kind === "tall" ? 4 : 2; execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", "1", "-start_number", "1", "-i", join(out, "film-%d.png"), "-frames:v", "1", "-vf", `trim=end_frame=${many},scale=${kind === "tall" ? 300 : 640}:-1,tile=${cols}x${Math.ceil(many / cols)}:padding=6`, sheet]); await time(true); return `film, left to right and down: ${sheet}`; },
    async look(q) { needTouch(false); const dx = Number(q.shift()), dy = Number(q.shift()), steps = Math.max(3, Math.round(Math.hypot(dx, dy) / 60)); for (let i = 0; i < steps; i++) { mx += dx / steps; my += dy / steps; await page.mouse.move(mx, my); await sleep(12); } },
    async left(q) { needTouch(false); const ms = /^\d+$/.test(q[0]) ? Number(q.shift()) : 70; await page.mouse.down({ button: "left" }); await sleep(ms); await page.mouse.up({ button: "left" }); },
    async right(q) { needTouch(false); const ms = /^\d+$/.test(q[0]) ? Number(q.shift()) : 70; await page.mouse.down({ button: "right" }); await sleep(ms); await page.mouse.up({ button: "right" }); },
    async key(q) { const k = q.shift().split("+"), ms = /^\d+$/.test(q[0]) ? Number(q.shift()) : 80; for (const c of k) await page.keyboard.down(c); await sleep(ms); for (const c of k.reverse()) await page.keyboard.up(c); },
    async click(q) { needTouch(false); await click(point(q.shift())); await sleep(300); },
    async tap(q) { needTouch(true); const p = point(q.shift()), ms = /^\d+$/.test(q[0]) ? Number(q.shift()) : 70; await lift(await finger(p, null, ms)); },
    async slide(q) { needTouch(true); const a = point(q.shift()), b = point(q.shift()), ms = /^\d+$/.test(q[0]) ? Number(q.shift()) : 250; await lift(await finger(a, b, ms)); },
    async down(q) { const w = q.shift(); if (/,/.test(w)) { needTouch(true); await finger(point(w), /,/.test(q[0] ?? "") ? point(q.shift()) : null, 60); } else if (w === "left" || w === "right") { buttons.add(w); await page.mouse.down({ button: w }); } else for (const k of w.split("+")) { keys.add(k); await page.keyboard.down(k); } },
    async up() { for (const id of [...fingers.keys()]) await lift(id); for (const k of keys) await page.keyboard.up(k); for (const b of buttons) await page.mouse.up({ button: b }); keys.clear(); buttons.clear(); },
  };
  await time(false); const first = await shot(join(out, "000-open.png")); n = 1; let last = Date.now();
  const server = createServer((req, res) => { let body = ""; req.on("data", (d) => (body += d)); req.on("end", async () => {
    last = Date.now(); const q = JSON.parse(body), said = []; if (q[0] === "close") { res.end("closed"); await browser.close(); rmSync(file(name), { force: true }); process.exit(0); }
    await time(true); try { while (q.length) { const v = q.shift(); if (!DO[v]) throw new Error(`no command "${v}"\n${HELP}`); const r = await DO[v](q); if (r) said.push(r); } await sleep(30); } catch (e) { said.push(`WRONG: ${e.message}`); }
    await time(false); said.push(await shot(join(out, `${String(n++).padStart(3, "0")}.png`)), ...news.splice(0)); res.end(said.join("\n"));
  }); });
  server.listen(0, "127.0.0.1", () => writeFileSync(file(name), JSON.stringify({ port: server.address().port, first })));
  setInterval(() => { if (Date.now() - last > 30 * 60000) { rmSync(file(name), { force: true }); browser.close().finally(() => process.exit(0)); } }, 30000);
}

mkdirSync(HOME, { recursive: true });
if (cmd === "open") {
  const at = rest.indexOf("--run"), js = at < 0 ? "" : rest.splice(at, 2)[1]; copyFileSync(resolve(import.meta.dirname, "../dist/ThirteenthBell.html"), join(HOME, `${name}.html`)); rmSync(file(name), { force: true });
  const log = openSync(join(HOME, `${name}.log`), "w"); spawn(process.execPath, [import.meta.filename, "session", name, rest[0] ?? "pc", rest[1] ?? "en", js], { detached: true, stdio: ["ignore", log, log] }).unref();
  for (let i = 0; i < 600 && !existsSync(file(name)); i++) await sleep(100); console.log(existsSync(file(name)) ? `${JSON.parse(readFileSync(file(name))).first}\n${HELP}` : `it did not open: ${readFileSync(join(HOME, `${name}.log`), "utf8")}`);
} else if (cmd === "session") await session();
else if (cmd === "do" || cmd === "close") { if (!existsSync(file(name))) { console.log("no such session: open it"); process.exit(1); } console.log(await (await fetch(`http://127.0.0.1:${JSON.parse(readFileSync(file(name))).port}`, { method: "POST", body: JSON.stringify(cmd === "close" ? ["close"] : rest) })).text()); }
else console.log(HELP);
