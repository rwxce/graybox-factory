// The guided hand: the table goes dark except for the one thing to touch, and it goes on when it has been done.
// The same frame shows, at each later table, the one thing that is new there.
import './coach.css'
import type { Ev } from '../events.ts'
import type { Dir, Face, Lie } from '../sim/dice.ts'
import { myCount, type Act, type Duel } from '../sim/duel.ts'
import { t } from '../strings.ts'
import { frame, onPage } from '../view/stage.ts'
import { spot } from '../view/tabledice.ts'
import { button, el, put, show } from './dom.ts'

type Place = string | number // a selector in the HUD, or one of your dice
type Step = {
  say: string; at: (d: Duel) => Place
  when: (d: Duel) => boolean // shown from here on
  want?: (a: Act, d: Duel) => boolean; done?: (d: Duel) => boolean // without them it is read, and a button goes on
  drag?: Dir; ok?: string
}
const mine = (d: Duel, hand: number, left: number) => d.phase === 'mine' && d.hand === hand && d.me.left === left
const does = (what: Act['do']) => (a: Act) => a.do === what
const score = (d: Duel) => d.phase === 'score', THROW = '.throw', STOP = '.stop'
const LESSON: Step[] = [
  { say: 'learn.throw', at: () => THROW, when: (d) => mine(d, 0, 3), want: does('throw'), done: (d) => d.me.left < 3 },
  { say: 'learn.keep', at: (d) => (d.me.kept[0] ? 1 : 0), when: (d) => mine(d, 0, 2), want: (a, d) => a.do === 'keep' && a.i < 2 && !d.me.kept[a.i], done: (d) => d.me.kept[0] && d.me.kept[1] },
  { say: 'learn.again', at: () => THROW, when: (d) => mine(d, 0, 2), want: does('throw'), done: (d) => d.me.left < 2 },
  { say: 'learn.rat', at: () => 3, when: (d) => mine(d, 0, 1) },
  { say: 'learn.sum', at: () => '.plate:not(.his)', when: (d) => mine(d, 0, 1) },
  { say: 'learn.stop', at: () => STOP, when: (d) => mine(d, 0, 1), want: does('stop'), done: (d) => d.me.done },
  { say: 'learn.match', at: () => '.matches.his', when: score },
  { say: 'learn.cheat', at: () => THROW, when: (d) => mine(d, 1, 3), want: does('throw'), done: (d) => d.me.left < 3 },
  { say: 'learn.eyes', at: () => 3, when: (d) => mine(d, 1, 2) },
  { say: 'learn.bait', at: () => 0, when: (d) => mine(d, 1, 2), want: (a) => a.do === 'keep' && a.i === 0, done: (d) => d.me.kept[0] && d.eyes.at < 0.3 },
  { say: 'learn.tip', at: () => 3, when: (d) => mine(d, 1, 2), want: (a) => a.do === 'push' && a.i === 3 && a.dir === 'up', done: (d) => d.tipped === 3, drag: 'up' },
  { say: 'learn.sides', at: () => 3, when: (d) => mine(d, 1, 2) },
  { say: 'learn.tipped', at: () => STOP, when: (d) => mine(d, 1, 2), want: does('stop'), done: (d) => d.me.done },
  { say: 'learn.end', at: () => '.matches.his', when: score, ok: 'learn.go' },
]
const any = () => true
/** What is new at each table, said once, with the table standing still. */
const NEWS: Record<number, [string, Place][]> = {
  1: [['rules.suspicion', '.meter'], ['rules.hands', '.meter']], 2: [['rules.sleeve', '.trick']], 3: [['rules.accuse', '.accuse']],
  4: [['learn.two', 2]], 5: [['rules.distract', '.distract']], 6: [['rules.double', '.double']],
}
const FALLS: [Face, Face][][] = [[[6, 2], [6, 3], [3, 1], [2, 1], [4, 6]], [[6, 5], [6, 2], [6, 3], [2, 6], [4, 5]]] // by hand: top and front of each die on the first throw
const SECOND: Record<number, [Face, Face]> = { 2: [6, 2], 3: [1, 3], 4: [4, 6] }
const HIS: Face[] = [5, 5, 4, 2, 3]
const lie = ([top, front]: [Face, Face]): Lie => ({ top, front })

export class Coach {
  private steps: Step[] = []; private n = 0; private end: ((whole: boolean) => void) | null = null; private lesson = false
  private box: HTMLElement; private hole: HTMLElement; private card: HTMLElement; private head: HTMLElement; private words: HTMLElement; private ok: HTMLButtonElement; private skip: HTMLButtonElement
  constructor(to: Element) {
    this.box = el('div', 'coach', '', to); this.box.hidden = true; this.hole = el('div', 'co-hole', '', this.box); el('i', 'co-arrow', '', this.hole); el('i', 'co-finger', '', this.hole)
    this.card = el('div', 'co-card', '', this.box); this.head = el('small', '', '', this.card); this.words = el('p', '', '', this.card); this.words.setAttribute('aria-live', 'polite')
    const row = el('div', 'co-row', '', this.card); this.skip = button('co-skip', '', () => this.stop(true), row, 'back'); this.ok = button('co-ok', '', () => this.next(), row)
    // Enter or space read on. The key goes no further, or it would also throw the dice of the next step.
    addEventListener('keydown', (e) => { if (!this.frozen || this.box.closest('[inert]') || (e.key !== 'Enter' && e.key !== ' ') || document.activeElement === this.skip) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.next() }, { capture: true })
  }
  /** The guided hand is being played: nothing of it is saved. */
  get teaching() { return this.lesson }
  get on() { return !!this.steps.length }
  /** Something is being read: the table waits. */
  get frozen() { return this.on && !this.box.hidden && !this.steps[this.n].want }
  get step() { return this.on ? this.steps[this.n].say : '' }
  /** True when it was played or skipped, false when the player left for the title. */
  teach(d: Duel) { this.stop(false); d.guided = true; this.lesson = true; this.steps = LESSON; this.n = 0; return new Promise<boolean>((ok) => { this.end = ok }) }
  again(d: Duel) { d.guided = true; this.n = 0 }
  news(table: number) { if (!NEWS[table]) return; this.stop(false); this.steps = NEWS[table].map(([say, at]) => ({ say, at: () => at, when: any })); this.n = 0 }
  stop(whole: boolean) { const f = this.end; this.steps = []; this.n = 0; this.lesson = false; this.end = null; show(this.box, false); f?.(whole) }
  private next() { if (++this.n >= this.steps.length) this.stop(true); else show(this.box, false) }

  /** Only what this step asks for. Anything else shakes the card. */
  allows(a: Act, d: Duel): boolean {
    if (!this.on || a.do === 'release') return true
    const yes = !this.box.hidden && !!this.steps[this.n].want?.(a, d)
    if (!yes && !this.box.hidden) { this.card.classList.remove('no'); void this.card.offsetWidth; this.card.classList.add('no') }
    return yes
  }
  /** The dice of the guided hand fall as the lesson needs them. Before anybody has seen them land. */
  fix(e: Ev, d: Duel) {
    if (!this.lesson || e.type !== 'throw') return
    for (const i of e.dice!) if (e.who === 'him') d.him.lies[i] = lie([HIS[i], HIS[i] === 5 ? 1 : 6]); else d.me.lies[i] = lie(d.me.left === 2 ? FALLS[d.hand ? 1 : 0][i] : SECOND[i] ?? [6, 2])
    if (e.who === 'me' && d.hand === 1) Object.assign(d.eyes, { on: true, to: 3 })
  }
  update(d: Duel, hud: HTMLElement) {
    while (this.on && !this.box.hidden && this.steps[this.n].done?.(d)) this.next()
    if (!this.on) return
    const s = this.steps[this.n], on = s.when(d) && !d.push; show(this.box, on); if (!on) return
    const c = myCount(d); put(this.words, t(s.say, { sum: c.sum, match: c.match, total: c.total, his: d.told })); put(this.head, this.lesson ? `${this.n + 1}/${this.steps.length}` : t('learn.new'))
    show(this.ok, !s.want); put(this.ok, t(s.ok ?? 'learn.ok')); show(this.skip, this.lesson && !s.ok); put(this.skip, t('learn.skip'))
    const at = s.at(d); let x: number, y: number, w: number, h: number
    if (typeof at === 'number') { const q = spot(at), p = onPage(q.x, q.y, q.z + (d.me.kept[at] ? 0.5 : 0)); x = p.x; y = p.y; w = h = Math.abs(onPage(1.3, 0.5, 2.2).x - onPage(0, 0.5, 2.2).x) * 1.12 } else { const r = hud.querySelector(at)!.getBoundingClientRect(); x = r.x + r.width / 2; y = r.y + r.height / 2; w = r.width + 16; h = r.height + 16 }
    this.hole.style.cssText = `left:${(x - w / 2).toFixed(1)}px;top:${(y - h / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`
    this.hole.classList.toggle('low', y - h / 2 < 60); this.hole.classList.toggle('drag', !!s.drag); this.hole.classList.toggle('co-round', at === THROW); this.box.classList.toggle('wide', frame.wide)
    // The card keeps its place, unless what it points at is there: then it goes under it, arrow and all, or beside it on a wide page.
    this.card.style.top = this.card.style.left = ''; const c0 = this.card.getBoundingClientRect(), l = x - w / 2, b = y + h / 2 + (y - h / 2 < 60 ? 50 : 14)
    if (l < c0.right + 6 && x + w / 2 > c0.left - 6 && y - h / 2 < c0.bottom && b > c0.top) { if (frame.wide && x < frame.w / 2) this.card.style.left = x + w / 2 + 14 + 'px'; else if (!frame.wide) this.card.style.top = Math.min(b, innerHeight - c0.height - 6) + 'px' }
  }
}
