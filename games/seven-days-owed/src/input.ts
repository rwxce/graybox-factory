// Keyboard, mouse, gamepad and touch, all writing one Input. The menus and the choice panels take their keys first, in ui/ui.ts.
import { angle, clamp, newInput, turn, type Input, type World } from './sim/core.ts'
import { away, bodyCentre } from './sim/body.ts'
import { grab } from './capture.ts'
import { settings } from './settings.ts'
import { H, W } from './view/pal.ts'
import { at as camera, screen } from './view/stage.ts'

export const inp: Input = newInput()
export const pointer = { x: 60, y: 0 } // the aiming mark, in native pixels from the hero
export const keys = new Set<string>() // what is held down; the menus add to it too, so a key held while a choice closes goes on walking
let lastSwap = 0
const EDGE = 7 // fixed: the room the mark needs at the rim of the picture
const REACH = 170, WALK_CONE = 0.7, PAD_CONE = 0.3, AID = 250 // fixed: how far and how wide a thumb is helped towards a monster; ms a skill's button goes on helping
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

  // ---------- touch: one stick that starts where the left thumb lands, and the buttons of the HUD (data-in) ----------
  // A finger's id can be any number, below zero too (Safari on a phone): null means nobody is there.
  const stick = { id: null as number | null, x: 0, y: 0, dx: 0, dy: 0 }, THROW = 44 // fixed: css pixels from rest to full
  let ring: HTMLElement | null = null, guardId: number | null = null, fireId: number | null = null, aidUntil = 0
  const show = () => { ring ??= document.querySelector('.stick'); ring?.classList.toggle('held', stick.id !== null); (ring?.firstElementChild as HTMLElement | null)?.style.setProperty('transform', `translate(${stick.dx * THROW}px, ${stick.dy * THROW}px)`) }
  const drop = () => { stick.id = null; stick.dx = stick.dy = 0; if (ring) ring.style.translate = ''; show() }
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch')
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') { if (e.pointerType === 'mouse') document.body.classList.remove('touch'); return }
    document.body.classList.add('touch'); if (!playing()) return
    const name = (e.target as HTMLElement).closest<HTMLElement>('[data-in]')?.dataset.in
    if (name) { if (name === 'guard') { guardId = e.pointerId; inp.guard = true } else if (name === 'attack') { fireId = e.pointerId; inp.attack = true } else { if (name.startsWith('skill')) aidUntil = performance.now() + AID; press(name) } return }
    if ((e.target as HTMLElement).closest('.prompt')) return press('use')
    start(e)
  })
  function start(e: PointerEvent) {
    if (stick.id !== null || e.clientX > innerWidth / 2) return
    stick.id = e.pointerId; stick.x = e.clientX; stick.y = e.clientY; show()
    const b = ring?.getBoundingClientRect(); if (ring && b) ring.style.translate = `${stick.x - b.left - b.width / 2}px ${stick.y - b.top - b.height / 2}px`
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== stick.id) { if (e.pointerType === 'touch' && e.pointerId !== fireId && e.pointerId !== guardId && playing() && !(e.target as HTMLElement).closest?.('[data-in], .prompt')) start(e); return } // a thumb that stayed down through a choice goes on
    const dx = (e.clientX - stick.x) / THROW, dy = (e.clientY - stick.y) / THROW, l = Math.max(1, Math.hypot(dx, dy)); stick.dx = dx / l; stick.dy = dy / l; show()
    const live = walks(); inp.mx = live ? stick.dx : 0; inp.my = live ? stick.dy : 0
  })
  const walks = () => stick.id !== null && Math.hypot(stick.dx, stick.dy) > 0.18
  const up = (e: PointerEvent) => {
    if (e.pointerId === guardId) { guardId = null; inp.guard = false }
    if (e.pointerId === fireId) { fireId = null; inp.attack = false }
    if (e.pointerId === stick.id) { drop(); inp.mx = inp.my = 0 }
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
  let went = false
  function tick() {
    requestAnimationFrame(tick); pad(); const goes = playing(); if (goes && !went && !isTouch()) axes(); went = goes
    if (!goes) { if (stick.id !== null) drop(); fireId = null; return }
    if (isTouch()) { // the hero looks where it walks, and keeps looking there when it stops; only a blow turns it a little, or to the nearest monster when it stands
      const way = walks() ? Math.atan2(stick.dy, stick.dx) : null
      if (fireId !== null || performance.now() < aidUntil) help(way, way === null ? Math.PI : WALK_CONE)
      else if (way !== null) { point(Math.cos(way) * 70, Math.sin(way) * 70); inp.aim = way }
    } else if (keyAim) help(inp.mx || inp.my ? Math.atan2(inp.my, inp.mx) : null, Math.PI)
  }
  tick()
}
export function releaseInput() { keys.clear(); Object.assign(inp, newInput(), { aim: inp.aim }) }
