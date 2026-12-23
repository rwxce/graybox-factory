// En Fumera himself: a drawing without eyes, and seven live ones that look where you look.
import url from '../assets/key/fumera.webp?url'
import grumpy from '../assets/key/mouth-grumpy.webp?url'
import soft from '../assets/key/mouth-soft.webp?url'
import { eyeball, lookAt } from './beam.ts'
const PLACE = [[32.5, 22], [43.6, 17.8], [56, 17.8], [67, 22], [36, 34], [49.8, 30], [63.6, 34]] // fixed: the smooth brow of the drawing, in percent
export type FumeraMood = 'grumpy' | 'soft' | 'wet'
export function fumera(mood: FumeraMood = 'grumpy', open = 7): HTMLElement {
  const f = document.createElement('div'), i = document.createElement('img'); f.className = `fumera ${mood}`; i.src = url; i.alt = ''; i.draggable = false; f.append(i)
  const eyes = PLACE.map(([x, y], n) => { const e = eyeball(n); e.style.left = `${x}%`; e.style.top = `${y}%`; e.style.setProperty('--turn', n % 2 ? '-1' : '1'); e.style.setProperty('--big', [0.94, 1.1, 1, 0.92, 1, 1.18, 1.04][n].toFixed(2)); if (n === 5 || n === 3) e.classList.add('wide'); e.classList.toggle('shut', n >= open); f.append(e); return e })
  f.insertAdjacentHTML('beforeend', `<img class="mouth" src="${mood === 'soft' ? soft : grumpy}" alt="" draggable="false"><svg class="brows" viewBox="0 0 100 40"><path d="M4 8Q24 6 44 24"/><path d="M96 8Q76 6 56 24"/></svg>`)
  const follow = (e: PointerEvent) => { if (!f.isConnected && gone) { removeEventListener('pointermove', follow); return } gone = f.isConnected || gone; lookAt(eyes, e.clientX, e.clientY) }; let gone = false
  addEventListener('pointermove', follow, { passive: true }); return f
}
