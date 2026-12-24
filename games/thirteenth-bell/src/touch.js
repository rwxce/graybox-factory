// The thumbs: a stick that starts where the left one lands, a drag on the right that looks, and buttons in an arc round the right one.
// From the template (controls.md), with the look added. A finger's id can be any number, below zero too: "no finger" is null.
const THROW = 46; // fixed: css pixels from rest to full push
const EDGE = 1.55; // fixed: pushed this far beyond, she runs
const HOME = { x: 74, y: 76, r: 140 }; // fixed: css pixels from the corner and across, where a thumb takes the stick; everywhere else a finger looks
const DEAD = 0.18; // fixed: a resting thumb trembles this much
const RINGS = [{ r: 104, from: 4, holds: 3 }, { r: 172, from: 40, holds: 2 }]; // fixed: small buttons round the big one, never touching

const ICONS = { // drawn on 24 by 24
  strike: "M4 20l3-3M6 14l4 4M9 17C13 15 19 9 20 3 14 5 9 10 7 15z", guard: "M4 8l16 8M5 5l2 5M12 3v4M17 5l-2 4M3 13l4 1", dodge: "M4 12h9M4 7h6M4 17h6M13 6l7 6-7 6", hand: "M8 21c-3-3-4-6-4-8l2-1 2 3V5l2-1 1 7V3l2 0 0 8 1-7 2 1-1 8 2-3 2 1c-1 4-3 8-5 10z", cover: "M8 9h8l1 11H7zM9 9c0-6 6-6 6 0M3 4l18 17",
};
/** buttons: [{ name, label }], the most used first: it is the big one. onLook(dx, dy) in css pixels. onMove(x, y, run). */
export function createTouch({ buttons, active, onMove, onLook, onPress, onRelease, onPause, words }) {
  const root = document.createElement("div"); root.id = "touch"; root.hidden = true;
  root.innerHTML = '<div class="stick"><i></i></div>'; document.body.append(root);
  const ring = root.querySelector(".stick"), knob = ring.firstElementChild, stick = { id: null, x: 0, y: 0 }, eye = { id: null, x: 0, y: 0 }, held = new Map();
  let on = matchMedia("(pointer: coarse)").matches;
  const nodes = buttons.map(({ name }, i) => {
    const node = Object.assign(document.createElement("button"), { type: "button", tabIndex: -1 }); node.dataset.name = name;
    node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg><span></span>`;
    let right = 66, up = 66, half = 42;
    if (i === 0) node.className = "main";
    else { const outer = i > RINGS[0].holds, { r, from, holds } = RINGS[outer ? 1 : 0], at = ((from + ((92 - from) / (holds - 1)) * (outer ? i - 1 - RINGS[0].holds : i - 1)) * Math.PI) / 180; right += Math.cos(at) * r; up += Math.sin(at) * r; half = 29; }
    node.style.right = `calc(${right - half}px + env(safe-area-inset-right))`; node.style.bottom = `calc(${up - half}px + env(safe-area-inset-bottom))`; root.append(node); return node;
  });
  const pause = Object.assign(document.createElement("button"), { type: "button", className: "pause", tabIndex: -1, onclick: onPause }); pause.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>'; root.append(pause);
  function name() { buttons.forEach(({ label }, i) => { nodes[i].lastElementChild.textContent = words(label); nodes[i].setAttribute("aria-label", words(label)); }); pause.setAttribute("aria-label", words("bPause")); }
  name();

  function dropStick() { if (stick.id === null) return; stick.id = null; ring.style.translate = knob.style.translate = ""; ring.classList.remove("edge"); onMove(0, 0, false); }
  function dropButton(id) { const node = held.get(id); if (!held.delete(id)) return; node.classList.remove("held"); onRelease(node.dataset.name); }
  let pausing = null; // the second finger that went down on the pause button
  addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    on = true; if (!active()) return;
    const node = e.target.closest?.("#touch button"); if (node?.classList.contains("pause")) { if (!e.isPrimary) pausing = e.pointerId; return; } // one finger is a plain click; browsers make no click for a second one
    if (node) { held.set(e.pointerId, node); node.classList.add("held"); onPress(node.dataset.name); }
    // The thumb that guards can go on looking: any finger on the right that is not the stick turns the head.
    if (!node && stick.id === null && Math.hypot(e.clientX - HOME.x, e.clientY - innerHeight + HOME.y) < HOME.r) {
      Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY }); root.hidden = false; ring.style.translate = "";
      const box = ring.getBoundingClientRect(); ring.style.translate = `${e.clientX - box.left - box.width / 2}px ${e.clientY - box.top - box.height / 2}px`;
    } else if (eye.id === null || !node) Object.assign(eye, { id: e.pointerId, x: e.clientX, y: e.clientY });
  });
  addEventListener("pointermove", (e) => {
    if (eye.id !== null && e.pointerId === eye.id) { onLook(e.clientX - eye.x, e.clientY - eye.y); eye.x = e.clientX; eye.y = e.clientY; return; }
    if (stick.id === null || e.pointerId !== stick.id) return;
    let x = (e.clientX - stick.x) / THROW, y = (e.clientY - stick.y) / THROW; const push = Math.hypot(x, y), far = Math.max(1, push); x /= far; y /= far;
    knob.style.translate = `${x * THROW * 0.6}px ${y * THROW * 0.6}px`; ring.classList.toggle("edge", push > EDGE);
    if (push < DEAD) onMove(0, 0, false); else onMove(x, y, push > EDGE);
  });
  for (const type of ["pointerup", "pointercancel"]) addEventListener(type, (e) => { if (pausing !== null && e.pointerId === pausing) { pausing = null; if (type === "pointerup" && document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".pause") === pause) onPause(); } if (stick.id !== null && e.pointerId === stick.id) dropStick(); if (eye.id !== null && e.pointerId === eye.id) eye.id = null; dropButton(e.pointerId); });
  addEventListener("touchmove", (e) => active() && e.cancelable && e.preventDefault(), { passive: false }); // no scroll, no zoom while playing
  addEventListener("contextmenu", (e) => e.preventDefault());
  return {
    name, get on() { return on; },
    /** lit: names of the buttons that would do something now. */
    update(lit = []) {
      const playing = active(); root.hidden = !(on && playing);
      for (const n of nodes) n.classList.toggle("ready", lit.includes(n.dataset.name));
      if (playing) return; dropStick(); eye.id = null; for (const id of [...held.keys()]) dropButton(id);
    },
  };
}
