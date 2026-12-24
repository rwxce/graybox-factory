// On-screen controls for phones and tablets: a stick that starts where the left thumb lands, and buttons in an arc round the
// right thumb. The rules are in the make-game skill, controls.md. They show at the first touch, or at once on a touch-only device.
//
// A finger's id can be any number, below zero too. "No finger" is null, never -1: real phones broke on that and no emulator showed it.
import { secondFinger } from "./hands.js";

const THROW = 44; // fixed: css pixels from rest to full push
const DEAD = 0.18; // fixed: a resting thumb trembles this much
const RINGS = [{ r: 110, from: 0, holds: 3 }, { r: 180, from: 25, holds: 4 }]; // fixed: small buttons round the big one, never touching

const CSS = `
#touch { position: fixed; inset: 0; pointer-events: none; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
#touch[hidden] { display: none; }
#touch .stick, #touch button { box-sizing: border-box; position: absolute; border-radius: 50%; border: 2px solid rgba(255,255,255,.45); background: rgba(0,0,0,.35); color: #fff; }
#touch .stick { width: 100px; height: 100px; left: calc(20px + env(safe-area-inset-left)); bottom: calc(20px + env(safe-area-inset-bottom)); }
#touch .stick i { position: absolute; inset: 28px; border-radius: 50%; background: rgba(255,255,255,.6); }
#touch button { width: 56px; height: 56px; padding: 0; font: 600 11px/1 system-ui, sans-serif; pointer-events: auto; touch-action: none; }
#touch button.main { width: 88px; height: 88px; font-size: 14px; }
#touch button.pause { top: calc(12px + env(safe-area-inset-top)); right: calc(12px + env(safe-area-inset-right)); width: 44px; height: 44px; }
#touch button.held { background: rgba(255,255,255,.35); }`;

/**
 * buttons: [{ name, label, least }], the one pressed most first: it is the big one. Eight at most.
 * least: the shortest time in ms a press counts as held. A tap lasts 60 to 80, so a guard that has to meet a blow needs more.
 * active() says whether the game is being played: while a menu is open the controls hide and let go of everything.
 */
export function createTouch({ buttons = [], active, onMove, onPress = () => {}, onRelease = () => {}, onPause }) {
  if (buttons.length > 1 + RINGS[0].holds + RINGS[1].holds) throw new Error("too many buttons for one thumb");
  secondFinger(); // the menus too: they open with the thumb still down
  const root = document.createElement("div");
  root.id = "touch";
  root.hidden = true;
  root.innerHTML = `<style>${CSS}</style><div class="stick"><i></i></div>`;
  document.body.append(root);
  const ring = root.querySelector(".stick");
  const knob = ring.firstElementChild;
  const stick = { id: null, x: 0, y: 0 };
  const held = new Map(); // finger id -> button
  const least = new Map(buttons.map((b) => [b.name, b.least ?? 0]));
  const since = new Map(); // button -> when it was pressed
  const late = new Set(); // buttons already let go of whose shortest time is not over
  let on = matchMedia("(pointer: coarse)").matches;

  buttons.forEach(({ name, label }, i) => {
    const node = document.createElement("button");
    node.type = "button";
    node.tabIndex = -1;
    node.dataset.name = name;
    node.textContent = label;
    let right = 68, up = 68, half = 44;
    if (i === 0) node.className = "main";
    else {
      const outer = i > RINGS[0].holds;
      const { r, from, holds } = RINGS[outer ? 1 : 0];
      const at = ((from + ((90 - from) / (holds - 1)) * (outer ? i - 1 - RINGS[0].holds : i - 1)) * Math.PI) / 180;
      right += Math.cos(at) * r;
      up += Math.sin(at) * r;
      half = 28;
    }
    node.style.right = `calc(${right - half}px + env(safe-area-inset-right))`;
    node.style.bottom = `calc(${up - half}px + env(safe-area-inset-bottom))`;
    root.append(node);
  });

  if (onPause) {
    const pause = document.createElement("button");
    Object.assign(pause, { type: "button", className: "pause", textContent: "II", tabIndex: -1, onclick: onPause });
    pause.setAttribute("aria-label", "Pause");
    root.append(pause);
  }

  function dropStick() {
    if (stick.id === null) return;
    stick.id = null;
    ring.style.translate = knob.style.translate = "";
    onMove(0, 0);
  }
  function dropButton(id) {
    const node = held.get(id);
    if (!held.delete(id)) return;
    if (active() && performance.now() - since.get(node) < least.get(node.dataset.name)) late.add(node);
    else release(node);
  }
  function release(node) {
    late.delete(node);
    node.classList.remove("held");
    onRelease(node.dataset.name);
  }

  addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    on = true;
    if (!active()) return;
    const node = e.target.closest?.("#touch button");
    if (node?.classList.contains("pause")) return; // a click; hands.js makes the one of a second finger
    if (node) {
      if (late.has(node)) release(node);
      since.set(node, performance.now());
      held.set(e.pointerId, node);
      node.classList.add("held");
      onPress(node.dataset.name);
    } else if (stick.id === null && e.clientX < innerWidth / 2) {
      Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY });
      root.hidden = false;
      const box = ring.getBoundingClientRect();
      ring.style.translate = `${e.clientX - box.left - box.width / 2}px ${e.clientY - box.top - box.height / 2}px`;
    }
  });
  addEventListener("pointermove", (e) => {
    if (stick.id === null || e.pointerId !== stick.id) return;
    let x = (e.clientX - stick.x) / THROW;
    let y = (e.clientY - stick.y) / THROW;
    const far = Math.max(1, Math.hypot(x, y));
    x /= far;
    y /= far;
    knob.style.translate = `${x * THROW * 0.6}px ${y * THROW * 0.6}px`;
    if (Math.hypot(x, y) < DEAD) onMove(0, 0);
    else onMove(x, y);
  });
  for (const type of ["pointerup", "pointercancel"]) {
    addEventListener(type, (e) => {
      if (stick.id !== null && e.pointerId === stick.id) dropStick();
      dropButton(e.pointerId);
    });
  }
  // The page must not take a second thumb for a scroll or a zoom.
  addEventListener("touchmove", (e) => active() && e.cancelable && e.preventDefault(), { passive: false });

  /** Once a frame. */
  return function update() {
    const playing = active();
    root.hidden = !(on && playing);
    for (const node of [...late]) if (!playing || performance.now() - since.get(node) >= least.get(node.dataset.name)) release(node);
    if (playing) return;
    dropStick();
    for (const id of [...held.keys()]) dropButton(id);
  };
}
