// The home page: the factory, "say what you want", the control panel toy, the games and the list of skills.
import "./scroll.js";
import "./lang.js";
import "./copy-prompt.js";
import catalog from "./catalog.json";
import { mountTune } from "./tune.js";

const REPO = "https://github.com/rwxce/graybox-factory/blob/main/";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const el = (tag, props, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
// Runs once, when the element is about to come into view.
const whenNear = (target, margin, run) => {
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    run();
  }, { rootMargin: `${margin}px 0px` });
  io.observe(target);
};

export function mountHome({ strings, assets }) {
  factory(assets);
  say();
  mountTune($(".tuner"));
  stage(strings, assets);
  skills();
}

async function factory(assets) {
  const { mountFactory } = await import("./factory.js");
  try {
    mountFactory($("#factory"), assets);
  } catch {
    // No WebGL: the poster stays.
  }
}

// --- Say what you want ---
function say() {
  const asks = $$("#say [data-skills]");
  const you = $(".talk-you"), reply = $(".talk-reply"), files = $(".talk-files"), talk = $(".talk");
  let typing = 0;
  function show(button, animate) {
    clearInterval(typing);
    for (const other of asks) other.setAttribute("aria-pressed", String(other === button));
    const line = button.textContent.trim();
    reply.textContent = button.dataset.reply;
    files.replaceChildren(...button.dataset.skills.split(",").map((name, i) => {
      const skill = catalog.find((s) => s.name === name);
      const link = el("a", { href: REPO + skill.path }, `${name}/SKILL.md`);
      link.style.setProperty("--i", i);
      return el("li", {}, link);
    }));
    talk.classList.remove("is-open");
    if (!animate) {
      you.textContent = line;
      talk.classList.add("is-open");
      return;
    }
    let n = 0;
    you.textContent = "";
    typing = setInterval(() => {
      you.textContent = line.slice(0, ++n);
      if (n < line.length) return;
      clearInterval(typing);
      talk.classList.add("is-open");
    }, 24);
  }
  for (const button of asks) button.addEventListener("click", () => show(button, !reduced.matches));
  show(asks[0], false);
}

// --- The games, played live ---
function stage(strings, assets) {
  const stage = $(".stage");
  const movies = $$(".orbit", stage);
  const previews = $$("[data-preview]", stage);
  const showcase = $(".showcase", stage);
  const showName = $(".showcase-name", showcase);
  const DWELL = 7000;
  showcase.style.setProperty("--dwell", DWELL + "ms");
  let timer, game, loading;
  // The race weighs a few megabytes, so it waits until you get here.
  const load = () => (loading ??= import("../demo/src/mount.js").then(async ({ mountGame }) => {
    game = await mountGame($("#demo"), { attract: true, fullscreenCta: false, clickToDrive: false, strings, assets });
    game.setPreviewPaused(current() !== "race");
    game.onUpdate((s) => stage.classList.toggle("is-driving", !s.autopilot));
    return game;
  }));
  // Five previews: four films (Open Channel, Spook Heist, Fosca, Brisa) and the race, played live.
  const ORDER = ["radio", "heist", "dive", "ship", "race"];
  const current = () => ORDER.find((name) => stage.classList.contains("show-" + name)) ?? "race";
  function preview(which, automatic = true) {
    clearTimeout(timer);
    for (const name of ORDER) stage.classList.toggle("show-" + name, name === which);
    for (const b of previews) {
      const on = b.dataset.preview === which;
      b.setAttribute("aria-pressed", String(on));
      if (on && showName.textContent !== b.dataset.name) {
        showName.textContent = b.dataset.name;
        showName.classList.remove("swap");
        void showName.offsetWidth;
        showName.classList.add("swap");
      }
    }
    // Restart the active dot's fill so it runs for exactly one dwell; a manual pick shows it full.
    showcase.classList.remove("timing");
    void showcase.offsetWidth;
    showcase.classList.toggle("timing", automatic && !reduced.matches);
    game?.setPreviewPaused(which !== "race");
    for (const movie of movies) {
      if (movie.dataset.movie === which && !reduced.matches) {
        movie.currentTime = 0;
        movie.play().catch(() => {});
      } else movie.pause();
    }
    if (automatic && !reduced.matches) timer = setTimeout(rotate, DWELL);
  }
  function rotate() {
    if (reduced.matches || (game && !game.state.autopilot)) return;
    const box = stage.getBoundingClientRect();
    if (!game || document.hidden || box.bottom < 100 || box.top > innerHeight - 100 || $(".help:not([hidden]), .sound-menu:not([hidden]), :focus-visible, .cta-row:hover", stage)) {
      timer = setTimeout(rotate, 1200);
      return;
    }
    preview(ORDER[(ORDER.indexOf(current()) + 1) % ORDER.length]);
  }
  for (const b of previews) b.onclick = () => preview(b.dataset.preview, false);
  whenNear(stage, 500, () => {
    load();
    preview(ORDER[0]); // newest game first, Brick Rally last
  });
  $("[data-drive]").addEventListener("click", async () => {
    preview("race", false);
    stage.classList.add("is-driving");
    await load();
    // On a phone or tablet the race goes full screen (and asks for landscape), like play.html's big button.
    if ($(".game").classList.contains("has-touch")) return game.enterFullscreen();
    game.setAutopilot(false);
    game.restart();
    $(".game-canvas").focus();
  });
  for (const tile of $$(".arcade > button")) {
    const dialog = document.getElementById(tile.getAttribute("aria-controls"));
    tile.addEventListener("click", () => dialog.showModal());
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  }
}

// --- Every skill, searchable ---
function skills() {
  const FEW = 12;
  const list = $(".catalog"), field = $("#search"), more = $("[data-more]"), none = $(".none"), count = $("[data-count]");
  const chips = $$("[data-group]");
  const names = Object.fromEntries(chips.map((c) => [c.dataset.group, $("span", c).textContent.trim()]));
  for (const chip of chips) {
    const total = chip.dataset.group ? catalog.filter((s) => s.group === chip.dataset.group).length : catalog.length;
    chip.append(el("b", {}, String(total)));
  }
  const plain = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  // Everyday words, also in Catalan and Spanish, for guides that are written in English.
  const ALSO = JSON.parse(field.dataset.also);
  const index = catalog.map((skill) => ({ skill, text: plain(`${skill.name} ${skill.about} ${skill.group} ${names[skill.group]}`) }));
  let group = "", all = false;
  function show() {
    const query = plain(field.value.trim());
    const words = query.split(/\s+/).filter(Boolean).map((w) => [w, ...Object.entries(ALSO).filter(([k]) => w.length > 2 && plain(k).startsWith(w)).flatMap(([, v]) => v.split(" "))]);
    const found = index.filter(({ skill, text }) => (!group || skill.group === group) && words.every((any) => any.some((w) => text.includes(w)))).map((i) => i.skill);
    const cut = !all && !query && !group ? found.slice(0, FEW) : found;
    list.replaceChildren(...cut.map((s) => el("li", {}, el("a", { href: REPO + s.path }, el("strong", {}, s.name), el("span", { className: "where" }, names[s.group]), el("p", { lang: "en" }, s.about)))));
    none.hidden = found.length > 0;
    more.hidden = cut.length === found.length;
    count.textContent = count.dataset.text.replace("{n}", found.length);
  }
  for (const chip of chips) {
    chip.addEventListener("click", () => {
      group = chip.dataset.group;
      for (const other of chips) other.setAttribute("aria-pressed", String(other === chip));
      show();
    });
  }
  field.addEventListener("input", show);
  more.addEventListener("click", () => { all = true; show(); });
  show();
}
