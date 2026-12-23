import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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

/** Its sessions live in a temporary folder of the test, so nobody else's are touched. */
function tool(info) {
  const game = info.outputPath("game"), tmp = info.outputPath("tmp");
  mkdirSync(join(game, "dist"), { recursive: true });
  mkdirSync(join(game, "dev"), { recursive: true });
  mkdirSync(tmp, { recursive: true });
  writeFileSync(join(game, "package.json"), "{}");
  writeFileSync(join(game, "dist/index.html"), PAGE);
  const env = { ...process.env, TMPDIR: tmp, TMP: tmp, TEMP: tmp };
  return {
    game,
    run: (...args) => { const r = spawnSync("node", [kit, ...args], { cwd: game, env, encoding: "utf8" }); return { code: r.status, text: r.stdout + r.stderr }; },
    start: (...args) => new Promise((ok) => { let text = ""; const c = spawn("node", [kit, ...args], { cwd: game, env }); c.stdout.on("data", (d) => (text += d)); c.stderr.on("data", (d) => (text += d)); c.on("close", (code) => ok({ code, text, id: text.split("\n")[0] })); }),
    info: (id) => JSON.parse(readFileSync(join(tmp, "graybox-play", id, "session.json"), "utf8")),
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
});

test("a session nobody uses ends by itself, and keeps its pictures", async ({}, info) => {
  const t = tool(info);
  const s = await t.start("open", "--minutes", "0.05", ".");
  const { pid, first } = t.info(s.id);
  await expect.poll(() => alive(pid), { timeout: 20_000 }).toBe(false);
  expect(existsSync(first)).toBe(true);
  expect(existsSync(join(dirname(first), "../site"))).toBe(false);
  expect(t.run("do", s.id, "up").text).toContain("ended by itself");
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
