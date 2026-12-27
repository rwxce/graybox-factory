// Plays a built game from the shell, one command at a time, with real touches, a mouse and keys. Every action saves a picture.
//
//   node dev/play.mjs open [--phone|--side|--pc] [--freeze] [--size 360x640] [--lang ca] [--moves file] [game folder | page.html | url]   prints the session's id
//   node dev/play.mjs do <id> press "Play" wait 800 tap 195,612 slide 60,700 60,620 300 1200
//   node dev/play.mjs close <id>          node dev/play.mjs list
//   node dev/play.mjs sheet <pictures or folders…> [--out sheet.png]          several pictures in one
//   node dev/play.mjs crop <picture> x,y,w,h [times] [--out crop.png]         a piece of one, enlarged
//
// What only this game has goes in its own dev/moves.mjs, if it wants one: names for its moves and its jumps, used in `do` like the rest.
//   export default {
//     "throw": ["press", "css=.throw", "wait", "2500"],
//     "table:n": (ask, n) => ["run", `__game.start(${n - 1})`],                    // do <id> table:3
//     "tip:die": async (ask, die) => { const { x, y } = await ask(`__game.where(${die - 1})`); return ["slide", `${x},${y}`, `${x},${y - 60}`, 200, 2500]; },
//     "score": ["run", "__game.state.score"],
//   };
//
// --freeze: the game's time stands still between two actions and while a picture is made, so that whoever plays can think. It is for
// anything that does not wait: a fight, a chase, first person. Each picture says how long has been played and which build it is.
//
// The session keeps its own copy of the build, so a new build does not break the game being played; it ends by itself when
// nobody has used it for a while (--minutes 20). Everything of it is in .context/testing/graybox-play/ of this worktree and goes when
// it is closed, its pictures too: `open --out <folder>` puts them where you say, and they stay; KEEP_FRAMES=1 keeps it all. It uses the graphics card. How to play with it: the make-game skill, playtest.md.
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { closeSync, constants, cpSync, createReadStream, existsSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";
import { createRequire } from "node:module";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { testing } from "./scratch.mjs";
import { quiet } from "./quiet.mjs";

const HOME = join(testing(), "graybox-play"), DAY = 24 * 3600_000;
const SCREENS = { phone: [390, 844], side: [844, 390], pc: [1280, 720] };
const ACTIONS = `play.mjs do <id> <actions, as many as you like in one command>
  tap x,y                    press "text on a button"        press css=.selector
  hold x,y [ms]
  slide x,y x,y… [ms] [ms]   go through the points in the first time, stay there the second, let go
  key Space [ms]             down x,y | KeyW | left           move x,y            up      (down holds until up)
  lookby right down          the mouse held by the game, in pixels; -200 0 looks left        left [ms]   right [ms]   its buttons
  film n ms [--until "js"]   n moments, so far apart, in one numbered sheet. It ends as soon as the js is true or changes, and
                             what comes after it is not done. Without --until it looks at __game.state.lives, if there is one
  wait ms [--until "js"]     wheel dy                        look [x,y,w,h]      a picture, or a sharp one of a piece
  turn                       the phone the other way up      reload              close the tab and come back
  run "js"                   for a jump the game offers (__game.start(3)), not for playing`;

class Wrong extends Error {}
const wrong = (text) => { throw new Wrong(text); };
const POINT = /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/, BOX = /^\d+,\d+,\d+,\d+$/, NUMBER = /^\d+$/, SIGNED = /^-?\d+$/;

const VERBS = ["tap", "press", "run", "hold", "slide", "key", "down", "move", "wait", "wheel", "look", "up", "turn", "reload", "lookby", "left", "right", "film"];

/** The words of `do` as a list of actions, the game's own moves among them. Everything is checked before anything is done. */
function parse(words, moves = []) {
  const list = [], left = [...words];
  const next = (what, form) => (left.length && (!form || form.test(left[0])) ? left.shift() : wrong(`${list.length + 1}: ${what}, not "${left[0] ?? ""}"`));
  const maybe = (form) => (left.length && form.test(left[0]) ? left.shift() : undefined);
  const point = () => next("a point is x,y", POINT).split(",").map(Number);
  const until = () => (left[0] === "--until" ? (left.shift(), next("the js to look at")) : undefined);
  const ms = (other) => {
    const n = Number(maybe(NUMBER) ?? other);
    return n <= 60_000 ? n : wrong("a minute (60000) at most for one action");
  };
  while (left.length) {
    const verb = left.shift();
    if (verb === "tap") list.push({ verb, points: [point()] });
    else if (verb === "press" || verb === "run") list.push({ verb, text: next("what it says") });
    else if (verb === "hold") list.push({ verb, points: [point()], stay: ms(800) });
    else if (verb === "slide") {
      const points = [point(), point()];
      while (left.length && POINT.test(left[0])) points.push(point());
      list.push({ verb, points, go: ms(300), stay: ms(0) });
    } else if (verb === "key") list.push({ verb, key: next("a key, as Space, KeyW, ArrowLeft or Escape"), stay: ms(60) });
    else if (verb === "down") list.push(POINT.test(left[0]) ? { verb, points: [point()] } : { verb, key: next("x,y, a key, left or right") });
    else if (verb === "move") list.push({ verb, points: [point()] });
    else if (verb === "wait") { if (!NUMBER.test(left[0] ?? "")) wrong("wait how many milliseconds?"); list.push({ verb, stay: ms(), until: until() }); }
    else if (verb === "film") {
      const many = Number(next("how many pictures, up to 24", NUMBER)), apart = Number(next("how many ms apart", NUMBER));
      if (many < 2 || many > 24) wrong("a film has from 2 to 24 pictures");
      if (many * apart > 60_000) wrong("a minute (60000) at most for one film");
      list.push({ verb, many, apart, stay: many * (apart + 1500), until: until() });
    } else if (verb === "lookby") list.push({ verb, by: [Number(next("how far to the right, as 200 or -200", SIGNED)), Number(next("how far down, as 100 or -100", SIGNED))] });
    else if (verb === "left" || verb === "right") list.push({ verb, stay: ms(70) });
    else if (verb === "wheel") list.push({ verb, by: Number(next("how far, as 300 or -300", SIGNED)) });
    else if (verb === "look") list.push({ verb, box: maybe(BOX)?.split(",").map(Number) });
    else if (["up", "turn", "reload"].includes(verb)) list.push({ verb });
    else {
      const [name, ...args] = verb.split(":"), move = moves.find((m) => m.split(":")[0] === name);
      if (!move) wrong(`no action "${verb}"\n${ACTIONS}${moves.length ? `\nmoves of this game: ${moves.join(" · ")}` : ""}`);
      if (args.length !== move.split(":").length - 1) wrong(`it is ${move}`);
      list.push({ verb: "own", move, args, said: verb });
    }
  }
  return list.length ? list : wrong(ACTIONS);
}

/** An action as it was asked for. */
const named = (a) => a.said ?? [a.verb, a.text && JSON.stringify(a.text), a.key, a.points?.map((p) => p.map(Math.round).join(",")).join(" "), a.verb === "lookby" && a.by.join(" "), a.verb === "film" && `${a.many} ${a.apart}`, a.verb === "wait" && a.stay].filter(Boolean).join(" ");

/** Playwright from this file's game, or from the folder it is run in: the kit's copy has none of its own. */
function playwright() {
  for (const from of [import.meta.filename, join(process.cwd(), "x.js")]) {
    try { return createRequire(from)("@playwright/test"); } catch (e) { if (e.code !== "MODULE_NOT_FOUND") throw e; }
  }
  return wrong("no @playwright/test here: run it from the game's folder, after npm install");
}

// ---------------------------------------------------------------- the session: a process that keeps the browser

const TYPES = { html: "text/html", js: "text/javascript", mjs: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", wasm: "application/wasm", mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", m4a: "audio/mp4", mp4: "video/mp4", webm: "video/webm", woff2: "font/woff2", glb: "model/gltf-binary" };

/** The build on a port of its own that the system picks, so no two sessions meet. */
async function serveFolder(root) {
  const server = createServer((req, res) => {
    let file;
    try { file = resolve(root, `.${decodeURIComponent(new URL(req.url, "http://x").pathname)}`); } catch { return res.writeHead(400).end(); }
    if (file !== root && !file.startsWith(root + sep)) return res.writeHead(403).end();
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) return res.writeHead(404).end();
    const { size } = statSync(file), head = { "content-type": TYPES[extname(file).slice(1).toLowerCase()] ?? "application/octet-stream", "accept-ranges": "bytes", "cache-control": "no-store" };
    const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/); // sound and film ask for pieces
    const start = Number(range?.[1] ?? 0), end = Math.min(Number(range?.[2] || size - 1), size - 1);
    if (range && start > end) return res.writeHead(416, { "content-range": `bytes */${size}` }).end();
    res.writeHead(range ? 206 : 200, { ...head, "content-length": Math.max(0, end - start + 1), ...(range && { "content-range": `bytes ${start}-${end}/${size}` }) });
    return size ? createReadStream(file, { start, end }).on("error", () => res.destroy()).pipe(res) : res.end();
  });
  await new Promise((ok, no) => server.on("error", no).listen(0, "127.0.0.1", ok));
  return `http://127.0.0.1:${server.address().port}/`;
}

/** Runs in the page: where to press for this text. By place and not with Playwright's click, which waits for a button that pulses to stand still. */
function find(text) {
  const css = text.startsWith("css=") ? text.slice(4) : null;
  const tidy = (s) => (s ?? "").replace(/\s+/g, " ").trim().toLowerCase(), want = tidy(text);
  const names = (e) => [e.getAttribute("aria-label"), e.innerText ?? e.textContent, e.value, e.title, e.alt, e.labels?.[0]?.innerText].filter((x) => typeof x === "string").map(tidy).filter(Boolean);
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const PRESS = "button, a[href], input, select, textarea, summary, label, [role=button], [role=tab], [role=option], [role=menuitem], [onclick]";
  const inside = (r) => r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
  const can = [...document.querySelectorAll(PRESS)].filter((e) => seen(e) && inside(e.getBoundingClientRect())).map((e) => names(e)[0]).filter(Boolean);
  const all = [...document.querySelectorAll(PRESS)].filter(seen);
  // Then any element with the text of its own, the innermost: some games listen on plain boxes.
  const plain = [...document.body.querySelectorAll("*")].filter((e) => seen(e) && ![...e.children].some((c) => names(c).some((n) => n.includes(want))));
  for (const group of css ? [[...document.querySelectorAll(css)].filter(seen)] : [all, plain]) {
    for (const fits of [(n) => n === want, (n) => n.startsWith(want), (n) => n.includes(want)]) {
      const hits = css ? group : group.filter((e) => names(e).some(fits));
      if (!hits.length) continue;
      const spots = hits.map((e) => {
        const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y);
        const free = top && (e.contains(top) || top.contains(e) && top.matches(PRESS) || e.labels && [...e.labels].some((l) => l.contains(top)));
        return { x: Math.round(x), y: Math.round(y), off: e.disabled || e.getAttribute("aria-disabled") === "true", under: free ? null : top ? names(top)[0]?.slice(0, 40) || top.id || top.className || top.localName : "the edge of the page" };
      });
      return { ...(spots.find((s) => !s.under && !s.off) ?? spots[0]), hits: hits.length, can };
    }
  }
  return { can };
}

/** Runs in the page before the game: its clocks, its frames, its timers and its sound stop and go on together. CSS animations do not stop. */
function clocks() {
  const real = { now: performance.now.bind(performance), date: Date.now, frame: requestAnimationFrame.bind(window), noFrame: cancelAnimationFrame.bind(window), later: setTimeout.bind(window), noLater: clearTimeout.bind(window) };
  let lost = 0, stopped = null, ids = 1e6;
  const frames = new Map(), timers = new Map(), sounds = new Set(), quiet = new Set();
  const now = () => (stopped ?? real.now()) - lost, started = real.date() - real.now();
  performance.now = now;
  const stamp = Object.getOwnPropertyDescriptor(Event.prototype, "timeStamp").get;
  Object.defineProperty(Event.prototype, "timeStamp", { configurable: true, get() { return stamp.call(this) - lost; } });
  Date.now = () => Math.round(started + now());
  window.Date = new Proxy(Date, { construct: (D, args, New) => (args.length ? Reflect.construct(D, args, New === window.Date ? D : New) : new D(D.now())), apply: (D) => new D(D.now()).toString() });
  const draw = (id) => { const f = frames.get(id); f.asked = real.frame(() => { frames.delete(id); f.run(now()); }); };
  window.requestAnimationFrame = (run) => { frames.set(++ids, { run }); if (stopped === null) draw(ids); return ids; };
  window.cancelAnimationFrame = (id) => { real.noFrame(frames.get(id)?.asked); frames.delete(id); };
  // A timer keeps what is left of it, and an interval its beat.
  const wind = (id) => { const t = timers.get(id); t.asked = real.later(() => { if (t.every === undefined) timers.delete(id); else { t.at += t.every; if (t.at < now()) t.at = now() + t.every; wind(id); } t.run(); }, Math.max(0, t.at - now())); };
  const add = (every) => (run, ms = 0, ...args) => { const wait = Math.max(0, Number(ms) || 0); timers.set(++ids, { run: typeof run === "function" ? () => run(...args) : () => (0, eval)(run), at: now() + wait, every: every ? Math.max(4, wait) : undefined }); if (stopped === null) wind(ids); return ids; };
  window.setTimeout = add(false);
  window.setInterval = add(true);
  window.clearTimeout = window.clearInterval = (id) => { real.noLater(timers.get(id)?.asked); timers.delete(id); };
  for (const name of ["AudioContext", "webkitAudioContext"]) if (window[name]) window[name] = new Proxy(window[name], { construct: (C, args, New) => { const c = Reflect.construct(C, args, New); sounds.add(c); return c; } });
  const stop = () => {
    if (stopped !== null) return;
    stopped = real.now();
    for (const f of frames.values()) real.noFrame(f.asked);
    for (const t of timers.values()) real.noLater(t.asked);
    for (const c of sounds) if (c.state === "running") { quiet.add(c); c.suspend(); }
  };
  const go = () => {
    if (stopped === null) return;
    lost += real.now() - stopped;
    stopped = null;
    for (const id of [...frames.keys()]) draw(id);
    for (const id of [...timers.keys()]) wind(id);
    for (const c of quiet) c.resume();
    quiet.clear();
  };
  window.__clocks = { stop, go, real };
}

/** Runs in the page: lets so much time pass, or less if what is looked at changes; time stops in that same moment. */
async function pass({ ms, js, before, freeze }) {
  const later = window.__clocks?.real.later ?? setTimeout, now = window.__clocks?.real.now ?? (() => performance.now());
  const read = () => { try { return JSON.stringify((0, eval)(js)) ?? "undefined"; } catch (e) { return `error: ${e.message}`; } };
  if (before === undefined && js) before = read();
  window.__clocks?.go();
  const from = now();
  let value = before;
  while (now() - from < ms) {
    await new Promise((ok) => later(ok, Math.min(8, Math.max(0, ms - (now() - from)))));
    if (js && ((value = read()) !== before || value === "true")) break;
  }
  if (freeze) window.__clocks?.stop();
  return { before, value, hit: Boolean(js) && (value !== before || value === "true"), took: now() - from };
}

async function session(dir) {
  const plan = JSON.parse(readFileSync(join(dir, "plan.json"), "utf8"));
  const idle = plan.minutes * 60_000, token = randomBytes(16).toString("hex");
  let browser, page, cdp, clock, size = plan.size, count = 0, busy = Promise.resolve(), ending = false;
  const news = [], fingers = new Map(), keys = new Set();
  let mouse = false, hand = [size[0] / 2, size[1] / 2]; // where the computer's pointer is; held by the game it has no edges
  const buttons = new Set();
  // The time played: all of it, or with --freeze only what the game has lived.
  let played = 0, since = null;
  const go = async () => { if (plan.freeze) await page.evaluate(() => window.__clocks?.go()); since ??= performance.now(); };
  const stop = async () => { if (!plan.freeze) return; await page.evaluate(() => window.__clocks?.stop()); rest(); };
  const rest = () => { if (since !== null) played += performance.now() - since; since = null; };
  const seconds = () => (played + (since === null ? 0 : performance.now() - since)) / 1000;

  async function end(why, idle = false) {
    if (ending) return;
    ending = true;
    try { writeFileSync(join(dir, "ended.txt"), why); } catch {} // whoever was opening it stopped, and took the folder away
    rmSync(join(dir, "session.json"), { force: true });
    await Promise.race([browser?.close().catch(() => {}), sleep(5000)]);
    // Whoever only took too long may still come for the pictures: they stay until its close, or a day. Otherwise only the reason and the log do.
    if (!plan.keep) for (const part of idle ? ["site"] : ["site", "pictures"]) rmSync(join(dir, part), { recursive: true, force: true, maxRetries: 5 });
    process.exit(0);
  }
  const awake = () => { clearTimeout(clock); clock = setTimeout(() => end(`it ended by itself after ${plan.minutes} minutes without a command`, true), idle); };
  for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => end(`it was stopped (${s})`));
  for (const s of ["uncaughtException", "unhandledRejection"]) process.on(s, (e) => { console.error(e); end(`it broke: ${e?.message ?? e}`); });

  const own = plan.moves ? (await import(pathToFileURL(plan.moves).href)).default : {};
  if (!own || typeof own !== "object") wrong(`${plan.moves} needs an export default { name: [words] }`);
  for (const m of Object.keys(own)) if (VERBS.includes(m.split(":")[0])) wrong(`${plan.moves}: "${m}" is already an action of every game, give it another name`);
  const url = plan.url ?? (await serveFolder(plan.root)) + encodeURI(plan.page);
  // The real graphics card, as look.mjs does.
  browser = await quiet(playwright().chromium).launch({ channel: "chromium", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader", `--use-angle=${{ darwin: "metal", win32: "d3d11", linux: "vulkan" }[process.platform] ?? "default"}`] });
  browser.on("disconnected", () => end("its browser was closed"));
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: plan.touch, isMobile: plan.touch, deviceScaleFactor: plan.touch ? 2 : 1, locale: plan.lang });
  page = await context.newPage();
  if (plan.freeze) await page.addInitScript(clocks);
  const tell = (text) => { if (news.length < 8 && !news.includes(text)) news.push(String(text).slice(0, 300)); };
  page.on("pageerror", (e) => tell(`page error: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && tell(`console: ${m.text()}${m.text().startsWith("Failed to load") ? ` ${m.location().url}` : ""}`));
  page.on("crash", () => tell("the page crashed: close this session and open another"));
  page.on("dialog", (d) => { tell(`a browser ${d.type()} said "${d.message()}" and was dismissed`); d.dismiss().catch(() => {}); });
  context.on("page", (p) => tell(`it opened another tab, which this tool does not follow: ${p.url()}`));
  cdp = await context.newCDPSession(page);

  const arrive = async () => {
    fingers.clear(); keys.clear(); buttons.clear(); mouse = false;
    const answer = await page.goto(url, { waitUntil: "load", timeout: 60_000 });
    if (plan.url) plan.build = hash([await answer.body()]); // somebody else's address: what it sends today
    await page.waitForFunction(() => (window.__game ? window.__game.state?.ready !== false : performance.now() > 3000), null, { timeout: 60_000 }).catch(() => tell("the game did not say it was ready (__game.state.ready) in a minute"));
  };
  async function picture(name, box) {
    await stop(); // the picture is of the moment asked for, and nothing happens while it is made
    const file = join(plan.pictures, `${String(count++).padStart(3, "0")}-${name}.png`);
    // One pixel of the picture is one of the page, so a place read in it can be pressed. A piece keeps the screen's own pixels.
    await page.screenshot({ path: file, timeout: 30_000, ...(box ? { clip: { x: box[0], y: box[1], width: box[2], height: box[3] } } : { scale: "css" }) });
    return file;
  }

  // One pointer: a real finger on a phone, the mouse on a computer. `down` keeps finger 0 on the glass; the others are finger 1.
  const at = ([x, y]) => (x >= 0 && y >= 0 && x < size[0] && y < size[1] ? { x, y } : wrong(`${x},${y} is outside the page (${size.join("x")})`));
  const travel = async (x, y) => { hand = [x, y]; await page.mouse.move(x, y); };
  /** While the game holds the mouse only movements count, and it may draw a pointer of its own (kit/mouse.js): that one is taken there. */
  async function point(p) {
    if (!(await page.evaluate(() => Boolean(document.pointerLockElement)))) return travel(...p);
    for (let i = 0; i < 4; i++) {
      const own = await page.evaluate(() => { const r = document.getElementById("pointer")?.getBoundingClientRect(); return r && r.width + r.height > 0 ? [r.x, r.y] : null; });
      if (!own) return i ? undefined : wrong("the game holds the mouse, so a place on the page means nothing: lookby, left and right, or Escape");
      const off = [p[0] - own[0], p[1] - own[1]];
      if (Math.hypot(...off) < 2) return undefined;
      await travel(hand[0] + off[0], hand[1] + off[1]);
      await sleep(50); // it is drawn in the next frame
    }
    return undefined;
  }
  async function put(id, p) {
    at(p);
    if (!plan.touch) { await point(p); await page.mouse.down(); mouse = true; return; }
    if (fingers.has(id)) wrong("that finger is already down: up first");
    fingers.set(id, { ...at(p), id });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [...fingers.values()] });
  }
  async function drag(id, p) {
    at(p);
    if (!plan.touch) return point(p);
    if (!fingers.has(id)) wrong("no finger is down: down x,y first");
    fingers.set(id, { ...at(p), id });
    return cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [...fingers.values()] });
  }
  async function lift(id) {
    if (!plan.touch) { if (mouse) { mouse = false; await page.mouse.up(); } return; }
    const finger = fingers.get(id);
    if (fingers.delete(id)) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [finger] });
  }

  /** Lets the game live for so long. With something to look at, no longer than until it changes. */
  async function letPass(ms, js, before) {
    since ??= performance.now();
    const r = await page.evaluate(pass, { ms, js, before, freeze: plan.freeze });
    if (plan.freeze) rest();
    if (js && r.value.startsWith("error:") && !r.before.startsWith("error:")) wrong(`--until: ${r.value}`);
    return r;
  }

  /** Does one action. Gives back what to say and, for a finger that stays, the picture of that moment. */
  async function act(a) {
    const say = {}, id = fingers.has(0) ? 1 : 0;
    if ("points" in a) a.points.forEach(at);
    if (plan.touch && ["lookby", "left", "right"].includes(a.verb)) wrong(`${a.verb} is for a computer: open with --pc`);
    if (!["wait", "film", "look"].includes(a.verb)) await go();
    if (a.verb === "press") {
      let f;
      for (const until = Date.now() + 5000; ;) {
        f = await page.evaluate(find, a.text);
        if (f.hits && !f.under && !f.off) break;
        if (Date.now() > until) wrong(!f.hits ? `nothing on the page says "${a.text}". What can be pressed: ${[...new Set(f.can)].slice(0, 25).join(" · ") || "nothing"}. What is drawn in the canvas needs tap x,y`
          : f.off ? `"${a.text}" is switched off` : `"${a.text}" at ${f.x},${f.y} is under ${f.under}`);
        await sleep(100);
      }
      Object.assign(a, { points: [[f.x, f.y]] });
      say.more = `at ${f.x},${f.y}${f.hits > 1 ? ` (the first of ${f.hits})` : ""}`;
    }
    if (a.verb === "tap" || a.verb === "press") { await put(id, a.points[0]); await sleep(60); await lift(id); }
    else if (a.verb === "hold" || a.verb === "slide") {
      const [first, ...rest] = a.points;
      await put(id, first);
      try {
        const steps = Math.max(1, Math.round((a.go ?? 0) / 16 / Math.max(1, rest.length)));
        let from = first;
        for (const to of rest) {
          for (let i = 1; i <= steps; i++) { await drag(id, from.map((v, k) => v + ((to[k] - v) * i) / steps)); await sleep(16); }
          from = to;
        }
        await sleep(a.stay);
        say.during = await picture(`${a.verb}-still-down`);
        await go();
      } finally { await lift(id); }
    } else if (a.verb === "key") { await page.keyboard.press(a.key, { delay: a.stay }); }
    else if (a.verb === "down" && ["left", "right"].includes(a.key)) { if (plan.touch) wrong("a mouse button is for a computer: open with --pc"); await page.mouse.down({ button: a.key }); buttons.add(a.key); }
    else if (a.verb === "left" || a.verb === "right") { await page.mouse.down({ button: a.verb }); await sleep(a.stay); await page.mouse.up({ button: a.verb }); }
    else if (a.verb === "lookby") {
      const held = await page.evaluate(() => Boolean(document.pointerLockElement)), steps = Math.max(3, Math.round(Math.hypot(...a.by) / 25)), from = hand; // small steps, as a hand: kit/mouse.js drops a big first one
      for (let i = 1; i <= steps; i++) { await travel(from[0] + (a.by[0] * i) / steps, from[1] + (a.by[1] * i) / steps); await sleep(12); }
      if (!held) say.more = "(the game does not hold the mouse now: the pointer only moved over the page)";
    } else if (a.verb === "down" && a.key) { await page.keyboard.down(a.key); keys.add(a.key); }
    else if (a.verb === "down") await put(0, a.points[0]);
    else if (a.verb === "move") await drag(0, a.points[0]);
    else if (a.verb === "up") { for (const f of [...fingers.keys()]) await lift(f); await lift(0); for (const k of keys) await page.keyboard.up(k); keys.clear(); for (const b of buttons) await page.mouse.up({ button: b }); buttons.clear(); }
    else if (a.verb === "wait") {
      const r = await letPass(a.stay, a.until);
      if (r.hit) say.stopped = `after ${Math.round(r.took)} ms ${a.until} ${r.before === r.value ? `is ${r.value}` : `went from ${r.before} to ${r.value}`}`;
    } else if (a.verb === "film") {
      const files = [], times = [], js = a.until ?? "window.__game?.state?.lives";
      let before, from;
      for (let i = 0; i < a.many && !say.stopped; i++) {
        if (i) {
          const r = await letPass(a.apart, js, before);
          if (r.hit) say.stopped = `${js.replace("window.__game?.state?.", "")} ${r.before === r.value ? `is ${r.value}` : `went from ${r.before} to ${r.value}`} in picture ${i + 1}`;
        } else before = await page.evaluate((js) => { try { return JSON.stringify((0, eval)(js)) ?? "undefined"; } catch (e) { return `error: ${e.message}`; } }, js);
        if (a.until && before.startsWith("error:")) wrong(`--until: ${before}`);
        from ??= seconds();
        files.push(await picture(`film-${i + 1}`));
        times.push((seconds() - from).toFixed(2));
      }
      say.picture = join(plan.pictures, `${String(count++).padStart(3, "0")}-film.png`);
      const wide = size[0] > size[1], w = wide ? 520 : 260;
      await compose(browser, `<div style="display:grid;grid-template-columns:repeat(${wide ? 3 : 6},${w}px);gap:8px;padding:8px">${files.map((f, i) => `<figure style="margin:0"><img src="${data(f)}" style="display:block;width:${w}px"><figcaption>${i + 1} · ${times[i]} s</figcaption></figure>`).join("")}</div>`, say.picture);
      for (const f of files) rmSync(f);
      return say;
    }
    else if (a.verb === "wheel") await page.mouse.wheel(0, a.by);
    else if (a.verb === "turn") {
      if (!plan.touch) wrong("only a phone turns");
      size = [size[1], size[0]];
      await page.setViewportSize({ width: size[0], height: size[1] });
      say.more = size.join("x");
    } else if (a.verb === "reload") await arrive();
    else if (a.verb === "run") say.more = `= ${JSON.stringify(await page.evaluate(a.text))?.slice(0, 2000)}`;
    if (!["wait", "look"].includes(a.verb)) await sleep(200); // the answer to a press has begun
    say.picture = await picture(a.verb === "press" ? `press-${a.text.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 24)}` : a.verb, a.box);
    return say;
  }

  const wire = createServer((req, res) => {
    if (req.headers["x-token"] !== token) return res.writeHead(403).end();
    if (req.url === "/close") { res.end(); return void end("it was closed"); }
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => {
      const say = (line) => res.write(`${JSON.stringify(line)}\n`);
      busy = busy.then(async () => {
        clearTimeout(clock);
        const queue = JSON.parse(body);
        while (queue.length) {
          const a = queue.shift();
          if (res.destroyed) break; // whoever asked has gone
          const label = named(a);
          try {
            if (a.verb === "own") {
              const words = typeof own[a.move] === "function" ? await Promise.race([own[a.move]((js) => page.evaluate(js), ...a.args), sleep(30_000, undefined, { ref: false }).then(() => wrong("the move does not end"))]) : own[a.move];
              if (!Array.isArray(words)) wrong("a move gives a list of words, as [\"tap\", \"10,20\"]");
              queue.unshift(...parse(words.map(String)));
              say({ text: `${a.said}:` });
              continue;
            }
            const done = await Promise.race([act(a), sleep(45_000 + (a.stay ?? 0) + (a.go ?? 0), undefined, { ref: false }).then(() => wrong("the page does not answer: close this session"))]);
            say({ text: `${label}${done.more ? ` ${done.more}` : ""}${done.during ? `\n  still down ${done.during}` : ""}\n  ${done.picture}  ${seconds().toFixed(1)} s played, build ${plan.build}` });
            if (done.stopped) {
              const rest = queue.splice(0).map(named);
              say({ text: `  STOPPED: ${done.stopped}${rest.length ? `. Not done: ${rest.join(", ")}` : ""}` });
            }
          } catch (e) {
            const file = await Promise.race([picture("wrong").catch(() => null), sleep(10_000)]);
            say({ text: `${label}: ${e.message.split("\n")[0]}${file ? `\n  ${file}` : ""}`, wrong: true });
            break;
          } finally { for (const n of news.splice(0)) say({ text: `  ! ${n}` }); }
        }
        await stop().catch(() => {});
        if (plan.watch && existsSync(plan.watch) && statSync(plan.watch).mtimeMs > plan.watchedAt) say({ text: `  ! there is a newer build in ${dirname(plan.watch)}: this one is still ${plan.build}` });
        res.end();
        awake();
      });
    });
  });
  await new Promise((ok, no) => wire.on("error", no).listen(0, "127.0.0.1", ok));

  await arrive();
  await go();
  const card = await page.evaluate(() => { const gl = document.createElement("canvas").getContext("webgl2"), i = gl?.getExtension("WEBGL_debug_renderer_info"); return i ? gl.getParameter(i.UNMASKED_RENDERER_WEBGL) : "unknown"; });
  if (/swiftshader|llvmpipe|software/i.test(card)) tell("drawn without the graphics card: slow, and not to judge the light by");
  const first = await picture("open");
  const info = { build: plan.build, freeze: plan.freeze, pid: process.pid, port: wire.address().port, token, url, from: plan.from, size: size.join("x"), lang: plan.lang, moves: Object.keys(own), first, news: news.splice(0) };
  writeFileSync(join(dir, "session.part"), JSON.stringify(info), { mode: 0o600 });
  renameSync(join(dir, "session.part"), join(dir, "session.json"));
  awake();
}

// ---------------------------------------------------------------- the commands

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
const sessions = () => (existsSync(HOME) ? readdirSync(HOME) : []).flatMap((id) => {
  try { const s = JSON.parse(readFileSync(join(HOME, id, "session.json"), "utf8")); return alive(s.pid) ? [{ id, ...s }] : []; } catch { return []; }
});
const kept = (id) => { try { return JSON.parse(readFileSync(join(HOME, id, "plan.json"), "utf8")).keep; } catch { return false; } };
/** What nobody closed, a day after it ended. */
function sweep() {
  const open = new Set(sessions().map((s) => s.id));
  for (const id of readdirSync(HOME)) {
    try { if (!open.has(id) && !kept(id) && Date.now() - statSync(join(HOME, id)).mtimeMs > DAY) rmSync(join(HOME, id), { recursive: true, force: true }); } catch {} // another one took it first
  }
}
function known(id) {
  if (!id || !/^[\w-]+$/.test(id)) wrong("which session? play.mjs list");
  const found = sessions().find((s) => s.id === id);
  if (found) return found;
  const note = join(HOME, id, "ended.txt");
  if (existsSync(join(HOME, id)) && !kept(id)) rmSync(join(HOME, id, "site"), { recursive: true, force: true }); // one that was killed could not
  return wrong(`no session ${id} is open in ${HOME}${existsSync(note) ? `: ${readFileSync(note, "utf8")}` : existsSync(join(HOME, id)) ? `: it died, see ${join(HOME, id, "log.txt")}` : ": it was closed, or belongs to another worktree"}. Open one with play.mjs open`);
}

const hash = (parts) => parts.reduce((h, p) => h.update(p), createHash("sha256")).digest("hex").slice(0, 7);
/** The name of a build: the same files, the same seven letters. */
const buildOf = (path) => (statSync(path).isFile() ? hash([readFileSync(path)]) : hash(readdirSync(path, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)).sort().flatMap((f) => [relative(path, f), readFileSync(f)])));

function target(given) {
  if (/^https?:/.test(given)) return { url: new URL(given).href, from: given };
  const path = resolve(given);
  if (!existsSync(path)) wrong(`${path} is not there`);
  // A page inside a dist is a build like the others, and is copied. Any other page is played where it is: its folder can be anything.
  if (statSync(path).isFile()) return { root: dirname(path), page: basename(path), from: path, copy: basename(dirname(path)) === "dist" };
  const built = existsSync(join(path, "dist/index.html"));
  if (!built && (existsSync(join(path, "package.json")) || !existsSync(join(path, "index.html")))) wrong(`no build in ${path}: run npm run build there first`);
  return { root: built ? join(path, "dist") : path, page: "", from: path, copy: true, built };
}

/** A file of the game changed after its build, if there is one: pictures of an old build have fooled us more than once. */
function newer(folder) {
  const built = statSync(join(folder, "dist/index.html")).mtimeMs;
  return ["src", "public", "index.html"].flatMap((p) => {
    const at = join(folder, p);
    if (!existsSync(at)) return [];
    return statSync(at).isDirectory() ? readdirSync(at, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)) : [at];
  }).find((f) => statSync(f).mtimeMs > built);
}

async function open(words, o) {
  const kinds = ["phone", "side", "pc"].filter((k) => o[k]);
  if (kinds.length > 1) wrong(`one of --${kinds.join(" and --")}`);
  const kind = kinds[0] ?? "phone", size = o.size ? o.size.match(/^(\d+)x(\d+)$/)?.slice(1).map(Number) ?? wrong("--size 360x640") : SCREENS[kind];
  const minutes = Number(o.minutes);
  if (!(minutes > 0 && minutes <= 240)) wrong("--minutes up to 240");
  const what = target(words[0] ?? ".");
  if (!what.url) {
    const page = join(what.root, what.page || "index.html");
    Object.assign(what, { build: buildOf(what.copy ? what.root : page), ...(existsSync(page) && { watch: page, watchedAt: statSync(page).mtimeMs }) });
  }
  playwright(); // says now, and not in a log, that it is missing
  mkdirSync(HOME, { recursive: true });
  sweep();
  let id, dir;
  for (;;) {
    id = `${kind}-${randomBytes(2).toString("hex")}`;
    dir = join(HOME, id);
    try { mkdirSync(dir, { mode: 0o700 }); break; } catch (e) { if (e.code !== "EEXIST") throw e; }
  }
  const pictures = o.out ? join(resolve(o.out), id) : join(dir, "pictures");
  let child, opened = false;
  // One that does not get to open leaves nothing: what its log said is in the message.
  process.on("exit", () => {
    if (opened) return;
    child?.kill();
    if (!process.env.KEEP_FRAMES) for (const d of [dir, pictures]) rmSync(d, { recursive: true, force: true, maxRetries: 5 });
  });
  for (const signal of ["SIGHUP", "SIGINT", "SIGTERM"]) process.once(signal, () => process.exit(1));
  if (what.copy) {
    cpSync(what.root, join(dir, "site"), { recursive: true, mode: constants.COPYFILE_FICLONE });
    what.root = join(dir, "site");
  }
  const beside = [what.from, dirname(dirname(what.from))].map((d) => join(d, "dev/moves.mjs")); // a folder, or a page inside its dist
  const moves = o.moves ? resolve(o.moves) : what.url ? undefined : beside.find((f) => existsSync(f));
  mkdirSync(pictures, { recursive: true });
  writeFileSync(join(dir, "plan.json"), JSON.stringify({ ...what, size, touch: kind !== "pc", lang: o.lang, freeze: Boolean(o.freeze), minutes, pictures, moves, keep: Boolean(process.env.KEEP_FRAMES) }));
  const log = openSync(join(dir, "log.txt"), "a");
  child = spawn(process.execPath, [import.meta.filename, "--session", dir], { detached: true, stdio: ["ignore", log, log], windowsHide: true });
  closeSync(log);
  let gone = false;
  child.on("exit", () => (gone = true));
  for (const until = Date.now() + 150_000; !existsSync(join(dir, "session.json"));) {
    if (gone || Date.now() > until) {
      wrong(`it did not open. ${readFileSync(join(dir, "log.txt"), "utf8").trim().slice(-1500)}`);
    }
    await sleep(100);
  }
  opened = true;
  child.unref();
  const s = known(id);
  console.log(`${id}\n  ${s.size}, ${o.lang}, build ${s.build}, ${s.url}\n  ${s.first}\n  ${s.freeze ? "time stands still until you do something" : "time does not wait for you (--freeze)"}. play.mjs do ${id} <actions>; play.mjs do ${id} help\n  ${o.out || process.env.KEEP_FRAMES ? `its pictures stay in ${pictures}` : "its pictures go when it closes: open with --out <folder> to keep them"}`);
  if (s.moves.length) console.log(`  moves of this game: ${s.moves.join(" · ")}`);
  for (const n of s.news) console.log(`  ! ${n}`);
  const late = what.built && newer(what.from);
  if (late) console.log(`  ! this build is older than ${relative(what.from, late)}: npm run build, and open again`);
}

/** Sends to a session and prints each line as it comes. */
const send = (s, path, body) => new Promise((ok, no) => {
  const req = request({ host: "127.0.0.1", port: s.port, path, method: "POST", headers: { "x-token": s.token } }, (res) => {
    let rest = "", bad = false;
    res.on("data", (d) => {
      const lines = (rest + d).split("\n");
      rest = lines.pop();
      for (const l of lines.map((x) => JSON.parse(x))) { bad ||= Boolean(l.wrong); console.log(l.text); }
    });
    res.on("end", () => ok(!bad));
    res.on("error", no);
  });
  req.on("error", no);
  req.end(body);
});

async function close(id) {
  const s = sessions().find((s) => s.id === id);
  if (!s && !(id && /^[\w-]+$/.test(id) && existsSync(join(HOME, id)))) known(id); // one that ended by itself still has things to clean
  const { pictures, keep } = JSON.parse(readFileSync(join(HOME, id, "plan.json"), "utf8")), own = pictures.startsWith(HOME + sep);
  if (s) {
    await send(s, "/close").catch(() => {});
    for (let i = 0; i < 80 && alive(s.pid); i++) await sleep(100);
    if (alive(s.pid)) process.kill(s.pid, "SIGKILL"); // its browser goes with it
  }
  if (keep) rmSync(join(HOME, id, "session.json"), { force: true });
  else rmSync(join(HOME, id), { recursive: true, force: true, maxRetries: 5 });
  console.log(`${id} closed. ${keep || !own ? `Its pictures stay in ${pictures}` : "Its pictures are gone"}`);
}

/** Pictures are put together by the browser, so nothing else has to be installed. */
async function draw(html, out, run) {
  const browser = await quiet(playwright().chromium).launch();
  try { await compose(browser, html, out, run); } finally { await browser.close(); }
  console.log(out);
}
async function compose(browser, html, out, run = {}) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 200 } });
  try {
    await page.setContent(`<style>body{margin:0;background:#1b1b1b;color:#ddd;font:14px system-ui}</style><main style="width:max-content;max-width:1600px">${html}</main>`);
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    if (run.fn) await page.evaluate(run.fn, run.arg);
    mkdirSync(dirname(out), { recursive: true });
    await page.locator("main").screenshot({ path: out });
  } finally { await page.close(); }
}
const MIME = { ".png": "png", ".jpg": "jpeg", ".jpeg": "jpeg", ".webp": "webp" };
const isPicture = (f) => extname(f).toLowerCase() in MIME;
const data = (f) => (existsSync(f) && isPicture(f) ? `data:image/${MIME[extname(f).toLowerCase()]};base64,${readFileSync(f).toString("base64")}` : wrong(`${f} is not a picture`));
const free = (dir, name) => { for (let i = 1; ; i++) { const f = join(dir, `${name}-${i}.png`); if (!existsSync(f)) return f; } };

async function sheet(words, o) {
  const files = words.flatMap((w) => {
    const p = resolve(w);
    return existsSync(p) && statSync(p).isDirectory() ? readdirSync(p).filter((f) => isPicture(f) && !/^(sheet|crop)-\d+\.png$/.test(f)).sort().map((f) => join(p, f)) : [p];
  });
  if (!files.length) wrong("sheet <pictures or folders…>");
  const safe = (s) => s.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
  const same = new Set(files.map(dirname)).size === 1;
  const name = (f) => (same ? basename(f) : relative(dirname(dirname(dirname(f))), f));
  await draw(`<div style="display:flex;flex-wrap:wrap;gap:12px;padding:12px">${files.map((f) => `<figure style="margin:0"><img src="${data(f)}" style="display:block;height:400px;max-width:1576px;object-fit:contain"><figcaption style="padding-top:4px;width:0;min-width:100%;overflow-wrap:anywhere">${safe(name(f))}</figcaption></figure>`).join("")}</div>`, o.out ? resolve(o.out) : free(dirname(files[0]), "sheet"));
}

async function crop([file, box, times = "4"], o) {
  if (!file || !BOX.test(box ?? "") || !(Number(times) > 0)) wrong("crop <picture> x,y,w,h [times]");
  const [x, y, w, h] = box.split(",").map(Number), by = Math.min(Number(times), 1600 / w);
  const from = resolve(file);
  await draw(`<div style="position:relative;overflow:hidden;width:${w * by}px;height:${h * by}px"><img src="${data(from)}" style="position:absolute;image-rendering:pixelated"></div>`, o.out ? resolve(o.out) : free(dirname(from), "crop"), {
    fn: ({ x, y, w, h, by }) => {
      const i = document.images[0];
      if (!w || !h || x + w > i.naturalWidth || y + h > i.naturalHeight) throw new Error(`the picture is ${i.naturalWidth}x${i.naturalHeight}`);
      Object.assign(i.style, { width: `${i.naturalWidth * by}px`, left: `${-x * by}px`, top: `${-y * by}px` });
    },
    arg: { x, y, w, h, by },
  });
}

async function main([command, ...rest]) {
  if (command === "--session") return session(rest[0]);
  if (command === "do") { // its words are the game's: a -1 or a --x there is not an option of ours
    if (rest[1] === "help" || rest.length === 1) return void console.log(ACTIONS);
    const s = known(rest[0]);
    return (await send(s, "/do", JSON.stringify(parse(rest.slice(1), s.moves)))) ? 0 : 1;
  }
  const { values: o, positionals: words } = parseArgs({ args: rest, allowPositionals: true, options: {
    freeze: { type: "boolean" }, phone: { type: "boolean" }, side: { type: "boolean" }, pc: { type: "boolean" }, size: { type: "string" }, lang: { type: "string", default: "en" }, minutes: { type: "string", default: "20" }, out: { type: "string" }, moves: { type: "string" },
  } });
  if (command === "open") await open(words, o);
  else if (command === "close") await close(words[0]);
  else if (command === "list") console.log(sessions().map((s) => `${s.id}  ${s.size}  ${s.from}`).join("\n") || "none open");
  else if (command === "sheet") await sheet(words, o);
  else if (command === "crop") await crop(words, o);
  else wrong(`play.mjs open | do | close | list | sheet | crop\n${ACTIONS}`);
  return 0;
}

try { const code = await main(process.argv.slice(2)); if (code !== undefined) process.exitCode = code; } catch (e) {
  console.error(e instanceof Wrong || e.code?.startsWith?.("ERR_PARSE_ARGS") ? e.message : e);
  process.exit(1);
}
