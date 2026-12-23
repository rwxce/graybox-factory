// Puts a public game on the site: writes its card and says what is still missing. Run it as often as you like: it only
// fills in what is not there.
//   pnpm add-game <slug>    the game in games/<slug>
//   pnpm add-game           looks at every card again (after taking one away, too)
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LANGS, cardFile, cards, folders, missing, strays } from "./games.mjs";
import { writeReadme } from "./games-page.mjs";

const root = join(import.meta.dirname, ".."), slug = process.argv[2];
const list = (all) => all.map((x) => `  - ${x}`).join("\n");
const stop = (text) => { console.error(text); process.exit(1); };

if (slug) {
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug)) stop(`"${slug}" is not a folder name: small letters, numbers and single hyphens.`);
  if (!folders().includes(slug)) stop(`games/${slug} does not exist. The games there: ${folders().join(", ")}.`);
  const all = cards(), old = all.find((c) => c.slug === slug);
  // site/public has folders of its own (models, textures…), and the pages of the other games are not in git.
  const taken = [...LANGS, "assets", "rally", ...all.flatMap((c) => c.was ?? []), ...readdirSync(join(root, "site/public")).filter((d) => !folders().includes(d))];
  if (!old && taken.includes(slug)) stop(`The site already uses the address /${slug}/. Give the game's folder another name.`);
  console.log(`${slug} is for the PUBLIC site: anybody can play it, copy it and read its code. A game to be sold must not have a card.\n`);

  const { slug: _, ...was } = old ?? {}, empty = { tagline: "", about: "", button: "", controls: "", inList: "" };
  const card = {
    order: Math.max(0, ...all.map((c) => c.order)) + 1,
    name: slug.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" "),
    language: "",
    ...was,
    film: { file: `${slug}-film`, ...was.film },
    texts: Object.fromEntries(LANGS.map((l) => [l, { ...empty, ...was.texts?.[l] }])),
    readme: { about: "", picture: "", ...was.readme },
  };
  const same = JSON.stringify(was) === JSON.stringify(card);
  if (!same) writeFileSync(join(root, cardFile(slug)), JSON.stringify(card, null, 2) + "\n");
  console.log(`${cardFile(slug)}: ${same ? "nothing to add" : old ? "filled in what was not there" : "written; it is the newest, so it goes first"}`);
}

const wrong = [...cards().flatMap(missing), ...strays()];
if (wrong.length) stop(`\nStill missing (${wrong.length}); until then the site does not build:\n${list(wrong)}\n\nThen run it again.`);
writeReadme();
console.log(`\nNothing is missing, and the README's table is up to date.${slug ? `
Now: pnpm build:site && pnpm preview, and look at the real home page on a computer and at the size of a phone: the film, the
button over it, the icon, its window, and the game in the three languages.${existsSync(join(root, "tests", `${slug}.spec.js`)) ? "" : `
tests/games.spec.js already opens it; what only this game does goes in tests/${slug}.spec.js.`}` : ""}`);
