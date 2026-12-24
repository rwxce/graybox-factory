// One input object for the simulation. The keyboard, the mouse, the touch controls and window.__game.setInput
// all write here; the minigame overlay writes castPoint / castKey / castHit.
import { calmMouse, secondFinger } from './hands.ts'
import { newInput, type Input } from './sim.ts'
import { tune } from './tuning.ts'

export const inp: Input = newInput()
export const look = { dx: 0, dy: 0, touched: false, cursorDX: 0, cursorDY: 0 }
const keys = new Set<string>()
const MAX_PITCH = 1.3 // fixed: just short of straight up and down

export function setInput(p: Partial<Input>) { Object.assign(inp, p) }
// mouse and drag look feed yaw and pitch
export function applyLook(casting: boolean) {
  if (!casting) {
    inp.yaw -= look.dx; inp.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, inp.pitch + look.dy)) // mouse up looks up
  }
  look.dx = 0; look.dy = 0
}

type Hooks = { pause: () => void; active: () => boolean; casting: () => boolean; castKey: (k: number) => void; castHit: () => void }
export function setupInput(canvas: HTMLElement, h: Hooks) {
  secondFinger(); calmMouse()
  const axes = () => {
    const k = (c: string) => keys.has(c)
    if (h.casting()) { inp.mx = 0; inp.mz = 0; return }
    inp.mx = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0)
    inp.mz = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0)
    inp.run = k('ShiftLeft') || k('ShiftRight')
  }
  addEventListener('keydown', (e) => {
    if (!h.active()) return
    if (e.repeat) return
    keys.add(e.code)
    if (h.casting()) {
      const dir = { KeyW: 0, ArrowUp: 0, KeyD: 1, ArrowRight: 1, KeyS: 2, ArrowDown: 2, KeyA: 3, ArrowLeft: 3 }[e.code]
      if (dir !== undefined) { h.castKey(dir); e.preventDefault() }
      if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyK') { h.castHit(); e.preventDefault() }
      if (e.code === 'KeyR' || e.code === 'Backspace') inp.cancel = true
      if (e.code === 'Escape') { inp.cancel = true; e.preventDefault() }
      axes(); return
    }
    axes()
    if (e.code === 'KeyE' || e.code === 'Enter') { inp.use = true; inp.useHeld = true }
    if (e.code === 'KeyR') inp.hex = true
    if (e.code === 'KeyF') inp.finger = true
    if (e.code === 'KeyQ') inp.cloak = true
    if (e.code === 'Tab') { inp.spellNext = true; e.preventDefault() }
    if (/^Digit[1-3]$/.test(e.code)) inp.spell = Number(e.code.slice(5)) - 1
    if (e.code === 'Escape' || e.code === 'KeyP') h.pause()
  })
  addEventListener('keyup', (e) => {
    keys.delete(e.code); axes()
    if (e.code === 'KeyE' || e.code === 'Enter') inp.useHeld = false
  })
  addEventListener('blur', () => { keys.clear(); axes(); inp.useHeld = false })
  addEventListener('wheel', (e) => { if (h.active() && !h.casting() && Math.abs(e.deltaY) > 4) inp.spellNext = true }, { passive: true })
  canvas.addEventListener('click', () => { if (h.active() && !look.touched && document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {}) })
  addEventListener('mousedown', (e) => {
    if (!h.active() || document.pointerLockElement !== canvas) return
    if (h.casting()) { if (e.button === 0) h.castHit(); if (e.button === 2) inp.cancel = true; return }
    if (e.button === 2) inp.hex = true
  })
  addEventListener('contextmenu', (e) => e.preventDefault())
  addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas) return
    if (h.casting()) { look.cursorDX += e.movementX; look.cursorDY += e.movementY; return }
    look.dx += e.movementX * tune.lookSpeed * 0.001
    look.dy += e.movementY * tune.lookSpeed * 0.001
  })

  // touch: the left part is a stick, the rest drags to look; buttons on the right
  const stick = document.getElementById('stick')!, nub = stick.querySelector('i') as HTMLElement
  // A finger's id can be any number, below zero too: null means nobody is there.
  let stickId: number | null = null, sx = 0, sy = 0, lookId: number | null = null, lx = 0, ly = 0
  const touchOn = () => { if (!look.touched) { look.touched = true; document.body.classList.add('touch') } }
  if (matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0) touchOn()
  addEventListener('touchstart', (e) => {
    touchOn()
    if (h.casting()) return
    for (const t of Array.from(e.changedTouches)) {
      if ((t.target as HTMLElement).closest('button, #title, #card, #pause-menu, #cast')) continue
      if (t.clientX < innerWidth * 0.4 && stickId === null) { stickId = t.identifier; sx = t.clientX; sy = t.clientY; stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.classList.add('on') }
      else if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY }
    }
  }, { passive: true })
  addEventListener('touchmove', (e) => {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === stickId) {
        const dx = (t.clientX - sx) / 46, dy = (t.clientY - sy) / 46, l = Math.max(1, Math.hypot(dx, dy))
        inp.mx = dx / l; inp.mz = -dy / l; inp.run = Math.hypot(dx, dy) > 1.7
        nub.style.transform = `translate(${inp.mx * 34}px, ${-inp.mz * 34}px)`
      } else if (t.identifier === lookId) {
        look.dx += (t.clientX - lx) * 0.006; look.dy += (t.clientY - ly) * 0.006; lx = t.clientX; ly = t.clientY
      }
    }
  }, { passive: true })
  const end = (e: TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === stickId) { stickId = null; inp.mx = 0; inp.mz = 0; inp.run = false; nub.style.transform = ''; stick.classList.remove('on') }
      if (t.identifier === lookId) lookId = null
    }
  }
  addEventListener('touchend', end); addEventListener('touchcancel', end)
  const btn = (id: string, down: () => void, up?: () => void) => {
    const b = document.getElementById(id)!
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); down() })
    if (up) { b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up) }
  }
  btn('b-use', () => { inp.use = true; inp.useHeld = true }, () => { inp.useHeld = false })
  btn('b-hex', () => { if (h.casting()) inp.cancel = true; else inp.hex = true })
  btn('b-light', () => { inp.finger = true })
  btn('b-cloak', () => { inp.cloak = true })
  btn('b-spell', () => { inp.spellNext = true })
  btn('b-pause', () => h.pause())
}
export const releaseKeys = () => { keys.clear(); inp.mx = 0; inp.mz = 0; inp.run = false; inp.useHeld = false }
