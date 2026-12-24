// One input object. The keyboard, the mouse, the touch controls and window.__game.setInput all write here.
import { calmMouse, secondFinger } from './hands'
import { tune } from './tuning.js'

export const input = {
  mx: 0, mz: 0, run: false, // walk: x right, z forward; also the dial (x) and the volume (z)
  lookX: 0, lookY: 0, // accumulated look, radians; read and cleared every step
  use: false, useHeld: false, torch: false, mark: false, phone: false, back: false, choice: -1, tune: 0, vol: 0, volStep: 0, // volStep: mouse wheel clicks on the volume knob
  touched: false,
}
export function setInput(p: Partial<typeof input>) { Object.assign(input, p) }

const keys = new Set<string>()
function axes() {
  const k = (c: string) => keys.has(c)
  input.mx = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0)
  input.mz = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0)
  input.run = k('ShiftLeft') || k('ShiftRight')
}
export function setupInput(canvas: HTMLElement, onPause: () => void, active: () => boolean) {
  secondFinger('button, #page'); calmMouse()
  // the mouse wheel turns the volume knob under the desk (down lowers it)
  addEventListener('wheel', (e) => { if (active()) input.volStep -= Math.sign(e.deltaY) * 0.06 }, { passive: true })
  addEventListener('keydown', (e) => {
    if (e.repeat) { if (e.code === 'KeyE') input.useHeld = true; return }
    keys.add(e.code); axes()
    if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') { input.use = true; input.useHeld = true }
    if (e.code === 'KeyF') input.torch = true
    if (e.code === 'KeyR') input.mark = true
    if (e.code === 'KeyQ' || e.code === 'Tab') { input.phone = true; e.preventDefault() }
    if (e.code === 'KeyW' || e.code === 'ArrowUp') input.back = true
    if (/^Digit[1-3]$/.test(e.code)) input.choice = Number(e.code.slice(5)) - 1
    if (e.code === 'Escape' || e.code === 'KeyP') onPause()
  })
  addEventListener('keyup', (e) => {
    keys.delete(e.code); axes()
    if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') input.useHeld = false
  })
  addEventListener('blur', () => { keys.clear(); axes(); input.useHeld = false })
  canvas.addEventListener('click', () => { if (active() && !input.touched && document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {}) })
  addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas) return
    input.lookX += e.movementX * tune.lookSpeed * 0.001
    input.lookY += e.movementY * tune.lookSpeed * 0.001
  })

  // touch: left half is a stick, right half drags to look; a short tap on the right uses
  const stick = document.getElementById('stick')!, nub = stick.querySelector('i') as HTMLElement
  // A finger's id can be any number, below zero too: null means nobody is there.
  let stickId: number | null = null, sx = 0, sy = 0, lookId: number | null = null, lx = 0, ly = 0, tapAt = 0, moved = 0
  const touchOn = () => { if (!input.touched) { input.touched = true; document.body.classList.add('touch') } }
  if (matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0) touchOn()
  addEventListener('touchstart', (e) => {
    touchOn()
    for (const t of Array.from(e.changedTouches)) {
      if ((t.target as HTMLElement).closest('button, #choices, #phone, #page, #title, #end, #pause-menu')) continue
      if (t.clientX < innerWidth * 0.42 && stickId === null) { stickId = t.identifier; sx = t.clientX; sy = t.clientY; stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.classList.add('on') }
      else if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; tapAt = performance.now(); moved = 0 }
    }
  }, { passive: true })
  addEventListener('touchmove', (e) => {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === stickId) {
        const dx = (t.clientX - sx) / 50, dy = (t.clientY - sy) / 50, l = Math.max(1, Math.hypot(dx, dy))
        input.mx = dx / l; input.mz = -dy / l; input.run = Math.hypot(dx, dy) > 1.6
        nub.style.transform = `translate(${input.mx * 34}px, ${-input.mz * 34}px)`
      } else if (t.identifier === lookId) {
        const dx = t.clientX - lx, dy = t.clientY - ly; lx = t.clientX; ly = t.clientY; moved += Math.abs(dx) + Math.abs(dy)
        input.lookX += dx * 0.0055; input.lookY += dy * 0.0055
        input.tune += dx * 0.012; input.vol -= dy * 0.01
      }
    }
  }, { passive: true })
  const end = (e: TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === stickId) { stickId = null; input.mx = 0; input.mz = 0; input.run = false; nub.style.transform = ''; stick.classList.remove('on') }
      if (t.identifier === lookId) { lookId = null; if (moved < 12 && performance.now() - tapAt < 300) { input.use = true } }
    }
  }
  addEventListener('touchend', end); addEventListener('touchcancel', end)
}
export const isLocked = (canvas: HTMLElement) => document.pointerLockElement === canvas
