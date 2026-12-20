// Keyboard, mouse and touch, reduced to what the sub understands.
import type { Controls } from './sub'

export const controls: Controls = { thrust: 0, turn: 0, lift: 0, boost: false }
export const held = { act: false }
type Tap = 'lamp' | 'flare' | 'sonar' | 'pause' | 'any'
const listeners: Partial<Record<Tap, () => void>> = {}
export const on = (tap: Tap, fn: () => void) => { listeners[tap] = fn }

const keys = new Set<string>()
const stick = { x: 0, y: 0 }, mouse = { x: 0, y: 0, dir: 0, id: -1 }, pad = { up: false, down: false, boost: false, act: false }
export const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window

export function setupInput() {
  document.body.classList.toggle('touch', touch)
  addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
    // Escape is ours too: left alone, the browser would close the pause menu on the same press that opened it.
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Escape'].includes(e.code)) e.preventDefault()
    keys.add(e.code)
    listeners.any?.()
    if (e.code === 'KeyL') listeners.lamp?.()
    if (e.code === 'KeyF') listeners.flare?.()
    if (e.code === 'KeyR') listeners.sonar?.()
    if (e.code === 'Escape' || e.code === 'KeyP') listeners.pause?.()
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', () => { keys.clear(); mouse.dir = 0; mouse.id = -1 })

  // Mouse: hold the left button to swim towards the pointer, the right one to back away from it.
  const world = document.getElementById('world')!
  const aim = (e: PointerEvent) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1 }
  world.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || (e.button !== 0 && e.button !== 2)) return
    mouse.id = e.pointerId; mouse.dir = e.button === 0 ? 1 : -1
    world.setPointerCapture(e.pointerId)
    aim(e)
    listeners.any?.()
  })
  world.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') aim(e) })
  const letGo = (e: PointerEvent) => { if (e.pointerId === mouse.id) { mouse.id = -1; mouse.dir = 0 } }
  world.addEventListener('pointerup', letGo)
  world.addEventListener('pointercancel', letGo)

  const base = document.getElementById('stick')!, knob = base.firstElementChild as HTMLElement
  let id = -1
  const move = (e: PointerEvent) => {
    const r = base.getBoundingClientRect(), half = r.width / 2
    let x = (e.clientX - r.left - half) / half, y = (e.clientY - r.top - half) / half
    const l = Math.hypot(x, y)
    if (l > 1) { x /= l; y /= l }
    stick.x = x; stick.y = y
    knob.style.transform = `translate(${x * half * 0.6}px, ${y * half * 0.6}px)`
  }
  base.addEventListener('pointerdown', (e) => { id = e.pointerId; base.setPointerCapture(id); move(e); listeners.any?.() })
  base.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e) })
  const release = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; stick.x = stick.y = 0; knob.style.transform = '' }
  base.addEventListener('pointerup', release)
  base.addEventListener('pointercancel', release)

  const hold = (name: string, key: keyof typeof pad) => {
    const b = document.getElementById(name)!
    const set = (v: boolean) => (e: Event) => { e.preventDefault(); pad[key] = v; b.classList.toggle('on', v); if (v) listeners.any?.() }
    b.addEventListener('pointerdown', set(true))
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(type, set(false))
  }
  hold('t-up', 'up'); hold('t-down', 'down'); hold('t-boost', 'boost'); hold('t-act', 'act')
  for (const tap of ['lamp', 'flare', 'sonar'] as const) document.getElementById('t-' + tap)!.addEventListener('click', () => listeners[tap]?.())
  addEventListener('contextmenu', (e) => e.preventDefault())
}

export function readInput() {
  const k = (...codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0)
  controls.thrust = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown')
  controls.turn = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft')
  controls.lift = k('Space', 'KeyQ') - k('KeyC', 'KeyX', 'KeyZ')
  controls.boost = !!k('ShiftLeft', 'ShiftRight') || pad.boost
  held.act = !!k('KeyE', 'Enter') || pad.act
  if (mouse.dir) {
    // the pointer's offset from the middle of the screen steers; the keys still win on any axis they hold
    const dead = (v: number) => (Math.abs(v) < 0.08 ? 0 : Math.max(-1, Math.min(1, (v - Math.sign(v) * 0.08) / 0.5)))
    if (!controls.thrust) controls.thrust = mouse.dir
    if (!controls.turn) controls.turn = dead(mouse.x)
    if (!controls.lift) controls.lift = dead(mouse.y) // inverted, like a flight stick: pointer down rises
  }
  if (stick.x || stick.y) {
    // a little dead zone, then the full range
    const dead = (v: number) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86)
    controls.thrust = -dead(stick.y); controls.turn = dead(stick.x)
  }
  if (pad.up || pad.down) controls.lift = (pad.up ? 1 : 0) - (pad.down ? 1 : 0)
}
