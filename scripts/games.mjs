// The games of the site. A game is public only because it has a card, site/cards/<slug>.json (`pnpm add-game <slug>` writes it):
// the home page, the pages of each game, the README's table, the workflows and the tests all read the cards. A folder in
// games/ without one is built and tested, and never reaches the site.
//   node scripts/games.mjs install [slug…]   npm ci, for the public games or for these
//   node scripts/games.mjs build [slug…]     builds them and puts the public ones in site/public
//   node scripts/games.mjs test [slug…]      the playtest each game has in its own folder, already installed
//   node scripts/games.mjs check [slug…]     installs, builds and tests, in their own folder, those without a card
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = join(import.meta.dirname, "..");
const at = (...path) => join(root, ...path);
const dirs = (path) => (existsSync(path) ? readdirSync(path, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name) : []);

export const LANGS = ["en", "ca", "es"];
export const PICTURES = "site/public/games";
export const cardFile = (slug) => `site/cards/${slug}.json`;
/** Newest first, the order of the home page. */
export const cards = () => readdirSync(at("site/cards")).filter((f) => f.endsWith(".json"))
  .map((f) => {
    try { return { slug: f.slice(0, -5), ...JSON.parse(readFileSync(at("site/cards", f), "utf8")) }; } catch (e) { throw new Error(`site/cards/${f}: ${e.message}`); }
  })
  .sort((a, b) => b.order - a.order || a.slug.localeCompare(b.slug));
/** Brick Rally is a page of the site itself (`page`); the others live in games/. */
export const published = () => cards().filter((c) => !c.page).map((c) => c.slug);
export const folders = () => dirs(at("games"));
export const unpublished = () => folders().filter((slug) => !published().includes(slug));

/** The one file a game's build leaves: dist/SevenEyes.html for seven-eyes. */
export const oneFile = (slug) => slug.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join("") + ".html";
const picturesOf = ({ slug, film }) => [`${slug}.png`, `${slug}.jpg`, ...(film ? [`${film.file}.mp4`, `${film.file}.jpg`] : [])];

function size(file) {
  const b = readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  for (let i = 2; b[0] === 0xff && b[1] === 0xd8 && i < b.length - 9; i += 2 + b.readUInt16BE(i + 2)) {
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
  }
  return [0, 0];
}

/** What the site still needs for this card, one plain sentence each. */
export function missing(card) {
  const { slug, name, page, film, language, texts, readme } = card, out = [], file = cardFile(slug);
  const text = (value, where, what) => { if (typeof value !== "string" || !value.trim()) out.push(`${file}, ${where}: ${what}`); };
  if (!Number.isFinite(card.order)) out.push(`${file}, order: a number; the highest goes first on the home page`);
  text(name, "name", "the title, the same in every language");
  for (const [key, what] of Object.entries({
    ...(page ? {} : { tagline: "a few words that go after the title" }),
    about: "one or two sentences, for its window on the home page",
    button: 'what the button over the film says, such as "Sit at the table"',
    controls: "the keys and the mouse, in one line",
    inList: 'the game in the sentence that lists them all, such as "a race round an island"',
  })) {
    const lack = LANGS.filter((l) => typeof texts?.[l]?.[key] !== "string" || !texts[l][key].trim());
    if (lack.length) out.push(`${file}, texts, ${key} (${lack.join(", ")}): ${what}`);
  }
  text(readme?.about, "readme.about", "one sentence in English for the README");
  text(readme?.picture, "readme.picture", "what the picture shows, in English, for who cannot see it");

  const picture = (path, what, good, wanted) => {
    if (!existsSync(at(PICTURES, path))) return out.push(`${PICTURES}/${path}: ${what}, ${wanted}`);
    const [w, h] = size(at(PICTURES, path));
    if (!good(w, h)) out.push(`${PICTURES}/${path}: it is ${w}×${h} and has to be ${wanted}`);
  };
  picture(`${slug}.png`, "the icon", (w, h) => w === h && w >= 256, "square, 512×512");
  picture(`${slug}.jpg`, "the picture of its window", (w, h) => w === 1040 && h === 650, "1040×650");
  if (page) return out;

  if (!film?.file) out.push(`${file}, film.file: the name of its film in ${PICTURES}/, without .mp4`);
  else {
    const movie = `${PICTURES}/${film.file}.mp4`;
    if (!existsSync(at(movie))) out.push(`${movie}: the film, about 11 seconds of play; copy scripts/film-loaded.mjs as scripts/film-${slug}.mjs`);
    else if (!readFileSync(at(movie)).includes("mp4a")) out.push(`${movie}: it has no sound; node scripts/record-preview-sound.mjs ${film.file}`);
    picture(`${film.file}.jpg`, "a still of the film", (w, h) => w >= 1080 && w > h, "at least 1080 wide");
  }
  if (language !== "address" && !language?.key) out.push(`${file}, language: "address" if the game reads /ca/ in its address, or where it keeps it in localStorage: { "key": "${slug}.settings", "field": "lang" } inside JSON, { "key": "lang" } alone`);
  const game = `games/${slug}`, has = (path) => existsSync(at(game, path));
  if (!has("package.json")) out.push(`${game}/package.json: the game itself`);
  else if (!JSON.parse(readFileSync(at(game, "package.json"), "utf8")).scripts?.build) out.push(`${game}/package.json: a "build" script`);
  if (!has("package-lock.json")) out.push(`${game}/package-lock.json: run npm install in ${game}`);
  if (!has("tools/portable.mjs") || !readFileSync(at(game, "tools/portable.mjs"), "utf8").includes(oneFile(slug))) out.push(`${game}/tools/portable.mjs: the end of its build, which folds the game into dist/${oneFile(slug)}; copy games/loaded/tools/portable.mjs and change the name`);
  return out;
}

/** Pictures and films that belong to no card: they would be published with the rest. */
export function strays() {
  const known = new Set(["factory.jpg", "rally-180.png", ...cards().flatMap(picturesOf)]);
  return readdirSync(at(PICTURES)).filter((f) => !f.startsWith(".") && !known.has(f)).map((f) => `${PICTURES}/${f}: no card uses it, and everything there is published`);
}

const npm = (slug, ...args) => execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", args, { cwd: at("games", slug), stdio: "inherit" });
const install = (slug) => npm(slug, "ci", "--prefer-offline", "--no-audit", "--no-fund");
const page = (dir, html) => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, "index.html"), html); };
const out = (...path) => at("site/public", ...path);

// The game keeps its language in localStorage, where its own menu writes too. Coming from a page in another language
// sets it; one chosen in the menu stays for as long as you come back to the same page.
function follow(slug, { key, field }, lang) {
  const value = field ? `JSON.stringify({...JSON.parse(localStorage.getItem('${key}')||'{}'),${field}:'${lang}'})` : `'${lang}'`;
  return `<script>try{if(localStorage.getItem('${slug}.page')!=='${lang}'){localStorage.setItem('${slug}.page','${lang}');localStorage.setItem('${key}',${value})}}catch{}</script>`;
}

function publish({ slug, name, language, was = [] }) {
  const from = at("games", slug, "dist", oneFile(slug)), title = name.toUpperCase();
  for (const lang of LANGS) {
    const dir = out(lang, slug);
    if (language === "address") { mkdirSync(dir, { recursive: true }); copyFileSync(from, join(dir, "index.html")); continue; }
    const script = follow(slug, language, lang);
    const html = readFileSync(from, "utf8").replace(/<html lang="[a-z]+">/, `<html lang="${lang}">`).replace("<head>", () => "<head>" + script);
    if (!html.includes(script)) throw new Error(`${slug}: its page has no <head> to put the language in`);
    page(dir, html);
  }
  page(out(slug), `<!doctype html><meta charset="utf-8"><title>${title}</title><script src="../locale.js" data-page="${slug}/"></script>`);
  // The addresses it had before: old links land on the game.
  for (const old of was) page(out(old), `<!doctype html><meta charset="utf-8"><title>${title}</title><meta http-equiv="refresh" content="0; url=../${slug}/"><link rel="canonical" href="../${slug}/">`);
}

// Every folder with an index.html in site/public was written by publish(). One that no card asks for is left over from
// a card that is gone, or from another branch, and Vite would copy it to the site.
function sweep() {
  const keep = new Set(cards().flatMap((c) => (c.page ? [] : [c.slug, ...(c.was ?? [])])));
  for (const base of [out(), ...LANGS.map((l) => out(l))]) for (const d of dirs(base)) if (!keep.has(d) && existsSync(join(base, d, "index.html"))) rmSync(join(base, d), { recursive: true });
}

function build(slugs) {
  const all = cards(), wanted = slugs.length ? slugs : published();
  const wrong = [...all.filter((c) => !slugs.length || slugs.includes(c.slug)).flatMap(missing), ...strays()];
  if (wrong.length) throw new Error(`The site cannot be built yet:\n${wrong.map((w) => `  - ${w}`).join("\n")}`);
  sweep();
  for (const slug of wanted) {
    npm(slug, "run", "build");
    const card = all.find((c) => c.slug === slug);
    if (card) publish(card); else console.log(`${slug} has no card, so it is not put on the site`);
  }
}

/** The npm script with a game's own playtest, if it has one. */
export const ownTest = (slug) => { const { scripts } = JSON.parse(readFileSync(at("games", slug, "package.json"), "utf8")); return ["test", "playtest"].find((s) => scripts?.[s]); };

function test(slugs) {
  const failed = (slugs.length ? slugs : published().filter(ownTest)).filter((slug) => { try { npm(slug, "run", ownTest(slug)); } catch { return true; } });
  if (failed.length) throw new Error(`The own playtest fails: ${failed.join(", ")}`);
}

function check(slugs) {
  for (const slug of slugs.length ? slugs : unpublished()) {
    install(slug);
    npm(slug, "run", "build");
    const name = ownTest(slug);
    if (!name) throw new Error(`${slug}: package.json has neither "test" nor "playtest"`);
    npm(slug, "run", name);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, ...slugs] = process.argv.slice(2);
  const run = { install: () => (slugs.length ? slugs : published()).forEach(install), build, test, check }[what];
  try {
    if (!run) throw new Error("node scripts/games.mjs install|build|test|check [slug…]");
    for (const slug of slugs) if (!folders().includes(slug)) throw new Error(`games/${slug} does not exist`);
    run(slugs);
  } catch (e) { console.error(e.message); process.exit(1); }
}
