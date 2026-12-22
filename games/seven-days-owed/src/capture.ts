// Holding the mouse inside the game, as Night Hex does: asked for inside the click that starts or resumes play, and kept
// until Escape. Choices do not let go of it: the game moves a pointer of its own over them. (Safari refuses a request
// that does not come straight from a click, so letting go and asking again later is not an option.)
let canvas: HTMLCanvasElement, open: () => boolean = () => false
let wanted = false, held = false, since = 0, tries = 0, x = innerWidth / 2, y = innerHeight / 2, mark: HTMLElement
const locked = () => document.pointerLockElement === canvas

let asked = -1e9
function ask() {
  if (!wanted || locked() || performance.now() - asked < 100) return // one click, one request: Safari trips over two
  asked = performance.now(); canvas.requestPointerLock?.()?.catch?.(() => {})
}
/** Ask for the mouse. Call it straight from a click. */
export function grab() { wanted = true; tries = 0; ask() }
/** Give the mouse back: a pause, the end, the title. */
export function release() { wanted = false; if (document.pointerLockElement) document.exitPointerLock() }

/** `freed` runs when the player takes the mouse back with Escape; `choosing` says whether a choice is on screen. */
export function setupCapture(c: HTMLCanvasElement, freed: () => void, choosing: () => boolean) {
  canvas = c; open = choosing
  mark = document.createElement('div'); mark.id = 'pointer'; mark.hidden = true; document.body.append(mark)
  document.addEventListener('pointerlockchange', () => {
    if (locked()) { held = true; since = performance.now(); if (!wanted) document.exitPointerLock(); return }
    if (!held) return // some browsers also report a change while the request is still waiting
    held = false; if (!wanted) return
    // Orca's browser grants the mouse and takes it back in the same instant half of the time. That is not Escape.
    if (performance.now() - since < 400 && tries++ < 8) { setTimeout(ask, 120); return }
    wanted = false; freed()
  })
  const under = () => document.elementFromPoint(x, y), over = () => locked() && open()
  addEventListener('mousemove', (e) => {
    if (!e.isTrusted) return
    if (!locked()) { x = e.clientX; y = e.clientY; return }
    if (!open()) return
    x = Math.max(0, Math.min(innerWidth - 1, x + e.movementX)); y = Math.max(0, Math.min(innerHeight - 1, y + e.movementY)); place()
    under()?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: x, clientY: y }))
  })
  addEventListener('click', (e) => {
    if (!e.isTrusted || !over() || e.detail === 0) return // detail 0: a button pressed with the keyboard
    under()?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })) // ui.ts checks that it was pressed there too
  })
  addEventListener('mousedown', (e) => { if (e.isTrusted && over() && e.button === 0) under()?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', clientX: x, clientY: y })) })
  addEventListener('wheel', (e) => { if (over()) under()?.closest('.over')?.scrollBy(0, e.deltaY) }, { passive: true })
}
function place() { mark.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)` }
/** Every frame: the game's own pointer is there only while a choice is open and the browser's is held. */
export function drawPointer() { const show = locked() && open(); if (mark.hidden !== show) return
  mark.hidden = !show; if (!show) return
  const head = document.querySelector('.over:not(.leave) .head, .over:not(.leave) .face')?.getBoundingClientRect(); if (head) { x = head.left + head.width / 2; y = head.top + head.height / 2 } // it starts away from the answers
  place()
}
