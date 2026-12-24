// What happens between tables: the story, the stairs, Pim's gift and the ending. All drawn in code, moved by one clock, hurried by a tap.
import './road.css'
import { audio } from '../audio.ts'
import { settings } from '../settings.ts'
import { CLOTHES, RIVALS } from '../sim/rivals.ts'
import type { Run } from '../sim/run.ts'
import { GIFT, t } from '../strings.ts'
import WOODS from '../assets/tex/wood_col.webp?url'
import { button, el } from './dom.ts'
const files = import.meta.glob<string>('../assets/{hero,well,things}.webp', { eager: true, query: '?url', import: 'default' }), file = (n: string) => files[`../assets/${n}.webp`]
/** One cell of a painted sheet, as a piece of an SVG. */
const cell = (sheet: string, cols: number, rows: number, n: number, x: number, y: number, size: number, more = '') => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${n % cols} ${Math.floor(n / cols)} 1 1" ${more}><image href="${file(sheet)}" width="${cols}" height="${rows}" preserveAspectRatio="none"/></svg>`

export type News = { won?: string; lost?: string; back?: string; caught?: boolean }
const INK = '#150c16', BONE = '#efe3c8', BRASS = '#c79a5a', LAMP = '#ffb648', WOOD = '#6d4030'
const HOLD = 430 // fixed: ms the dark stays after a passage ends, while the lead's veil comes down over the change
const HURRY = 5 // fixed: how much faster the stairs go after a tap
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k) }

// ---------- things to hang on a hook ----------
/** A die with these pips in front, 0 to 60. */
const face = (n: number, dot = '#2a1a22') => ({ 1: [[30, 30]], 2: [[16, 16], [44, 44]], 3: [[16, 16], [30, 30], [44, 44]], 4: [[16, 16], [44, 16], [16, 44], [44, 44]], 5: [[16, 16], [44, 16], [30, 30], [16, 44], [44, 44]], 6: [[17, 14], [43, 14], [17, 30], [43, 30], [17, 46], [43, 46]], 7: [[17, 14], [43, 14], [17, 30], [43, 30], [17, 46], [43, 46], [30, 22]] }[n] ?? []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.4" fill="${dot}"/>`).join('')
const THINGS: Record<string, string> = {
  doorbell: `<path d="M32 13C30 13 29 15 29 17 19 19 15 28 15 39 15 44 12 46 11 49L53 49C52 46 49 44 49 39 49 28 45 19 35 17 35 15 34 13 32 13Z" fill="${BRASS}"/><path d="M21 41C20 31 23 25 28 22" fill="none" stroke="#ffe3a6" stroke-width="3"/><path d="M26 49C26 57 38 57 38 49Z" fill="#8a6540"/><path d="M8 24C6 29 6 33 7 37M56 24C58 29 58 33 57 37" fill="none" stroke="${BONE}" stroke-width="2.4"/>`,
  teapot: `<path d="M17 28C7 24 3 34 9 41 12 45 17 46 20 44" fill="none" stroke="#a8553f" stroke-width="4.6"/><path d="M45 36C52 36 52 25 59 22L61 26C56 31 57 44 45 47Z" fill="#c26a4c"/><path d="M32 22C20 22 14 31 15 41 16 50 23 54 32 54 41 54 48 50 49 41 50 31 44 22 32 22Z" fill="#c26a4c"/><path d="M22 24C24 17 40 17 42 24 36 27 28 27 22 24Z" fill="#a8553f"/><path d="M29 17C28 12 36 12 35 17 34 19 30 19 29 17Z" fill="${BRASS}"/><path d="M21 38C22 32 25 29 29 28" fill="none" stroke="#f0b28d" stroke-width="3"/><path d="M26 42l4-4 4 4-4 4zM37 42l3-3 3 3-3 3z" fill="${BONE}" stroke="none"/>`,
  armchair: `<path d="M17 34C14 17 19 11 32 11 45 11 50 17 47 34Z" fill="#7d4a66"/><path d="M9 32C9 26 18 26 19 32L20 41H44L45 32C46 26 55 26 55 32 55 38 53 41 53 51H11C11 41 9 38 9 32Z" fill="#96597a"/><path d="M20 41C24 37 40 37 44 41L43 47H21Z" fill="#b8738f"/><path d="M14 51L12 58M50 51L52 58" stroke="${BRASS}" stroke-width="4"/><path d="M26 20v.1M38 20v.1M32 27v.1" stroke="${INK}" stroke-width="3.4"/><path d="M40 47C43 50 41 54 44 55" fill="none" stroke="${BONE}" stroke-width="1.6"/>`,
  stove: `<path d="M38 20V8L46 5V20Z" fill="#54434f"/><path d="M10 20C22 18 42 18 54 20L53 26H11Z" fill="#8a7580"/><path d="M12 26H52L51 53C40 55 24 55 13 53Z" fill="#5e4b58"/><path d="M19 32H45V47H19Z" fill="#2a1a22"/><path d="M24 47C22 40 27 41 28 35 33 38 32 41 35 38 40 42 39 47 38 47Z" fill="${LAMP}" stroke="none"/><path d="M16 54L14 59M48 54L50 59" stroke="${INK}" stroke-width="4"/><path d="M18 29H46" stroke="${BRASS}" stroke-width="2.4"/>`,
  door: `<path d="M16 58V20C17 9 26 6 33 6 41 6 48 10 48 20V58Z" fill="#7d4a35"/><path d="M23 21C24 14 29 13 32 13 36 13 41 15 41 21Z" fill="${LAMP}"/><path d="M23 28H30V38H23ZM35 28H41V38H35ZM23 43H30V52H23ZM35 43H41V52H35Z" fill="#5a3326" stroke-width="1.4"/><circle cx="44" cy="41" r="2.6" fill="${BRASS}"/>`,
  roof: `<path d="M41 20V9L49 8V28Z" fill="#8e4a3a"/><path d="M4 45C13 34 21 23 29 12 40 23 50 34 60 44 57 48 54 49 51 48 38 46 24 47 11 50 8 50 5 48 4 45Z" fill="#a8553f"/><path d="M20 27C26 29 34 29 41 26M13 37C24 40 38 39 51 36M29 13L30 28M22 28L21 38M38 28L40 38M30 39V47M14 38L13 49M49 37L51 47" fill="none" stroke="#6b2f26" stroke-width="2"/>`,
  house: `<path d="M41 18V7L48 6V25Z" fill="#8e4a3a"/><path d="M13 30L52 28 50 58H16Z" fill="#cdb084"/><path d="M5 33C15 24 23 15 31 8 41 16 50 23 60 31L55 34C40 31 24 32 9 36Z" fill="#a8553f"/><path d="M28 58V44C29 38 38 38 39 44V58Z" fill="${WOOD}"/><path d="M18 38H25V46H18ZM42 37H48V45H42Z" fill="${LAMP}"/>`,
  hat: `<path d="M17 38C15 24 19 15 27 15 31 15 32 18 35 17 44 15 48 25 48 37Z" fill="#8a5540"/><path d="M16 33C27 37 39 36 48 32L49 39C38 43 26 43 16 40Z" fill="${BRASS}"/><path d="M5 39C14 36 20 39 32 39 44 39 51 34 60 37 57 46 44 49 32 49 19 49 7 47 5 39Z" fill="#70402f"/>`,
  scarf: `<path d="M18 12C27 8 39 8 47 13 50 19 47 25 41 27 34 29 26 28 20 25 15 22 15 16 18 12Z" fill="#d6a04c"/><path d="M24 23L38 25C39 36 36 45 39 57L25 58C22 46 27 35 24 23Z" fill="#d6a04c"/><path d="M36 24L46 20C50 30 54 37 52 48L42 50C43 40 38 33 36 24Z" fill="#b98436"/><path d="M25 33L38 34M24 44L37 44M41 33L50 32M43 42L52 40" stroke="${BONE}" stroke-width="4"/><path d="M27 58v4M32 58v4M37 57v4M44 50v4M50 48v4" stroke="#d6a04c" stroke-width="2"/>`,
  coat: `<path d="M24 9L15 14C10 22 8 34 7 45L15 47 18 32C18 42 16 50 15 58 27 61 38 61 50 58 48 50 46 42 46 32L50 47 57 44C56 33 54 22 49 14L40 9 32 14Z" fill="#76506e"/><path d="M24 9L32 32 40 9M32 32V59" fill="none" stroke="${INK}" stroke-width="2"/><path d="M21 42H28V49H21Z" fill="${BRASS}"/><circle cx="36" cy="38" r="2" fill="${BONE}"/><circle cx="36" cy="47" r="2" fill="${BONE}"/>`,
  shoe: `<path d="M12 20C17 23 24 23 29 19 32 28 38 34 48 36 57 38 60 42 59 48L11 49C9 40 13 31 12 20Z" fill="#8a5540"/><path d="M9 48C24 50 44 50 60 47L60 53C44 55 24 55 9 54Z" fill="#3a2020"/><path d="M29 28L36 24M33 33L40 28M38 36L44 31" stroke="${BONE}" stroke-width="2.6"/><path d="M52 41C55 42 57 43 57 46" fill="none" stroke="${INK}" stroke-width="2"/>`,
  trousers: `<path d="M17 9H47C51 26 53 42 53 58L38 59C38 46 35 36 32 28 29 37 27 47 26 59L11 58C11 42 13 26 17 9Z" fill="#7f6a4c"/><path d="M17 9H47L48 15H16Z" fill="#54432f"/><path d="M39 38H48V47H40Z" fill="#a8553f"/><path d="M41 36v4M45 36v4M41 45v4M46 45v4" stroke="${BONE}" stroke-width="1.6"/><path d="M32 15V28" stroke="${INK}" stroke-width="1.6"/>`,
  barrel: `<path d="M15 10H49C56 24 56 42 49 56H15C8 42 8 24 15 10Z" fill="#8a5a3c"/><path d="M25 10C22 26 22 40 25 56M39 10C42 26 42 40 39 56" fill="none" stroke="#5a3326" stroke-width="2"/><path d="M11 21H53M11 45H53" stroke="${BRASS}" stroke-width="5"/>`,
  die: `<rect x="9" y="9" width="46" height="46" rx="9" fill="${BONE}"/><g transform="translate(2 2)">${face(6)}</g>`,
}
/** The picture of a prize ('doorbell', 'teapot', 'armchair', 'stove', 'door', 'roof', 'house'), a garment ('hat', 'scarf', 'coat', 'shoe', 'trousers', 'barrel') or a 'die',
 *  as an element that fills its parent. This is the only place that draws them, so when src/assets/things.webp exists, return an <i> here with that
 *  sheet as background and nothing else has to change. An id nobody has drawn gives an empty picture. */
const SHEET = ['doorbell', 'teapot', 'armchair', 'stove', 'door', 'roof', 'house', 'hat', 'scarf', 'coat', 'shoe', 'trousers'] // as painted, four in a row
export function picture(id: string): Element {
  const n = SHEET.indexOf(id); if (n >= 0) { const e = document.createElement('i'); e.className = 'rd-thing rd-painted'; e.setAttribute('aria-hidden', 'true'); e.style.backgroundPosition = `${(n % 4) * 100 / 3}% ${Math.floor(n / 4) * 50}%`; return e }
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 64 64'); s.setAttribute('class', 'rd-thing'); s.setAttribute('aria-hidden', 'true')
  s.innerHTML = `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${THINGS[id] ?? ''}</g>`; return s
}
const thing = (id: string, x: number, y: number, size: number, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})">${SHEET.includes(id) ? cell('things', 4, 3, SHEET.indexOf(id), -size / 2, -size / 2, size) : `<g transform="scale(${size / 64}) translate(-32 -32)" stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${THINGS[id]}</g>`}</g>`

// ---------- you ----------
/** You, looking right, feet at 0,0. `lost` is how many of CLOTHES are gone; the last one leaves a barrel. */
const person = (lost: number, size = 172) => cell('hero', 3, 2, Math.min(lost, CLOTHES.length), -size * 0.47, -size * 0.93, size)

// ---------- bits of scenery ----------
const die3 = (x: number, y: number, s: number, f: [number, number, number], r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s / 60})" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"><path d="M-30-14C-30-18-27-20-24-21L-4-33C-1-34 2-34 5-33L27-21C30-20 31-17 31-14L31 14C31 17 30 19 27 21L5 33C2 35-1 35-4 33L-24 21C-28 19-30 17-30 14Z" fill="#cbb48d"/>
  <path d="M-28-19L0-33 29-19 1-4Z" fill="#fff3d6" stroke="none"/><path d="M-29-17L0-3V34L-29 19Z" fill="${BONE}" stroke="none"/><g stroke="none"><g transform="matrix(.48 .25 -.48 .25 0.5 -33.5)">${face(f[0])}</g><g transform="matrix(.47 .24 0 .58 -28.5 -15.5)">${face(f[1])}</g><g transform="matrix(.47 -.24 0 .58 1.5 -1.5)">${face(f[2])}</g></g><path d="M-29-17L0-3 30-18M0-3V34" fill="none" stroke="#8a6540" stroke-width="1.5"/></g>`
const glow = (x: number, y: number, r: number, k = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#rd-glow)" opacity="${k}"/>`
/** The way home with what is left on: put together from the painted pieces, so that picture and words agree. */
const HOME = (lost: number) => `<svg viewBox="0 0 360 240" aria-hidden="true"><image href="${file('well')}" x="-20" y="-190" width="400" height="600"/>${cell('things', 4, 3, 6, 34, 96, 96)}<g transform="translate(204 232)">${person(lost, 236)}</g></svg>`

// ---------- the stairs ----------
const RISE = 17, TURN = Math.PI / 8, OUT = 150, WAY = 104, FLAT = 0.32 // fixed: the shape of the spiral, sixteen steps a turn, in drawing units
const DOOR = 206 // fixed: where the next table's door stands, to the right of the eighth step
const spot = (k: number, r: number, a = Math.PI - k * TURN) => [r * Math.cos(a), k * RISE + r * Math.sin(a) * FLAT] as const
function shaft(tableNo: number, nailed: boolean) {
  const steps: { z: number; s: string }[] = []
  for (let k = -22; k < 30; k++) {
    const a = Math.PI - k * TURN, z = Math.sin(a), p = ([[20, 1.7], [OUT, 0.5], [OUT, 0], [OUT, -0.5], [20, -1.7]] as const).map(([r, d]) => { const b = a + d * TURN * 1.06; return [r * Math.cos(b), k * RISE + r * Math.sin(b) * FLAT] })
    const line = (q: number[][]) => q.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '), far = z < -0.05, low = p.map(([x, y]) => [x, y + 9])
    steps.push({ z, s: `<g stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"><polygon points="${line(low)}" fill="${far ? '#2e1a20' : '#432419'}"/>${p.map((q, i) => { const n = (i + 1) % 5; return `<polygon points="${line([q, p[n], low[n], low[i]])}" fill="${far ? '#2e1a20' : '#4d2a1e'}" stroke="none"/>` }).join('')}<polygon points="${line(p)}" fill="url(#rd-wood)"/><polygon points="${line(p)}" fill="${far ? '#1d1420' : k % 2 ? '#6b3417' : '#7d4322'}" opacity="${far ? 0.62 : 0.5}"/></g>` })
  }
  steps.sort((a, b) => a.z - b.z); const back = steps.filter((s) => s.z < -0.05), front = steps.filter((s) => s.z >= -0.05)
  const wall = [-1, 0, 1].flatMap((c) => [-1, 0, 1].map((r) => `<image href="${file('well')}" width="561" height="841" transform="translate(${c * 560} ${60 + r * 840}) scale(${c ? -1 : 1} ${r ? -1 : 1}) translate(-280.5 -420.5)"/>`)).join('') // mirrored on every side, so that it goes on for ever
  const door = (x: number, y: number, n: number) => `<g transform="translate(${x} ${y})"><path d="M-52 2V-92C-46-140 46-140 52-92V2Z" fill="${LAMP}"/><g data-j="${n === tableNo ? 'door' : ''}">${thing('door', 0, -68, 146)}<g transform="translate(-13 -44) scale(.42)"><rect width="60" height="60" rx="11" fill="${BONE}" stroke="${INK}" stroke-width="4"/>${face(n + 1)}</g></g></g>`
  const ledge = (x: number, y: number) => `<path d="M${x - 62} ${y}H${x + 78}L${x + 70} ${y + 16}H${x - 56}Z" fill="#7d4a37" stroke="${INK}" stroke-width="2"/>`
  return `${wall}${ledge(-DOOR, -6)}${door(-DOOR, -8, tableNo - 1)}${ledge(DOOR, 8 * RISE)}${door(DOOR, 8 * RISE - 2, tableNo)}
    ${nailed ? `<g transform="translate(${DOOR - 64} ${8 * RISE - 92}) rotate(-14)">${thing('die', 0, 0, 27)}<path d="M0-3L-9-16" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M0-3L-9-16" stroke="#b9aeb4" stroke-width="3" stroke-linecap="round"/><path d="M-14-13L-5-19" stroke="#b9aeb4" stroke-width="4" stroke-linecap="round"/></g>` : ''}
    ${back.map((s) => s.s).join('')}<path d="M-15-520H15V640H-15Z" fill="#5a3326" stroke="${INK}" stroke-width="2"/><path d="M-9-520V640M6-520V640" stroke="#45261d" stroke-width="2"/>${front.map((s) => s.s).join('')}`
}

const DEFS = `<svg class="rd-defs" aria-hidden="true"><defs>
  <pattern id="rd-wood" width="130" height="130" patternUnits="userSpaceOnUse" patternTransform="rotate(12)"><image href="${WOODS}" width="130" height="130"/></pattern>
  <pattern id="rd-knit" width="12" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(4)"><rect width="12" height="13" fill="#d8c7a3"/><rect width="12" height="6.5" fill="#96402f"/><path d="M0 3h12M0 10h12" stroke="#0002" stroke-width="1" stroke-dasharray="2 1.5"/></pattern>
  <radialGradient id="rd-glow"><stop offset="0" stop-color="#ffb648" stop-opacity=".62"/><stop offset=".5" stop-color="#d9702f" stop-opacity=".2"/><stop offset="1" stop-color="#d9702f" stop-opacity="0"/></radialGradient>
  <radialGradient id="rd-edge" cx=".5" cy=".48" r=".74"><stop offset=".62" stop-color="#150c16" stop-opacity="0"/><stop offset="1" stop-color="#150c16" stop-opacity=".78"/></radialGradient>
  <radialGradient id="rd-dark" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="300"><stop offset="0" stop-color="#ffb648" stop-opacity=".3"/><stop offset=".2" stop-color="#d9702f" stop-opacity=".1"/><stop offset=".42" stop-color="#1d1420" stop-opacity=".12"/><stop offset="1" stop-color="#150c16" stop-opacity=".94"/></radialGradient></defs></svg>`

type Joints = Record<string, SVGGraphicsElement>
const joints = (g: Element): Joints => Object.fromEntries([...g.querySelectorAll<SVGGraphicsElement>('[data-j]')].map((e) => [e.dataset.j!, e]))
/** One of the four pictures painted on a sheet. */
const painted = (sheet: 'story' | 'finale', n: number) => `<i class="rd-paint rd-${sheet}" style="background-position:${(n % 2) * 100}% ${Math.floor(n / 2) * 100}%"></i>`
export class Road {
  private box: HTMLElement
  private layer: HTMLElement | null = null
  private press: (() => void) | null = null
  private say: (() => void)[] = []
  constructor(root: Element) {
    this.box = el('div', 'rd', '', root); this.box.hidden = true; this.box.innerHTML = DEFS; let down: number | null = null
    // A tap anywhere is a whole press too: a finger that was already down when this opened does nothing.
    this.box.addEventListener('pointerdown', (e) => { if (e.button === 0) down = e.pointerId })
    this.box.addEventListener('pointerup', (e) => { const mine = down !== null && down === e.pointerId; down = null; if (mine) this.press?.() })
    this.box.addEventListener('pointercancel', () => { down = null }); this.box.addEventListener('contextmenu', (e) => e.preventDefault())
    addEventListener('keydown', (e) => {
      if (!this.layer) return; const go = e.key === 'Enter' || e.key === ' ', on = document.activeElement
      if (go && e.repeat) return e.preventDefault()
      if (go && !(on instanceof HTMLButtonElement && this.layer.contains(on))) { e.preventDefault(); this.press?.() }
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!step) return
      const all = [...this.layer.querySelectorAll('button')], at = all.indexOf(on as HTMLButtonElement); e.preventDefault(); all[at < 0 ? (step > 0 ? 0 : all.length - 1) : (at + step + all.length) % all.length]?.focus()
    })
    new MutationObserver(() => { for (const f of this.say) f() }).observe(document.documentElement, { attributeFilter: ['lang'] }) // setLang() writes it, so an open scene changes its words too
  }
  /** True from the first frame of a scene until its promise ends. */
  get open() { return !!this.layer }

  private start(cls: string) {
    this.box.querySelectorAll('.rd-layer').forEach((e) => e.remove()); this.say = []; this.press = null; this.box.hidden = false; this.box.classList.toggle('rd-calm', settings.reduced)
    const l = this.layer = el('div', `rd-layer ${cls}`, '', this.box); l.tabIndex = -1; l.setAttribute('role', 'dialog'); l.focus({ preventScroll: true }); return l
  }
  /** Ends the scene. `hold` keeps it dark a little longer, so that whatever changes behind is never seen changing. */
  private finish(hold: boolean) {
    const l = this.layer!; this.layer = this.press = null; this.say = []; l.inert = true; if (hold) l.classList.add('rd-black')
    setTimeout(() => { l.classList.add('rd-out'); setTimeout(() => { l.remove(); if (!this.layer) this.box.hidden = true }, 320) }, hold ? HOLD : 0)
  }
  private text(e: Element, words: () => string) { const f = () => { e.textContent = words() }; f(); this.say.push(f) }

  /** Story panels, one press each. The words sit on a paper label under the picture. */
  private panels(l: HTMLElement, list: { art: () => string; words: () => string }[], from: number, skip: (() => void) | null): Promise<void> {
    return new Promise((done) => {
      let i = from, old: HTMLElement | null = null; const stage = el('div', 'rd-stage', '', l), foot = el('div', 'rd-foot', '', l), label = { now: null as Element | null }
      const show = () => {
        l.focus({ preventScroll: true }) // each picture opens with nothing chosen, like a new screen
        old?.classList.add('rd-gone'); const was = old; if (was) setTimeout(() => was.remove(), 380)
        const p = old = el('figure', 'rd-panel', '', stage), pic = el('div', 'rd-pic', '', p); pic.innerHTML = list[i].art(); label.now = el('figcaption', '', list[i].words(), p); pic.style.rotate = `${i % 2 ? 1.2 : -1.2}deg`
      }
      this.say.push(() => { if (label.now) label.now.textContent = list[i].words() })
      const end = () => { this.press = null; done() }, next = () => { audio.ui('press'); if (++i < list.length) show(); else end() }
      const b = button('rd-next', '', next, foot, null); this.text(b, () => t('btn.next'))
      if (skip) { const s = button('rd-tab rd-skip', '', () => { this.press = null; skip() }, foot, 'back'); this.text(s, () => t('btn.hurry')) }
      this.press = next; show()
    })
  }

  /** How the house was lost. A tap goes on, "Hurry up!" skips the rest. */
  async intro(): Promise<void> {
    const l = this.start('rd-story'); await new Promise<void>((done) => { void this.panels(l, [0, 1, 2, 3].map((n) => ({ art: () => painted('story', n), words: () => t(`road.intro.${n + 1}`) })), 0, done).then(done) }); this.finish(true)
  }

  /** Down to `table` with what was won, or thrown back up a few steps by the same door. About 4.8 s; a tap hurries it. */
  async stairs(table: number, news: News): Promise<void> {
    const won = !!news.won, at = (g?: string) => CLOTHES.indexOf(g as (typeof CLOTHES)[number]), down = won || (!news.lost && !news.caught && table === 0)
    const bare = news.lost ? at(news.lost) + 1 : news.back ? at(news.back) : down ? 0 : CLOTHES.length // garments go and come back in the order of CLOTHES
    const l = this.start('rd-stairs'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('aria-hidden', 'true'); l.append(svg)
    svg.innerHTML = `<g data-j="world">${shaft(table, !!news.caught)}<g data-j="dust" opacity="0"><path d="M-40-4C-52-14-40-26-28-20-24-34-4-32-2-20 12-30 28-20 20-8 34-6 30 6 18 4H-32C-42 6-46 0-40-4Z" fill="#a08c79" stroke="${INK}" stroke-width="2"/></g><g data-j="me">${person(bare)}</g><g data-j="spare"></g></g><rect x="-1000" y="-1000" width="2000" height="2000" fill="url(#rd-dark)" data-j="night"/>`
    const j = joints(svg), dark = this.box.querySelector('#rd-dark')!
    // The board of hooks: what has been won back, and the clothes that are gone.
    const rails = el('div', 'rd-rails', '', l), rail = (ids: readonly string[], hung: (id: string, i: number) => boolean, cls: string) => { const r = el('div', `rd-rail ${cls}`, '', rails); ids.forEach((id, i) => { const h = el('span', 'rd-hook', '', r); if (hung(id, i)) h.append(picture(id)); h.dataset.id = id }); return r }
    rail(RIVALS.map((r) => r.prize), (id, i) => i < table && id !== news.won, 'rd-won'); rail(CLOTHES, (id, i) => (i < bare && id !== news.lost) || id === news.back, 'rd-worn')
    const hook = (id?: string) => (id ? rails.querySelector<HTMLElement>(`[data-id="${id}"]`) : null)
    const paper = el('div', 'rd-paper', '', l), big = el('b', '', '', paper), small = el('p', '', '', paper)
    this.text(big, () => won ? [t('road.win', { prize: t(`prize.${news.won}`) }), news.back ? t('road.back', { garment: t(`clothes.${news.back}`) }) : ''].join('\n').trim() : news.lost ? t('road.lose', { garment: t(`clothes.${news.lost}`) }) : down ? '' : t('road.barrel'))
    this.text(small, () => won ? t(`road.down.${table}`) : news.lost === 'trousers' ? t('road.barrel') : down ? '' : t('road.shy')); paper.hidden = !big.textContent && !small.textContent
    const cues: [number, () => void][] = won
      ? [[0.1, () => audio.ui('stairs')], [0.55, () => { hook(news.won)?.append(picture(news.won!)); audio.ui('prize') }], [1.3, () => { const h = hook(news.back); if (h?.firstChild) { (h.firstChild as Element).classList.add('rd-taken'); audio.ui('part') } }]]
      : down ? [[0.1, () => audio.ui('stairs')]] : [[0.4, () => audio.ui('back')], [1.2, () => audio.ui('part')], [1.45, () => { if (news.lost) { hook(news.lost)?.append(picture(news.lost)); audio.ui('press') } }], [2.7, () => audio.ui('stairs')]]
    if (news.lost && !down) j.spare.innerHTML = thing(news.lost, 0, 0, 46); if (news.back) j.spare.innerHTML = thing(news.back, 0, 0, 40)
    if (news.back) this.dress(j.me, bare + 1) // it comes back on the way down
    let dressed = !news.back; const calm = settings.reduced
    const pose = (s: number) => {
      let k = 0, going = 1, sit = 0, x: number, y: number, spin = 0 // spin also leans back while sitting
      if (down) { k = ease((s - 0.25) / 3.75) * 9.3 - 0.6; going = clamp(Math.min(s * 2, (4.15 - s) * 4)) } else { k = 3.2 + ease((s - 2.75) / 1.8) * 5.6; going = s > 2.75 ? clamp((4.6 - s) * 4) : 0; sit = s < 2.2 ? 1 : 1 - ease((s - 2.2) / 0.45) }
      const f = Math.floor(k), step = f + ease((k - f) * 1.5), [sx, sy] = spot(clamp(k, 0, 8), WAY); x = sx; y = sy + (clamp(step, 0, 8) - clamp(k, 0, 8)) * RISE; if (k < 0) x += k * 70; if (k > 8) x += (k - 8) * 66
      if (!down && s < 1.25) { const u = clamp((s - 0.4) / 0.85), [lx, ly] = spot(3.2, WAY); x = DOOR + (lx - DOOR) * u; y = 8 * RISE - 20 + (ly - 8 * RISE + 20) * u - Math.sin(u * Math.PI) * 74; spin = calm ? 0 : (1 - u) * -400 - 13; j.me.setAttribute('opacity', s < 0.4 ? '0' : '1') }
      if (!down && s >= 1.25) spin = -13 * sit
      const rock = calm ? 3 : 9 + 9 * going, swing = Math.sin(s * 4.3) * rock, bump = !down && s > 1.25 ? Math.max(0, 1 - (s - 1.25) * 3) : 0
      const sway = calm ? 0 : Math.sin(k * Math.PI) * 5 * going; y += 38 * sit - Math.abs(Math.sin(k * Math.PI)) * 7 * going; const cold = bare > 1 && !calm ? Math.sin(s * 52) * 0.7 : 0
      j.me.setAttribute('transform', `translate(${(x + cold).toFixed(1)} ${y.toFixed(1)}) translate(0 -45) rotate(${(spin + sway).toFixed(1)}) translate(0 45) scale(1 ${(1 - bump * 0.14).toFixed(3)})`)
      j.dust?.setAttribute('transform', `translate(${spot(3.2, WAY)[0]} ${spot(3.2, WAY)[1] + 4}) scale(${(1.6 - bump * 0.7).toFixed(2)})`); j.dust?.setAttribute('opacity', (bump * 0.9).toFixed(2))
      // the door: thrown open, or opening as you come
      const open = down ? ease((s - 3.35) / 0.6) : s < 1.7 ? ease((s - 0.34) / 0.12) * (1 - ease((s - 1.45) / 0.2)) : ease((s - 4) / 0.5); j.door?.setAttribute('transform', `translate(${(-36 * open).toFixed(1)} 0) scale(${(1 - 0.86 * open).toFixed(3)} 1)`)
      if (news.lost && !down) { const u = clamp((s - 0.62) / 0.8); j.spare.setAttribute('opacity', s < 0.62 || u >= 1 ? '0' : '1'); j.spare.setAttribute('transform', `translate(${DOOR - 90 * u} ${8 * RISE - 60 - 330 * u}) rotate(${calm ? 0 : u * 300})`) }
      if (news.back) { const u = clamp((s - 1.3) / 0.6); j.spare.setAttribute('opacity', u <= 0 || u >= 1 ? '0' : '1'); j.spare.setAttribute('transform', `translate(${x + 60 * (1 - u)} ${y - 80 - 230 * (1 - u) ** 2}) rotate(${calm ? 0 : 200 * (1 - u)})`); if (u >= 1 && !dressed) { dressed = true; this.dress(j.me, bare)} }
      const tall = innerHeight > innerWidth, vh = tall ? 500 : 340, vw = vh * innerWidth / innerHeight, cx = x * (tall ? 0.72 : 0.22), cy = y - 58, side = tall ? 0.5 : 0.66, jolt = calm ? 0 : bump * Math.sin(s * 60) * 5
      const ox = vw * side - cx, oy = vh * (tall ? 0.53 : 0.52) - cy + jolt; svg.setAttribute('viewBox', `0 0 ${vw.toFixed(1)} ${vh}`); j.world.setAttribute('transform', `translate(${ox.toFixed(1)} ${oy.toFixed(1)})`)
      dark.setAttribute('cx', (x + ox + 28 + swing * 0.5).toFixed(1)); dark.setAttribute('cy', (y + oy - 40).toFixed(1)); j.night.setAttribute('opacity', '1')
    }
    let rate = 1; this.press = () => { rate = HURRY }; l.classList.toggle('rd-back', !down)
    await this.clock(4.85, () => rate, (s) => { while (cues.length && s >= cues[0][0]) cues.shift()![1](); pose(s) }); this.finish(true)
  }
  private dress(me: Element, lost: number) { me.innerHTML = person(lost) }
  private clock(seconds: number, rate: () => number, draw: (s: number) => void): Promise<void> {
    return new Promise((done) => { let s = 0, before = performance.now(); draw(0); const tick = (now: number) => { s += Math.min(0.05, Math.max(0, now - before) / 1000) * rate(); before = now; draw(Math.min(s, seconds)); if (s < seconds) requestAnimationFrame(tick); else done() }; requestAnimationFrame(tick) })
  }

  /** Pim pushes a die over. The table stays in sight; one press for each thing said, and the last one keeps the die. */
  async gift(again = false): Promise<void> { // the second time only the die

    const l = this.start('rd-gift'), talk = el('div', 'rd-talk', '', l), foot = el('div', 'rd-foot', '', l), dice = el('div', 'rd-die', '', l); dice.innerHTML = `<svg viewBox="-60 -60 120 120" aria-hidden="true">${glow(0, 0, 60)}<g>${die3(0, 0, 74, [6, 6, 6])}</g></svg>`
    await new Promise<void>((done) => {
      let i = again ? GIFT.length - 1 : 0; const b = button('rd-next', '', () => next(), foot, null)
      const words = () => { b.textContent = t(i === GIFT.length - 1 ? 'gift.keep' : 'btn.next'); talk.querySelectorAll('p').forEach((p) => { p.textContent = t(p.dataset.key!) }) }; this.say.push(words)
      const show = () => { l.focus({ preventScroll: true }); const g = GIFT[i], old = [...talk.children]; if (old.length > 1) old[0].remove(); const p = el('p', `rd-says rd-${g.who}`, '', talk); p.dataset.key = g.key; l.dataset.step = String(i); if (g.who === 'pim') audio.voice('pim', t(g.key)); words(); this.press = i === GIFT.length - 1 ? null : next }
      const next = () => { if (++i < GIFT.length) { audio.ui('press'); show() } else { audio.ui('prize'); done() } }; show()
    }); this.finish(false)
  }

  /** Who owns the cellar, how you leave it, and the numbers. */
  async end(run: Run): Promise<void> {
    const l = this.start('rd-story'), lost = run.lost, s = run.stats, how = lost === 0 ? 'end.full' : lost >= CLOTHES.length ? 'end.barrel' : 'end.some'
    await this.panels(l, [0, 0, 1, 2].map((n, i) => ({ art: () => painted('finale', n), words: () => t(`end.${i + 1}`) })), 0, null)
    l.replaceChildren(); l.focus({ preventScroll: true }); this.say = []; l.classList.add('rd-last'); const p = el('figure', 'rd-panel', '', el('div', 'rd-stage', '', l)), pic = el('div', 'rd-pic', '', p); pic.innerHTML = lost ? HOME(lost) : painted('finale', 3); this.text(el('figcaption', '', '', p), () => t(how)); audio.ui('prize')
    const list = el('ul', 'rd-stats', '', l), sec = Math.round(s.seconds), two = (n: number) => String(n).padStart(2, '0'), time = sec >= 3600 ? `${Math.floor(sec / 3600)}:${two(Math.floor(sec / 60) % 60)}:${two(sec % 60)}` : `${Math.floor(sec / 60)}:${two(sec % 60)}`
    for (const [key, n] of [['hands', s.hands], ['best', s.best], ['tricks', s.tricks], ['seen', s.seen], ['swallowed', s.swallowed]] as const) this.text(el('li', '', '', list), () => t(`end.${key}`, { n })); this.text(el('li', '', '', list), () => t('end.time', { time }))
    await new Promise<void>((done) => { const b = button('rd-tab rd-home', '', () => done(), el('div', 'rd-foot', '', l)); this.text(b, () => t('pause.quit')) }); this.finish(true)
  }
}
