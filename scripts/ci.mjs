// Every check of the repository, on this computer. `--changed` leaves out what the branch cannot have broken.
//   pnpm ci:all                     everything
//   node scripts/ci.mjs --changed   what differs from origin/main (what `pnpm ci:local` runs)
//   … --list                        only say what would run
import { execFileSync, spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { createServer } from "node:net";
import { cpus } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { cards, folders, ownTest, published, unpublished } from "./games.mjs";

const root = join(import.meta.dirname, "..");
const ls = (dir) => readdirSync(join(root, dir), { withFileTypes: true });
const GAMES = folders(), PUBLIC = published(), PRIVATE = unpublished(), CARDS = cards();
const SPECS = ls("tests").filter((x) => x.name.endsWith(".spec.js")).map((x) => x.name.slice(0, -8));
// The tests that use the skills' files and not the site.
const KITS = ["checks-kit", "cinematics", "control-panel", "controls-kit", "orchestrate-work", "plan-codex-art", "play-tool", "quiet", "read-sheet", "scratch", "skill-kits", "tune", "vendor", "vowels"];

/** What to run for these changed files. A path no rule knows runs everything: a new folder is never left out in silence. */
export function plan(files) {
  // The playtest a public game keeps in its own folder: it knows its rules, its menus and its feel, and the tests of the site do not.
  const tested = (f) => { const g = f.match(/^games\/([^/]+)\//)?.[1]; return PUBLIC.includes(g) && !/^games\/[^/]+\/design\/|\.md$/.test(f) && ownTest(g) ? [g] : []; };
  const own = files.includes("everything") ? PUBLIC.filter(ownTest) : [...new Set(files.flatMap(tested))];
  const all = { specs: [...SPECS], template: true, sim: true, brisa: true, games: PRIVATE, own };
  const specs = new Set(), games = new Set(), out = { template: false, sim: false, brisa: false };
  const add = (...names) => { for (const n of names) if (SPECS.includes(n)) specs.add(n); };
  if (files.some((f) => /\.([cm]?js|ts)$/.test(f))) add("quiet"); // a new tool may open a browser
  for (const f of files) {
    const game = f.match(/^games\/([^/]+)\//)?.[1] ?? f.match(/^scripts\/film-(.+)\.mjs$/)?.[1];
    // Its card, pictures and film: they change the home page, also when the card has gone.
    const shown = f.match(/^site\/(?:cards|public\/games)\/([^/]+)\.(?:json|png|jpg|mp4)$/)?.[1];
    const owner = CARDS.find((c) => c.film?.file === shown)?.slug ?? shown;
    const spec = f.match(/^tests\/([^/]+)\.spec\.js$/)?.[1];
    if (spec) add(spec); // one that was deleted has nothing to run
    else if (GAMES.includes(owner)) add(owner, "games", "home");
    else if (GAMES.includes(game)) {
      if (/^games\/[^/]+\/design\/|\.md$/.test(f)) continue; // not in the page. art/ can be: open-channel takes its icon from there
      if (PRIVATE.includes(game)) { games.add(game); continue; } // not on the site: tested in its own folder
      add(game, "games", "home");
      if (game === "brisa") out.brisa = true;
    } else if (/^skills\/make-game\/template\//.test(f)) { out.template = true; add(...KITS); }
    else if (/^skills\/|^vendor\.json$|^scripts\/vendor\.mjs$/.test(f)) add("home", ...KITS); // the home page lists the skills
    else if (f === "scripts/check-template.mjs") out.template = true;
    else if (/^scripts\/sim-/.test(f)) out.sim = true;
    else if (/^(scripts\/ci(-local)?\.mjs|scripts\/make-media\.mjs|scripts\/film\.mjs|scripts\/record-preview-sound\.mjs|LICENSE|\.gitignore)$|^docs\/|^\.github\/|^[^/]+\.md$/.test(f)) {
      if (f.startsWith("scripts/ci")) add("ci");
    } else return all;
  }
  return { specs: SPECS.filter((s) => specs.has(s)), ...out, games: [...games], own };
}

const freePort = () => new Promise((ok) => { const s = createServer().listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });

/** One command. Its output comes whole when it ends, so that those running together do not mix; `live`, as it goes. */
function run(name, cmd, args, { env = {}, live = false } = {}) {
  const from = Date.now();
  return new Promise((ok) => {
    const child = spawn(cmd, args, { cwd: root, env: { ...process.env, ...env } });
    let text = "";
    for (const s of [child.stdout, child.stderr]) s.on("data", (d) => { if (live) process.stdout.write(d); else text += d; });
    const end = (code) => { const good = code === 0; console.log(`${good ? "ok  " : "FAIL"} ${name}  ${Math.round((Date.now() - from) / 1000)} s`); if (!good) console.log(text.slice(-20_000)); ok(good); };
    child.on("error", (e) => { text += e.message; end(1); });
    child.on("close", end);
  });
}
const every = async (list) => (await Promise.all(list)).every(Boolean);

async function main() {
  const changed = process.argv.includes("--changed");
  const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8" }).trim();
  const todo = plan(changed ? git("diff", "--name-only", "--no-renames", "origin/main...HEAD").split("\n").filter(Boolean) : ["everything"]);
  console.log(`tests: ${todo.specs.join(", ") || "none"}${todo.template ? "; template" : ""}${todo.sim ? "; simulation" : ""}${todo.games.length ? `; not on the site: ${todo.games.join(", ")}` : ""}${todo.own.length ? `; own playtest: ${todo.own.join(", ")}` : ""}`);
  if (process.argv.includes("--list")) return true;

  const quick = [run("vendored skills", "pnpm", ["check:vendor"]), run("tuning", "pnpm", ["check:tuning"])];
  if (todo.sim) quick.push(run("simulation", "pnpm", ["sim"]));
  if (todo.specs.length || todo.brisa || todo.own.length) quick.push(...PUBLIC.map((g) => run(`install ${g}`, "npm", ["ci", "--prefix", `games/${g}`, "--prefer-offline", "--no-audit", "--no-fund"])));
  if (!(await every(quick))) return false;
  if (todo.brisa && !(await run("geometry of brisa", "node", ["--experimental-strip-types", "games/brisa/tools/geometry.mjs"]))) return false;
  if (!todo.specs.length && !todo.template && !todo.games.length) return true;
  if (!(await run("browser", "pnpm", ["exec", "playwright", "install", "chromium"]))) return false;
  // The tests draw without the graphics card, so they are the ones that fill the computer: half of it, and the template after them.
  const files = todo.specs.map((s) => `tests/${s.replaceAll("-", "\\-")}\\.spec\\.js$`);
  const workers = Math.max(2, Math.floor(cpus().length / 2));
  const tests = !todo.specs.length || (await run("browser tests", "pnpm", ["exec", "playwright", "test", `--workers=${workers}`, ...files], { live: true, env: { CI: "1", PORT: String(await freePort()) } }));
  const template = !todo.template || (await run("template", "pnpm", ["check:template"], { live: true }));
  const games = !todo.games.length || (await run(`games not on the site: ${todo.games.join(", ")}`, "node", ["scripts/games.mjs", "check", ...todo.games], { live: true, env: { CI: "1" } }));
  // One after another, and with nothing else running: their waits are measured in seconds.
  const own = !todo.own.length || (await run(`own playtest: ${todo.own.join(", ")}`, "node", ["scripts/games.mjs", "test", ...todo.own], { live: true, env: { CI: "1" } }));
  return tests && template && games && own;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await main()) ? 0 : 1);
