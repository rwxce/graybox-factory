// Small helpers for the page, and the one rule of every choice: a whole click, pressed and let go on the same thing after it opened.
import { audio } from '../audio.ts'
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '', to?: Element): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; to?.append(e); return e }
/** Only touches the page when something changed. */
export const put = (e: Element, text: string) => { if (e.textContent !== text) e.textContent = text }
export const show = (e: HTMLElement, on: boolean) => { if (e.hidden === on) e.hidden = !on }
/** A button that answers a whole press. `ready` says from when it listens: a finger already down does not count. */
export function button(cls: string, label: string, run: () => void, to?: Element, sound: 'press' | 'back' | null = 'press') {
  const b = el('button', cls, label, to); b.type = 'button'; let down: number | null = null
  b.addEventListener('pointerdown', (e) => { e.stopPropagation(); down = e.pointerId; b.classList.add('down') })
  const off = () => { down = null; b.classList.remove('down') }
  b.addEventListener('pointerup', (e) => { const mine = down !== null && e.pointerId === down, r = b.getBoundingClientRect(), inside = e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8; off(); if (mine && inside && !b.disabled) { if (sound) audio.ui(sound); run() } })
  b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', () => b.classList.remove('down'))
  b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !b.disabled) audio.ui('over') })
  b.addEventListener('click', (e) => { if (e.detail === 0 && !b.disabled) { if (sound) audio.ui(sound); run() } }) // the keyboard and screen readers: a click without a pointer
  return b
}
/** A button that works while it is held. Any finger number is a finger: none is null. */
export function holder(cls: string, label: string, start: () => void, end: () => void, to?: Element, tapped = () => {}) {
  const b = el('button', cls, label, to); b.type = 'button'; let down: number | null = null, since = 0
  const off = (e: PointerEvent) => { if (down !== null && e.pointerId === down) { down = null; b.classList.remove('down'); end(); if (e.timeStamp - since < 350) tapped() } }
  b.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (down !== null || b.disabled) return; down = e.pointerId; since = e.timeStamp; try { b.setPointerCapture(e.pointerId) } catch { /* a made-up pointer in a test */ } b.classList.add('down'); start() })
  b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off); b.addEventListener('contextmenu', (e) => e.preventDefault())
  return b
}
export const STINK = '<svg viewBox="0 0 22 20" aria-hidden="true"><path fill="currentColor" d="M11 1c0 6-8.5 8.5-8.5 13.2 0 2.8 2.7 3.8 5 3.1.3 1 .8 1.7 1.8 1.7H12V1z"/><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" d="M16 6c1.8 1.6-1.8 3.4 0 5.2s-1.8 3.4 0 5.3M20 4c1.8 1.6-1.8 3.4 0 5.2s-1.8 3.4 0 5.3"/></svg>'
/** The rat that a 1 is: drawn here, because the little pictures of a font change from phone to phone. */
export const RAT = '<svg class="ratty" viewBox="0 0 44 24" aria-hidden="true"><path fill="none" stroke="#b56a5a" stroke-width="2.4" stroke-linecap="round" d="M9 18C1 19 0 11 6 9"/><path fill="#8d7a80" stroke="#1d1420" stroke-width="1.6" d="M8 20C6 10 14 5 23 7c2-4 7-4 8 0 4 1 9 6 11 10-1 3-6 4-11 4z"/><circle cx="28" cy="7.4" r="3" fill="#d99a8c"/><circle cx="35" cy="13" r="1.5" fill="#1d1420"/><circle cx="41.6" cy="17" r="1.7" fill="#e0452f"/></svg>'
