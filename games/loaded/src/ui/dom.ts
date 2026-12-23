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
export function holder(cls: string, label: string, start: () => void, end: () => void, to?: Element) {
  const b = el('button', cls, label, to); b.type = 'button'; let down: number | null = null
  const off = (e: PointerEvent) => { if (down !== null && e.pointerId === down) { down = null; b.classList.remove('down'); end() } }
  b.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (down !== null || b.disabled) return; down = e.pointerId; try { b.setPointerCapture(e.pointerId) } catch { /* a made-up pointer in a test */ } b.classList.add('down'); start() })
  b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('contextmenu', (e) => e.preventDefault())
  return b
}
