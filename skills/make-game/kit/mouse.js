// The mouse held inside the game, the same in every game. Copy it into the game's src/. The rules are in controls.md.
//
// Ask for the mouse once, inside the click that starts or resumes play, and keep it until Escape. Do not let go of it for a
// dialogue, a card or a map: Safari refuses a request that does not come from a click, so asking again later fails.
// While a choice is open the game moves a pointer of its own over it, and clicks with it.
// Never asked for after a touch: while a page holds the mouse, every finger is told at 0, 0.

const SNATCHED = 400; // fixed: ms; some browsers grant the mouse and take it back at once, and that is not Escape
const LEAP = 30; // fixed: px, more than a hand moves in one event

/** choosing(): a choice is open over the game. onFreed(): the player took the mouse back with Escape, so pause. */
export function createMouse(canvas, { choosing = () => false, onFreed }) {
  let wanted = false, held = false, since = 0, asked = -Infinity, tries = 0;
  let finger = false; // the last hand on the glass or the mouse
  for (const type of ["pointerdown", "pointermove"]) addEventListener(type, (e) => { if (e.isTrusted) finger = e.pointerType === "touch"; }, true);
  let x = innerWidth / 2, y = innerHeight / 2, shown = false;
  const locked = () => document.pointerLockElement === canvas;
  const over = () => locked() && choosing();
  const under = () => document.elementFromPoint(x, y);

  // The first movement after the mouse is caught, however late, can carry the whole way the hand went while it was free: a big one
  // reaches nobody, neither the game nor the pointer over a choice. A small one is true. The two events tell the same movement.
  const fresh = new Set();
  for (const type of ["pointermove", "mousemove"]) addEventListener(type, (e) => {
    if (!fresh.has(type) || !locked() || e.pointerType === "touch" || !(e.movementX || e.movementY)) return;
    fresh.delete(type);
    if (Math.hypot(e.movementX, e.movementY) > LEAP) e.stopImmediatePropagation();
  }, true);

  const mark = document.createElement("div");
  mark.id = "pointer"; // style it to the game's look
  mark.hidden = true;
  mark.style.cssText = "position:fixed;left:0;top:0;z-index:9999;pointer-events:none;width:0;height:0;border:9px solid transparent;border-left:14px solid #fff;filter:drop-shadow(0 0 2px #000)";
  document.body.append(mark);

  function ask() {
    if (!wanted || locked() || performance.now() - asked < 100) return; // one click, one request
    asked = performance.now();
    canvas.requestPointerLock?.()?.catch?.(() => {});
  }
  document.addEventListener("pointerlockchange", () => {
    if (locked()) {
      held = true;
      fresh.add("pointermove").add("mousemove");
      since = performance.now();
      if (!wanted) document.exitPointerLock();
      return;
    }
    if (!held) return;
    held = false;
    if (!wanted) return;
    if (performance.now() - since < SNATCHED && tries++ < 8) {
      setTimeout(ask, 120);
      return;
    }
    wanted = false;
    onFreed();
  });

  const send = (type, Event = PointerEvent) =>
    under()?.dispatchEvent(new Event(type, { bubbles: true, cancelable: true, pointerType: "mouse", detail: 1, clientX: x, clientY: y }));
  let pressedOn = null;
  addEventListener("mousemove", (e) => {
    if (!e.isTrusted) return;
    if (!locked()) [x, y] = [e.clientX, e.clientY];
    else if (choosing()) {
      x = Math.max(0, Math.min(innerWidth - 1, x + e.movementX));
      y = Math.max(0, Math.min(innerHeight - 1, y + e.movementY));
      send("pointermove");
    }
  });
  addEventListener("mousedown", (e) => {
    if (!e.isTrusted || e.button !== 0) return;
    pressedOn = over() ? under()?.closest("button, a, [role=button]") : null;
    if (pressedOn) send("pointerdown");
  });
  addEventListener("click", (e) => {
    if (!e.isTrusted || e.detail === 0 || !over()) return; // detail 0: a button pressed with the keyboard
    // A whole click: pressed and let go on the same option, both while the choice was open.
    if (pressedOn && under()?.closest("button, a, [role=button]") === pressedOn) send("click", MouseEvent);
    pressedOn = null;
  });

  return {
    /** Call it straight from the click that starts or resumes play. */
    grab() { if (finger) return; wanted = true; tries = 0; ask(); },
    /** Only for a pause, the end or the title. */
    release() { wanted = false; if (document.pointerLockElement) document.exitPointerLock(); },
    /** Once a frame. */
    update() {
      const show = over();
      if (show && !shown) [x, y] = [innerWidth / 2, innerHeight * 0.15]; // it starts away from the answers
      shown = show;
      mark.hidden = !show;
      if (show) mark.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    },
  };
}
