import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test } from "@playwright/test";

// The tool that plays a built game from the shell, on a small page that writes down what reaches it.
const kit = join(import.meta.dirname, "../skills/make-game/kit/play.mjs");
const PAGE = `<!doctype html><meta name="viewport" content="width=device-width"><title>x</title>
<style>body{margin:0;height:100vh;overflow:hidden;touch-action:none;background:#246}button{position:absolute;width:120px;height:60px}
@keyframes pulse{from{transform:scale(1)}to{transform:scale(1.2) translateX(6px)}}#go{left:40px;top:200px;animation:pulse .3s infinite alternate}#low{left:200px;top:200px}#lid{position:absolute;left:190px;top:190px;width:140px;height:80px;background:#000}</style>
<button id="go">Go on</button><button id="low">Hidden one</button><div id="lid"></div>
<script>window.log=[];const n=(t)=>(e)=>log.push([t,e.pointerType??e.code,Math.round(e.clientX),Math.round(e.clientY),Math.round(e.timeStamp)]);
for(const t of ["pointerdown","pointermove","pointerup","pointercancel","keydown","keyup"])addEventListener(t,n(t));
document.querySelector("#go").onclick=()=>log.push(["click"]);window.__game={state:{ready:true},lang:navigator.language,saved:localStorage.getItem("x")};localStorage.setItem("x","1")</script>`;

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const size = (file) => { const b = readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const pictures = (text) => text.match(/\/\S+\.png/g) ?? [];

/** Its sessions live in a worktree of the test, so nobody else's are touched. */
function tool(info) {
  const game = info.outputPath("game"), tmp = info.outputPath("tmp");
  mkdirSync(join(game, "dist"), { recursive: true });
  mkdirSync(join(game, "dev"), { recursive: true });
  mkdirSync(tmp, { recursive: true });
  writeFileSync(join(game, "package.json"), "{}");
  writeFileSync(join(game, "dist/index.html"), PAGE);
  mkdirSync(join(game, ".git"), { recursive: true }); // a worktree of its own
  const env = { ...process.env, TMPDIR: tmp, TMP: tmp, TEMP: tmp, KEEP_FRAMES: "" }, home = join(game, ".context/testing/graybox-play");
  return {
    game, home, env,
    run: (...args) => { const r = spawnSync("node", [kit, ...args], { cwd: game, env, encoding: "utf8" }); return { code: r.status, text: r.stdout + r.stderr }; },
    start: (...args) => new Promise((ok) => { let text = ""; const c = spawn("node", [kit, ...args], { cwd: game, env }); c.stdout.on("data", (d) => (text += d)); c.stderr.on("data", (d) => (text += d)); c.on("close", (code) => ok({ code, text, id: text.split("\n")[0] })); }),
    info: (id) => JSON.parse(readFileSync(join(home, id, "session.json"), "utf8")),
  };
}
const logged = ({ run }, id) => JSON.parse(run("do", id, "run", "window.log.splice(0)").text.match(/= (\[.*\])/)[1]);

test("a phone and a computer play the same build at once, each with its own hands, and nothing is left behind", async ({}, info) => {
  const t = tool(info);
  const [phone, pc] = await Promise.all([t.start("open", "--phone", "--lang", "ca", "."), t.start("open", "--pc", ".")]);
  expect(phone.code, phone.text).toBe(0);
  expect(pc.code, pc.text).toBe(0);
  const pids = [phone, pc].map((s) => t.info(s.id).pid);
  try {
    expect(t.info(phone.id).url).not.toBe(t.info(pc.id).url);
    expect(t.run("list").text.trim().split("\n")).toHaveLength(2);

    // A button that never stands still, by its words; one press is one click, by a real finger or by the mouse.
    for (const [s, kind] of [[phone, "touch"], [pc, "mouse"]]) {
      const pressed = t.run("do", s.id, "press", "go on");
      expect(pressed.code, pressed.text).toBe(0);
      const seen = logged(t, s.id);
      expect(seen.filter(([x]) => x === "click")).toHaveLength(1);
      expect(seen.find(([x]) => x === "pointerdown")[1]).toBe(kind);
      expect(size(pictures(pressed.text)[0]), "a place in the picture is the same place on the page").toEqual(s === phone ? [390, 844] : [1280, 720]);
    }

    // Slide and stay: the finger lifts only after the time asked, and there is a picture of it still down.
    const slid = t.run("do", phone.id, "slide", "100,600", "100,500", "200", "700");
    expect(pictures(slid.text)).toHaveLength(2);
    const seen = logged(t, phone.id);
    const last = seen.filter(([x]) => x === "pointermove").at(-1), up = seen.find(([x]) => x === "pointerup");
    expect(last.slice(2, 4)).toEqual([100, 500]);
    expect(up[4] - last[4]).toBeGreaterThan(600);
    expect(seen.some(([x]) => x === "pointercancel")).toBe(false);

    // Two thumbs, and a key that stays down while something else happens.
    t.run("do", phone.id, "down", "60,700", "tap", "300,700", "up");
    expect(logged(t, phone.id).map(([x, , at]) => `${x} ${at}`)).toEqual(["pointerdown 60", "pointerdown 300", "pointerup 300", "pointerup 60"]);
    t.run("do", pc.id, "down", "KeyW", "tap", "300,600", "up");
    expect(logged(t, pc.id).filter(([x]) => x !== "pointermove").map(([x]) => x)).toEqual(["keydown", "pointerdown", "pointerup", "keyup"]);

    expect(t.run("do", phone.id, "run", "__game.lang").text).toContain('"ca"');
    expect(t.run("do", phone.id, "turn", "reload", "run", "[innerWidth, __game.saved]").text).toContain('[844,"1"]');

    // What it cannot do it says, and it stops there.
    const under = t.run("do", pc.id, "press", "Hidden one", "tap", "1,1");
    expect(under.code).toBe(1);
    expect(under.text).toMatch(/is under lid/);
    expect(under.text).not.toContain("tap 1,1");
    expect(t.run("do", pc.id, "press", "Nothing like it").text).toContain("What can be pressed: go on");
    expect(t.run("do", pc.id, "tap", "9000,1").text).toContain("outside the page (1280x720)");
    expect(t.run("do", pc.id, "tap", "1,1", "jump").text).toContain('no action "jump"');
    expect(logged(t, pc.id).filter(([x]) => x === "pointerdown"), "a wrong word stops all of it before it begins").toHaveLength(0);

    // A new build does not break the one being played.
    writeFileSync(join(t.game, "dist/index.html"), "another build");
    expect(t.run("do", pc.id, "reload", "run", "document.title").text).toContain('"x"');

    // Pictures of both in one sheet, and a piece of one, enlarged.
    const [a, b] = [phone, pc].map((s) => pictures(t.run("do", s.id, "look").text)[0]);
    const sheet = t.run("sheet", a, b), piece = t.run("crop", b, "0,0,100,50", "3");
    expect(sheet.code, sheet.text).toBe(0);
    expect(size(sheet.text.trim())[1]).toBeGreaterThan(400);
    expect(size(piece.text.trim())).toEqual([300, 150]);
    expect(t.run("crop", b, "1270,0,100,50").code).toBe(1);
  } finally { for (const s of [phone, pc]) t.run("close", s.id); }
  expect(pids.filter(alive)).toEqual([]);
  expect(t.run("list").text.trim()).toBe("none open");
  expect(t.run("do", pc.id, "up").text).toContain("it was closed");
  expect(readdirSync(t.home), "closed: not even its pictures").toEqual([]);
});

test("a session nobody uses ends by itself, and keeps its pictures until it is closed or a day has gone", async ({}, info) => {
  const t = tool(info);
  const s = await t.start("open", "--minutes", "0.05", ".");
  const { pid, first } = t.info(s.id);
  await expect.poll(() => alive(pid), { timeout: 20_000 }).toBe(false);
  expect(existsSync(first)).toBe(true);
  expect(existsSync(join(dirname(first), "../site"))).toBe(false);
  expect(t.run("do", s.id, "up").text).toContain("ended by itself");
  expect(t.run("close", s.id).code).toBe(0);
  expect(readdirSync(t.home)).toEqual([]);

  mkdirSync(join(t.home, "pc-0ld0/pictures"), { recursive: true });
  mkdirSync(join(t.home, "pc-new0/pictures"), { recursive: true });
  utimesSync(join(t.home, "pc-0ld0"), new Date(0), new Date(0));
  const next = await t.start("open", ".");
  expect(readdirSync(t.home).sort()).toEqual(["pc-new0", next.id].sort());
  t.run("close", next.id);
});

test("pictures stay only where they were asked for, and one that fails or is stopped leaves none", async ({}, info) => {
  const t = tool(info), out = info.outputPath("kept");
  const asked = await t.start("open", "--out", out, ".");
  expect(t.run("close", asked.id).text).toContain(`Its pictures stay in ${join(out, asked.id)}`);
  expect(readdirSync(join(out, asked.id))).toEqual(["000-open.png"]);
  expect(readdirSync(t.home)).toEqual([]);

  t.env.KEEP_FRAMES = "1";
  const debug = await t.start("open", ".");
  t.run("close", debug.id);
  expect(existsSync(join(t.home, debug.id, "pictures/000-open.png"))).toBe(true);
  t.env.KEEP_FRAMES = "";

  // Stopped from outside: the reason stays, the pictures and the copy of the game go.
  const s = await t.start("open", "."), { pid } = t.info(s.id);
  process.kill(pid, "SIGTERM");
  await expect.poll(() => alive(pid), { timeout: 20_000 }).toBe(false);
  expect(readdirSync(join(t.home, s.id)).sort()).toEqual(["ended.txt", "log.txt", "plan.json"]);
  t.run("close", s.id);

  // It cannot open.
  writeFileSync(join(t.game, "dev/moves.mjs"), "export default 1");
  expect((await t.start("open", ".")).code).toBe(1);
  expect(readdirSync(t.home)).toEqual([debug.id]);
});

test("a game names its own moves in dev/moves.mjs, beside the ones every game has", async ({}, info) => {
  const t = tool(info);
  writeFileSync(join(t.game, "dev/moves.mjs"), `export default {
    "go": ["press", "css=#go", "wait", 50],
    "poke:x:y": async (ask, x, y) => ["tap", [Number(x) + await ask("1 + 1"), y].join(",")],
  };`);
  const s = await t.start("open", ".");
  try {
    expect(s.text).toContain("moves of this game: go · poke:x:y");
    expect(t.run("do", s.id, "go", "poke:10:500").code).toBe(0);
    const seen = logged(t, s.id);
    expect(seen.filter(([x]) => x === "click")).toHaveLength(1);
    expect(seen.filter(([x]) => x === "pointerdown").at(-1).slice(2, 4)).toEqual([12, 500]);
    expect(t.run("do", s.id, "poke:10").text).toContain("it is poke:x:y");
  } finally { t.run("close", s.id); }

  writeFileSync(join(t.game, "dev/moves.mjs"), 'export default { "tap": ["wait", 1] };');
  const taken = await t.start("open", ".");
  expect(taken.code).toBe(1);
  expect(taken.text).toContain("already an action of every game");
});

test("without a build it says so, and starts nothing", ({}, info) => {
  const t = tool(info);
  const empty = info.outputPath("empty");
  mkdirSync(empty);
  const r = t.run("open", empty);
  expect(r.code).toBe(1);
  expect(r.text).toContain("run npm run build there first");
  expect(t.run("list").text.trim()).toBe("none open");
});

// A small game that takes the mouse, drops a big first movement as kit/mouse.js does, turns with it, and hits whoever stands there after a second of play.
const FIRST_PERSON = `<!doctype html><title>x</title><style>body{margin:0;background:#246}canvas{display:block;width:100vw;height:100vh}#ask{position:fixed;left:900px;top:500px;width:120px;height:60px}#pointer{position:fixed;left:0;top:0;width:10px;height:10px;background:#fff;pointer-events:none}[hidden]{display:none}</style>
<canvas></canvas><button id="ask" hidden>Take it</button><div id="pointer" hidden></div>
<script>const c=document.querySelector("canvas"),mark=document.getElementById("pointer"),ask=document.getElementById("ask");let x=600,y=100,fresh=true,was=performance.now(),lived=0;
window.log=[];const s={ready:true,lives:3,yaw:0,frames:0,beats:0,taken:0};window.__game={state:s,ask(){ask.hidden=mark.hidden=false}};
c.onclick=()=>document.pointerLockElement||c.requestPointerLock();
addEventListener("mousemove",e=>{if(!document.pointerLockElement)return;const leap=fresh&&Math.hypot(e.movementX,e.movementY)>30;if(e.movementX||e.movementY)fresh=false;if(leap)return;if(ask.hidden)s.yaw+=e.movementX;else{x+=e.movementX;y+=e.movementY}});
addEventListener("mousedown",e=>log.push(["down",e.button,performance.now()]));addEventListener("mouseup",e=>{log.push(["up",e.button,performance.now()]);const r=ask.getBoundingClientRect();if(!ask.hidden&&x>r.x&&x<r.right&&y>r.y&&y<r.bottom)s.taken++});
setInterval(()=>s.beats++,100);
(function f(t){lived+=performance.now()-was;was=performance.now();s.lived=lived;s.frames++;s.lives=3-Math.floor(lived/2000);mark.style.transform="translate("+x+"px,"+y+"px)";requestAnimationFrame(f)})()</script>`;

test("in first person: time waits, the mouse is held, and a film stops at the blow", async ({}, info) => {
  const t = tool(info);
  writeFileSync(join(t.game, "dist/index.html"), FIRST_PERSON);
  const s = await t.start("open", "--pc", "--freeze", ".");
  const state = () => JSON.parse(t.run("do", s.id, "run", "({ ...__game.state })").text.match(/= (\{.*\})/)[1]);
  try {
    expect(s.code, s.text).toBe(0);
    // Every action says what was played and of which build. Thinking for a second costs nothing: no frame, no timer, no clock.
    expect(t.run("do", s.id, "look").text).toMatch(/\.png {2}[\d.]+ s played, build [0-9a-f]{7}/);
    const before = state();
    await new Promise((ok) => setTimeout(ok, 1000));
    const after = state();
    expect(after.lived - before.lived).toBeLessThan(500);
    expect(after.beats - before.beats).toBeLessThanOrEqual(5);
    expect(after.beats, "the timers live when the game does").toBeGreaterThan(0);

    // Held: the view turns by as much as was asked, further than the window is wide, and the buttons last what they last.
    t.run("do", s.id, "tap", "600,300", "lookby", "2000", "0");
    expect(state().yaw - before.yaw).toBe(2000);
    t.run("do", s.id, "run", "log.length = 0", "right", "300", "down", "left", "wait", "100", "up");
    const log = JSON.parse(t.run("do", s.id, "run", "log").text.match(/= (\[.*\])/)[1]);
    expect(log.map(([w, b]) => `${w} ${b}`)).toEqual(["down 2", "up 2", "down 0", "up 0"]);
    expect(log[1][2] - log[0][2]).toBeGreaterThan(280);
    expect(t.run("do", s.id, "tap", "10,10").text).toContain("a place on the page means nothing");
    // The game's own pointer, over a choice: pressed by its words, as any other button.
    t.run("do", s.id, "run", "__game.ask()", "press", "Take it");
    expect(state().taken).toBe(1);

    // The film ends at the blow, and what was going to come after it is not done.
    t.run("do", s.id, "reload");
    const film = t.run("do", s.id, "film", "20", "200", "key", "KeyQ", "lookby", "50", "0");
    expect(film.code, film.text).toBe(0);
    expect(film.text).toMatch(/STOPPED: lives went from 3 to 2 in picture \d+\. Not done: key KeyQ, lookby 50 0/);
    expect(pictures(film.text)).toHaveLength(1);
    expect(size(pictures(film.text)[0])[0]).toBeGreaterThan(1500);
    const { lived } = state();
    expect(lived).toBeGreaterThan(1999);
    expect(lived, "time stopped in that moment, not when the sheet was ready").toBeLessThan(2700);
    expect(t.run("do", s.id, "wait", "9000", "--until", "__game.state.lives < 2", "up").text).toMatch(/STOPPED: after \d+ ms __game\.state\.lives < 2 went from false to true\. Not done: up/);
    expect(t.run("do", s.id, "film", "3", "50", "--until", "nothing.here").text).toContain("--until: error");
    expect(t.run("do", s.id, "wait", "90000").text).toContain("a minute (60000) at most");

    writeFileSync(join(t.game, "dist/index.html"), "another build");
    expect(t.run("do", s.id, "look").text).toContain("there is a newer build");
  } finally { t.run("close", s.id); }
  expect(t.run("do", s.id, "help").text).toContain("play.mjs do <id> <actions");
});
