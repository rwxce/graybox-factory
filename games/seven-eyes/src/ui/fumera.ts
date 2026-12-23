// En Fumera himself: a drawing without eyes, and seven live ones that look where you look.
import url from '../assets/key/fumera.webp?url'
import { eyeball, lookAt } from './beam.ts'
const PLACE = [[32.5, 22], [43.6, 17.8], [56, 17.8], [67, 22], [36, 34], [49.8, 30], [63.6, 34]] // fixed: the smooth brow of the drawing, in percent
export type FumeraMood = 'grumpy' | 'soft' | 'wet'
export function fumera(mood: FumeraMood = 'grumpy', open = 7): HTMLElement {
  const f = document.createElement('div'), i = document.createElement('img'); f.className = `fumera ${mood}`; i.src = url; i.alt = ''; i.draggable = false; f.append(i)
  const eyes = PLACE.map(([x, y], n) => { const e = eyeball(n); e.style.left = `${x}%`; e.style.top = `${y}%`; e.style.setProperty('--turn', n % 2 ? '-1' : '1'); e.style.setProperty('--big', [0.94, 1.1, 1, 0.92, 1, 1.18, 1.04][n].toFixed(2)); if (n === 5 || n === 3) e.classList.add('wide'); e.classList.toggle('shut', n >= open); f.append(e); return e })
  f.insertAdjacentHTML('beforeend', '<svg class="mouth" viewBox="0 0 100 40"><g class="g"><path class="lip" d="M16 27Q50 13 84 27Q50 24 16 27Z"/><path class="in" d="M8 25Q22 13 50 11Q78 13 93 24Q86 25 76 21Q50 14 24 21Q14 26 8 25Z"/></g><g class="s"><path class="lip" d="M22 22Q50 38 78 22Q50 33 22 22Z"/><path class="in" d="M6 8Q14 9 22 15Q50 30 78 15Q86 9 94 8Q88 20 74 24Q50 34 26 24Q12 20 6 8Z"/></g><path class="hair" d="M14 2Q18 14 13 24M26 1Q32 10 28 21M41 0Q43 8 40 16M58 0Q56 9 60 17M72 1Q68 11 73 22M87 2Q82 13 88 25"/></svg><svg class="brows" viewBox="0 0 100 40"><path d="M4 8Q24 6 44 24"/><path d="M96 8Q76 6 56 24"/></svg>')
  const follow = (e: PointerEvent) => { if (!f.isConnected && gone) { removeEventListener('pointermove', follow); return } gone = f.isConnected || gone; lookAt(eyes, e.clientX, e.clientY) }; let gone = false
  addEventListener('pointermove', follow, { passive: true }); return f
}
