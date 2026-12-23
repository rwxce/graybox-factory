// Fingers and mouse on the dice: tap to keep, slide and hold to tip. One finger at a time; no finger is null.
import type { Dir } from '../sim/dice.ts'
import { can, type Act, type Duel } from '../sim/duel.ts'
import { canvas, onPage } from '../view/stage.ts'
import { spot } from '../view/tabledice.ts'
const SLIDE = 14 // fixed: how far a finger slides before it is a push and not a tap, in pixels
export const hand = { die: null as number | null, dir: null as Dir | null, hurry: false }
export function setupTouch(duel: () => Duel | null, send: (a: Act) => boolean, refuse: (key: 'teach.once' | 'teach.tipped' | 'teach.rat') => void) {
  let id: number | null = null, x0 = 0, y0 = 0
  const near = (d: Duel, x: number, y: number) => {
    const gap = Math.abs(onPage(1.3, 0.5, 2.2).x - onPage(0, 0.5, 2.2).x); let b: number | null = null, far = Math.max(30, gap * 0.62)
    for (let i = 0; i < 5; i++) if (d.me.dice[i]) { const s = spot(i), p = onPage(s.x, s.y, s.z + (d.me.kept[i] ? 0.5 : 0)), k = Math.hypot(p.x - x, (p.y - y) * 0.75); if (k < far) { far = k; b = i } }
    return b
  }
  canvas.addEventListener('pointerdown', (e) => {
    const d = duel(); if (!d || id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return
    if (can(d, 'egg')) { send({ do: 'egg' }); return }
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; try { canvas.setPointerCapture(e.pointerId) } catch { /* a made-up pointer in a test */ }
    hand.die = d.phase === 'mine' && d.me.thrown && !d.pointing ? near(d, x0, y0) : null; hand.hurry = hand.die === null && (d.phase === 'his' || d.phase === 'hisroll' || d.phase === 'score' || d.phase === 'deal')
  })
  canvas.addEventListener('pointermove', (e) => {
    const d = duel(); if (e.pointerId !== id || !d || hand.die === null || hand.dir) return
    const x = e.clientX - x0, y = e.clientY - y0; if (Math.hypot(x, y) < SLIDE) return
    const dir: Dir = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up'
    if (send({ do: 'push', i: hand.die, dir })) hand.dir = dir; else if (d.phase === 'mine' && d.tricks <= 0) { hand.die = null; refuse('teach.once') }
  })
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return; const d = duel(); id = null
    if (d && hand.dir) send({ do: 'release' }); else if (d && hand.die !== null && e.type === 'pointerup' && Math.hypot(e.clientX - x0, e.clientY - y0) < SLIDE) { if (d.tipped === hand.die && d.me.kept[hand.die]) refuse('teach.tipped'); else if (!send({ do: 'keep', i: hand.die }) && d.phase === 'mine' && d.me.thrown) refuse('teach.rat') }
    hand.die = hand.dir = null; hand.hurry = false
  }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  // Keyboard: the number of a die keeps it; with the number held, an arrow tips it.
  let number: number | null = null, used = false
  const ARROWS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
  addEventListener('keydown', (e) => {
    const d = duel(); if (!d || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    const n = /^(?:Digit|Numpad)([1-5])$/.exec(e.code)
    if (n) { number = Number(n[1]) - 1; used = false; hand.die = number; return }
    if (ARROWS[e.code] && number !== null) { e.preventDefault(); used = true; if (send({ do: 'push', i: number, dir: ARROWS[e.code] })) hand.dir = ARROWS[e.code]; return }
    if (e.code === 'Space') { if (document.activeElement instanceof HTMLButtonElement && document.activeElement.offsetParent) document.activeElement.blur(); e.preventDefault(); if (can(d, 'egg')) send({ do: 'egg' }); else send({ do: 'throw' }) }
    if (e.code === 'KeyS') send({ do: 'stop' }); if (e.code === 'KeyQ') send({ do: 'sleeve' }); if (e.code === 'KeyB') send({ do: 'distract' }); if (e.code === 'KeyA') send({ do: 'accuse' }); if (e.code === 'KeyD') send({ do: 'double' })
  })
  addEventListener('keyup', (e) => {
    const n = /^(?:Digit|Numpad)([1-5])$/.exec(e.code), d = duel()
    if (ARROWS[e.code] && hand.dir === ARROWS[e.code] && d) { send({ do: 'release' }); hand.dir = null }
    if (n && number === Number(n[1]) - 1) { if (d && !used) send({ do: 'keep', i: number }); if (hand.dir && d) send({ do: 'release' }); number = null; hand.die = hand.dir = null }
    if (e.code === 'KeyQ' && d?.pull) send({ do: 'release' })
  })
  addEventListener('blur', () => { const d = duel(); if (d && (d.push || d.pull)) send({ do: 'release' }); id = number = null; hand.die = hand.dir = null; hand.hurry = false })
}
