// What the cards of site/cards/ look like: on the home page, where site/index.html says `<!-- games:… -->`, and in the README.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LANGS, cards } from "./games.mjs";

const root = join(import.meta.dirname, "..");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const link = (c) => c.page ?? `./${c.slug}/`;
const heading = (c, t) => (t.tagline ? `${c.name} · ${t.tagline}` : c.name);
// Over its film a game shows its title in capitals; the race, which plays live, its name.
const sign = (c) => esc(c.film ? c.name.toUpperCase() : c.name);

/** "A race round an island, … and a cellar": oldest first. */
export function sentence(all, lang) {
  const items = [...all].reverse().map((c) => c.texts[lang].inList);
  const parts = new Intl.ListFormat(lang).formatToParts(items);
  // "en Fumera, a qui cap nen pot enganyar, i un soterrani": what opens with a comma inside a game closes with one.
  const last = parts.findLast((p) => p.type === "literal");
  if (last && items.at(-2).includes(",") && !last.value.startsWith(",")) last.value = "," + last.value;
  const text = parts.map((p) => p.value).join("");
  return text[0].toUpperCase() + text.slice(1);
}

const SLOTS = {
  films: (all, { up }) => all.filter((c) => c.film).map(({ slug, film }) => `<video class="orbit" data-game="${slug}" muted playsinline${film.loop === false ? "" : " loop"} preload="none" poster="${up}games/${film.file}.jpg" src="${up}games/${film.file}.mp4"${film.phone ? ` style="--phone:${esc(film.phone)}"` : ""} aria-hidden="true"></video>`),
  name: (all) => [`<span class="showcase-name" aria-hidden="true">${sign(all[0])}</span>`],
  dots: (all) => all.map((c, i) => `<button type="button" data-preview="${c.slug}" aria-pressed="${i === 0}" aria-label="${sign(c)}" data-name="${sign(c)}"><i></i></button>`),
  // Until the page's script chooses, the one on show is the race.
  buttons: (all, { lang }) => all.map((c) => `<a class="btn btn-primary${c.film ? "" : " is-on"}" data-game="${c.slug}" href="${link(c)}" target="_blank" rel="noopener">${esc(c.texts[lang].button)}</a>`),
  controls: (all, { lang }) => all.map((c) => `<p class="game-hint${c.film ? "" : " is-on"}" data-game="${c.slug}">${esc(c.texts[lang].controls)}</p>`),
  tiles: (all, { lang, up, words }) => all.map((c) => `<button type="button" aria-haspopup="dialog" aria-controls="${c.slug}-preview">
        <img src="${up}games/${c.slug}.png" width="112" height="112" alt="">${esc(c.name)}
      </button>
      <dialog id="${c.slug}-preview" aria-labelledby="${c.slug}-title" data-lenis-prevent>
        <form method="dialog"><button autofocus aria-label="${esc(words["games.close"])}">×</button></form>
        <img src="${up}games/${c.slug}.jpg" alt="">
        <div>
          <h3 id="${c.slug}-title">${esc(heading(c, c.texts[lang]))}</h3>
          <p>${esc(c.texts[lang].about)}</p>
          <a class="btn btn-primary" href="${link(c)}" target="_blank" rel="noopener">${esc(words["games.play"])}</a>
        </div>
      </dialog>`),
};

export function gamesPage() {
  return {
    name: "games-page",
    configureServer(server) {
      server.watcher.add(join(root, "site/cards"));
      server.watcher.on("all", (_, file) => { if (file.startsWith(join(root, "site/cards"))) server.ws.send({ type: "full-reload" }); });
    },
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        if (!html.includes("<!-- games:")) return html;
        const lang = LANGS.find((l) => html.includes(`<html lang="${l}">`)) ?? "en";
        const all = cards(), words = JSON.parse(readFileSync(join(root, "site/i18n", `${lang}.json`), "utf8"));
        // site/index.html redirects and has its pictures beside it; the pages of each language are one folder down.
        const up = html.includes("data-locale-redirect") ? "./" : "../";
        return html
          .replace(/<!-- games:(\w+) -->/g, (_, slot) => SLOTS[slot](all, { lang, up, words }).join("\n      "))
          .replace("{games}", () => esc(sentence(all, lang)));
      },
    },
  };
}

const [FROM, TO] = ["<!-- games: written by pnpm add-game from site/cards -->", "<!-- /games -->"];
const SITE = "https://rwxce.github.io/graybox-factory/";
/** The README with its table of games as the cards say. */
export function readme(text = readFileSync(join(root, "README.md"), "utf8")) {
  const all = cards().reverse(), url = (c) => SITE + link(c).slice(2);
  const row = (cell) => `| ${all.map(cell).join(" | ")} |`;
  const table = [
    row((c) => `[${c.name}](${url(c)})`),
    `|${"---|".repeat(all.length)}`,
    row((c) => `<a href="${url(c)}"><img src="site/public/games/${c.slug}.jpg" alt="${esc(`${c.name}: ${c.readme.picture}`)}"></a>`),
    row((c) => `${c.readme.about} [Source](${c.page ? "demo/src" : `games/${c.slug}`})`),
  ].join("\n");
  const from = text.indexOf(FROM), to = text.indexOf(TO);
  if (from < 0 || to < from) throw new Error("README.md has lost the marks round its table of games");
  return `${text.slice(0, from + FROM.length)}\n\n${table}\n\n${text.slice(to)}`;
}
export const writeReadme = () => writeFileSync(join(root, "README.md"), readme());
