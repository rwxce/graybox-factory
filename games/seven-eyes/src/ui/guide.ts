// The first child is played with somebody holding your hand: everything dark but the one thing to touch, and it goes on when it is done.
// Which step it is comes from the case itself, never from a counter, so it is right after closing the tab in the middle too.
import { tr } from '../settings.ts'
import type { T } from '../types.ts'
import type { Table } from '../table.ts'

export type Deed = 'point' | 'show' | 'room' | 'time' | 'coal'
interface Step { n: number; say: T; /** A place on the page, or a thing in the scene. */ at: string; thing?: true; want?: Deed; /** which thing, or which room */ id?: string; how?: 'drag' | 'hold'; /** The scene runs meanwhile. */ runs?: true; read?: true }
export const CASE = 'canelons', STEPS = 11 // fixed: how many steps there are below
const GONE = 5.2, ARRIVED = 7.4, EATEN = 9.6 // fixed: seconds of that scene: she has left the sofa, she is in the kitchen, some cannelloni are gone
const show = (n: number): Step => ({ n, at: '#show', want: 'show', say: ['Molt bé! Ara prem «Mira això!» per ensenyar-l’hi.', '¡Muy bien! Ahora pulsa «¡Mira esto!» para enseñárselo.', 'Well done! Now press “Look at this!” to show her.'] })
const kitchen: Step = { n: 5, at: '#views [data-room="kitchen"]', want: 'room', id: 'kitchen', say: ['Diu que no ha entrat a la cuina. Toca la cuina!', 'Dice que no ha entrado en la cocina. ¡Toca la cocina!', 'She says she never went into the kitchen. Tap the kitchen!'] }
const $ = <E extends HTMLElement>(q: string) => document.querySelector<E>(q)!

export class Guide {
  /** Asked for: a new game, or somebody who has never done it. */
  on = false; private read = false; private watched = false; private step: Step | null = null; private t: Table
  constructor(t: Table) {
    this.t = t; $('#guide .ok').addEventListener('click', () => { this.read = true }); $('#guide .skip').addEventListener('click', () => this.done())
  }
  begin(on: boolean) { this.on = on; this.read = this.watched = false; this.step = null }
  done() { this.on = false; this.t.taught('guide'); this.t.taught('rail'); this.t.taught('point'); this.hide(); this.t.carryOn() }
  get now() { return this.step?.n ?? 0 }
  /** The scene stands still, except when it is there to be watched. */
  get still() { return !!this.step && !this.step.runs }
  private find(): Step | null {
    const t = this.t, rung = t.game?.run.rung ?? 0; if (!this.on || t.def?.id !== CASE || t.mode !== 'look' || t.speed !== 1 || t.auto) return null
    if (rung === 0) {
      if (!this.read) return { n: 1, at: '#claim', read: true, say: ['Això és el que diu la Martina. Mirem si és veritat!', 'Esto es lo que dice Martina. ¡Miremos si es verdad!', 'This is what Martina says. Let’s see if it is true!'] }
      if (!this.watched && t.t < GONE) return { n: 2, at: '#eye', runs: true, say: ['Mira bé què fa la Martina…', 'Mira bien qué hace Martina…', 'Watch what Martina does…'] }
      this.watched = true
      return t.chosen === 'cushion' ? show(4) : { n: 3, at: 'cushion', thing: true, want: 'point', id: 'cushion', say: ['Ha marxat! Al sofà només hi ha un coixí. Toca’l!', '¡Se ha ido! En el sofá solo hay un cojín. ¡Tócalo!', 'She left! There is only a cushion on the sofa. Tap it!'] }
    }
    if (rung === 1) {
      if (t.room !== 'kitchen') return kitchen
      if (t.t < ARRIVED || t.sliding) return { n: 6, at: '#rail', want: 'time', how: 'drag', say: ['Encara no hi és. Arrossega el rellotge cap a la dreta!', 'Aún no está. ¡Arrastra el reloj hacia la derecha!', 'She is not here yet. Drag the clock to the right!'] }
      return t.chosen?.split(':')[0] === 'martina' ? show(8) : { n: 7, at: 'martina', thing: true, want: 'point', id: 'martina', say: ['És a la cuina! Toca la Martina.', '¡Está en la cocina! Toca a Martina.', 'She is in the kitchen! Tap Martina.'] }
    }
    if (rung === 2) {
      if (t.room !== 'kitchen') return { ...kitchen, n: 9, say: ['Els canelons són a la cuina. Toca-la!', 'Los canelones están en la cocina. ¡Tócala!', 'The cannelloni are in the kitchen. Tap it!'] }
      if (t.t < EATEN || t.sliding) return { n: 9, at: '#rail', want: 'time', how: 'drag', say: ['Diu que no ha tocat els canelons. Arrossega el rellotge i mira la safata!', 'Dice que no ha tocado los canelones. ¡Arrastra el reloj y mira la fuente!', 'She says she never touched the cannelloni. Drag the clock and watch the dish!'] }
      return t.chosen === 'dish' ? show(10) : { n: 10, at: 'dish', thing: true, want: 'point', id: 'dish', say: ['Hi falten canelons! Toca la safata.', '¡Faltan canelones! Toca la fuente.', 'Some cannelloni are gone! Tap the dish.'] }
    }
    return { n: 11, at: '#coal', want: 'coal', how: 'hold', say: ['Ha dit mentides! Mentida: carbó. Veritat: regal. Mantén premut el carbó!', '¡Ha dicho mentiras! Mentira: carbón. Verdad: regalo. ¡Mantén pulsado el carbón!', 'She told lies! Lie: coal. Truth: present. Hold down the coal!'] }
  }
  /** Only what the step asks for. Anything else shakes the card. */
  allows(what: string, id?: string | null) {
    const s = this.find(); if (!s) return true
    if (s.want === what && (!s.id || s.id === id?.split(':')[0])) return true
    const c = $('#guide .say'); c.classList.remove('no'); void c.offsetWidth; c.classList.add('no'); return false
  }
  private hide() { this.step = null; $('#guide').hidden = true }
  update() {
    const s = this.find(), g = $('#guide'); if (!s) { if (!g.hidden) this.hide(); return }
    // The place in the page, a little larger.
    let l: number, t: number, w: number, h: number
    if (s.thing) { const b = this.t.stage.boxes().find((x) => x.id === s.at), r = this.t.stage.canvas.getBoundingClientRect(); if (!b) return; l = r.left + b.x * r.width; t = r.top + b.y * r.height; w = b.w * r.width; h = b.h * r.height } else { const r = $(s.at).getBoundingClientRect(); l = r.left; t = r.top; w = r.width; h = r.height }
    if (!w) return; l -= 6; t -= 6; w += 12; h += 12
    const fresh = this.step?.n !== s.n || this.step.at !== s.at; this.step = s; g.hidden = false; g.className = [s.how ?? '', s.read || s.runs ? 'quiet' : '', s.at === '#eye' ? 'scene' : ''].join(' ')
    const hole = $('#guide .hole'), card = $('#guide .say'); hole.style.cssText = `left:${l}px;top:${t}px;width:${w}px;height:${h}px`
    const k = s.how === 'drag' ? this.t.t / this.t.def!.seconds : 0.5; $('#guide i').style.left = `${s.how === 'drag' ? 18 + (w - 36) * k : w / 2}px`
    if (fresh) card.classList.remove('no')
    $('#guide small').textContent = `${s.n} / ${STEPS}`; $('#guide p').textContent = tr(s.say); const ok = $('#guide .ok'); ok.hidden = !s.read; ok.textContent = tr(['Mirem-ho!', '¡Vamos a verlo!', 'Let’s see!']); $('#guide .skip').textContent = tr(['Ja en sé', 'Ya sé jugar', 'I know how to play'])
    // The words go where they cover neither the place nor the hand on it.
    const W = innerWidth, H = innerHeight, cw = card.offsetWidth, ch = card.offsetHeight, hand = s.read || s.runs ? 0 : 74, gap = 12, mid = (v: number, size: number, most: number) => Math.max(8, Math.min(most - size - 8, v - size / 2)), cx = mid(l + w / 2, cw, W), cy = mid(t + h / 2, ch, H)
    const up = { x: cx, y: t - ch - gap, ok: t - ch - gap > 6 }, down = { x: cx, y: t + h + gap + hand, ok: t + h + gap + hand + ch < H - 6 }, left = { x: l - cw - gap, y: cy, ok: l - cw - gap > 6 }, right = { x: l + w + gap + 20, y: cy, ok: l + w + gap + 20 + cw < W - 6 }
    const at = (W > H ? [left, right, up, down] : s.thing || s.at === '#eye' ? [down, up] : [up, down]).find((p) => p.ok) ?? { x: cx, y: W > H ? 8 : H - ch - 8 }
    card.style.left = `${at.x}px`; card.style.top = `${at.y}px`
  }
}
