// Browsers make no click for a second finger: with a thumb on the stick, every button that waits for a click was deaf.
// This gives the second finger its click: a whole one, pressed and let go on the same thing. The first finger, the mouse and the keys keep the browser's own.
export function secondFinger(root, what = "button") {
  const pressed = new Map(), under = (e) => e.target.closest?.(what) ?? null;
  let last = null, at = 0;
  root.addEventListener("pointerdown", (e) => { last = null; const on = e.pointerType === "touch" && !e.isPrimary && under(e); if (on) pressed.set(e.pointerId, on) }, true);
  root.addEventListener("pointercancel", (e) => { pressed.delete(e.pointerId) }, true);
  root.addEventListener("pointerup", (e) => {
    const on = pressed.get(e.pointerId); if (!on) return;
    pressed.delete(e.pointerId); if (document.elementFromPoint(e.clientX, e.clientY)?.closest(what) !== on || on.disabled) return;
    last = on; at = performance.now();
    on.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: e.clientX, clientY: e.clientY }));
  });
  // Should a browser make that click after all, it does not count twice. A new press is a new click.
  root.addEventListener("click", (e) => { if (e.isTrusted && last && performance.now() - at < 350 && under(e) === last) { e.stopImmediatePropagation(); e.preventDefault() } }, true);
}
