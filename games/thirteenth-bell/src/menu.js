// Every screen over the game, as a stack: the title, settings, pause, the map, scenes, the day, choices and the end. The night only
// runs while none is open. Each is built when it is shown, so a change of language or of the story is always there.
// The rules are in the make-game skill, menus.md and controls.md: nothing looks chosen, only a whole click chooses.
import logoUrl from "./assets/art/logo.webp";
import { LANGS, saveSettings, settings } from "./settings.js";
import { t } from "./strings.js";
import { CHOICES, NAMES, pick } from "./script.js";
import { DISTRICTS, emptying } from "./sim/run.js";
import { drawMark } from "./ui/map.js";

const SLIDERS = [["music", 0, 1, 0.05], ["sfx", 0, 1, 0.05], ["shake", 0, 1, 0.1], ["sensitivity", 0.2, 3, 0.1]];
const LANG_NAMES = { ca: "Català", es: "Español", en: "English" };
const el = (tag, props = {}, children = []) => { const n = Object.assign(document.createElement(tag), props); n.append(...children.filter((c) => c !== null && c !== undefined && c !== false)); return n; };

/** act: what the buttons do (see main.js). faces: { who: url }. drawMap(canvas). sound(name): hover, press, back. */
export function createMenu({ root, act, faces, drawMap, sound, touching }) {
  const stack = [], data = {}; let node = null, lockedUntil = 0, typing = null;
  const button = (label, action, extra = {}) => el("button", { type: "button", textContent: label, onclick: () => { sound(extra.quiet ? "back" : "press"); action(); }, ...extra });
  const sheet = (...kids) => el("div", { className: "sheet" }, kids), text = (s, className = "") => el("p", { textContent: s, className });
  const toBack = () => button(t("back"), back, { quiet: true });

  /** The pixels a screen has inside its margins, notch and all. */
  const inside = () => { const s = el("section", { className: "screen" }); root.append(s); const c = getComputedStyle(s), of = (...k) => k.reduce((n, q) => n + parseFloat(c[q]), 0), size = { w: innerWidth - of("paddingLeft", "paddingRight"), h: innerHeight - of("paddingTop", "paddingBottom") }; s.remove(); return size; };
  /** Tonight in plain words: the stroke, what for, when to return, what now. */
  const aims = (short) => { const a = act.aims(); return a && el("div", { className: "aims" }, [a.stroke && el("b", { textContent: a.stroke }), !short && text(a.aim), (!short || !a.now) && a.back && text(a.back), text(a.now || (short ? a.aim : ""), "now")].filter(Boolean)); };
  const BUILD = {
    dawn: () => { const { n } = data.dawn, lines = act.changes(); return [sheet(el("h2", { textContent: t("dawnTitle", { n }) }), el("ul", { className: "changes" }, lines.map(([k, v]) => el("li", { className: k, textContent: t(k, v) }))), el("nav", {}, [button(t("next"), () => data.dawn.then(), { className: "first" })]))]; },
    // The first one on his knees, with time held still. Each says what it brings; nothing looks chosen.
    kneels: () => { const { risen, names, last } = data.kneels, one = (title, does, kill) => { const b = button("", () => act.decide(kill)); b.append(el("b", { textContent: t(title) }), el("small", { textContent: t(does) })); return b; }; return [sheet(el("h2", { textContent: t("kneelsTitle") }), text(t("kneelsText")), el("div", { className: "choices" }, [one("killHim", risen ? "killRisen" : last ? "killLast" : "killDoes", true), one("spareHim", "spareDoes", false)]), text(t("kneelsLater", names), "later"))]; },
    title: () => [el("h1", { className: "logo", ariaLabel: "The Thirteenth Bell" }, [el("img", { src: logoUrl, alt: "The Thirteenth Bell", draggable: false })]), el("nav", {}, [
      act.hasSave() ? button(t("cont"), act.carryOn, { className: "first" }) : button(t("play"), act.fresh, { className: "first" }),
      act.hasSave() && button(t("newStory"), () => open("sure")), act.hasDawns() && button(t("dawns"), () => open("dawns")),
      el("div", { className: "row" }, [button(t("controls"), () => open("controls")), button(t("settings"), () => open("settings")), button(t("credits"), () => open("credits")), button(t("opening"), act.opening)]),
    ])],
    // The opening plays behind; here are only its words and the way out of it.
    film: () => [el("p", { className: "caption", ariaLive: "polite" }), el("button", { type: "button", className: "skip", onclick: () => { sound("back"); act.skipFilm(); } }, [el("span", { textContent: t("skip") }), !touching() && el("kbd", { textContent: t("kDodge") })])],
    sure: () => [sheet(el("h2", { textContent: t("newStory") }), text(t("sureNew")), el("nav", {}, [button(t("newStory"), act.fresh), toBack()]))],
    settings: () => [sheet(el("h2", { textContent: t("settings") }), el("div", { className: "fields" }, [
      ...SLIDERS.map(([key, min, max, step]) => { const i = el("input", { type: "range", min, max, step, value: settings[key] }); i.value = settings[key]; i.oninput = () => { settings[key] = Number(i.value); saveSettings(); }; return el("label", {}, [el("span", { textContent: t(key) }), i]); }),
      ...["invertY", "calm"].map((key) => { const i = el("input", { type: "checkbox", checked: settings[key] }); i.onchange = () => { settings[key] = i.checked; saveSettings(); }; return el("label", {}, [el("span", { textContent: t(key) }), i]); }),
    ]), el("div", { className: "langs", role: "group", ariaLabel: t("language") }, LANGS.map((l) => { const b = button(LANG_NAMES[l], () => { settings.lang = l; saveSettings(); act.language(); show(); }, { lang: l }); b.setAttribute("aria-pressed", settings.lang === l); return b; })), el("nav", {}, [button(t("controls"), () => open("controls")), toBack()]))],
    controls: () => { const touch = touching(), row = (k, v) => [el("dt", { textContent: k }), el("dd", { textContent: v })]; return [sheet(el("h2", { textContent: t("controls") }), el("dl", { className: "keys" }, touch
      ? [...row(t("cWalk"), t("tMove")), ...row(t("cRun"), t("cStickEdge")), ...row(t("cLook"), t("tLookLong")), ...["Lamp", "Hand", "Strike", "Guard", "Dodge"].flatMap((k) => row(t(`b${k}`), t(`x${k}`))), ...row(t("bPause"), t("xPause"))]
      : [...row(t("cWalk"), t("kMove")), ...row(t("cRun"), t("kRun")), ...row(t("cLook"), t("kLook")), ...row(t("cLamp"), t("kLamp")), ...row(t("cStrike"), t("kStrike")), ...row(t("cGuard"), t("kGuard")), ...row(t("cDodge"), t("kDodge")), ...row(t("cHand"), t("kHand")), ...row(t("map"), "Tab"), ...row(t("paused"), t("kPause"))]), el("nav", {}, [toBack()]))]; },
    credits: () => [sheet(el("h2", { textContent: t("credits") }), text(t("creditsText")), el("nav", {}, [toBack()]))],
    dawns: () => [sheet(el("h2", { textContent: t("dawns") }), el("nav", {}, [...act.dawnList().map((n) => button(t(n >= 5 ? "dawnLast" : "dawnOf", { n: n + 1 }), () => act.toDawn(n))), toBack()]))],
    pause: () => [sheet(el("h2", { textContent: t("paused") }), aims(false), el("nav", {}, [button(t("resume"), resume), act.inNight() && button(t("map"), () => open("map")), button(t("controls"), () => open("controls")), act.inNight() && button(t("again"), act.again), button(t("settings"), () => open("settings")), button(t("quit"), act.quit)]))],
    map: () => { // the streets take what the screen has: beside the words on a phone on its side, above them on the others
      const room = inside(), low = innerHeight <= 480, tall = innerHeight > innerWidth, c = el("canvas"), marks = drawMap(c, low ? { w: room.w - 212, h: room.h - 20 } : { w: Math.min(1240, room.w - 42), h: room.h - (tall ? 236 : 180) - (act.mapKnows() ? 0 : tall ? 58 : 36) - (tall ? 74 : 14), least: tall ? room.w - 42 : 640 }, { out: t("map_out") }); // less what the words and the button need
      return [sheet(el("h2", { textContent: t("map") }), aims(true), c, el("ul", { className: "key" }, marks.map((m) => el("li", {}, [drawMark(el("canvas"), m), t(`map_${m}`)]))), !act.mapKnows() && text(t("mapNone")), el("nav", {}, [button(t("close"), back, { quiet: true })]))]; },
    talk: () => {
      const { lines, at = 0 } = data.talk, line = lines[at], words = el("p", { className: "words" }), face = el("div", { className: "face" });
      if (faces[line.who]) face.style.backgroundImage = `url("${faces[line.who]}")`; else face.hidden = true;
      const box = el("div", { className: "talk" }, [face, el("div", { className: "said" }, [el("div", { className: "name", textContent: pick(NAMES[line.who], settings.lang) }), words, el("div", { className: "tools" }, [button(t("skip"), () => finishTalk(), { quiet: true }), button(t("next"), next)])])]);
      box.dataset.who = line.who; box.addEventListener("click", (e) => { if (!e.target.closest("button")) next(); });
      typeOut(words, pick([line.ca, line.es, line.en], settings.lang), line.who); return [box];
    },
    day: () => {
      const { run, given } = data.day, left = run.carried - given.size, lost = emptying(run, [...given]), waste = [...DISTRICTS].filter((d) => !run.districts[d].gone);
      const lamp = () => el("i", { className: "lamp" });
      return [el("div", { className: "day-head" }, [el("h2", { textContent: t("share") }), el("p", { className: "help", textContent: `${run.kept ? `${t("lightKeeps")} ` : ""}${t("shareHelp")} ${run.carried > given.size ? t("keepHelp") : !run.carried ? t("nothingBack") : ""}` }), el("div", { className: "lantern", ariaLabel: t("inLantern", { n: left }) }, [el("span", { textContent: left || run.carried ? t("inLantern", { n: left }) : t("noneLeft") }), ...Array.from({ length: run.carried }, (_, i) => el("i", { className: i < left ? "on" : "" }))])]), el("span"),
        el("div", { style: "display:grid;gap:10px;align-self:end" }, [el("div", { className: "districts" }, DISTRICTS.map((d) => {
          const q = run.districts[d], lit = given.has(d), b = button("", () => act.give(d), { disabled: q.gone, className: `district${lit ? " lit" : ""}${q.gone ? " gone" : ""}${lost.includes(d) ? " last" : ""}` });
          b.dataset.id = d; b.append(el("b", { textContent: t(d) }, [lamp()]), el("small", { textContent: t(`${d}Does`) }), el("em", { textContent: q.gone ? t("gone") : lit ? t("willBeLit") : lost.includes(d) ? t("lastDark") : q.dark ? t("willWait") : t("willBeDark") })); return b;
        })), el("div", { className: "day-foot" }, [button(t("fall"), () => (given.size || !waste.length || !run.carried ? act.nightfall() : open("dark")), { className: "first" })])])];
    },
    dark: () => [sheet(text(t("sureDark")), el("nav", {}, [toBack(), button(t("yesDark"), act.nightfall)]))],
    fell: () => { const f = data.fell; return [sheet(el("h2", { textContent: t(f.duel || f.how !== "sea" ? "fellFoe" : "fellSea") }), text(f.duel ? t("duelAgain") : t(f.many ? "fellPoint" : "fellStart", { n: f.stroke, m: f.embers })), el("nav", {}, f.duel ? [button(t("up"), act.wake)] : [button(t("goBack"), () => act.back(), { className: "first" }), f.many && f.tries > 0 && button(t("goSteps"), () => act.back(true)), button(t("nightLost"), act.wake)]), !f.duel && text(t("nightLostText")))]; },
    choice: () => [sheet(el("div", { className: "choices" }, ["vesper", "below", "break"].map((k) => { const b = button("", () => act.choose(k)); b.append(el("b", { textContent: pick(CHOICES[k], settings.lang) }), el("small", { textContent: pick(CHOICES[`${k}Sub`], settings.lang) })); return b; })))],
    end: () => { const { run } = data.end, lost = run.ending === "dark"; return [sheet(el("h2", { textContent: t(lost ? "endDark" : "endStory") }), lost && text(t("endDarkText")), !lost && text(pick(CHOICES[run.ending === "dark" ? "vesper" : run.ending], settings.lang)), el("ul", { className: "tally" }, [["homesOut", run.homesDark], ["homesBack", run.givenBack], ["sparedN", run.spared.length], ["finishedN", run.finished.length], ["districtsN", DISTRICTS.filter((d) => run.districts[d].lit).length]].map(([k, n]) => el("li", { textContent: t(k, { n }) }))), el("nav", {}, [act.hasDawns() && button(t("dawns"), () => open("dawns")), button(t("quit"), act.quit)]))]; },
  };
  const NO_ESC = new Set(["title", "fell", "choice", "end", "dawn"]);

  function typeOut(target, words, who) {
    clearInterval(typing?.timer); target.setAttribute("aria-label", words); const from = performance.now(), pace = 26; // ms a letter
    typing = { target, words, done: false, timer: setInterval(() => { const n = Math.floor((performance.now() - from) / pace); target.textContent = words.slice(0, n); if (n >= words.length) { typing.done = true; clearInterval(typing.timer); } }, 30) };
    act.speak(who, words);
  }
  function next() {
    if (!typing.done) { clearInterval(typing.timer); typing.target.textContent = typing.words; typing.done = true; return; }
    if (++data.talk.at >= data.talk.lines.length) finishTalk(); else show();
  }
  function finishTalk() { clearInterval(typing?.timer); act.hush(); const { then } = data.talk; stack.length = 0; show(); then?.(); }

  /** What is being said in the opening, or nothing. */
  function caption(line) { const p = node?.querySelector(".caption"); if (!p) return; p.replaceChildren(...(line ? [line.who !== "iria" && el("b", { textContent: `${pick(NAMES[line.who], settings.lang)}: ` }), pick([line.ca, line.es, line.en], settings.lang)].filter(Boolean) : [])); p.classList.toggle("on", !!line); if (line) act.speak(line.who, pick([line.ca, line.es, line.en], settings.lang)); else act.hush(); }

  function show() {
    const name = stack.at(-1); clearInterval(typing?.timer); root.replaceChildren(); node = null; root.hidden = !name; document.body.dataset.screen = name ?? "play";
    if (!name) return;
    node = el("section", { className: `screen screen-${name}`, tabIndex: -1 }, BUILD[name]()); node.setAttribute("aria-label", name); root.append(node); node.focus({ preventScroll: true });
  }
  function open(name, about) { if (about) data[name] = { at: 0, ...about }; stack.push(name); show(); }
  let waiting = 0;
  /** Instead of whatever was open. After an action the screen ignores the first moments: that click was for the game. */
  function only(name, about, { wait = 400 } = {}) { stack.length = 0; open(name, about); lockedUntil = performance.now() + wait; clearTimeout(waiting); root.toggleAttribute("data-waiting", true); waiting = setTimeout(() => root.toggleAttribute("data-waiting", false), wait); }
  function back() { stack.pop(); if (stack.at(-1) === undefined) act.resumed(); show(); }
  function resume() { stack.pop(); show(); if (!stack.length) act.resumed(); }
  function close() { stack.length = 0; show(); }

  root.addEventListener("click", (e) => { if (performance.now() >= lockedUntil) return; e.stopPropagation(); e.preventDefault(); }, true);
  addEventListener("resize", () => { if (stack.at(-1) === "map") show(); }); // the phone turned round in the hand
  root.addEventListener("pointerover", (e) => { const b = e.target.closest("button"); if (b && !b.contains(e.relatedTarget) && e.pointerType !== "touch") sound("hover"); });
  addEventListener("keydown", (e) => {
    const top = stack.at(-1);
    if ((e.code === "ArrowDown" || e.code === "ArrowUp" || ((e.code === "ArrowLeft" || e.code === "ArrowRight") && document.activeElement?.type !== "range")) && top) {
      const items = [...node.querySelectorAll("button:not([disabled]), input")], step = e.code === "ArrowDown" || e.code === "ArrowRight" ? 1 : -1, at = items.indexOf(document.activeElement);
      items[at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length]?.focus(); sound("hover"); e.preventDefault(); return;
    }
    if (top === "film" && ["Space", "Enter", "Escape"].includes(e.code)) { e.preventDefault(); if (!e.repeat && performance.now() >= lockedUntil) { sound("back"); act.skipFilm(); } return; }
    if (top === "talk" && (e.code === "Space" || e.code === "Enter" || e.code === "KeyE") && !e.repeat && document.activeElement?.tagName !== "BUTTON") { e.preventDefault(); if (performance.now() >= lockedUntil) next(); return; }
    if ((e.code === "Enter" || e.code === "Space") && performance.now() < lockedUntil) { e.preventDefault(); return; }
    if (e.code === "KeyM" && !e.repeat) { act.mute(); return; }
    if (e.code === "Tab" && !e.repeat && act.inNight()) { if (!top) { e.preventDefault(); act.paused(); open("map"); return; } if (top === "map") { e.preventDefault(); back(); return; } }
    if (e.code !== "Escape" && e.code !== "KeyP") return;
    if (!top || top === "talk" || top === "day" || top === "kneels") { act.paused(); open("pause"); } else if (top === "pause" || top === "map") resume(); else if (!NO_ESC.has(top)) back();
  });
  addEventListener("mousemove", (e) => document.body.classList.toggle("stirred", stack.at(-1) === "film" && (document.body.classList.contains("stirred") || Math.hypot(e.movementX, e.movementY) > 3)));
  const autoPause = () => { if (!stack.length && act.canPause()) { act.paused(); open("pause"); } };
  addEventListener("blur", autoPause); document.addEventListener("visibilitychange", () => document.hidden && autoPause());

  return { get screen() { return stack.at(-1) ?? "play"; }, names: Object.keys(BUILD), data, open, only, close, show, caption, pause() { if (!stack.length && act.canPause()) { act.paused(); open("pause"); } } };
}
