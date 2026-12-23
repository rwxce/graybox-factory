// The seven eyes on the beam: four above, three below, each with a will of its own. They are the lives.
import { tr } from '../settings.ts'
import { S } from '../strings.ts'
const EYE = '<svg viewBox="-50 -50 100 100"><ellipse class="socket" rx="46" ry="42"/><g class="white"><ellipse rx="38" ry="33" fill="#fbf0d6"/><g class="iris"><circle r="16" fill="#6b3f1c"/><circle r="9" fill="#1b100e"/><circle cx="6" cy="-6" r="4" fill="#fffaf0"/></g></g><path class="lid" d="M-40 0A40 36 0 0 1 40 0Q0 22 -40 0Z"/><path class="fold" d="M-34 4Q0 26 34 4M-26 14Q0 28 24 13M-20 -14Q0 -2 20 -13"/></svg>'
export function eyeball(i: number) { const e = document.createElement('span'); e.className = 'eyeball'; e.style.setProperty('--i', String(i)); e.innerHTML = EYE; return e }
export function lookAt(eyes: readonly HTMLElement[], x: number, y: number) { for (const e of eyes) { const r = e.getBoundingClientRect(), dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160); e.style.setProperty('--x', (dx / d * k * 17).toFixed(1)); e.style.setProperty('--y', (dy / d * k * 13).toFixed(1)) } }
export class Beam {
  eyes: HTMLElement[] = []; root: HTMLElement
  constructor(root: HTMLElement) {
    this.root = root; root.setAttribute('role', 'img')
    for (let i = 0; i < 7; i++) { const e = eyeball(i); root.append(e); this.eyes.push(e) }
    addEventListener('pointermove', (e) => lookAt(this.eyes, e.clientX, e.clientY), { passive: true })
  }
  set(open: readonly boolean[], hit: readonly number[] = [], washed: number | null = null) { this.eyes.forEach((e, i) => { e.classList.toggle('shut', !open[i]); e.classList.toggle('hit', hit.includes(i)); e.classList.toggle('washed', i === washed) }) }
  label(n: number) { this.root.setAttribute('aria-label', `${n} ${tr(S.eyes)}`); this.root.classList.toggle('last', n <= 2) }
}
