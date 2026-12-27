// Keyboard, mouse, gamepad and touch, all writing one Input. The menus and the choice panels take their keys first, in ui/ui.ts.
import { angle, clamp, newInput, turn, type Input, type World } from './sim/core.ts'
import { away, bodyCentre } from './sim/body.ts'
import { grab } from './capture.ts'
import { calmMouse, secondFinger } from './hands.ts'
import { settings } from './settings.ts'
import { H, W } from './view/pal.ts'
import { at as camera, screen } from './view/stage.ts'

export const inp: Input = newInput()
export const pointer = { x: 60, y: 0 } // the aiming mark, in native pixels from the hero
export const thumb = { aims: false } // the right stick is held: the view looks where it points
export const keys = new Set<string>() // what is held down; the menus add to it too, so a key held while a choice closes goes on walking
let lastSwap = 0
const EDGE = 7 // fixed: the room the mark needs at the rim of the picture
const REACH = 170, TOUCH_CONE = 0.22, WALK_CONE = 0.7, PAD_CONE = 0.3, KEEP = 1200, AID = 250 // fixed: how far and how wide a thumb is helped towards a monster; ms the aim stays after the right thumb leaves; ms a skill's button goes on helping
type Hooks = { active(): boolean; pause(): void; world(): World }

export function setupInput(canvas: HTMLCanvasElement, h: Hooks) {
  secondFinger('button, .choice.talk'); calmMouse()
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
  // The menu button, pressed with the aiming mark: a whole click on it. It sits inside the rim, where a mark thrown to the edge does not stop.
  let menuDown = false, menuKey: HTMLElement | null = null
  const onMenu = () => { menuKey ??= document.querySelector('.menu-key'); const r = menuKey?.getBoundingClientRect(), f = feet(), x = (f.x + pointer.x) * screen.k, y = (f.y + pointer.y) * screen.k; return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom }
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
    keyAim = false; aim(e); const on = onMenu(); menuKey?.classList.toggle('lit', on)
  })
  function aim(e: MouseEvent) {
    if (document.pointerLockElement === canvas) return point(pointer.x + (e.movementX / screen.k) * settings.sensitivity, pointer.y + (e.movementY / screen.k) * settings.sensitivity)
    const f = feet(); point(e.clientX / screen.k - f.x, e.clientY / screen.k - f.y) // the browser refused the lock
  }
  addEventListener('mousedown', (e) => {
    if (!playing() || isTouch()) return
    menuDown = e.button === 0 && onMenu(); if (menuDown) return
    if (e.button === 0) inp.attack = true; if (e.button === 2) inp.guard = true
  })
  addEventListener('mouseup', (e) => { if (isTouch()) return; if (e.button === 0) inp.attack = false; if (e.button === 2) inp.guard = false })
  addEventListener('click', (e) => { const menu = menuDown; menuDown = false; if (menu && e.isTrusted && playing() && onMenu()) return h.pause(); if (e.isTrusted && h.active() && !isTouch() && document.pointerLockElement !== canvas) grab() }) // also the click that answers a choice
  addEventListener('contextmenu', (e) => e.preventDefault())
  addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > 4) press('swap') }, { passive: true })

  // ---------- touch: two sticks that start where the thumb lands, the left walks and the right looks, and the buttons of the HUD (data-in) ----------
  // A finger's id can be any number, below zero too (Safari on a phone): null means nobody is there.
  type Stick = { side: string; id: number | null; x: number; y: number; dx: number; dy: number; fire: boolean; calm: boolean; el: HTMLElement | null }
  const make = (side: string): Stick => ({ side, id: null, x: 0, y: 0, dx: 0, dy: 0, fire: false, calm: false, el: null }), left = make('l'), right = make('r'), THROW = 44 // fixed: css pixels from rest to full
  let guardId: number | null = null, aidUntil = 0
  const show = (s: Stick) => { s.el ??= document.querySelector('.stick.' + s.side); s.el?.classList.toggle('held', s.id !== null); (s.el?.firstElementChild as HTMLElement | null)?.style.setProperty('transform', `translate(${s.dx * THROW}px, ${s.dy * THROW}px)`) }
  const drop = (s: Stick) => { s.id = null; s.dx = s.dy = 0; s.fire = s.calm = false; if (s.el) s.el.style.translate = ''; if (s === right) { inp.attack = false; thumb.aims = false } show(s) }
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch')
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') { if (e.pointerType === 'mouse') document.body.classList.remove('touch'); return }
    document.body.classList.add('touch'); if (!playing()) return
    const name = (e.target as HTMLElement).closest<HTMLElement>('[data-in]')?.dataset.in
    if (name) { if (name === 'guard') { guardId = e.pointerId; inp.guard = true; hold(e) } else if (name === 'attack') strike(e); else { if (name.startsWith('skill')) aidUntil = performance.now() + AID; press(name); if (name === 'roll' || name.startsWith('skill')) hold(e) } return }
    if ((e.target as HTMLElement).closest('.prompt')) return press('use')
    start(e)
  })
  // The attack button is a stick too: press it to strike, slide the thumb to aim while striking.
  function strike(e: PointerEvent) { if (right.id !== null) drop(right); take(right, e); right.fire = inp.attack = true }
  // So are the others round it: a thumb that lands on one and slides looks there, without striking.
  function hold(e: PointerEvent) { if (right.id !== null) return; take(right, e); right.calm = true }
  function take(s: Stick, e: PointerEvent) { s.id = e.pointerId; s.x = e.clientX; s.y = e.clientY }
  function start(e: PointerEvent) {
    const s = e.clientX < innerWidth / 2 ? left : right; if (s.calm) drop(s); if (s.id !== null) return
    take(s, e); show(s)
    const b = s.el?.getBoundingClientRect(); if (s.el && b) s.el.style.translate = `${s.x - b.left - b.width / 2}px ${s.y - b.top - b.height / 2}px`
  }
  addEventListener('pointermove', (e) => {
    const s = e.pointerId === left.id ? left : e.pointerId === right.id ? right : null
    if (!s) { if (e.pointerType === 'touch' && e.pointerId !== guardId && playing() && !(e.target as HTMLElement).closest?.('[data-in], .prompt')) start(e); return } // a thumb that stayed down through a choice goes on
    const dx = (e.clientX - s.x) / THROW, dy = (e.clientY - s.y) / THROW, l = Math.max(1, Math.hypot(dx, dy)); s.dx = dx / l; s.dy = dy / l; if (!s.fire && !s.calm) show(s)
    if (s === left) { const live = walks(); inp.mx = live ? s.dx : 0; inp.my = live ? s.dy : 0 }
  })
  const walks = () => left.id !== null && Math.hypot(left.dx, left.dy) > 0.18
  const up = (e: PointerEvent) => {
    if (e.pointerId === guardId) { guardId = null; inp.guard = false }
    if (e.pointerId === left.id) { drop(left); inp.mx = inp.my = 0 }
    if (e.pointerId === right.id) drop(right)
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
    if (!goes) { if (left.id !== null) drop(left); if (right.id !== null) drop(right); return }
    if (isTouch()) { // the right thumb says where to look, and that holds a moment after it leaves. Without it the hero looks where it walks, and a blow turns to the nearest monster
      const pull = Math.hypot(right.dx, right.dy), now = performance.now(), way = walks() ? Math.atan2(left.dy, left.dx) : null
      thumb.aims = right.id !== null && pull > 0.25; if (right.id !== null) inp.attack = right.fire || (pull > 0.9 && !right.calm) // the stick pushed all the way strikes too
      if (thumb.aims) { aimedAt = now; help(Math.atan2(right.dy, right.dx), TOUCH_CONE, 60 + pull * 60) }
      else if (now - aimedAt > KEEP) {
        if (right.fire || now < aidUntil) help(way, way === null ? Math.PI : WALK_CONE)
        else if (way !== null) { point(Math.cos(way) * 70, Math.sin(way) * 70); inp.aim = way }
      }
    } else if (keyAim) help(inp.mx || inp.my ? Math.atan2(inp.my, inp.mx) : null, Math.PI)
  }
  tick()
}
export function releaseInput() { keys.clear(); Object.assign(inp, newInput(), { aim: inp.aim }) }
