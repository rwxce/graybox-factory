// The manual: one card per idea, each with a few silent seconds filmed from the real game (tools/manual-clips.mjs).
// Opens before the first night, can be skipped, and comes back from the title screen and from Pause.
import { copy } from './strings.ts'
import './manual.css'

// Inline the films so the single-file build also works offline.
const media = import.meta.glob<string>('./manual/*', { eager: true, query: '?inline', import: 'default' })
export const CARDS = ['shadow', 'prep', 'queue', 'chain', 'heist', 'stars'] as const
// Where a finger taps in each film, in seconds and in % of the frame, so the cue lands on the right moment.
const TAPS: Record<string, { t: number; x: number; y: number; fire?: boolean }[]> = {
  prep: [{ t: 0.3, x: 40, y: 43 }],
  queue: [{ t: 1.0, x: 0, y: 0, fire: true }],
  chain: [{ t: 0.4, x: 0, y: 0, fire: true }, { t: 1.3, x: 0, y: 0, fire: true }, { t: 2.2, x: 0, y: 0, fire: true }],
}

export function manual(root: HTMLElement, reopen: boolean, close: () => void, click: () => void = () => {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let index = 0, raf = 0
  root.innerHTML = `<div class="card manual" role="dialog" aria-label="${copy.manual}">
    <div class="demo"><video muted loop playsinline disablepictureinpicture></video><span class="fakefire">${copy.fire}</span><i class="tap"></i><span class="cue"></span></div>
    <small class="kicker">SPOOK HEIST · ${copy.manual}</small>
    <div class="words" aria-live="polite"><h2></h2><p></p></div>
    <div class="progress"></div>
    <div class="actions"><button id="mPrev" type="button" aria-label="${copy.prev}">‹</button><button id="mNext" type="button" class="big"></button></div>
    <button id="mSkip" type="button" class="link">${reopen ? copy.back : copy.skip}</button></div>`
  root.hidden = false
  const demo = root.querySelector<HTMLElement>('.demo')!, video = demo.querySelector('video')!, tap = demo.querySelector<HTMLElement>('.tap')!
  const prev = root.querySelector<HTMLButtonElement>('#mPrev')!, next = root.querySelector<HTMLButtonElement>('#mNext')!, skip = root.querySelector<HTMLButtonElement>('#mSkip')!
  function draw() {
    const id = CARDS[index], last = index === CARDS.length - 1
    const [title, text] = copy.cards[index]
    root.querySelector('h2')!.textContent = title
    root.querySelector('.words p')!.textContent = text
    root.querySelector('.progress')!.innerHTML = CARDS.map((_, n) => `<i class="${n <= index ? 'lit' : ''}"></i>`).join('') + `<b>0${index + 1} / 0${CARDS.length}</b>`
    prev.disabled = index === 0
    next.textContent = last ? (reopen ? copy.back : copy.letsGo) : copy.nextCard + '  →'
    skip.style.visibility = last ? 'hidden' : ''
    demo.dataset.step = id
    demo.querySelector('.cue')!.textContent = id === 'stars' ? '★ ★ ★' : ''
    video.poster = media[`./manual/${id}.jpg`]
    video.removeAttribute('src')
    if (!reduced) { video.src = media[`./manual/${id}.mp4`]; void video.play().catch(() => { video.removeAttribute('src'); video.load() }) }
    else video.load()
  }
  // the finger follows the film's clock
  const follow = () => {
    const t = video.currentTime, taps = TAPS[CARDS[index]] ?? []
    const on = !reduced && taps.find((k) => t >= k.t && t < k.t + 0.45)
    tap.classList.toggle('on', !!on)
    demo.classList.toggle('press', !!on && !!on.fire)
    if (on && !on.fire) { tap.style.left = on.x + '%'; tap.style.top = on.y + '%' } else if (on) { tap.style.left = ''; tap.style.top = '' }
    raf = requestAnimationFrame(follow)
  }
  raf = requestAnimationFrame(follow)
  const done = () => { cancelAnimationFrame(raf); removeEventListener('keydown', keys, true); video.removeAttribute('src'); video.load(); close() }
  const advance = () => { click(); if (index === CARDS.length - 1) return done(); index++; draw() }
  const back = () => { if (index) { click(); index--; draw() } }
  function keys(e: KeyboardEvent) {
    if (e.repeat) return
    if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); advance() }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); back() }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done() }
  }
  addEventListener('keydown', keys, true)
  next.onclick = advance
  prev.onclick = back
  skip.onclick = () => { click(); done() }
  draw()
  next.focus({ preventScroll: true })
}
