// Browsers make no click for a second finger: with a thumb on the stick, every button that waits for a click is deaf.
// This gives the second finger its click: a whole one, pressed and let go on the same thing. The first finger, the mouse and the keys keep the browser's own.
export function secondFinger(what = "button, a[href], label, summary, [role=button]") {
  const pressed = new Map(); // finger id -> what it went down on
  const under = (e) => e.target.closest?.(what) ?? null;
  let last = null, at = 0;
  addEventListener("pointerdown", (e) => {
    last = null;
    const on = e.pointerType === "touch" && !e.isPrimary && under(e);
    if (on) pressed.set(e.pointerId, on);
  }, true);
  addEventListener("pointercancel", (e) => pressed.delete(e.pointerId), true);
  addEventListener("pointerup", (e) => {
    const on = pressed.get(e.pointerId);
    pressed.delete(e.pointerId);
    if (!on || on.disabled || document.elementFromPoint(e.clientX, e.clientY)?.closest(what) !== on) return;
    last = on;
    at = performance.now();
    on.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: e.clientX, clientY: e.clientY }));
  });
  // Should a browser make that click after all, it does not count twice. A new press is a new click.
  addEventListener("click", (e) => {
    if (!e.isTrusted || !last || performance.now() - at > 350 || under(e) !== last) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
}
