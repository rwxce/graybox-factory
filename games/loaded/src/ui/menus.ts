// The title and the menus: a stack of screens over the live table. Nothing is lit until the player moves; only a whole press chooses.
import './menus.css'
import { audio } from '../audio.ts'
import { saveSettings, settings } from '../settings.ts'
import { LANGS, setLang, t } from '../strings.ts'
import { button, el } from './dom.ts'

export type Hooks = { play(): void; continue(): void; learn(): void; hasSave(): boolean; resume(): void; restart(): void; quit(): void; changed(): void; table(): number }
type Name = 'title' | 'pause' | 'settings' | 'credits' | 'erase' | 'rules'
const RULES = [['throw', 0], ['score', 0], ['rat', 0], ['match', 0], ['tip', 0], ['tricks', 0], ['suspicion', 1], ['hands', 1], ['sleeve', 2], ['accuse', 3], ['distract', 5], ['double', 6]] as const
const LEAVE = 260 // fixed: ms the old screen takes to go, same as .mn-out in menus.css
const DEAF = 240 // fixed: ms a new screen ignores fingers, so the second half of a double tap chooses nothing

// ---------- the logo: letters cut from bone, the holes drilled along the strokes ----------
const LETTERS: { d: string; pips: [number, number][] }[] = [
  { d: 'M12 9V71H46', pips: [[12, 12], [12, 40], [12, 68], [43, 71]] },
  { d: 'M22 9H40Q50 9 50 21V59Q50 71 40 71H22Q12 71 12 59V21Q12 9 22 9Z', pips: [[15, 14], [47, 14], [15, 66], [47, 66]] },
  { d: 'M10 71L25 9H37L52 71M18 49H44', pips: [[31, 11], [12, 67], [50, 67], [31, 49]] },
  { d: 'M12 9H27Q50 11 50 40Q50 69 27 71H12Z', pips: [[14, 12], [14, 40], [14, 68], [47, 28], [47, 52]] },
  { d: 'M46 9H12V71H46M12 40H39', pips: [[13, 11], [43, 9], [13, 40], [37, 40], [13, 69], [43, 71]] },
  { d: 'M12 9H27Q50 11 50 40Q50 69 27 71H12Z', pips: [[13, 12], [13, 40], [13, 68], [36, 14], [49, 40], [36, 66]] },
]
const TILT = [-3, 2, -1.5, 2.5, -2, 0] // fixed: degrees, thrown down and not typeset
function logo() {
  const letter = ({ d, pips }: (typeof LETTERS)[0], i: number) => `<g transform="translate(${8 + i * 63} ${i % 2 ? 12 : 9}) rotate(${TILT[i]} 31 40)"><g class="${i === 5 ? 'mn-loose' : ''}">
    <path d="${d}" class="mn-ink" transform="translate(0 4)"/><path d="${d}" class="mn-side" transform="translate(1 7)"/><path d="${d}" class="mn-bone"/><path d="${d}" class="mn-shine" transform="translate(-1.5 -5.5)"/>
    ${pips.map(([x, y], j) => `<circle cx="${x}" cy="${y + 0.9}" r="4.9" fill="#fff6df"/><circle cx="${x}" cy="${y}" r="4.6" fill="${i === 5 && j === 4 ? '#6f9427' : '#2a1a22'}"/><path d="M${x - 2.6} ${y - 1.5}a3 3 0 0 1 5 0" fill="none" stroke="#0006" stroke-width="1.4"/>`).join('')}
    <path d="M${i % 2 ? '8 26l5 3-2 6' : '16 57l-5 3 3 5'}" fill="none" stroke="#8d7450" stroke-width="1" stroke-linecap="round" opacity=".8"/></g></g>`
  const h = el('h1', 'mn-logo'); h.setAttribute('aria-label', 'LOADED')
  h.innerHTML = `<svg viewBox="0 0 396 104" aria-hidden="true"><defs><linearGradient id="mn-lit" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="14" y2="80"><stop offset="0" stop-color="#fff3d6"/><stop offset=".5" stop-color="#efe3c8"/><stop offset="1" stop-color="#cfae7c"/></linearGradient></defs>${LETTERS.map(letter).join('')}</svg>`
  return h
}

export class Menus {
  private box: HTMLElement
  private hooks: Hooks
  private stack: Name[] = []
  private page: HTMLElement | null = null
  private mouse = { x: NaN, y: NaN }
  constructor(root: Element, hooks: Hooks) {
    this.hooks = hooks; this.box = el('div', 'mn', '', root); this.box.hidden = true; document.documentElement.lang = settings.lang
    // A mouse that happens to rest where an option appears lights nothing: it has to move first.
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || (e.clientX === this.mouse.x && e.clientY === this.mouse.y)) return; const known = !isNaN(this.mouse.x); this.mouse = { x: e.clientX, y: e.clientY }; if (known) this.page?.classList.remove('mn-fresh') }, { capture: true, passive: true })
    addEventListener('keydown', (e) => this.key(e))
    this.box.addEventListener('contextmenu', (e) => e.preventDefault())
  }
  /** Which screen is up, '' for none. 'erase' is the question before a new game deletes the save. */
  get current(): string { return this.stack.at(-1) ?? '' }
  /** Title and pause start again from there; settings and credits go on top of what is open. */
  open(s: 'title' | 'pause' | 'settings' | 'credits') { this.stack = s === 'title' || s === 'pause' ? [s] : [...this.stack, s]; this.draw() }
  close() { if (!this.stack.length) return; this.stack = []; this.cover(false); this.leave(); this.box.hidden = false; setTimeout(() => { if (!this.stack.length) this.box.hidden = true }, LEAVE) }
  /** One step back. False on the first screen: there the caller decides (Escape on pause resumes, on the title does nothing). */
  back(): boolean { if (this.stack.length < 2) return false; audio.ui('back'); this.pop(); return true }

  private pop() { this.stack.pop(); this.draw() }
  private push(s: Name) { this.stack.push(s); this.draw() }
  /** Nothing behind a menu can be reached, not even with the keyboard. */
  private under: HTMLElement[] = []
  private cover(on: boolean) { if (!on) { for (const x of this.under) x.inert = false; this.under = [] } else for (const x of this.box.parentElement!.children) if (x !== this.box && x instanceof HTMLElement && !x.inert) { x.inert = true; this.under.push(x) } }
  private leave() { const old = this.page; this.page = null; if (!old) return; old.classList.add('mn-out'); old.inert = true; setTimeout(() => old.remove(), LEAVE) }
  private draw() {
    this.leave(); this.cover(true); this.box.hidden = false; const s = this.stack.at(-1)!
    const p = this.page = el('section', `mn-page mn-fresh mn-${s}`); p.tabIndex = -1; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true')
    this.fill(p, s); p.style.pointerEvents = 'none'; setTimeout(() => { p.style.pointerEvents = '' }, DEAF)
    this.box.append(p); p.focus({ preventScroll: true })
  }
  /** New words on the same screen, without moving anything. */
  private words() {
    const p = this.page, s = this.stack.at(-1); if (!p || !s) return
    const all = this.options(), at = all.indexOf(document.activeElement as HTMLElement); p.replaceChildren(); this.fill(p, s); p.classList.add('mn-still')
    if (at >= 0) this.options()[at]?.focus({ preventScroll: true }); else p.focus({ preventScroll: true })
  }
  private options() { return this.page ? [...this.page.querySelectorAll<HTMLElement>('button, input')] : [] }
  private key(e: KeyboardEvent) {
    if (!this.page) return
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) return e.preventDefault() // held since the screen before
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!step) return
    const all = this.options(), at = all.indexOf(document.activeElement as HTMLElement)
    if (at >= 0 && all[at] instanceof HTMLInputElement && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return // the slider's own keys
    e.preventDefault(); all[at < 0 ? (step > 0 ? 0 : all.length - 1) : (at + step + all.length) % all.length]?.focus(); audio.ui('over')
  }

  private fill(p: HTMLElement, s: Name) {
    const h = this.hooks, tab = (key: string, run: () => void, to: Element, sound: 'press' | 'back' = 'press') => button('mn-tab', t(key), run, to, sound)
    if (s === 'title') {
      p.setAttribute('aria-label', 'LOADED'); p.append(logo()); const nav = el('nav', 'mn-nav', '', p)
      button('mn-play', t('title.play'), () => { if (h.hasSave()) this.push('erase'); else { this.close(); h.play() } }, nav)
      const rest = el('div', 'mn-rest', '', nav)
      if (h.hasSave()) tab('title.continue', () => { this.close(); h.continue() }, rest)
      tab('title.learn', () => { this.close(); h.learn() }, rest); tab('title.settings', () => this.push('settings'), rest); tab('title.credits', () => this.push('credits'), rest)
      return
    }
    const board = el('div', 'mn-board', '', p), title = { pause: 'pause.title', settings: 'title.settings', credits: 'title.credits', erase: 'title.new', rules: 'title.rules' }[s]
    p.setAttribute('aria-label', t(title)); el('h2', '', t(title), board)
    if (s === 'pause') {
      const list = el('div', 'mn-list', '', board)
      tab('pause.resume', () => { this.close(); h.resume() }, list); tab('pause.restart', () => { this.close(); h.restart() }, list)
      tab('title.settings', () => this.push('settings'), list); tab('title.rules', () => this.push('rules'), list); tab('pause.quit', () => { this.close(); h.quit() }, list, 'back')
    }
    if (s === 'rules') { // only what is already in play: the rest is still to be found
      const list = el('ul', 'mn-law', '', board), at = h.table(); for (const [k, from] of RULES) if (at >= from) el('li', '', t(`rules.${k !== 'tricks' ? k : at < 4 ? 'one' : 'two'}`), list)
      const more = () => list.classList.toggle('more', list.scrollTop + list.clientHeight < list.scrollHeight - 4); list.addEventListener('scroll', more, { passive: true }); requestAnimationFrame(more); setTimeout(more, 400)
      tab('title.back', () => this.pop(), board, 'back')
    }
    if (s === 'erase') {
      el('p', '', t('title.newAsk'), board); const two = el('div', 'mn-two', '', board)
      tab('title.no', () => this.pop(), two, 'back'); tab('title.yes', () => { this.close(); h.play() }, two)
    }
    if (s === 'credits') { for (const k of ['credits.1', 'credits.2', 'credits.3']) el('p', '', t(k), board); tab('title.back', () => this.pop(), board, 'back') }
    if (s === 'settings') {
      const rows = el('div', 'mn-rows', '', board), tell = () => { saveSettings(); h.changed() }
      const row = (key: string) => { const r = el('div', 'mn-row', '', rows); el('span', '', t(key), r); return r }
      for (const k of ['music', 'sfx', 'shake'] as const) {
        const i = el('input', '', '', row(`settings.${k}`)); i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.05'; i.value = String(settings[k]); i.setAttribute('aria-label', t(`settings.${k}`))
        const fill = () => i.style.setProperty('--v', i.value); fill()
        i.addEventListener('input', () => { settings[k] = Number(i.value); fill(); tell() }); i.addEventListener('change', () => { if (k === 'sfx') audio.ui('press') })
      }
      for (const [key, name] of [['reduced', 'settings.reduced'], ['muted', 'settings.mute']] as const) {
        const b = button('mn-switch', '', () => { settings[key] = !settings[key]; b.setAttribute('aria-checked', String(settings[key])); tell() }, row(name))
        b.setAttribute('role', 'switch'); b.setAttribute('aria-label', t(name)); b.setAttribute('aria-checked', String(settings[key])); el('i', '', '', b)
      }
      const l = row('settings.language'); l.classList.add('mn-langs'); const three = el('div', '', '', l)
      for (const { id, name } of LANGS) { const b = button('mn-lang', name, () => { if (settings.lang === id) return; setLang(id); this.words(); h.changed() }, three); b.lang = id; b.setAttribute('aria-pressed', String(settings.lang === id)) }
      tab('title.back', () => this.pop(), board, 'back')
    }
  }
}
