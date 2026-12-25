// The road: title, four nights, the morning. It decides what comes next; the table plays each case.
import type { Case, HeadId, KidId, Mood, Thing, Verdict } from './types.ts'
import { FILES, NIGHTS } from './cases/index.ts'
import * as cast from './cases/cast.ts'
import { newGame, next, open as eyesOpen, settle, startNight, variantOf, washAndRepeat, type Game, type Judged } from './sim.ts'
import type { Table } from './table.ts'
import { AFTER_BUCKET, BACK_AGAIN, BUCKET, INTRO, NIGHT_DATE, NIGHT_NAME, ORDERS, W } from './story.ts'
import { S } from './strings.ts'
import { LANGS, saveSettings, settings, tr, type Lang } from './settings.ts'
import { button, close, closeAll, h, open, sprite, topScreen } from './ui/screens.ts'
import { CASE as GUIDED } from './ui/guide.ts'
import { reveal, shut } from './ui/blink.ts'
import { bucket } from './ui/bucket.ts'
import { fumera } from './ui/fumera.ts'
import { load, save } from './save.ts'
import { emit } from './events.ts'
import { card } from './art/sprites.ts'
import { setMusic } from './audio.ts'

const $ = <E extends HTMLElement>(q: string) => document.querySelector<E>(q)!
const plan = (n: number) => NIGHTS[n - 1]
const NAME: Record<Lang, string> = { ca: 'Català', es: 'Castellano', en: 'English' }

/** Who opens it in the morning. Coal sent to Martí is opened by Martina. */
const who = (d: Case, v: Verdict): HeadId[] => d.who.map((w) => (w === 'marti' && v === 'coal' ? 'martina' : w)).filter((w) => w === 'marti' || w in cast)
export class Road {
  game: Game | null = null; phase: 'title' | 'intro' | 'case' | 'result' | 'bucket' | 'night' | 'morning' | 'end' = 'title'
  private turn = 0; private table: Table
  constructor(table: Table) { this.table = table; table.onVerdict = (v, j) => void this.closed(v, j) }
  private get live() { const t = this.turn; return () => t === this.turn }
  keep() { if (this.game) save(this.game) }

  // ---- Title and menus
  title() {
    this.turn++; this.keep(); this.phase = 'title'; this.table.paused = false; this.table.leave(); closeAll(); setMusic('title')
    const was = load(), going = was && !was.finished && (was.seals[1] || Object.keys(was.closed).length || was.run.rung) ? was : null
    const el = h('div', 'title'), box = h('div', 'choices')
    const logo = h('h1', 'logo'); for (const w of ['SEVEN', 'EYES']) { const row = h('span', 'word'); [...w].forEach((c, i) => { const l = h('b', '', c); l.style.setProperty('--n', String(i)); row.append(l) }); logo.append(row) } logo.setAttribute('aria-label', 'SEVEN EYES')
    if (going) box.append(button(S.resume, () => this.resume(going), 'main'), button(W.newGame, () => this.sure(), ''))
    else box.append(button(S.play, () => this.fresh(), 'main'))
    if (was && Object.keys(was.seals).length) box.append(button(S.nights, () => this.nights(was)))
    box.append(button(S.settings, () => this.settings()), button(S.credits, () => this.paper('credits', tr(S.credits), tr(W.creditsText))))
    const langs = h('div', 'langs'); for (const l of LANGS) { const b = button(l.toUpperCase(), () => { settings.lang = l; saveSettings(); this.title() }, 'lang'); b.setAttribute('aria-pressed', String(settings.lang === l)); b.setAttribute('aria-label', NAME[l]); b.lang = l; langs.append(b) }
    el.append(h('div', 'sky'), h('div', 'flue'), fumera(), h('div', 'head', logo, h('p', 'tag', tr(W.tagline))), box, langs); open('title', el)
  }
  private paper(name: string, title: string, text: string) { open(name, h('div', 'veil', h('div', 'paper', h('h2', '', title), h('p', '', text), button(S.back, () => close(name)))), () => close(name)) }
  private sure() { open('sure', h('div', 'veil', h('div', 'paper', h('p', '', tr(W.sure)), button(S.back, () => close('sure')), button(W.newGame, () => this.fresh()))), () => close('sure')) }
  settings() {
    const el = h('div', 'paper settings', h('h2', '', tr(S.settings)))
    const slide = (label: readonly [string, string, string], key: 'music' | 'sfx' | 'pace', min: number, max: number) => { const i = h('input'); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = '0.05'; i.value = String(settings[key]); i.addEventListener('input', () => { settings[key] = Number(i.value); saveSettings() }); i.addEventListener('change', () => emit('hover')); el.append(h('label', 'row', h('span', '', tr(label)), i)) }
    const flip = (label: readonly [string, string, string], key: 'reduced' | 'wait' | 'muted') => { const b = button('', () => { settings[key] = !settings[key]; saveSettings(); show(); this.look(); if (key === 'wait' && !settings.wait) this.table.hurry() }, 'switch'), show = () => { b.setAttribute('aria-checked', String(settings[key])) }; b.setAttribute('role', 'switch'); b.setAttribute('aria-label', tr(label)); show(); el.append(h('div', 'row', h('span', '', tr(label)), b)) }
    slide(S.music, 'music', 0, 1); slide(S.sfx, 'sfx', 0, 1); flip(S.mute, 'muted'); slide(S.pace, 'pace', 0.5, 2.5); flip(S.wait, 'wait'); flip(S.reduced, 'reduced')
    const l = h('div', 'langs in'); for (const x of LANGS) { const b = button(NAME[x], () => { settings.lang = x; saveSettings(); const title = this.phase === 'title'; close('settings'); if (title) this.title(); else { close('pause'); this.table.refresh(); this.table.relabel(); this.pause() } this.settings() }, 'lang'); b.setAttribute('aria-pressed', String(settings.lang === x)); b.lang = x; l.append(b) }
    el.append(l, button(S.back, () => close('settings'))); open('settings', h('div', 'veil', el), () => close('settings'))
  }
  look() { document.documentElement.classList.toggle('still', settings.reduced); document.documentElement.lang = settings.lang }
  pause() {
    if (this.phase === 'title' || topScreen() === 'pause' || topScreen() === 'settings') return
    this.keep(); this.table.paused = true; const back = () => { this.table.paused = false; close('pause') }
    const el = h('div', 'paper', h('h2', '', tr(S.pause)), h('p', 'small', tr(W.keys)), button(S.toGame, back, 'main'), button(S.settings, () => this.settings()), button(S.orders, () => this.orders()), button(S.again, () => { const g = this.game!; startNight(g, plan(g.night)); this.table.paused = false; closeAll(); void this.night() }), button(S.quit, () => this.title()))
    if (!this.game || this.phase === 'morning' || this.phase === 'end') el.querySelectorAll('button')[3]?.remove()
    open('pause', h('div', 'veil', el), back)
  }
  private nights(g: Game) {
    const el = h('div', 'paper nights', h('h2', '', tr(S.nights)))
    for (const p of NIGHTS) { const seal = g.seals[p.n], b = button('', () => { this.game = g; startNight(g, p); closeAll(); void this.night() }, 'nightbtn'); b.append(sprite('seal', seal ?? 'none'), h('span', '', h('b', '', tr(NIGHT_NAME[p.n])), h('small', '', tr(NIGHT_DATE[p.n])))); b.disabled = !seal && !(p.n > 1 && g.seals[p.n - 1]); el.append(b) }
    if (g.finished) el.append(button(W.morning, () => { this.game = g; closeAll(); void this.morning() }))
    el.append(button(S.back, () => close('nights'))); open('nights', h('div', 'veil', el), () => close('nights'))
  }
  /** The orders in force tonight, as pictures with a line under each. */
  orders(done?: () => void) {
    const n = this.game?.night ?? 1, el = h('div', 'paper orders', h('h2', '', tr(S.orders))), shut = () => { close('orders'); done?.() }
    for (const o of ORDERS.filter((x) => x.night <= n)) { const row = h('div', o.note ? 'order note' : 'order'); if (o.night === n && n > 1) row.classList.add('new'); const pics = h('div', 'pics'); o.picture.forEach((p, i) => { if (i % 2) pics.append(h('i', '', '→')); pics.append(sprite(p)) }); if (o.picture.length) row.append(pics); row.append(h('p', '', tr(o.text))); el.append(row) }
    el.append(button(W.understood, shut, 'main')); emit('orders'); open('orders', h('div', 'veil', el), shut)
  }

  // ---- The nights
  fresh() { settings.taught = settings.taught.replace('guide ', ''); saveSettings(); const was = load(); this.game = newGame(was ? 1 + Math.floor(Math.random() * 1e9) : 0, plan(1)); this.keep(); closeAll(); void this.night() }
  resume(g: Game) {
    this.game = g; closeAll()
    if (g.over === 'won') { const p = NIGHTS.find((x) => x.n === g.night + 1); if (!p) { void this.morning(); return } startNight(g, p) }
    if (g.over === 'lost') { washAndRepeat(g, plan(g.night)) }
    if (g.queue.length === plan(g.night).cases.length && !g.run.rung && !g.tries) void this.night(); else void this.seat()
  }
  /** Fumera blinks: it answers with the lids shut, and they open once the next one is in place. */
  private async blink() { this.table.hush(); await shut(this.table.speed); setTimeout(() => void this.table.placed.catch(() => {}).then(() => setTimeout(reveal, 160 / this.table.speed))) }
  async night() {
    this.turn++; const live = this.live, g = this.game!; this.phase = 'intro'; this.keep(); this.table.beam.set(g.eyes); emit('night', g.night); setMusic('case'); await this.blink(); if (!live()) return
    const sign = h('div', 'sign', h('b', '', tr(NIGHT_NAME[g.night])), h('span', '', tr(NIGHT_DATE[g.night]))); $('#game').append(sign); setTimeout(() => sign.remove(), 2900)
    await this.table.talk(['page'], INTRO[g.night]); if (!live()) return
    this.orders(() => { if (live()) void this.seat() })
  }
  /** The next one in the queue comes to the fire. */
  async seat() {
    this.turn++; const live = this.live, g = this.game!; this.phase = 'case'; this.keep(); setMusic(g.queue[0] === 'reis' ? 'kings' : 'case'); await this.blink(); if (!live()) return
    const f = FILES[g.queue[0]], v = variantOf(g, f), def = f.make(v), again = g.back?.includes(def.id) && !g.run.rung
    this.table.guide.begin(def.id === GUIDED && !settings.taught.includes('guide '))
    await this.table.enter(g, def, v, again ? [{ who: def.who[0], mood: 'sulk', text: BACK_AGAIN, wait: 0.5 }] : [])
  }
  private async closed(v: Verdict, j: Judged) {
    this.turn++; const live = this.live, g = this.game!, id = g.queue[0], def = this.table.def!; this.phase = 'result'
    if (def.free) { await this.glasses(v); if (!live()) return }
    next(g); if (g.over === 'lost') { this.keep(); await this.bucket(); return }
    this.keep(); if (def.free) { void this.nightDone(); return }
    const c = g.closed[id], el = h('div', 'paper result', h('h2', '', tr(def.title)), sprite(v === 'coal' ? 'carbo' : 'regal', '', 'stamp'), h('p', 'verdict', tr(!j.right ? S.wrongOne : j.blind ? S.bySmell : S.caseClosed)))
    const dots = h('div', 'dots'); for (let i = 0; i < c.of; i++) dots.append(h('i', i < c.rungs ? 'on' : '')); el.append(h('div', 'row', h('span', '', tr(S.excuses)), dots))
    el.append(h('p', 'small', `${eyesOpen(g)} / 7 ${tr(S.eyes)}`), button(g.queue.length ? S.nextCase : W.nightDone, () => { close('result'); if (g.queue.length) void this.seat(); else void this.nightDone() }, 'main')); open('result', h('div', 'veil low', el))
  }
  private async bucket() {
    const live = this.live, g = this.game!; this.phase = 'bucket'; setMusic('none'); await this.table.talk(['page'], BUCKET, true); if (!live()) return
    this.table.beam.set(g.eyes); await shut(this.table.speed); if (!live()) { reveal(); return }
    const film = bucket((el) => open('splash', el), this.table.speed); setTimeout(reveal, 140 / this.table.speed); await film; if (!live()) return
    await shut(this.table.speed); close('splash'); setTimeout(reveal, 260 / this.table.speed); if (!live()) return
    washAndRepeat(g, plan(g.night)); this.table.beam.set(g.eyes, [], null); this.keep()
    if (!g.queue.length) { settle(g); this.keep(); void this.nightDone(); return }
    await this.table.talk(['page'], AFTER_BUCKET); if (live()) void this.seat()
  }
  /** Fumera alone with a letter he cannot read, near or far. Nobody ever says so. */
  private letter(): Case {
    const none = ['', '', ''] as const, near = 3.1
    const th = (o: Partial<Thing> & Pick<Thing, 'id' | 'look' | 'x'>): Thing => ({ name: none, kind: 'prop', room: 'r', tap: false, ...o })
    return { id: 'carta', title: none, who: [], seconds: 9, rooms: [{ id: 'r', set: 'hearth', name: none, light: 'evening' }], things: [
      th({ id: 'carta', look: 'carta', x: 8, z: 4.6, y: [[0, 1.6], [2, 1.6], [3, 0.6], [5, 0.6], [5.8, 3], [7.6, 3], [9, 1.6]], size: [[0, 1], [2, 1], [near, 2.1], [5, 2.1], [5.8, 0.42], [7.6, 0.42], [9, 1]], rot: [[0, -2], [3, 3], [5.8, -4], [9, -2]], state: [[0, 'far'], [2.6, 'near'], [5.5, 'far']], glow: 0.25 }) ],
      opening: [], rungs: [], right: 'present', coal: [], present: [], reprimand: [], ending: { present: none, coal: none } }
  }
  private async nightDone() {
    this.turn++; const live = this.live, g = this.game!; this.phase = 'night'; setMusic('thinking'); await this.blink(); if (!live()) return; await this.table.film(this.letter(), { loop: true }); if (!live()) return
    const s = g.seals[g.night]!, last = g.night === 4, el = h('div', 'paper sealed', h('h2', '', `${tr(W.nightDone)}: ${tr(NIGHT_NAME[g.night])}`), sprite('seal', s, 'stamp'), h('p', '', tr(s === 'wax' ? (g.crumbs ? W.wax : W.waxPlain) : W[s])))
    emit('seal', s); el.append(button(last ? W.toMorning : W.toNext, () => { close('sealed'); const p = NIGHTS.find((x) => x.n === g.night + 1); if (last || !p) { void this.morning(); return } startNight(g, p); void this.night() }, 'main')); open('sealed', h('div', 'veil half', el))
  }

  // ---- The end
  /** The parcel: everything near is a blur, until it is not. */
  private async glasses(v: Verdict) {
    const el = h('div', 'glasses'), pic = h('div', 'pic'), k = await card('dibuix'), c = document.createElement('canvas'); c.width = k.width; c.height = k.height; c.getContext('2d')!.drawImage(k, 0, 0); pic.append(c)
    el.append(pic, sprite('ulleres', '', 'lens'), h('p', '', '')); void v; emit('ending'); setMusic('kings'); open('glasses', el); await this.table.hold(1800); el.classList.add('on'); await this.table.hold(3200)
    // Nobody is hurried away from it.
    await new Promise<void>((ok) => { const b = button(W.goOn, () => ok(), 'main'); el.append(b); el.classList.add('rest') }); close('glasses')
  }
  async morning() {
    this.turn++; const live = this.live, g = this.game!; this.phase = 'morning'; setMusic('morning'); emit('ending'); await this.blink(); if (!live()) return
    const sign = h('div', 'sign', h('b', '', tr(W.morning)), h('span', '', tr(W.skip))); $('#game').append(sign); setTimeout(() => sign.remove(), 2900); await this.table.hold(1500); if (!live()) return
    for (const id of NIGHTS.flatMap((n) => n.cases)) {
      const c = g.closed[id]; if (!c || id === 'reis') continue
      const d = FILES[id].make(c.variant); await this.blink(); if (!live()) return; await this.table.film(this.house(d, c.verdict), { faces: who(d, c.verdict).slice(0, 2), mood: c.verdict === 'present' ? 'smile' : c.right ? 'smug' : 'sweet', text: tr(d.ending[c.verdict]) }); if (!live()) return
    }
    const r = g.closed.reis?.verdict ?? 'present'; await this.blink(); if (!live()) return; await this.table.film(this.own(), { text: tr(FILES.reis.make(0).ending[r]) }); if (!live()) return
    g.finished = true; this.keep(); this.end()
  }
  private house(d: Case, v: Verdict): Case {
    const none = ['', '', ''] as const, room = d.rooms.find((r) => r.id === 'balcony') ?? d.rooms.find((r) => ['living', 'bedroom', 'kitchen'].includes(r.set)) ?? d.rooms[0], kids = who(d, v), hold = v === 'coal' ? 'carbo' : 'regal'
    return { ...d, seconds: 5, rooms: [{ id: 'r', set: room.set, name: none, wall: room.wall, light: 'day' }], things: kids.slice(0, 2).map((id, i): Thing => ({ id, look: id === 'marti' ? 'martina' : id, kind: 'puppet', name: none, room: 'r', tap: false, clothes: (cast as unknown as Record<string, Thing['clothes']>)[id === 'marti' ? 'martina' : id], marks: id === 'marti' ? 'falsemo' : null, x: [[0, 0.4 - i * 2], [1.6, 7 + i * 3 - (kids.length - 1) * 1.5]], z: 3, flip: false, pose: [[0, 'stand'], [1.6, 'crouch'], [2.4, 'hold']], hand: [[0, null], [2.4, i ? null : hold]], mood: [[0, 'calm'], [2.4, v === 'coal' ? 'think' : 'smile'], [3.6, v === 'coal' ? 'eat' : 'proud']] })).concat([{ id: 'box', look: hold, kind: 'prop', name: none, room: [[0, 'r'], [2.4, null]], tap: false, x: 8.6, z: 3.2 } as Thing]) }
  }
  private own(): Case { const none = ['', '', ''] as const, l = this.letter(); return { ...l, seconds: 7, rooms: [{ id: 'r', set: 'hearth', name: none, light: 'day' }], things: [{ id: 'dib', look: 'dibuix', kind: 'prop', name: none, room: 'r', x: 5.2, y: 3.6, z: 1, rot: -3, tap: false }, { id: 'ull', look: 'ulleres', kind: 'prop', name: none, room: 'r', x: 11, y: 4, z: 1.4, rot: [[0, -4], [1.5, 4], [3, -3], [4.5, 2], [7, 0]], tap: false }] } }
  private end() {
    this.turn++; this.phase = 'end'; const glad = fumera('soft'); glad.append(sprite('ulleres-posades', '', 'worn')); const el = h('div', 'title fin'); el.append(h('div', 'sky day'), h('div', 'flue'), glad, h('div', 'head', h('h1', 'logo small', tr(W.end)), h('p', 'tag', tr(W.thanks))), h('div', 'choices', button(S.nights, () => this.nights(this.game!)), button(S.quit, () => this.title(), 'main'))); open('end', el)
  }
  // ---- For tools
  /** Straight into a case with everybody's words said: its room, its second, how many excuses have already fallen. */
  async at(id: string, { variant = 0 as 0 | 1, room = '', t = 0, rung = 0, play = true } = {}) {
    void this.jump(id, variant); const g = this.game!, tb = this.table; while (tb.def?.id !== id || !tb.stage.def || tb.stage.def.id !== id) await new Promise((ok) => setTimeout(ok, 30))
    g.run.rung = rung; tb.lookNow(room, t, play); await new Promise((ok) => setTimeout(ok, 250))
  }
  /** The fixed moments the look is judged on. */
  async view(id: string) {
    const tb = this.table, rest = async (ms = 1400) => { await new Promise((ok) => setTimeout(ok, ms)); tb.hearth.settle() }
    if (id === 'title') { this.title(); return rest(1600) }
    const [name, room, t, rung, what] = ({ caught: ['canelons', 'kitchen', 9.1, 1, 'martina'], collapse: ['canelons', 'kitchen', 9.1, 1, 'martina'], bethlehem: ['gat', 'living', 11.9, 0, 'cat'], twins: ['bruna', 'living', 13.5, 0, null], kings: ['reis', '', 2.6, 0, null] } as Record<string, [string, string, number, number, string | null]>)[id]
    await this.at(name, { room, t, rung, play: false }); if (what && id !== 'bethlehem') tb.choose(what)
    if (id === 'collapse') { void tb.show(); return rest(1500) } await rest()
  }
  jump(id: string, v: 0 | 1 = 0) { this.table.guide.begin(false); const n = NIGHTS.find((x) => x.cases.includes(id))!; this.game = newGame(0, n); const g = this.game; g.queue = n.cases.slice(n.cases.indexOf(id)); closeAll(); this.turn++; this.phase = 'case'; const f = FILES[id]; return this.table.enter(g, f.make(v), v) }
}
export type { HeadId, KidId, Mood }
