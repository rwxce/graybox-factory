// What is written over the table while you play. The dice themselves say most of it.
import type { Ev } from '../events.ts'
import { can, guilty, hisCount, LENT, myCount, placeOf, smelliest, watched, type Act, type Duel, type Target } from '../sim/duel.ts'
import { crooked, smell, type Dir } from '../sim/dice.ts'
import { has, RIVALS } from '../sim/rivals.ts'
import { t } from '../strings.ts'
import { tune } from '../tuning.ts'
import { small } from '../lines.ts'
import { frame, onPage } from '../view/stage.ts'
import { spot, TableDice } from '../view/tabledice.ts'
import { button, el, holder, put, show, RAT, STINK } from './dom.ts'

const ARROW: Record<Dir, string> = { up: '↑', down: '↓', left: '←', right: '→' }
const pips = (n: number) => { // a tiny face of a die, for the hints
  const at: Record<number, string> = { 0: '', 1: '4', 2: '08', 3: '048', 4: '0268', 5: '02468', 6: '035268', 7: '0352684' }
  return `<i class="face">${n === 0 ? '<b class="mirror"></b>' : [...at[n]].map((c) => `<b style="left:${20 + (Number(c) % 3) * 30}%;top:${20 + Math.floor(Number(c) / 3) * 30}%"></b>`).join('')}</i>`
}
export class Hud {
  root = el('div', 'hud'); send: (a: Act) => void
  private name: HTMLElement; private his: HTMLElement; private mine: HTMLElement; private bubble: HTMLElement; private score: HTMLElement; private hisScore: HTMLElement; private teach: HTMLElement
  private meter: HTMLElement; private bar: HTMLElement; private big: HTMLButtonElement; private stop: HTMLButtonElement; private sleeve: HTMLButtonElement; private distract: HTMLButtonElement; private accuse: HTMLButtonElement; private double: HTMLButtonElement
  private left: HTMLElement; private hints: HTMLElement; private panel: HTMLElement; private pops: HTMLElement; private point: HTMLElement; private vignette: HTMLElement; private hands: HTMLElement[] = []; panelFor = ''; private saying = 0; private taught = new Set<string>()
  constructor(to: Element, send: (a: Act) => void, pause: () => void) {
    this.send = send; to.append(this.root); const r = this.root
    this.vignette = el('div', 'vignette', '', r)
    const top = el('div', 'top', '', r), who = el('div', 'who', '', top); this.name = el('b', '', '', who); this.his = el('div', 'matches his', '', who)
    const p = button('round pause', '', pause, top); p.setAttribute('aria-label', t('pause.title')); p.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'
    this.meter = el('div', 'meter', '', r); this.meter.innerHTML = '<svg viewBox="0 0 60 26"><path class="brow" d="M4 20Q26 2 56 12L55 19Q28 11 8 24Z"/></svg><div class="tube"><i></i></div>'; this.bar = this.meter.querySelector('i')!
    this.bubble = el('div', 'bubble', '', r); this.bubble.setAttribute('aria-live', 'polite'); this.hisScore = el('div', 'plate his', '', r); this.score = el('div', 'plate', '', r); this.teach = el('div', 'teach', '', r); this.hints = el('div', 'hints', '', r); this.pops = el('div', 'pops', '', r)
    this.point = el('div', 'point', '', r)
    this.mine = el('div', 'matches mine', '', r)
    const b = el('div', 'buttons', '', r), s = el('div', 'small', '', b), m = el('div', 'main', '', b)
    this.accuse = button('tab accuse', '', () => send({ do: 'accuse' }), s); this.distract = button('tab distract', '', () => send({ do: 'distract' }), s); this.sleeve = holder('tab trick', '', () => send({ do: 'sleeve' }), () => send({ do: 'release' }), s, () => this.why(t('teach.sleeve'))); this.double = button('tab double', '', () => send({ do: 'double' }), s)
    this.stop = button('tab stop', '', () => send({ do: 'stop' }), m); this.big = button('throw', '', () => send({ do: 'throw' }), m, null); this.left = el('div', 'left', '', m)
    this.hands = [0, 1].map(() => { const h = el('i', 'hand', ''); h.hidden = true; r.insertBefore(h, this.score); return h })
    this.panel = el('div', 'panel', '', r); this.panel.hidden = true
  }
  chin: () => { x: number; y: number; w: number } = () => ({ x: 200, y: 200, w: 200 }) // where their face ends: words start there
  say(text: string) { if (!text) return; put(this.bubble, text); this.bubble.classList.remove('on'); void this.bubble.offsetWidth; this.bubble.classList.add('on'); this.saying = 1.2 + text.length * 0.055 }
  pop(text: string, x: number, y: number, cls = '') { const e = el('b', 'pop ' + cls, text, this.pops); e.style.left = x + 'px'; e.style.top = y + 'px'; setTimeout(() => e.remove(), 1500); return e }
  /** One short prompt at the moment it is of use, until it has been done. */
  private smelt = 0; private told = ''; private toldFor = 0
  /** Something was tried that cannot be done now: say why, for a moment. */
  why(text: string) { this.told = text; this.toldFor = 2.2 }
  /** The die to try the first trick on: out of their sight, and the one that gains most. -1: none, or nothing to gain. */
  private hidden(d: Duel): number {
    const now = myCount(d).total, gain = (i: number) => { const l = d.me.lies[i], x = d.me.dice[i]; if (!x || watched(d, i)) return 0; const more = TableDice.sides(l).map((s) => { d.me.lies[i] = { ...l, top: s.face }; const n = myCount(d).total; d.me.lies[i] = l; return n - now }); return Math.max(...more) }
    let best = -1, most = 0; for (let i = 0; i < 5; i++) { const g = gain(i); if (g > most) { most = g; best = i } } return best
  }
  coached = false // the guided hand is speaking: no second voice
  private copied = 0; private aim: HTMLElement | null = null; private aimAt = -1
  private lesson(d: Duel): string {
    if (this.coached) return ''
    if (this.toldFor > 0) return this.told
    if (d.table === 0 && d.hand === 0 && d.phase === 'score') return t('teach.match')
    const T = this.taught, m = d.phase === 'mine' && !d.pointing, first = (id: string) => !T.has(id)
    if (d.push || d.pull) return watched(d, placeOf(d)) ? t('teach.letgo') : ''
    if (m && !d.me.thrown) return first('throw') ? t('teach.throw') : ''
    if (m && d.me.thrown && first('keep') && d.me.left > 0) return t('teach.keep')
    if (m && has('sleeve', d.table) && first('sleeve') && can(d, 'sleeve') && !d.eyes.on) return t('teach.sleeve')
    if (m && has('distract', d.table) && first('distract') && can(d, 'distract')) return t('teach.distract')
    if (m && has('double', d.table) && first('double') && can(d, 'double')) return t('teach.double')
    if (m && d.me.thrown && first('tip') && d.tricks > 0 && (d.hand > 0 || d.me.left < 2)) return this.hidden(d) < 0 ? t('teach.eyes') : t('teach.tip')
    if (m && d.me.thrown && first('stop') && d.me.left < 3 && d.hand < 2 && myCount(d).total >= 45) return t('teach.stop')
    if (d.table === 3 && first('accuse') && d.cheat?.done && can(d, 'accuse')) return t('teach.accuse')
    if (m && d.me.thrown && first('copy') && this.tags.some((x) => x && !x.hidden)) return t('teach.copy')
    if (this.smelt > 0 && first('smell')) return t('teach.smell')
    if (d.table === 1 && first('suspicion') && d.suspicion > 0) return t('teach.suspicion')
    return ''
  }
  /** A new table: nothing left from the last one. */
  reset() { this.pops.replaceChildren(); this.bubble.classList.remove('on'); this.saying = 0; this.panelFor = ''; show(this.panel, false) }
  /** The language changed: what was written is written again. */
  hush() { this.saying = 0; this.bubble.classList.remove('on') }
  words() { this.panelFor = '-'; this.point.dataset.key = '-'; this.bubble.classList.remove('on') }
  learn(what: string) { this.taught.add(what) }
  known() { return [...this.taught] }
  recall(l: string[]) { this.taught = new Set(l) }
  event(e: Ev, d: Duel) {
    const at = (i: number, his = false) => { const s = spot(i, his); return onPage(s.x, s.y + 0.9, s.z) }
    if (e.type === 'rat' && e.who === 'me') { const p = at(e.i!); const f = onPage(spot(e.i!).x, 0, 3.15); this.pop('', Math.min(p.x, frame.w - 70), f.y, 'rat').innerHTML = RAT }
    if (e.type === 'keep' || e.type === 'throw' && d.me.left < 2) this.learn('keep')
    if (e.type === 'throw' && e.who === 'me') this.learn('throw'); if (e.type === 'tip') { this.learn('tip'); this.learn('letgo'); const p = at(e.i!); this.pop(String(myCount(d).values[e.i!]), p.x, p.y, 'green') }
    if (e.type === 'stop') this.learn('stop'); if (e.type === 'sleeve') this.learn('sleeve'); if (e.type === 'distract') this.learn('distract'); if (e.type === 'double') this.learn('double'); if (e.type === 'accuse') this.learn('accuse')
    if (e.type === 'swallow') { const p = at(2), h = el('i', 'hand gulp', '', this.pops); h.dataset.on = 'mouth'; h.style.left = p.x + 'px'; h.style.top = p.y + 40 + 'px'; setTimeout(() => h.remove(), 900) }
    if (e.type === 'smell') { const p = this.meter.getBoundingClientRect(); this.pop('+' + e.n, p.left - 10, p.top + p.height / 2, 'red'); this.smelt = 6; d.me.dice.forEach((x, i) => { const n = x ? Math.round(smell(x, RIVALS[d.table].sharp, RIVALS[d.table].blind)) : 0; if (n) { const q = onPage(spot(i).x, 0, 3.1); this.pop('', q.x, q.y, 'stink').innerHTML = STINK + '+' + n } }) }
    if (e.type === 'match') { const row = e.who === 'me' ? this.mine : this.his; row.classList.remove('hit'); void row.offsetWidth; row.classList.add('hit') }
    if (e.type === 'tie') { const p = onPage(0, 0.1, 0.4); this.pop(t('hud.tie'), p.x, p.y, 'tie') }
    if (e.type === 'seen') { this.vignette.classList.remove('flash'); void this.vignette.offsetWidth; this.vignette.classList.add('flash') }
  }
  private matches(row: HTMLElement, n: number) { if (row.childElementCount !== 5) row.innerHTML = '<i></i>'.repeat(5); [...row.children].forEach((x, i) => x.classList.toggle('out', i >= n)); row.setAttribute('aria-label', `${n}/5`) }
  hint(d: Duel, i: number | null, now: Dir | null) { // what each push would bring up
    show(this.hints, i !== null && (d.tricks > 0 || !!d.push) && !!d.me.dice[i ?? 0]); if (i === null || !d.me.dice[i]) return
    const s = spot(i), p = onPage(s.x, s.y + 0.4, s.z + (d.me.kept[i] ? 0.5 : 0)), key = [i, d.me.lies[i].top, d.me.lies[i].front, now, d.push ? Math.round(d.push.p * 20) : ''].join()
    this.hints.style.transform = `translate(${p.x}px,${p.y}px)`; this.hints.style.setProperty('--dx', `${Math.max(0, 66 - p.x) - Math.max(0, p.x + 66 - frame.w)}px`)
    if (this.hints.dataset.key === key) return; this.hints.dataset.key = key
    this.hints.innerHTML = TableDice.sides(d.me.lies[i]).map((x) => `<span class="${x.dir}${now === x.dir ? ' now' : ''}">${pips(d.me.dice[i]!.pips[x.face])}<em>${ARROW[x.dir]}</em></span>`).join('') + (d.push ? `<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="${Math.min(100, d.push.p * 100)} 100"/></svg>` : '')
  }
  /** Your own hand, doing it: a finger on the die, two in the sleeve, both flat on the table. */
  private mitts(d: Duel) {
    const [a, b] = this.hands, on = d.push ? 'tip' : d.pull ? 'sleeve' : d.phase === 'hands' ? 'open' : ''; show(a, !!on); show(b, on === 'open'); if (!on) return
    if (a.dataset.on !== on) { a.dataset.on = b.dataset.on = on }
    const put = (h: HTMLElement, i: number, z: number, turn: number, flip = 1, size = 1) => { const p = onPage(spot(Math.floor(i)).x + (i % 1) * 1.3, 0.4, z), k = Math.abs(onPage(1.3, 0.4, 2.2).x - onPage(0, 0.4, 2.2).x) / 62; h.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${turn.toFixed(1)}deg) scale(${(k * flip).toFixed(2)},${(k * size).toFixed(2)})` }
    if (d.push) { const q = d.push.p, side = d.push.dir === 'left' ? -1 : d.push.dir === 'right' ? 1 : 0; put(a, d.push.i - side * (0.42 - q * 0.3), 2.72 - (d.push.dir === 'up' ? q * 0.95 : d.push.dir === 'down' ? -q * 0.45 : 0.1), side * (34 - q * 14), 1) }
    else if (d.pull) put(a, placeOf(d), 3.6 - d.pull.p * 1.1, Math.sin(d.pull.p * 9) * 4, 1)
    else if (frame.wide) { put(a, -1, 2.3, 10, 0.85, 0.85); put(b, 5, 2.3, -10, -0.85, 0.85) } else { put(a, 0.35, 3.1, 8, 1); put(b, 3.65, 3.1, -8, -1) } // on a wide page there is no room under the dice, so they lie at both ends of the row
  }
  update(d: Duel, dt: number) {
    this.root.classList.toggle('coached', this.coached); this.mitts(d); this.mark(d); this.toldFor -= dt; if (this.smelt > 0 && (this.smelt -= dt) <= 0) this.learn('smell'); if (d.table > 1 || d.suspicion > 60) this.learn('suspicion')
    const r = RIVALS[d.table], c = myCount(d), h = hisCount(d), m = d.phase === 'mine'
    put(this.name, t(`rival.${r.id}.name`)); this.matches(this.his, d.matches[1]); this.matches(this.mine, d.matches[0])
    const sus = has('suspicion', d.table); show(this.meter, sus); if (sus) { this.bar.style.height = d.suspicion + '%'; this.meter.style.setProperty('--k', String(d.suspicion / 100)); this.meter.setAttribute('aria-label', `${t('hud.suspicion')} ${Math.round(d.suspicion)}`) }
    this.vignette.style.setProperty('--k', String(d.phase === 'hands' ? 1 : Math.max(0, d.suspicion - 50) / 70))
    if (this.saying > 0 && d.phase !== 'talk' && !this.coached && (this.saying -= dt) <= 0) this.bubble.classList.remove('on')
    const chin = this.chin(); this.bubble.classList.toggle('side', frame.wide); this.bubble.style.top = (frame.wide ? chin.y - chin.w * 0.3 : chin.y + 10) + 'px'; this.bubble.style.left = (frame.wide ? chin.x + chin.w * 0.62 : chin.x) + 'px'
    // sums, on the table beside the dice they belong to
    const rolling = d.phase === 'roll', mineOn = d.me.thrown && !rolling && d.phase !== 'hands' && !d.pointing, a = onPage(0, 0.1, -0.55), b = d.phase === 'hands' ? onPage(0, 0.1, -1.3) : onPage(3.05, 1.15, -2.4) // while they search, off the rings and onto the free leather
    this.tag(d, c.values, mineOn && m); show(this.score, mineOn); if (mineOn) { const s = c.rats >= 3 || d.spoilt ? `<b>0</b> <small>${d.spoilt ? t('hud.spoilt') : t('hud.rat3')}</small>` : `<span>${c.sum} × ${c.match}</span> <b>${c.total}</b>${c.rats ? `<small>${RAT.repeat(c.rats)}</small>` : ''}`; if (this.score.innerHTML !== s) this.score.innerHTML = s; this.score.style.left = a.x + 'px'; this.score.style.top = a.y + 'px'; this.score.classList.toggle('win', d.phase === 'score' && !d.spoilt && c.total > d.told); this.score.classList.toggle('dead', c.rats >= 3 || d.spoilt) }
    const hisOn = d.him.thrown && d.phase !== 'hisroll'; show(this.hisScore, hisOn); if (hisOn) { const n = d.him.done && d.told >= 0 ? d.told : h.total, s = h.rats >= 3 ? `<b>0</b> <small>${RAT.repeat(3)}</small>` : `<span>${h.sum} × ${h.match}</span> <b>${n}</b>`; if (this.hisScore.innerHTML !== s) this.hisScore.innerHTML = s; this.hisScore.style.left = Math.min(b.x, frame.w - this.hisScore.offsetWidth / 2 - 6) + 'px'; this.hisScore.style.top = b.y + 'px' }
    const text = this.lesson(d), aim = text === t('teach.tip'); this.aim ??= el('i', 'aim', '', this.root); show(this.aim, aim)
    if (aim) { if (this.aimAt < 0 || watched(d, this.aimAt)) this.aimAt = this.hidden(d); const s = spot(this.aimAt), q = onPage(s.x, s.y + 0.62, s.z); this.aim.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)` } else this.aimAt = -1
    if (text === t('teach.copy') && (this.copied += dt) > 5) this.learn('copy')
    show(this.teach, !!text); if (text) { put(this.teach, text); const q = onPage(0, 0, 4.1); this.teach.style.top = Math.min(q.y, frame.h - 34) + 'px' }
    // buttons
    const set = (x: HTMLButtonElement, on: boolean, label: string) => { if (x.disabled === on) x.disabled = !on; put(x, label) }
    set(this.big, can(d, 'throw') || can(d, 'egg'), can(d, 'egg') ? t('btn.stop') : d.me.thrown ? t('btn.throwAgain') : t('btn.throw')); set(this.stop, can(d, 'stop'), t('btn.stop'))
    this.big.classList.toggle('call', m && !d.me.thrown); put(this.left, m || rolling ? '●'.repeat(d.me.left) + '○'.repeat(3 - d.me.left) : ''); this.left.setAttribute('aria-label', t('hud.throwsLeft', { n: d.me.left }))
    show(this.sleeve, has('sleeve', d.table)); show(this.distract, has('distract', d.table)); show(this.accuse, has('accuse', d.table)); show(this.double, has('double', d.table))
    set(this.sleeve, can(d, 'sleeve') || !!d.pull, t('btn.sleeve')); set(this.distract, can(d, 'distract'), `${t('btn.distract')} ${d.distractions}`); set(this.accuse, can(d, 'accuse'), t('btn.accuse')); set(this.double, can(d, 'double'), t('btn.double'))
    this.sleeve.style.setProperty('--p', String(d.pull?.p ?? 0)); this.root.classList.toggle('safe', m && d.me.thrown && d.tricks > 0 && !d.eyes.on && !d.eyes.warned)
    this.root.classList.toggle('pointing', d.pointing); this.root.classList.toggle('pushing', !!d.push); this.root.classList.toggle('asking', !!this.panelFor); this.pointers(d); this.ask(d)
  }
  private marks: HTMLElement[] = []
  /** Hands on the table: which of yours are crooked, and which one you would swallow. */
  private mark(d: Duel) {
    const on = d.phase === 'hands', worst = on && can(d, 'swallow') ? smelliest(d) : -1
    for (let i = 0; i < 5; i++) { const x = d.me.dice[i], yes = on && !!x && x.id < LENT && crooked(x); let m = this.marks[i]; if (!m) { if (!yes) continue; m = this.marks[i] = el('i', 'tell', '', this.root); el('b', '', '', m) } show(m, yes); if (yes) { const p = onPage(spot(i).x, 0.9, spot(i).z + (d.me.kept[i] ? 0.5 : 0)); m.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; m.classList.toggle('eat', i === worst) } }
  }
  private tags: HTMLElement[] = []
  /** A die that counts as something else than it shows (a mirror, a twin) says as what. */
  private tag(d: Duel, values: number[], on: boolean) {
    for (let i = 0; i < 5; i++) { const x = d.me.dice[i], yes = on && !!x && (x.part === 'twin' || x.part === 'mirror') && values[i] !== x.pips[d.me.lies[i].top]; let m = this.tags[i]; if (!m) { if (!yes) continue; m = this.tags[i] = el('b', 'worth', '', this.root) } show(m, yes); if (yes) { put(m, '= ' + values[i]); const p = onPage(spot(i).x, 0, 2.8 + (d.me.kept[i] ? 0.5 : 0)); m.style.transform = `translate(${p.x.toFixed(1)}px,${(p.y - (frame.wide ? 27 : 0)).toFixed(1)}px)` } }
  }
  private pointers(d: Duel) { // touch what is wrong
    const key = d.pointing ? `${frame.w} ${frame.h}` : ''; if (this.point.dataset.key === key) return; this.point.dataset.key = key; this.point.replaceChildren(); if (!d.pointing) return
    el('p', '', t('teach.point'), this.point); const go = (at: Target | null) => this.send({ do: 'point', at }), place = (b: HTMLElement, x: number, y: number) => { b.style.left = x + 'px'; b.style.top = y + 'px' }
    // On a small page his dice are narrower than a finger: each gets a drawn face of its own, a finger apart.
    const pitch = onPage(0.95, 0, -2.4).x - onPage(0, 0, -2.4).x, fan = pitch < 44
    d.him.dice.forEach((x, i) => { if (!x) return; const s = spot(i, true), p = onPage(s.x, s.y, s.z), b = button('mark die' + (fan ? ' fan' : ''), '', () => go({ die: i }), this.point); if (fan) b.innerHTML = pips(x.pips[d.him.lies[i].top]); place(b, fan ? onPage(0, 0, -2.4).x - (frame.wide ? 30 : 0) + (i - 2) * 47 : p.x, p.y); b.setAttribute('aria-label', `${t('hud.die')} ${i + 1}`) })
    const q = onPage(3.05, 1.15, -2.4), half = 58; place(button('mark sum', t('hud.theirSum'), () => go('sum'), this.point), Math.min(q.x + 20, frame.w - half - 8), q.y - 40); const k = onPage(-0.9, 1.7, -4.4); place(button('mark hands', t('hud.theirHands'), () => go('hands'), this.point), k.x, k.y - (frame.h < 500 ? 12 : 0))
    button('tab cancel', t('title.back'), () => go(null), this.point, 'back')
  }
  private ask(d: Duel) { // the few moments that wait for an answer
    const key = d.phase === 'talk' ? 'talk' + d.talks : d.phase === 'ask' ? 'ask' : d.phase === 'hands' ? 'hands' + d.swallowed.length + guilty(d) : ''
    if (d.phase === 'hands' || d.phase === 'talk') this.panel.style.setProperty('--t', String(Math.min(1, Math.max(0, d.wait / (d.phase === 'talk' ? tune.talkTime : d.handsFor)))))
    if (key === this.panelFor) return; this.panelFor = key; show(this.panel, !!key); this.panel.replaceChildren(); this.panel.className = 'panel ' + d.phase; if (!key) return
    if (d.phase === 'talk') { const s = small(RIVALS[d.table].id, d.talks); this.say(s.ask); el('p', '', t('teach.talk'), this.panel); s.replies.forEach((x, i) => button('choice', x, () => this.send({ do: 'talk', reply: i as 0 | 1 }), this.panel)) }
    if (d.phase === 'ask') { el('p', '', t('hud.doubleAsk', { n: d.told }), this.panel); button('choice', t('btn.play'), () => this.send({ do: 'answer', yes: true }), this.panel); button('choice', t('btn.fold'), () => this.send({ do: 'answer', yes: false }), this.panel) }
    if (d.phase === 'hands') { el('h2', '', t('btn.hands'), this.panel); el('p', '', guilty(d) ? t(!can(d, 'swallow') ? 'hud.fullMouth' : d.eating ? 'hud.stillCrooked' : 'teach.swallow') : t('hud.clean'), this.panel); if (can(d, 'swallow')) button('choice trick', t('btn.swallow'), () => this.send({ do: 'swallow' }), this.panel); button('choice', t('btn.show'), () => this.send({ do: 'show' }), this.panel) }
    el('i', 'time', '', this.panel)
  }
}
