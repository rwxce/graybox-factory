// Everything that covers the table: title, menus, papers. A stack; the one on top is the only one that answers.
import { emit } from '../events.ts'
import { card } from '../art/sprites.ts'
import { tr } from '../settings.ts'
import type { T } from '../types.ts'
const ui = () => document.querySelector<HTMLElement>('#ui')!
interface Open { el: HTMLElement; back?: () => void; opened: number }
const stack: Open[] = []
export const covered = () => stack.length > 0
export const topScreen = () => stack.at(-1)?.el.dataset.name ?? null
export let onChange: (covered: boolean) => void = () => {}
export const whenChanged = (f: (covered: boolean) => void) => { onChange = f }

/** Opens a screen. Nothing in it is chosen: the screen itself takes the focus. */
export function open(name: string, el: HTMLElement, back?: () => void) {
  el.classList.add('screen'); el.dataset.name = name; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true')
  for (const s of stack) s.el.inert = true
  stack.push({ el, back, opened: performance.now() }); ui().append(el); el.focus({ preventScroll: true }); onChange(true); return el
}
export function close(name?: string) {
  const i = name ? stack.findIndex((s) => s.el.dataset.name === name) : stack.length - 1; if (i < 0) return
  const [s] = stack.splice(i, 1); s.el.classList.add('going'); s.el.inert = true; setTimeout(() => s.el.remove(), 260)
  const t = stack.at(-1); if (t) { t.el.inert = false; t.el.focus({ preventScroll: true }) }
  onChange(stack.length > 0)
}
export const closeAll = () => { while (stack.length) close() }
/** Keys for whatever is open. Returns whether it was used. */
export function screenKey(e: KeyboardEvent): boolean {
  const s = stack.at(-1); if (!s) return false
  if (e.key === 'Escape') { if (!e.repeat && s.back) { emit('back'); s.back() } return true }
  const steer = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
  if (steer) {
    const at = document.activeElement as HTMLElement
    if (at instanceof HTMLInputElement && at.type === 'range' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return false
    const all = [...s.el.querySelectorAll<HTMLElement>('button:not(:disabled),input')], i = all.indexOf(at); all[i < 0 ? (steer > 0 ? 0 : all.length - 1) : (i + steer + all.length) % all.length]?.focus(); emit('hover'); return true
  }
  return false
}
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: (Node | string)[]): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e }
/** A button that only a whole press takes: down and up on it, both after it was there. */
export function button(text: T | string, act: () => void, cls = '') {
  const b = h('button', `btn ${cls}`.trim(), typeof text === 'string' ? text : tr(text)); b.type = 'button'; const born = performance.now()
  b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') emit('hover') })
  b.addEventListener('click', () => { if (performance.now() - born < 220 || b.closest('.going')) return; emit('press'); act() }); return b
}
export function sprite(name: string, state = '', cls = '') { const c = h('span', `spr ${cls}`.trim()); void card(name, state).then((k) => { const q = document.createElement('canvas'); q.width = k.width; q.height = k.height; q.getContext('2d')!.drawImage(k, 0, 0); c.append(q) }); return c }
