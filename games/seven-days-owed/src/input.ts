// Keyboard, mouse, gamepad and touch, all writing one Input. The menus and the choice panels take their keys first, in ui/ui.ts.
import { angle, clamp, newInput, turn, type Input, type World } from './sim/core.ts'
import { away, bodyCentre } from './sim/body.ts'
import { grab } from './capture.ts'
import { settings } from './settings.ts'
import { H, W } from './view/pal.ts'
import { at as camera, screen } from './view/stage.ts'

export const inp: Input = newInput()
export const pointer = { x: 60, y: 0 } // the aiming mark, in native pixels from the hero
export const thumb = { aims: false } // the right stick is held: the view looks where it points
export const keys = new Set<string>() // what is held down; the menus add to it too, so a key held while a choice closes goes on walking
let lastSwap = 0
const EDGE = 7 // fixed: the room the mark needs at the rim of the picture
const REACH = 170, TOUCH_CONE = 0.22, WALK_CONE = 0.7, KEEP = 1.2, PAD_CONE = 0.3 // fixed: how far and how wide a thumb is helped towards a monster; seconds the aim stays after the thumb leaves
type Hooks = { active(): boolean; pause(): void; world(): World }

export function setupInput(canvas: HTMLCanvasElement, h: Hooks) {
  const playing = () => h.active() && !h.world().choice, isTouch = () => document.body.classList.contains('touch')
  const down = (...c: string[]) => c.some((k) => keys.has(k))
  let keyAim = false // attacking with the keyboard alone: the aim finds the nearest monster
  const feet = () => { const me = h.world().hero; return { x: clamp(me.x - camera.x, 0, W), y: clamp(me.y - camera.y, 0, H) } } // where the hero stands in the picture
  const point = (x: number, y: number) => { const f = feet(); pointer.x = clamp(x, EDGE - f.x, W - EDGE - f.x); pointer.y = clamp(y, EDGE - f.y, H - EDGE - f.y); if (pointer.x || pointer.y) inp.aim = Math.atan2(pointer.y, pointer.x) }
  // The monster closest to where the thumb points, or the nearest one of all.
  function help(aim: number | null, cone: number, far = 70) {
    const w = h.world(), me = w.hero; let best: { x: number; y: number } | null = null, low = Infinity
    for (const f of w.foes) if (f.team === 'foe' && f.hp > 0) { const m = bodyCentre(f), d = away(me, f), off = aim === null ? 0 : Math.abs(turn(aim, angle(me, m))); if (d < REACH && off < cone && d * (1 + off * 2) < low) { low = d * (1 + off * 2); best = m } }
    if (best) point(best.x - me.x, best.y - me.y); else if (aim !== null) point(Math.cos(aim) * far, Math.sin(aim) * far)
  }
  const axes = () => {
    inp.mx = +down('KeyD', 'ArrowRight') - +down('KeyA', 'ArrowLeft'); inp.my = +down('KeyS', 'ArrowDown') - +down('KeyW', 'ArrowUp')
  }
  const press = (name: string) => {
    if (!playing()) return
    if (name === 'roll') inp.roll = true; if (name === 'use') inp.use = true; if (name === 'pause') h.pause(); if (name.startsWith('skill')) inp.skill = Number(name[5])
    if (name === 'swap' && performance.now() - lastSwap > 180) { lastSwap = performance.now(); inp.swap = true } // a wheel turns many times at once
  }
  const KEYS: Record<string, string> = { Space: 'roll', ShiftLeft: 'roll', ShiftRight: 'roll', KeyQ: 'swap', KeyE: 'use', KeyF: 'skill0' }

  addEventListener('keydown', (e) => {
    if (!h.active() || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault()
    if (e.repeat) return
    if (e.code === 'Escape' || e.code === 'KeyP') return h.pause()
    keys.add(e.code); axes()
    if (e.code === 'KeyJ' || e.code === 'KeyK') { keyAim = true; if (e.code === 'KeyJ') inp.attack = true; else inp.guard = true }
    const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code), name = n ? 'skill' + (Number(n[1]) - 1) : KEYS[e.code]; if (name) press(name)
  })
  addEventListener('keyup', (e) => { keys.delete(e.code); if (h.active()) axes(); if (e.code === 'KeyJ') inp.attack = false; if (e.code === 'KeyK') inp.guard = false })
  addEventListener('blur', () => { releaseInput() })

  addEventListener('mousemove', (e) => {
    if (!playing() || isTouch()) return
    keyAim = false
    if (document.pointerLockElement === canvas) return point(pointer.x + (e.movementX / screen.k) * settings.sensitivity, pointer.y + (e.movementY / screen.k) * settings.sensitivity)
    const f = feet(); point(e.clientX / screen.k - f.x, e.clientY / screen.k - f.y) // the browser refused the lock
  })
  addEventListener('mousedown', (e) => {
    if (!playing() || isTouch()) return
    if (e.button === 0) inp.attack = true; if (e.button === 2) inp.guard = true
  })
  addEventListener('mouseup', (e) => { if (isTouch()) return; if (e.button === 0) inp.attack = false; if (e.button === 2) inp.guard = false })
  addEventListener('click', (e) => { if (e.isTrusted && h.active() && !isTouch() && document.pointerLockElement !== canvas) grab() }) // also the click that answers a choice
  addEventListener('contextmenu', (e) => e.preventDefault())
  addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > 4) press('swap') }, { passive: true })

  // ---------- touch: two sticks that start where the thumb lands, and the buttons of the HUD (data-in) ----------
  type Stick = { id: number; x: number; y: number; dx: number; dy: number; far: boolean; fire: boolean; calm: boolean; el: HTMLElement | null }
  const left: Stick = { id: -1, x: 0, y: 0, dx: 0, dy: 0, far: false, fire: false, calm: false, el: null }, right: Stick = { ...left }, THROW = 44 // fixed: css pixels from rest to full
  const show = (s: Stick) => { s.el ??= document.querySelector('.stick.' + (s === left ? 'l' : 'r')); s.el?.classList.toggle('held', s.id >= 0); (s.el?.firstElementChild as HTMLElement | null)?.style.setProperty('transform', `translate(${s.dx * THROW}px, ${s.dy * THROW}px)`) }
  const drop = (s: Stick) => { s.id = -1; s.dx = s.dy = 0; s.far = s.fire = s.calm = false; if (s.el) s.el.style.translate = ''; show(s) }
  let guardId = -1
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch')
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') { if (e.pointerType === 'mouse') document.body.classList.remove('touch'); return }
    document.body.classList.add('touch'); if (!playing()) return
    const name = (e.target as HTMLElement).closest<HTMLElement>('[data-in]')?.dataset.in
    if (name) { if (name === 'guard') { guardId = e.pointerId; inp.guard = true; hold(e) } else if (name === 'attack') strike(e); else { press(name); if (name === 'roll' || name.startsWith('skill')) hold(e) } return }
    if ((e.target as HTMLElement).closest('.prompt')) return press('use')
    start(e)
  })
  // The attack button is a stick too: press it to strike, drag it to aim while striking.
  function strike(e: PointerEvent) { if (right.id >= 0) drop(right); right.id = e.pointerId; right.x = e.clientX; right.y = e.clientY; right.fire = inp.attack = true }
  // So are the others round it: a thumb that lands on one and slides aims, without striking.
  function hold(e: PointerEvent) { if (right.id >= 0) return; right.id = e.pointerId; right.x = e.clientX; right.y = e.clientY; right.calm = true }
  function start(e: PointerEvent) {
    const s = e.clientX < innerWidth / 2 ? left : right; if (s.calm) drop(s); if (s.id >= 0) return
    s.id = e.pointerId; s.x = e.clientX; s.y = e.clientY; show(s)
    const b = s.el?.getBoundingClientRect(); if (s.el && b) s.el.style.translate = `${s.x - b.left - b.width / 2}px ${s.y - b.top - b.height / 2}px`
  }
  addEventListener('pointermove', (e) => {
    const s = e.pointerId === left.id ? left : e.pointerId === right.id ? right : null
    if (!s) { if (e.pointerType === 'touch' && playing() && !(e.target as HTMLElement).closest?.('[data-in], .prompt')) start(e); return } // a thumb that stayed down through a choice goes on
    const dx = (e.clientX - s.x) / THROW, dy = (e.clientY - s.y) / THROW, l = Math.max(1, Math.hypot(dx, dy)); s.dx = dx / l; s.dy = dy / l; if (Math.hypot(dx, dy) > 0.3) s.far = true; show(s)
    if (s === left) { const live = Math.hypot(s.dx, s.dy) > 0.18; inp.mx = live ? s.dx : 0; inp.my = live ? s.dy : 0 }
  })
  const up = (e: PointerEvent) => {
    if (e.pointerId === guardId) { guardId = -1; inp.guard = false }
    if (e.pointerId === left.id) { drop(left); inp.mx = inp.my = 0 }
    if (e.pointerId === right.id) { drop(right); inp.attack = false }
  }
  addEventListener('pointerup', up); addEventListener('pointercancel', up)
  addEventListener('touchmove', (e) => { if (playing() && e.cancelable) e.preventDefault() }, { passive: false }) // a phone must not take the second thumb for a scroll or a zoom

  // ---------- once a frame: what is held rather than pressed ----------
  const was: boolean[] = []; let padHeld = false, nav = ''
  const key = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }))
  function pad() {
    const p = navigator.getGamepads?.().find((x) => x?.connected && x.mapping === 'standard'); if (!p) return
    const stick = (i: number) => { const x = p.axes[i], y = p.axes[i + 1], l = Math.hypot(x, y); return l < 0.22 ? null : { x: x / Math.max(1, l), y: y / Math.max(1, l) } }
    const now = p.buttons.map((b) => b.pressed || b.value > 0.4), hit = (i: number) => now[i] && !was[i], l = stick(0), r = stick(2)
    if (playing()) {
      const names: [number, string][] = [[0, 'roll'], [1, 'use'], [3, 'swap'], [4, 'skill0'], [5, 'skill1'], [12, 'skill2'], [15, 'skill3'], [9, 'pause']]
      const held = !!(l || r || now[7] || now[6] || now[2])
      if (held || padHeld) { inp.mx = l?.x ?? 0; inp.my = l?.y ?? 0; inp.attack = now[7] || now[2]; inp.guard = now[6]; if (r) help(Math.atan2(r.y, r.x), PAD_CONE); else if (l) help(Math.atan2(l.y, l.x), Math.PI) }
      padHeld = held; for (const [i, n] of names) if (hit(i)) press(n)
    } else {
      const to = now[12] || (l && l.y < -0.6) ? 'ArrowUp' : now[13] || (l && l.y > 0.6) ? 'ArrowDown' : now[14] || (l && l.x < -0.6) ? 'ArrowLeft' : now[15] || (l && l.x > 0.6) ? 'ArrowRight' : ''
      if (to && to !== nav) key(to); nav = to
      if (hit(0)) key('Enter'); if (hit(1) || hit(9)) key('Escape')
    }
    now.forEach((v, i) => { was[i] = v })
  }
  let went = false, aimedAt = -1e9
  function tick() {
    requestAnimationFrame(tick); pad(); const goes = playing(); if (goes && !went && !isTouch()) axes(); went = goes
    if (!goes) { if (left.id >= 0) drop(left); if (right.id >= 0) drop(right); return }
    if (isTouch()) {
      const pull = Math.hypot(right.dx, right.dy), now = performance.now(); thumb.aims = right.id >= 0 && pull > 0.25
      if (right.id >= 0) { if (thumb.aims) { aimedAt = now; help(Math.atan2(right.dy, right.dx), TOUCH_CONE, 60 + pull * 60) } else if (right.fire && now - aimedAt > KEEP * 1000) help(null, Math.PI); inp.attack = right.fire || (pull > 0.9 && !right.calm) } // the button alone hits the nearest; the stick pushed all the way strikes too
      else if (left.id >= 0 && !inp.guard && now - aimedAt > KEEP * 1000 && Math.hypot(left.dx, left.dy) > 0.18) help(Math.atan2(left.dy, left.dx), WALK_CONE) // walking looks ahead; where the thumb aimed holds a moment longer
    } else if (keyAim) help(inp.mx || inp.my ? Math.atan2(inp.my, inp.mx) : null, Math.PI)
  }
  tick()
}
export function releaseInput() { keys.clear(); Object.assign(inp, newInput(), { aim: inp.aim }) }
