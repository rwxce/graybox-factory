// The start screen and every menu after it, as a stack of screens: title, settings, pause, end.
// The game only runs while no screen is open. The rules and the art are in the make-game skill, menus.md.
import { saveSettings, settings } from "./settings.js";

// What each slider in Settings changes. Labels are what the player reads.
const SLIDERS = [
  { key: "music", label: "Music", min: 0, max: 1, step: 0.05 },
  { key: "sfx", label: "Effects", min: 0, max: 1, step: 0.05 },
  { key: "shake", label: "Screen shake", min: 0, max: 1, step: 0.1 },
  { key: "sensitivity", label: "Mouse sensitivity", min: 0.2, max: 3, step: 0.1 },
];

export function createMenu({ root, title, onPlay, onContinue, onRestart, hasSave = () => false }) {
  const stack = [];
  let lockedUntil = 0;
  const screens = {};

  const el = (tag, props = {}, children = []) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const button = (label, action, extra = {}) => el("button", { type: "button", textContent: label, onclick: action, ...extra });

  function screen(name, children) {
    const node = el("section", { className: `screen screen-${name}`, hidden: true }, children);
    node.setAttribute("aria-label", name);
    node.tabIndex = -1;
    root.append(node);
    screens[name] = node;
    return node;
  }

  const continueButton = button("Continue", () => { close(); onContinue(); });
  screen("title", [
    el("h1", { className: "logo", textContent: title }),
    el("nav", {}, [
      button("Play", () => { close(); onPlay(); }, { className: "primary" }),
      continueButton,
      button("Settings", () => open("settings")),
      button("Credits", () => open("credits")),
    ]),
  ]);

  const sliders = SLIDERS.map(({ key, label, min, max, step }) => {
    const input = el("input", { type: "range", min, max, step, value: settings[key] });
    input.oninput = () => { settings[key] = Number(input.value); saveSettings(); };
    return el("label", {}, [el("span", { textContent: label }), input]);
  });
  const invert = el("input", { type: "checkbox", checked: settings.invertY });
  invert.onchange = () => { settings.invertY = invert.checked; saveSettings(); };
  screen("settings", [
    el("h2", { textContent: "Settings" }),
    el("div", { className: "fields" }, [...sliders, el("label", {}, [el("span", { textContent: "Invert mouse up and down" }), invert])]),
    el("nav", {}, [button("Back", back, { className: "primary" })]),
  ]);

  screen("credits", [
    el("h2", { textContent: "Credits" }),
    el("p", { textContent: "Made with Graybox Factory. Models, sounds and fonts: see CREDITS.md." }),
    el("nav", {}, [button("Back", back, { className: "primary" })]),
  ]);

  screen("pause", [
    el("h2", { textContent: "Paused" }),
    el("nav", {}, [
      button("Resume", close, { className: "primary" }),
      button("Restart", () => { close(); onRestart(); }),
      button("Settings", () => open("settings")),
      button("Quit to title", () => { stack.length = 0; open("title"); }),
    ]),
  ]);

  const endTitle = el("h2");
  screen("end", [
    endTitle,
    el("nav", {}, [
      button("Play again", () => { close(); onRestart(); }, { className: "primary" }),
      button("Quit to title", () => { stack.length = 0; open("title"); }),
    ]),
  ]);

  function show() {
    for (const [name, node] of Object.entries(screens)) node.hidden = name !== stack.at(-1);
    root.hidden = stack.length === 0;
    continueButton.hidden = !hasSave();
    // The screen itself takes the focus, so keys work and no option looks chosen before the player moves.
    screens[stack.at(-1)]?.focus({ preventScroll: true });
  }
  function open(name) {
    stack.push(name);
    show();
  }
  function back() {
    stack.pop();
    show();
  }
  function close() {
    stack.length = 0;
    show();
  }

  // A screen that opens in the middle of the action must not take the click or key that was meant for the game.
  root.addEventListener("click", (e) => {
    if (performance.now() >= lockedUntil) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);

  addEventListener("keydown", (e) => {
    if ((e.code === "ArrowDown" || e.code === "ArrowUp") && stack.length > 0) {
      const items = [...screens[stack.at(-1)].querySelectorAll("button:not([hidden]), input")];
      const step = e.code === "ArrowDown" ? 1 : -1;
      const at = items.indexOf(document.activeElement);
      items[at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length].focus();
      e.preventDefault();
      return;
    }
    if (e.code !== "Escape" && e.code !== "KeyP") return;
    if (stack.length === 0) open("pause");
    else if (stack.at(-1) === "pause") close();
    else if (stack.at(-1) !== "title" && stack.at(-1) !== "end") back();
  });
  // Lost focus or a hidden tab pauses a running game.
  const autoPause = () => { if (stack.length === 0) open("pause"); };
  addEventListener("blur", autoPause);
  document.addEventListener("visibilitychange", () => document.hidden && autoPause());

  open("title");
  return {
    get screen() {
      return stack.at(-1) ?? "play";
    },
    names: Object.keys(screens), // the playtest opens each one and tries its buttons
    open,
    close,
    end(text) {
      endTitle.textContent = text;
      stack.length = 0;
      open("end");
      lockedUntil = performance.now() + 400;
    },
  };
}
