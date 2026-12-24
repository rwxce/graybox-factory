// Keyboard, held mouse and thumbs, all writing the one input the sim reads.
import { createMouse } from "./mouse.js";
import { settings } from "./settings.js";
import { createTouch } from "./touch.js";
import { tune } from "./tuning.js";
import { t } from "./strings.js";

const STEEP = 1.35; // fixed: just short of straight up and down
const KEYS = { KeyE: "hand", Enter: "hand", Space: "dodge", KeyQ: "lamp", ControlLeft: "lamp", KeyF: "strike" };

export function createInput(canvas, { active, choosing, pause }) {
  const input = { mx: 0, mz: 0, yaw: 0, pitch: 0, run: false, strike: false, guard: false, dodge: false, hand: false, lamp: false }, keys = new Set(), thumbs = { x: 0, y: 0, run: false }, held = new Set(), tapped = new Set(), since = {};
  let used = matchMedia("(pointer: coarse)").matches ? "touch" : "keys";
  const mouse = createMouse(canvas, { choosing, onFreed: pause }), hold = mouse.grab;
  mouse.grab = (...a) => { if (used !== "touch") hold(...a); }; // while a page holds the mouse every finger is told at 0, 0: with thumbs it is never asked for
  addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") { used = "touch"; if (document.pointerLockElement) mouse.release(); } else if (e.pointerType === "mouse" && e.isTrusted) used = "keys"; }, true);
  const axis = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0);
  function legs() {
    input.mx = axis("KeyD", "ArrowRight") - axis("KeyA", "ArrowLeft") || thumbs.x; input.mz = axis("KeyW", "ArrowUp") - axis("KeyS", "ArrowDown") || -thumbs.y; input.run = !!axis("ShiftLeft", "ShiftRight") || thumbs.run;
  }
  const press = (what) => { held.add(what); tapped.add(what); since[what] = performance.now(); }, release = (what) => held.delete(what);
  addEventListener("keydown", (e) => {
    if (!active()) return;
    if (e.code === "Space" || e.code.startsWith("Arrow") || (e.ctrlKey && e.code !== "KeyR")) e.preventDefault();
    if (e.repeat) return; used = "keys"; keys.add(e.code); legs(); if (KEYS[e.code]) press(KEYS[e.code]);
  });
  addEventListener("keyup", (e) => { keys.delete(e.code); legs(); if (KEYS[e.code]) release(KEYS[e.code]); });
  addEventListener("mousedown", (e) => { if (!active() || choosing() || !document.pointerLockElement) return; used = "keys"; if (e.button === 0) press("strike"); if (e.button === 2) press("guard"); });
  addEventListener("mouseup", (e) => { if (e.button === 0) release("strike"); if (e.button === 2) release("guard"); });
  // The mouse was lost to a window or a remote desktop: a click on the picture asks for it again.
  canvas.addEventListener("click", () => { if (active() && used === "keys" && !document.pointerLockElement) mouse.grab(); });
  const turn = (dx, dy, k) => { const s = settings.sensitivity * k * 0.001; input.yaw -= dx * s; input.pitch = Math.max(-STEEP, Math.min(STEEP, input.pitch - dy * s * (settings.invertY ? -1 : 1))); };
  // The first movement after the mouse is taken, however late it comes, can carry the whole way it went while it was free: it never turns the view.
  let fresh = false; document.addEventListener("pointerlockchange", () => { fresh = document.pointerLockElement === canvas; });
  addEventListener("mousemove", (e) => { if (document.pointerLockElement !== canvas) return; const first = fresh; fresh = false; if (active() && !choosing() && !(first && Math.hypot(e.movementX, e.movementY) > 30)) turn(e.movementX, e.movementY, tune.lookSpeed); });
  const letGo = () => { since.guard = -1e9; keys.clear(); held.clear(); tapped.clear(); legs(); }; addEventListener("blur", letGo);
  const touch = createTouch({
    buttons: [{ name: "strike", label: "bStrike" }, { name: "guard", label: "bGuard" }, { name: "dodge", label: "bDodge" }, { name: "hand", label: "bHand" }, { name: "lamp", label: "bLamp" }],
    active: () => active() && !choosing(), words: t, onMove(x, y, run) { used = "touch"; Object.assign(thumbs, { x, y, run }); legs(); }, onLook(dx, dy) { used = "touch"; looked = performance.now(); turn(dx * (helped && Math.sign(dx) === helped ? 1.9 : 1), dy, tune.touchLook); }, onPress(n) { used = "touch"; press(n); }, onRelease: release, onPause: pause,
  });
  let scripted = null, looked = -1e9, helped = 0;
  return {
    /** Somebody strikes from out of the picture: 1 on the right, -1 on the left, 0 nobody. A finger that turns that way turns nearly twice as far. */
    help(side) { helped = side; },
    /** Seconds since a finger last turned the look. */
    get sinceLook() { return (performance.now() - looked) / 1000; }, input, mouse, touch, letGo, get used() { return used; }, turn,
    /** A test drives: what it says stays until it says otherwise. */
    script(partial) { scripted = partial === null ? null : { ...scripted, ...partial }; },
    /** Once a step: a press shorter than a step still counts. */
    read() { for (const k of ["strike", "guard", "dodge", "hand", "lamp"]) input[k] = held.has(k) || tapped.has(k); if (performance.now() - (since.guard ?? -1e9) < (tune.parryWindow + 0.03) * 1000) input.guard = true; // a thumb taps, it does not hold: the guard stays up as long as it is good
     tapped.clear(); if (scripted) Object.assign(input, scripted); return input; },
    /** The names of the controls for the hints, by what the player is using. */
    names() { return used === "touch" ? { move: t("tMove"), look: t("tLook"), hand: t("bHand"), strike: t("bStrike"), guard: t("bGuard"), dodge: t("bDodge"), lamp: t("bLamp"), pause: t("bPause"), map: t("bPause") } : { move: t("kMove"), look: t("kLook"), hand: t("kHand"), strike: t("kStrike"), guard: t("kGuard"), dodge: t("kDodge"), lamp: t("kLamp"), pause: t("kPause"), map: "Tab" }; },
  };
}
