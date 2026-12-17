import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const template = join(import.meta.dirname, "../skills/make-game/template");
const dir = mkdtempSync(join(tmpdir(), "make-games-template-"));
const run = (cmd) => execSync(cmd, { cwd: dir, stdio: "inherit" });

try {
  cpSync(template, dir, { recursive: true, filter: (src) => !/node_modules|dist|test-results/.test(src) });
  run("npm install --no-audit --no-fund");
  run("npx playwright install chromium");
  run("npm run playtest");
  // A finished game has no control panel and still plays.
  run("npm run finish -- --yes");
  assert.ok(!existsSync(join(dir, "dev")) && !existsSync(join(dir, "node_modules/tweakpane")), "the control panel is still there");
  assert.doesNotMatch(readFileSync(join(dir, "package.json"), "utf8") + readFileSync(join(dir, "vite.config.js"), "utf8"), /tweakpane|dev\//);
  run("npm run playtest");
  console.log("template OK: a fresh copy passes its playtest, and again after the control panel is removed");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
