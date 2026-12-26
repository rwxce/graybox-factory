import assert from "node:assert/strict";
import { execSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const template = join(import.meta.dirname, "../skills/make-game/template");
const dir = mkdtempSync(join(tmpdir(), "make-games-template-"));
process.on("exit", () => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
for (const signal of ["SIGHUP", "SIGINT", "SIGTERM"]) process.once(signal, () => process.exit(1));
const run = (cmd) => execSync(cmd, { cwd: dir, stdio: "inherit" });

/** Breaks the copy on purpose, runs a check and expects it to say so: a check that never fails is worth nothing. */
function catches(what, breaks, cmd, says) {
  const kept = breaks.map(([file]) => [file, readFileSync(join(dir, file), "utf8")]);
  for (const [file, from, to] of breaks) {
    const text = readFileSync(join(dir, file), "utf8");
    assert.ok(text.includes(from), `${file} no longer has ${from}: break it some other way`);
    writeFileSync(join(dir, file), text.replace(from, () => to));
  }
  const { status, stdout, stderr } = spawnSync(cmd, { cwd: dir, shell: true, encoding: "utf8" });
  for (const [file, text] of kept) writeFileSync(join(dir, file), text);
  for (const say of says) assert.match(stdout + stderr, say, `${what}: the check did not see it\n${stdout}${stderr}`);
  assert.notEqual(status, 0, `${what}: the check passed`);
  console.log(`caught: ${what}`);
}

cpSync(template, dir, { recursive: true, filter: (src) => !/node_modules|dist|test-results/.test(src) });
run("npm install --no-audit --no-fund");
run("npx playwright install chromium webkit");
run("npm run playtest");
run("npm run test:webkit");
catches("buttons that act when a press is let go, wherever it began, a pause menu too tall for a phone on its side, and buttons over the score", [
  ["src/menu.js", "onclick: action", "onpointerup: action"],
  ["index.html", ".screen nav { display: grid; gap: 10px;", ".screen nav { display: grid; gap: 40px;"],
  ["index.html", ".screen button { min-height", ".screen button { touch-action: none; min-height"], // or the page takes the slide for a scroll, and cancels it
  ["index.html", "#hud { position: fixed; top: 12px; left: 12px;", "#hud { position: fixed; top: 45%; left: 45%;"],
], 'npx playwright test --project=chromium -g "slid off|every panel"', [/slid off with a finger/, /slid off with a mouse/, /pause at 667x375: .+ is off the page/, /is over .+Score/]);
catches("a picture measured only once, and one whose camera was forgotten", [["src/main.js", 'addEventListener("resize", resize);', 'addEventListener("resize", () => { camera.aspect = 1; });']],
  'npx playwright test --project=chromium -g "nothing drawn is squashed"', [/at 390x690: #game is drawn/, /the camera sees/]);
catches("buttons deaf to a second finger", [["src/touch.js", "  secondFinger();", "  void secondFinger;"]],
  'npx playwright test --project=chromium -g "every button answers"', [/1 failed/]);
catches("something Safari lacks", [["src/menu.js", "close(); onPlay();", "navigator.vibrate(10); close(); onPlay();"]],
  'npx playwright test --project=webkit -g "Escape pauses"', [/1 failed/]);
catches("a main mechanic that does not pay: the coins come alone", [["src/main.js", "< tune.reach", "< 99"]],
  "npm run tune -- start && node -e \"process.exit(require('./design/tuning-log.json')[0].numbers.mainPays < 10 ? 1 : 0)\"", [/mainPays 0/]);
// A finished game has no control panel and still plays.
run("npm run finish -- --yes");
assert.ok(!existsSync(join(dir, "dev")) && !existsSync(join(dir, "node_modules/tweakpane")), "the control panel is still there");
assert.doesNotMatch(readFileSync(join(dir, "package.json"), "utf8") + readFileSync(join(dir, "vite.config.js"), "utf8"), /tweakpane|dev\//);
run("npm run playtest");
console.log("template OK: a fresh copy passes its playtest, sees what is broken on purpose, and passes again after the control panel is removed");
