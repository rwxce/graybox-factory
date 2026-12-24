// Browsers make no click for a second finger: with a thumb on the stick, every button that waits for a click was deaf.
// This gives the second finger its click: a whole one, pressed and let go on the same thing. The first finger, the mouse and the keys keep the browser's own.
export function secondFinger(what = 'button') {
  const pressed = new Map<number, Element>(), under = (e: Event) => (e.target as Element).closest?.<Element>(what) ?? null
  let last: Element | null = null, at = 0
  addEventListener('pointerdown', (e) => { last = null; const on = e.pointerType === 'touch' && !e.isPrimary && under(e); if (on) pressed.set(e.pointerId, on) }, true)
  addEventListener('pointercancel', (e) => { pressed.delete(e.pointerId) }, true)
  addEventListener('pointerup', (e) => {
    const on = pressed.get(e.pointerId); if (!on) return
    pressed.delete(e.pointerId); if (document.elementFromPoint(e.clientX, e.clientY)?.closest(what) !== on || (on as HTMLButtonElement).disabled) return
    last = on; at = performance.now()
    on.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: e.clientX, clientY: e.clientY }))
  })
  // Should a browser make that click after all, it does not count twice. A new press is a new click.
  addEventListener('click', (e) => { if (e.isTrusted && last && performance.now() - at < 350 && under(e) === last) { e.stopImmediatePropagation(); e.preventDefault() } }, true)
}

// The first movement after the page takes the mouse can carry the whole way the hand went while it was free: a big one never reaches the game.
export function calmMouse() {
  let fresh = false
  document.addEventListener('pointerlockchange', () => { fresh = !!document.pointerLockElement })
  addEventListener('mousemove', (e) => { if (!fresh || !document.pointerLockElement) return; fresh = false; if (Math.hypot(e.movementX, e.movementY) > 30) e.stopImmediatePropagation() }, true) // fixed: px, more than a hand moves in one event
}
