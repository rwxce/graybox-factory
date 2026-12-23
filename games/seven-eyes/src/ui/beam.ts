// The seven eyes on the beam: four above, three below, each with a will of its own. They are the lives.
import { tr } from '../settings.ts'
import { S } from '../strings.ts'
import open from '../assets/key/lid-open.webp?url'
import half from '../assets/key/lid-half.webp?url'
import shut from '../assets/key/lid-shut.webp?url'
// The ball is alive, the lids are painted: open, bored and shut, one picture over the other.
const EYE = '<svg viewBox="-50 -50 100 100"><g class="white"><circle r="31" cy="2" fill="#e9d6ab"/><circle r="29" cy="4" fill="none" stroke="#8a6238" stroke-width="7" opacity=".35"/><path d="M-31 2A31 31 0 0 1 31 2Q0 -16 -31 2Z" fill="#7a5a3c" opacity=".45"/><g class="iris"><circle r="18" fill="#7a4a1f"/><circle r="11" fill="#a8692c" opacity=".7"/><circle r="18" fill="none" stroke="#2f1a10" stroke-width="2.5"/><circle r="9" fill="#1b100e"/><circle cx="6" cy="-5" r="4" fill="#fffaf0"/></g></g></svg>' + [open, half, shut].map((u, i) => `<img class="${['open', 'half', 'closed'][i]}" src="${u}" alt="" draggable="false">`).join('')
export function eyeball(i: number) { const e = document.createElement('span'); e.className = 'eyeball'; e.style.setProperty('--i', String(i)); e.innerHTML = EYE; e.style.setProperty('--turn', i % 2 ? '-1' : '1'); return e }
export function lookAt(eyes: readonly HTMLElement[], x: number, y: number) { for (const e of eyes) { const r = e.getBoundingClientRect(), dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160); e.style.setProperty('--x', (dx / d * k * 13).toFixed(1)); e.style.setProperty('--y', (dy / d * k * 11).toFixed(1)) } }
export class Beam {
  eyes: HTMLElement[] = []; root: HTMLElement
  constructor(root: HTMLElement) {
    this.root = root; root.setAttribute('role', 'img')
    for (let i = 0; i < 7; i++) { const e = eyeball(i); root.append(e); this.eyes.push(e) }
    addEventListener('pointermove', (e) => lookAt(this.eyes, e.clientX, e.clientY), { passive: true })
  }
  set(alive: readonly boolean[], hit: readonly number[] = [], washed: number | null = null) { this.eyes.forEach((e, i) => { e.classList.toggle('shut', !alive[i]); e.classList.toggle('hit', hit.includes(i)); e.classList.toggle('washed', i === washed) }) }
  label(n: number) { this.root.setAttribute('aria-label', `${n} ${tr(S.eyes)}`); this.root.classList.toggle('last', n <= 2) }
}
