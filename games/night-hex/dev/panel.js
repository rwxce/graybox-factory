// The control panel: the sliders people use, and `window.__game.tuning`, which agents use. Dev server only.
import { Pane } from "tweakpane";
import { valueProblem } from "./rules.js";

export function start({ tune, list, graphs }) {
  const names = Object.keys(list);
  const saved = Object.fromEntries(names.map((n) => [n, list[n].value]));
  const KEY = `control-panel:${location.pathname}`;
  let refresh = () => {};

  // Unsaved values survive a reload (kept per tab).
  try {
    for (const [n, value] of Object.entries(JSON.parse(sessionStorage.getItem(KEY)) ?? {})) {
      if (list[n] && !valueProblem(list[n], value)) tune[n] = value;
    }
  } catch {}

  const changed = () => Object.fromEntries(names.filter((n) => tune[n] !== saved[n]).map((n) => [n, tune[n]]));
  function keep() {
    try { sessionStorage.setItem(KEY, JSON.stringify(changed())); } catch {}
    refresh();
  }

  const api = {
    list: () => names.map((name) => ({ name, ...list[name], value: tune[name], saved: saved[name] })),
    changed,
    set(values) {
      for (const [n, value] of Object.entries(values)) {
        const problem = Object.hasOwn(list, n) ? valueProblem(list[n], value) : "is not in tuning.json";
        if (problem) throw new Error(`${n} ${problem}`);
      }
      Object.assign(tune, values);
      keep();
    },
    reset() {
      Object.assign(tune, saved);
      keep();
    },
    async save() {
      const values = changed();
      const reply = await fetch("/__tuning", { method: "POST", body: JSON.stringify(values) });
      if (!reply.ok) throw new Error(await reply.text());
      Object.assign(saved, values);
      keep();
    },
  };

  const wait = () => {
    if (!window.__game) return requestAnimationFrame(wait);
    window.__game.tuning = api;
    // ?panel=0: the API without the panel on screen, for agents and clips.
    if (new URLSearchParams(location.search).get("panel") !== "0") refresh = draw({ tune, list, names, saved, graphs, api, keep });
    return undefined;
  };
  wait();
}

function draw({ tune, list, names, saved, graphs, api, keep }) {
  const box = document.createElement("div");
  box.id = "control-panel";
  box.style.cssText = "position:fixed;top:8px;right:8px;width:300px;max-width:calc(100vw - 16px);max-height:calc(100dvh - 16px);overflow:auto;z-index:2147483647";
  document.body.append(box);

  // Keys and drags on the panel must not drive the game, nor the other way round.
  for (const type of ["keydown", "keyup", "pointerdown", "touchstart", "wheel"]) box.addEventListener(type, (e) => e.stopPropagation());
  addEventListener("pointerup", () => {
    if (box.contains(document.activeElement) && document.activeElement.tagName !== "INPUT") document.activeElement.blur();
  });
  addEventListener("keydown", (e) => {
    if (e.code === "Backquote") box.hidden = !box.hidden;
  });

  const pane = new Pane({ container: box, title: "Control panel", expanded: innerWidth > 700 });
  const { state } = window.__game;
  let mine = null; // my values, put aside while comparing
  const rows = [];

  // Compare: flip between the saved values and yours while you play.
  const compare = pane.addButton({ title: "Compare with saved" });
  compare.on("click", () => {
    const next = mine ?? Object.fromEntries(names.map((n) => [n, saved[n]]));
    const now = mine ? null : { ...tune };
    Object.assign(tune, next);
    mine = now;
    for (const b of [reset, save, ...rows.map((r) => r.row)]) b.disabled = !!mine;
    compare.title = mine ? "Playing the saved values. Back to mine" : "Compare with saved";
    pane.refresh();
    refresh();
  });
  const reset = pane.addButton({ title: "Undo all changes" });
  reset.on("click", () => api.reset());
  const save = pane.addButton({ title: "Save" });
  save.on("click", () => api.save().catch((error) => (save.title = `Not saved: ${error.message}`)));

  const live = pane.addFolder({ title: "Live", expanded: true });
  const frame = { fps: 0 };
  let frames = 0;
  let since = performance.now();
  const count = (now) => {
    frames += 1;
    if (now - since >= 500) {
      frame.fps = Math.round((frames * 1000) / (now - since));
      frames = 0;
      since = now;
    }
    requestAnimationFrame(count);
  };
  requestAnimationFrame(count);
  live.addBinding(frame, "fps", { readonly: true, view: "graph", rows: 2, min: 0, max: 120, label: "Frames/s" });
  for (const [key, [min, max]] of Object.entries(graphs)) live.addBinding(state, key, { readonly: true, view: "graph", rows: 2, min, max });
  const rest = live.addFolder({ title: "All game numbers", expanded: false });
  for (const [key, value] of Object.entries(state)) {
    if (["number", "boolean"].includes(typeof value) && !(key in graphs)) rest.addBinding(state, key, { readonly: true });
  }

  const folders = new Map();
  for (const name of names) {
    const { group, label, unit, min, max, step, options, reload } = list[name];
    if (!folders.has(group)) folders.set(group, pane.addFolder({ title: group, expanded: folders.size === 0 }));
    const text = `${label}${unit ? ` (${unit})` : ""}${reload ? " ↻" : ""}`;
    const row = folders.get(group).addBinding(tune, name, typeof tune[name] === "number" ? { label: text, min, max, step } : { label: text });
    row.on("change", () => {
      // Sliders add float noise: 0.65 comes back as 0.6500000000000001.
      if (typeof tune[name] === "number") tune[name] = Number(tune[name].toFixed(9));
      if (!mine) keep();
    });
    row.element.title = `${name}${reload ? " · needs a reload" : ""}`;
    rows.push({ name, row, text });
  }

  let drawing = false;
  function refresh() {
    if (drawing || mine) return;
    drawing = true;
    const changed = api.changed();
    pane.refresh();
    for (const { name, row, text } of rows) row.label = name in changed ? `● ${text}` : text;
    const n = Object.keys(changed).length;
    save.title = n ? `Save ${n} change${n > 1 ? "s" : ""} to tuning.json` : "Saved";
    save.disabled = reset.disabled = compare.disabled = n === 0;
    drawing = false;
  }
  refresh();
  return refresh;
}
