// The tests must not move the mouse of whoever sits at this computer: template/dev/quiet.mjs says why, and every tool opens its browser through it.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { chromium, expect, test, webkit } from "@playwright/test";
import { quiet } from "../skills/make-game/template/dev/quiet.mjs";

const root = join(import.meta.dirname, ".."), read = (file) => readFileSync(join(root, file), "utf8");
// Copied alone, without quiet.mjs beside them. They may only open the small browser, which refuses the mouse by itself.
const ALONE = ["skills/game-cinematics/kit/cinema.mjs", "skills/make-game/kit/read-sheet.mjs", "skills/make-game/kit/record-clip.mjs"];
const OPENS = /\.\s*(launch|launchPersistentContext|launchServer|connectOverCDP)\s*\(/g, FULL = /\bchannel\b|executablePath|headless:\s*false|launchPersistentContext|launchServer|connectOverCDP/;

/** What is wrong with a tool, or nothing. */
function fault(file, text) {
  const opens = [...text.matchAll(OPENS)];
  if (ALONE.includes(file)) return FULL.test(text) ? "it is copied alone, so it may only open the small browser" : "";
  const bare = opens.filter((m) => m[1] !== "launch" || !/quiet\([\w.()]+\)$/.test(text.slice(0, m.index)));
  return bare.length ? `${bare.length} browser(s) opened without quiet(...) of skills/make-game/template/dev/quiet.mjs` : "";
}

test("every tool opens its browser through quiet.mjs", () => {
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "*.js", "*.mjs", "*.cjs", "*.ts"], { cwd: root, encoding: "utf8" }).trim().split("\n")
    // game-library is other people's, copied as it is; its playtest.mjs opens the small browser unless it is given --channel.
    .filter((f) => !/^skills\/game-library\/|^site\/public\/|\/quiet\.mjs$|^tests\/quiet\.spec\.js$/.test(f));
  const texts = files.flatMap((f) => { try { return [[f, read(f)]]; } catch { return []; } }); // deleted and not committed yet
  expect(texts.flatMap(([f, text]) => (fault(f, text) ? [`${f}: ${fault(f, text)}`] : []))).toEqual([]);
  // A test runner opens its browser by itself: with the full Chrome or WebKit, so its tests take `test` from a file that uses quietBrowser.
  for (const [config, text] of texts.filter(([f, text]) => /playwright\.config\.\w+$/.test(f) && (FULL.test(text) || /webkit/.test(text)))) {
    const at = join(dirname(config), "tests/");
    for (const [f, code] of texts.filter(([f]) => f.startsWith(at) && /\.spec\.\w+$/.test(f))) expect(code, `${f}: ${config} opens the full Chrome or WebKit, so take test from a file with quietBrowser`).not.toMatch(/import\s*\{[^}]*\btest\b[^}]*\}\s*from\s*["']@playwright\/test["']/);
  }
  // It sees the ones it is for.
  expect(fault("a.mjs", 'const b = await chromium.launch({ channel: "chromium" })')).toContain("1 browser");
  expect(fault("a.mjs", "await quiet(chromium).launch(); await playwright().chromium.launch()")).toContain("1 browser");
  expect(fault("a.mjs", "await quiet(playwright().chromium).launch()")).toBe("");
  expect(fault(ALONE[0], 'chromium.launch({ channel: "chromium" })')).toContain("alone");
});

const PAGE = `<!doctype html><style>body{margin:0}canvas{position:fixed;inset:0;width:100vw;height:100vh}button{position:fixed;left:100px;top:100px;width:100px;height:50px}</style><canvas id="game"></canvas><button>Over it</button>
<script>const c=document.querySelector("canvas");window.log=[];window.sum=0;const ask=()=>c.requestPointerLock().then(()=>log.push("granted"),(e)=>log.push(e.name));
c.addEventListener("click",()=>document.pointerLockElement||ask());document.querySelector("button").onclick=()=>log.push("button");
for(const t of ["pointerlockchange","pointerlockerror"])document.addEventListener(t,()=>log.push(t+" "+(document.pointerLockElement?.id??"nobody")));
addEventListener("keydown",(e)=>log.push(e.key));c.addEventListener("mousemove",(e)=>{if(document.pointerLockElement)sum+=e.movementX})</script>`;

test("in the full Chrome the page holds a mouse that is made up, with the rules of the real one", async () => {
  const browser = await quiet(chromium).launch({ channel: "chromium" });
  try {
    for (const open of [() => browser.newPage(), async () => (await browser.newContext()).newPage()]) {
      const page = await open(), log = () => page.evaluate(() => log), forget = () => page.evaluate(() => log.splice(0));
      await page.goto(`data:text/html,${encodeURIComponent(PAGE)}`);
      // Nothing below may run with the real one: it would move the pointer of whoever is here.
      expect(await page.evaluate(() => /native code/.test(Element.prototype.requestPointerLock))).toBe(false);
      await page.mouse.click(600, 300);
      await expect.poll(log).toEqual(["granted", "pointerlockchange game"]);
      await forget();
      // Every movement and click is the holder's, also over a button and past the edge of the window.
      await page.mouse.move(150, 125);
      await page.mouse.click(150, 125);
      expect(await page.evaluate(() => [sum, document.elementFromPoint(150, 125).tagName])).toEqual([-450, "BUTTON"]);
      expect(await log()).toEqual([]);
      await page.evaluate(() => { window.far = 0; addEventListener("mousemove", (e) => (far += e.movementX)); });
      await page.mouse.move(4000, 125);
      await page.mouse.move(3000, 125, { steps: 4 });
      await page.mouse.move(160, 125);
      expect(await page.evaluate(() => [far, sum])).toEqual([10, -440]);
      await page.mouse.move(4000, 125);
      expect(await page.evaluate(() => far)).toBe(3850);
      await page.keyboard.press("Escape");
      await expect.poll(log).toEqual(["Escape", "pointerlockchange nobody"]);
      await forget();
      await page.mouse.click(150, 125);
      expect(await log()).toEqual(["button"]);
      await page.close();
    }
  } finally { await browser.close(); }
});

test("the small browser refuses the mouse by itself", async ({ page }) => {
  await page.goto(`data:text/html,${encodeURIComponent(PAGE)}`);
  await page.mouse.click(600, 300);
  await expect.poll(() => page.evaluate(() => log.join())).toMatch(/Error/);
  expect(await page.evaluate(() => document.pointerLockElement)).toBe(null);
});

test("WebKit, which nobody mutes, sends nothing to the speakers, and sound drawn offline is still there to measure", async () => {
  let browser;
  try { browser = await quiet(webkit).launch(); } catch (e) { test.skip(/Executable doesn't exist/.test(e.message), "no WebKit on this computer"); throw e; }
  try {
    const page = await browser.newPage();
    expect(await page.evaluate(async () => {
      const c = new OfflineAudioContext(1, 4410, 44100), o = c.createOscillator(); o.connect(c.destination); o.start();
      return Math.max(...(await c.startRendering()).getChannelData(0));
    })).toBeGreaterThan(0.9);
    // The one thing that reaches the speakers is a volume of 0.
    expect(await page.evaluate(() => { const c = new AudioContext(), made = [], real = c.createGain.bind(c); c.createGain = () => { const g = real(); made.push(g); return g; }; c.createOscillator().connect(c.destination); return made.map((g) => g.gain.value); })).toEqual([0]);
  } finally { await browser.close(); }
});
