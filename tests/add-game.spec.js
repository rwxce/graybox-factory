// In a copy of the repository, with the real commands: a game gets on the site with its card, and one without a card leaves
// no trace there, not even when an older build left its page behind.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test } from "@playwright/test";
import { cards } from "../scripts/games.mjs";

const repo = join(import.meta.dirname, "..");
const SECRET = "vault-nine", MARK = "nobody-outside-reads-this";

function copyRepo(root) {
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "--", "site", "scripts", "demo", "skills", "package.json", "vite.config.js", "README.md"], { cwd: repo, encoding: "utf8", maxBuffer: 1e8 }).trim().split("\n");
  const gone = new Set(cards().filter((c) => !c.page).flatMap((c) => [`site/cards/${c.slug}.json`, ...["png", "jpg"].map((x) => `site/public/games/${c.slug}.${x}`), ...["mp4", "jpg"].map((x) => `site/public/games/${c.film.file}.${x}`)]));
  for (const f of files) {
    if (gone.has(f) || !existsSync(join(repo, f))) continue;
    mkdirSync(dirname(join(root, f)), { recursive: true });
    cpSync(join(repo, f), join(root, f));
  }
  symlinkSync(join(repo, "node_modules"), join(root, "node_modules"));
}

// The smallest game with a build of its own.
function makeGame(root, slug, file, words) {
  const dir = join(root, "games", slug);
  mkdirSync(join(dir, "tools"), { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: slug, version: "1.0.0", scripts: { build: "node tools/portable.mjs", test: "node -e \"require('fs').writeFileSync('tested', '')\"" } }));
  writeFileSync(join(dir, "package-lock.json"), JSON.stringify({ name: slug, version: "1.0.0", lockfileVersion: 3, requires: true, packages: { "": { name: slug, version: "1.0.0" } } }));
  writeFileSync(join(dir, "tools/portable.mjs"), `import { mkdirSync, writeFileSync } from "node:fs";
mkdirSync("dist", { recursive: true });
writeFileSync("dist/${file}", '<!doctype html><html lang="en"><head></head><body>${words}</body></html>');\n`);
}

const walk = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => join(x.parentPath, x.name));

test("only a card puts a game on the site, and add-game says what the card lacks", ({}, info) => {
  const root = info.outputPath("copy"), at = (...p) => join(root, ...p);
  const node = (...args) => { const r = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8", env: { ...process.env, NODE_OPTIONS: "" } }); return { code: r.status, text: r.stdout + r.stderr }; };
  const add = (...args) => node("scripts/add-game.mjs", ...args);
  const site = () => { const r = node("--run", "build:site"); expect(r.code, r.text).toBe(0); };
  copyRepo(root);
  makeGame(root, "paper-boat", "PaperBoat.html", "a boat");
  makeGame(root, SECRET, "VaultNine.html", MARK);
  mkdirSync(at("site/public/ca", SECRET), { recursive: true });
  mkdirSync(at("site/public", SECRET), { recursive: true });
  for (const p of ["site/public", "site/public/ca"]) writeFileSync(at(p, SECRET, "index.html"), MARK);

  expect(add("paper-bota").code, "a slip of the finger writes no card").toBe(1);
  expect(readdirSync(at("site/cards"))).toEqual(["rally.json"]);

  const first = add("paper-boat"), file = at("site/cards/paper-boat.json"), empty = readFileSync(file, "utf8");
  expect(first.code).toBe(1);
  for (const said of ["PUBLIC", "tagline (en, ca, es)", "about (en, ca, es)", "button (en, ca, es)", "paper-boat.png", "paper-boat-film.mp4", "language"]) expect(first.text).toContain(said);
  expect(add("paper-boat").code).toBe(1);
  expect(readFileSync(file, "utf8"), "a second run changes nothing").toBe(empty);
  expect(node("--run", "build:site").text, "half a card is not published").toContain("cannot be built yet");

  const card = JSON.parse(empty);
  card.language = { key: "paper-boat.settings", field: "lang" };
  for (const l of ["en", "ca", "es"]) card.texts[l] = { tagline: `tagline ${l}`, about: `about ${l}`, button: `button ${l}`, controls: `controls ${l}`, inList: `boat ${l}` };
  card.readme = { about: "A boat.", picture: "a boat" };
  writeFileSync(file, JSON.stringify(card));
  for (const [from, to] of [["loaded.png", "paper-boat.png"], ["loaded.jpg", "paper-boat.jpg"], ["dice.mp4", "paper-boat-film.mp4"], ["dice.jpg", "paper-boat-film.jpg"]]) cpSync(join(repo, "site/public/games", from), at("site/public/games", to));
  const last = add("paper-boat");
  expect(last.code, last.text).toBe(0);
  expect(readFileSync(at("README.md"), "utf8")).toContain("[Paper Boat]");

  site();
  const page = (p) => readFileSync(at("_site", p, "index.html"), "utf8");
  for (const l of ["en", "ca", "es"]) {
    expect(page(l)).toContain(`Paper Boat · tagline ${l}`);
    expect(page(`${l}/paper-boat`)).toContain(`<html lang="${l}"><head><script>`);
  }
  expect(page("paper-boat")).toContain('data-page="paper-boat/"');

  // The other game: built and tested, and nowhere in the site, by name or by content.
  const check = node("scripts/games.mjs", "check");
  expect(check.code, check.text).toBe(0);
  expect(existsSync(at("games", SECRET, "tested"))).toBe(true);
  expect(existsSync(at("games/paper-boat/tested")), "only those without a card").toBe(false);
  expect(node("scripts/games.mjs", "build", SECRET).text).toContain("not put on the site");
  site();
  const files = walk(at("_site")), traces = files.filter((f) => f.slice(root.length).includes(SECRET) || [SECRET, MARK, "Vault Nine", "VaultNine"].some((w) => readFileSync(f).includes(w)));
  expect(files.length).toBeGreaterThan(50);
  expect(traces).toEqual([]);
  expect(readFileSync(at("README.md"), "utf8")).not.toMatch(/vault.?nine/i);

  // A picture of it left among the site's would be published: the build stops.
  cpSync(at("site/public/games/paper-boat.png"), at("site/public/games", `${SECRET}.png`));
  expect(node("--run", "build:site").text).toContain(`${SECRET}.png: no card uses it`);
  rmSync(at("site/public/games", `${SECRET}.png`));

  // Taking the card away takes the game off the site.
  for (const f of ["site/cards/paper-boat.json", ...["paper-boat.png", "paper-boat.jpg", "paper-boat-film.mp4", "paper-boat-film.jpg"].map((x) => `site/public/games/${x}`)]) rmSync(at(f));
  expect(add().code).toBe(0);
  site();
  expect(walk(at("_site")).filter((f) => f.slice(root.length).includes("paper-boat") || readFileSync(f).includes("paper-boat"))).toEqual([]);
  rmSync(root, { recursive: true });
});

test("the workflows name no game: they ask the cards", () => {
  for (const f of ["pages.yml", "ci.yml"]) expect(readFileSync(join(repo, ".github/workflows", f), "utf8")).toContain("pnpm install:games");
  expect(readFileSync(join(repo, ".github/workflows/pages.yml"), "utf8")).not.toContain("games/");
});
