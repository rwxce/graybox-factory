// One case at the hearth: who talks, what the eye shows, the finger, the levers. It knows nothing about nights or menus.
import type { Case, HeadId, Line, Mood, Verdict } from './types.ts'
import { hush } from './audio.ts'
import { heat, judge, point, rungNow, takeBribe, open, type Game, type Judged } from './sim.ts'
import { Stage } from './scene/stage.ts'
import { Zoom } from './scene/zoom.ts'
import { Hearth } from './scene/hearth.ts'
import { emit } from './events.ts'
import { saveSettings, settings, tr } from './settings.ts'
import { tune } from './tuning.ts'
import { S, SAYS } from './strings.ts'
import { paintClaim } from './ui/claim.ts'
import { Beam } from './ui/beam.ts'
import { button, close, h, open as screen, topScreen } from './ui/screens.ts'
import { Guide } from './ui/guide.ts'
import { HELD } from './art/names.ts'

const $ = <E extends HTMLElement>(q: string) => document.querySelector<E>(q)!
export type Mode = 'idle' | 'talk' | 'tell' | 'look' | 'verdict' | 'film'
const quote = (s: string) => settings.lang === 'en' ? `“${s}”` : `«${s}»`
export class Table {
  stage = new Stage($('#stage')); hearth = new Hearth($('#kid')); beam = new Beam($('#beam'))
  game: Game | null = null; def: Case | null = null; variant: 0 | 1 = 0
  mode: Mode = 'idle'; t = 0; room = ''; playing = false; chosen: string | null = null; hovered: string | null = null
  paused = false; elapsed = 0; decisions: number[] = []
  /** The magnifying glass, and the place last pointed at, which is where its button goes. */
  glass = new Zoom(); private spot: { x: number; y: number } | null = null
  /** Every finger on the eye, by its number, which may be anything. One finger is a gesture; two are a pinch; after a pinch nothing counts until all are gone. */
  private hands = new Map<number, { x: number; y: number }>(); private dead = false
  private line: Line | null = null
  private skip: (() => void) | null = null; private dragging: null | { id: number; x: number; y: number; t: number; moved: boolean } = null; private alive = 0; private thumbAt = 0; private rest = 0
  /** The first child, step by step. */
  guide = new Guide(this); sliding = false
  onVerdict: (v: Verdict, j: Judged) => void = () => {}
  constructor() { this.wire() }

  // ---- A case arrives
  async enter(game: Game, def: Case, variant: 0 | 1, greeting: readonly Line[] = []) {
    const life = ++this.alive; this.game = game; this.def = def; this.variant = variant; this.mode = 'idle'; this.chosen = null; this.playing = false; this.offered = false; this.t = 0; this.room = def.rooms[0].id; this.glass.off(true); this.spot = null; this.lesson = null; this.told = -1; this.seen = new Set([this.room]); this.untell(false)
    this.bubble(null); this.claim(); this.lids(true); this.beam.set(game.eyes)
    await (this.placed = Promise.all([this.stage.load(def), this.hearth.seat(def.who)]))
    if (life !== this.alive) return
    this.views(); emit('arrive', def.who[0]); this.refresh()
    await this.sleep(500); if (life !== this.alive) return
    const from = game.run.rung
    if (!from) await this.say([...greeting, ...def.opening], life)
    if (life !== this.alive) return
    await this.onward(life)
  }
  /** Somebody at the fire who is not being judged: the page, or a family on the morning of the Kings. */
  async talk(who: readonly HeadId[], lines: readonly Line[], stay = false) {
    const life = ++this.alive; this.def = null; this.mode = 'idle'; this.chosen = null; this.playing = false; this.bubble(null); this.untell(false); this.claim(); this.lids(true); $('#views').replaceChildren(); this.refresh()
    await (this.placed = this.hearth.seat(who)); if (life !== this.alive) return
    await this.sleep(450); await this.say(lines, life); if (life !== this.alive) return
    this.mode = 'idle'; if (!stay) { this.hearth.leave(); await this.sleep(450) }
  }
  /** Plays a scene by itself, once or for ever. Nobody judges anything. */
  async film(def: Case, { faces = [] as readonly HeadId[], mood = 'calm' as Mood, text = null as string | null, loop = false } = {}) {
    const life = ++this.alive; this.def = null; this.mode = 'idle'; this.bubble(null); this.untell(false); this.lids(true); $('#views').replaceChildren(); this.claim(); this.refresh()
    await (this.placed = Promise.all([this.stage.load(def), this.hearth.seat(faces)])); if (life !== this.alive) return
    this.glass.off(true); this.def = def; this.room = def.rooms[0].id; this.t = 0; this.mode = 'film'; this.looped = loop; for (const f of faces) this.hearth.mood(f, mood)
    this.lids(false); emit('eyeopen'); this.refresh(); if (faces.includes('marti')) this.hearth.who('marti')!.marks = 'falsemo'; if (text) this.bubble(text, 'tale')
    if (loop) return
    await this.sleep(Math.max(def.seconds * 1000, text ? (tune.readBase + text.length * tune.readMs) * settings.pace : 0) + (text && this.waits ? Infinity : 0), true); if (life !== this.alive) return
    this.bubble(null); this.lids(true); this.hearth.leave(); await this.sleep(350)
  }
  private looped = false
  /** Cuts the talk short and looks: for films, pictures and tests. */
  lookNow(room = '', t = 0, play = true) { this.alive++; this.bubble(null); this.untell(false); this.told = this.game!.run.rung; this.looked = new Set([room || this.def!.rooms[0].id]); this.look(); this.hearth.hush(); this.hearth.settle(); this.room = room || this.def!.rooms[0].id; this.t = t; this.playing = play; this.refresh(); this.draw(1) }
  /** What was going on ends here, with everybody still in place: the lids are closing over it. */
  hush() { this.alive++; this.mode = 'idle'; this.playing = false }
  leave() { this.alive++; this.untell(false); this.mode = 'idle'; this.playing = false; this.bubble(null); this.hearth.leave(); this.lids(true); this.refresh() }

  // ---- What has just been claimed, in the middle of the screen, until the player says "let's see".
  /** The excuse last read on the card; a new one is read before anybody looks. */
  private told = -1; private answered: (() => void) | null = null; private toldAt = 0
  private async onward(life: number) {
    const now = this.game!.run.rung
    if (this.told !== now && this.speed === 1 && !this.auto) { await this.tell(); if (life !== this.alive) return }
    if (this.told !== now) this.looked = new Set([this.room]); this.told = now; this.look()
  }
  private tell() {
    const def = this.def!, r = rungNow(this.game!, def); if (!r && def.free) return Promise.resolve()
    this.mode = 'tell'; this.playing = false; this.chosen = null; this.coach(null); this.words(); this.claim(); this.refresh(); $('#card').hidden = false; this.toldAt = performance.now(); emit('orders')
    return new Promise<void>((ok) => { this.answered = ok })
  }
  private words() {
    const def = this.def!, n = this.game!.run.rung, r = def.rungs[n] ?? null, before = n ? def.rungs[n - 1].answer : def.opening
    const by = r?.by ?? (before.filter((l) => def.who.includes(l.who as HeadId)).at(-1)?.who as HeadId | undefined) ?? def.who[0], card = $('#card'), put = (q: string, t: string) => { card.querySelector(q)!.textContent = t }
    put('.who', r ? tr(SAYS[by] ?? S.says) : ''); put('.said', r ? quote(tr(r.claim)) : tr(S.done)); put('.small', r ? tr(r.ask!.text) : tr(S.nowPick)); put('.btn', tr(r ? S.investigate : S.decide))
    const all = def.rungs.length; card.querySelector('.dots')!.replaceChildren(...(all > 1 ? def.rungs.map((_, i) => h('i', i < n ? 'on' : i === n ? 'now' : '')) : []))
    // A cross goes over the last thing of the picture, so whoever speaks stands first.
    const p = r?.picture ?? []; void paintClaim(card.querySelector('canvas')!, !r ? ['regal', 'carbo'] : p.includes(by) ? p : p[0] === 'no' ? ['no', by, ...p.slice(1)] : [by, ...p])
  }
  /** The card goes; the press only counts once it has been there long enough to be seen. */
  untell(press = true) { if (press && (this.paused || performance.now() - this.toldAt < 400)) return; $('#card').hidden = true; const f = this.answered; this.answered = null; if (press && f) emit('press'); f?.() }
  private async reread() { if (this.guide.now || this.mode !== 'look' || this.paused || !this.claimed) return; const life = this.alive; await this.tell(); if (life === this.alive) this.look() }
  private look() {
    this.mode = 'look'; this.still = 0; this.since = performance.now(); this.lids(false); emit('eyeopen'); this.playing = true; this.claim(); this.refresh(); this.teach()
    for (const g of this.hearth.guests) if (!rungNow(this.game!, this.def!) && !this.def!.free) this.hearth.mood(g.id, this.def!.rungs.at(-1)?.backs ? 'proud' : 'sulk')
  }
  // ---- Talking. A line stays until somebody presses, because a child may be spelling it out; in the settings it can run by itself.
  auto = false; private born = 0
  /** Whoever was called last is in place, painted and ready to be seen. */
  placed: Promise<unknown> = Promise.resolve()
  /** Tests that hurry the clock, and films, have nobody to press. */
  private get waits() { return settings.wait && this.speed === 1 && !this.auto }
  async say(lines: readonly Line[], life = this.alive) {
    this.mode = this.mode === 'verdict' ? 'verdict' : 'talk'; this.refresh()
    for (const l of lines) {
      if (life !== this.alive) return
      if (l.peek !== undefined) await this.hearth.peekIn(l.peek)
      if (l.who !== 'off' && !this.hearth.who(l.who)) await this.hearth.peekIn(l.who)
      if (l.wait) { this.hearth.hush(); this.bubble(null); if (l.mood) this.hearth.mood(l.who, l.mood); await this.sleep(l.wait * 1000) }
      if (life !== this.alive) return
      const text = tr(l.text); this.hearth.speak(l.who, l.mood, l.marks, l.up); this.bubble(text, l.who); this.line = l; this.born = performance.now(); emit('talk', { who: l.who, text, mood: l.mood })
      const voice = text.length * tune.typeMs; void this.sleep(voice).then(() => { if (this.line === l && life === this.alive) this.hearth.hush() })
      await this.sleep(this.waits ? Infinity : voice * 0.5 + (tune.readBase + text.length * tune.readMs) * settings.pace, true); if (life === this.alive) this.hearth.hush()
    }
    if (life === this.alive) { this.bubble(null); await this.hearth.peekIn(null) }
  }
  private sleep(ms: number, skippable = false) {
    return new Promise<void>((ok) => {
      let left = ms, was = performance.now(); const life = this.alive
      const id = setInterval(() => { // By the clock, not by the tick: a slow screen must not make anybody wait longer.
        const now = performance.now(), step = Math.min(250, now - was); was = now; if (!this.paused) left -= step * this.speed; if (left <= 0 || life !== this.alive) end() }, 40)
      const end = () => { clearInterval(id); if (this.skip === end) this.skip = null; ok() }
      if (skippable) this.skip = end
    })
  }
  hold(ms: number) { return this.sleep(ms) }
  /** After a change of language: everything on screen says it again. */
  relabel() { this.claim(); if (this.mode === 'tell') this.words(); $('#bubble small').textContent = this.next(); const w = $('#views p'); if (w) w.textContent = tr(S.where); if (this.line && !$('#bubble').hidden) $('#bubble span').textContent = tr(this.line.text); document.querySelectorAll<HTMLElement>('#views button').forEach((b, i) => { const r = this.def?.rooms[i]; if (r) b.querySelector('span')!.textContent = tr(r.name) }) }
  /** Tests hurry the clock; players do not. */
  speed = 1
  hurry() { if (this.speed === 1 && performance.now() - this.born < 250) return; if (this.skip) { this.hearth.hush(); hush(); this.skip() } }

  // ---- The finger
  choose(id: string | null) {
    if (this.mode !== 'look') return
    // A miss never moves the scene.
    if (id === this.chosen || (id && !this.guide.allows('point', id))) return
    this.chosen = id; if (id) { this.playing = false; this.still = 0; this.taught('point') } emit(id ? 'point' : 'letgo'); if (id) this.decide(); this.refresh()
  }
  /** Nothing to show yet: the scene says so by itself. */
  private nudge() { emit('letgo'); for (const q of ['#eye', '#show']) { const e = $(q); e.classList.remove('nudge'); void e.offsetWidth; e.classList.add('nudge') } }
  /** A touch on plain wall leaves a small ring, so nobody wonders whether it was felt. */
  private ring(x: number, y: number) { const e = document.createElement('i'); e.className = 'ring'; e.style.left = `${x * 100}%`; e.style.top = `${y * 100}%`; $('#eye').append(e); e.addEventListener('animationend', () => e.remove()); setTimeout(() => e.remove(), 700); emit('letgo') }
  private decide() { this.decisions.push(this.elapsed) }
  async show() {
    if (this.mode === 'look' && !this.guide.allows('show')) return
    if (this.mode === 'look' && !this.chosen) return this.nudge()
    const g = this.game, def = this.def; if (this.mode !== 'look' || !this.chosen || !g || !def) return
    this.decide(); const life = this.alive, r = point(g, def, this.chosen, this.room, this.t), first = def.who[0]
    if (r.kind === 'again' || r.kind === 'early' || r.kind === 'when') { emit('again'); await this.say((r.kind === 'again' && def.again && g.run.rung === def.rungs.length - 1 ? def.again : [{ who: first, mood: 'smug', text: r.kind === 'when' ? S.when : r.kind === 'early' ? S.early : S.again2 }]), life) }
    else if (r.kind === 'nothing') { emit('nothing'); this.beam.set(g.eyes, r.shut); for (const _ of r.shut) emit('shut'); await this.say(r.answer.length ? r.answer : [{ who: first, mood: 'smug', text: ['I què?', '¿Y qué?', 'So what?'] }], life) }
    else { (g.run.marks ??= []).push({ t: this.t, room: this.room }); emit(r.kind); $('#game').classList.add('caught'); await this.say(r.answer, life); $('#game').classList.remove('caught') }
    if (life !== this.alive) return
    // An answer ends with the whole room again: under the glass the next replay could be bare wall.
    this.chosen = null; this.unzoom()
    // Caught once, whoever has nougat remembers it.
    if (def.bribe && !this.offered && g.over !== 'lost' && r.kind !== 'again' && r.kind !== 'early' && r.kind !== 'when') { this.offered = true; await this.say(def.bribe.offer, life); if (life !== this.alive) return }
    if (g.over === 'lost') { this.mode = 'idle'; this.refresh(); this.onVerdict('coal', { blind: false, right: false, shut: [], washed: null, full: false }); return }
    await this.onward(life)
  }
  /** The lever has been held. Without a single proof it asks first, because small hands do it by accident. */
  private pull(v: Verdict) {
    if (this.mode !== 'look' || topScreen() || !this.def || !this.guide.allows(v)) return
    if (this.guide.now) this.guide.done()
    if (this.game!.run.rung || this.def.free || this.speed !== 1 || this.auto) { void this.verdict(v); return }
    const go = () => { this.paused = false; close('unproven') }; this.paused = true
    screen('unproven', h('div', 'veil', h('div', 'paper unproven', h('h2', '', tr(S.noProofYet)), h('p', '', tr(S.noProofCost)), button(S.keepLooking, go, 'main'), button(S.anyway, () => { go(); void this.verdict(v) }))), go)
  }
  async verdict(v: Verdict) {
    const g = this.game, def = this.def; if (this.mode !== 'look' || !g || !def) return
    this.decide(); const life = this.alive; this.mode = 'verdict'; this.chosen = null; this.playing = false; this.lids(true); this.claim(); this.refresh()
    emit('lever', v); await this.sleep(350); emit(v); this.drop(v); if (v === 'present') for (const q of this.hearth.guests) this.hearth.mood(q.id, 'smile'); await this.sleep(700)
    const j = judge(g, def, v, this.variant)
    await this.say(j.blind && j.right && def.blind ? def.blind : v === 'coal' ? def.coal : def.present, life); if (life !== this.alive) return
    emit(j.right && !j.blind ? 'right' : 'wrong', def.who[0])
    if (!j.right) { emit('page'); this.beam.set(g.eyes, j.shut); for (const _ of j.shut) emit('shut'); await this.say(def.reprimand, life) }
    else if (j.blind) { emit('page'); this.beam.set(g.eyes, j.shut); for (const _ of j.shut) emit('shut'); await this.say([{ who: 'page', mood: 'calm', text: S.blind }], life) }
    if (j.washed !== null) { this.beam.set(g.eyes, [], j.washed); emit('wash'); await this.sleep(600) }
    if (life !== this.alive) return
    document.querySelectorAll('.twin').forEach((e) => e.remove()); $('#drop').className = 'drop'; this.hearth.leave(); emit('leave'); await this.sleep(700); if (life !== this.alive) return
    this.mode = 'idle'; this.onVerdict(v, j)
  }
  async nougat() {
    const g = this.game, def = this.def; if (this.mode !== 'look' || this.guide.now || !g || !def?.bribe || g.run.bribed) return
    this.decide(); const eye = takeBribe(g); emit('bribe'); if (eye !== null) { this.beam.set(g.eyes, [], eye); emit('wash') } this.refresh(); await this.say(def.bribe.taken); this.look()
  }
  private since = 0
  private offered = false
  /** One for whoever is judged. The last ones get one each. */
  private drop(v: Verdict) {
    const d = $('#drop'), box = d.parentElement!; box.querySelectorAll('.twin').forEach((e) => e.remove()); d.className = ''; d.style.left = ''; const n = this.def?.free ? this.hearth.guests.length : 1
    for (let i = 1; i < n; i++) { const c = d.cloneNode(true) as HTMLElement; c.removeAttribute('id'); c.className = 'drop twin'; const from = d.querySelectorAll('canvas'); c.querySelectorAll('canvas').forEach((k, j) => k.getContext('2d')!.drawImage(from[j], 0, 0)); c.style.left = `${((i + 0.5) / n) * 100}%`; c.style.animationDelay = `${i * 0.13}s`; box.append(c); void c.offsetWidth; c.classList.add(v) }
    if (n > 1) d.style.left = `${50 / n}%`; void d.offsetWidth; d.className = `drop ${v}`
  }

  // ---- Every frame
  update(dt: number) {
    if (this.paused) return
    this.elapsed += dt; this.hearth.update(dt)
    const def = this.def; if (!def || this.stage.def !== def) { this.hearth.draw(); return }
    this.glass.update(settings.reduced ? 1 : dt); if (this.lesson) this.learn(dt); this.hint(dt)
    if (this.mode === 'look' && this.playing && !this.dragging && !this.lesson && !this.guide.still) { if (this.rest > 0) this.rest -= dt; else { this.t += dt; if (this.t >= def.seconds) { this.t = 0; this.rest = 0.35 } } }
    if (this.mode === 'film') { this.t = Math.min(def.seconds - 0.01, this.t + dt); if (this.looped && this.t >= def.seconds - 0.02) this.t = 0 }
    if (this.mode === 'look') this.hearth.heat = heat(this.game!, def, this.room, this.t, this.chosen ?? this.hovered); else this.hearth.heat *= 0.94
    this.draw(dt); this.guide.update()
  }
  draw(dt: number) {
    const def = this.def, st = this.stage; if (!def || st.def !== def) return
    // The other eyes keep watching, small, one of them each turn.
    if (def.rooms.length > 1 && this.mode === 'look' && (dt >= 1 || ++this.thumbAt % 5 === 0)) {
      const others = [...document.querySelectorAll<HTMLCanvasElement>('#views canvas')]
      for (const c of dt >= 1 ? others : [others[(this.thumbAt / 5) % others.length]]) if (c) { st.pose(c.dataset.room!, this.t); const f = st.from.clone(), l = st.look.clone(); st.aim(null, 1, st.canvas.width, st.canvas.height); st.draw(); c.getContext('2d')!.drawImage(st.canvas, 0, 0, c.width, c.height); st.from.copy(f); st.look.copy(l) }
    }
    st.pose(this.room, this.t); st.aim(st.actor(this.chosen), dt >= 1 ? 1 : 1 - Math.exp(-dt * 6), st.canvas.width, st.canvas.height, this.glass); st.draw(); if (this.glass.k > 1.35 && this.glass.still) st.refine(this.room); this.hearth.draw(); this.finger()
    const k = this.t / def.seconds; $('#rail').style.setProperty('--t', String(k)); $('#bar').style.setProperty('--t', String(k)); $('#rail').setAttribute('aria-valuenow', this.t.toFixed(1)); this.clock(k)
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2.5), box = (e: HTMLElement) => ({ w: Math.max(1, e.clientWidth), h: Math.max(1, e.clientHeight) }), s = box(this.stage.canvas.parentElement!), k = box(this.hearth.canvas)
    if (this.stage.canvas.clientWidth) this.stage.size(s.w, s.h, dpr); this.hearth.canvas.width = k.w * dpr; this.hearth.canvas.height = k.h * dpr; const kid = this.hearth.canvas, own = kid.parentElement!.clientWidth; this.hearth.from = -kid.offsetLeft / k.w; this.hearth.to = this.hearth.from + own / k.w
  }

  // ---- The page
  private at(e: { clientX: number; clientY: number }) { const r = this.stage.canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, w: r.width, h: r.height } }
  private hand = { x: 0.8, y: 0.9, on: false }
  private finger() {
    const f = $('#finger'), box = this.chosen ? this.stage.boxes().find((b) => b.id === this.chosen) : null
    const p = box ? { x: box.x + box.w * 0.62, y: box.y + Math.min(box.h * 0.4, box.h) } : this.hand
    const inside = !box || (p.x > -0.02 && p.x < 1.02 && p.y > -0.02 && p.y < 1.02)
    f.classList.toggle('on', inside && (this.mode === 'look' ? !!box || this.hand.on : !!box)); f.classList.toggle('hot', !!box)
    f.style.left = `${Math.min(0.97, Math.max(0.03, p.x)) * 100}%`; f.style.top = `${Math.min(0.97, Math.max(0.03, p.y)) * 100}%`
    const g = this.stage.boxes().find((b) => b.id === (this.chosen ?? this.hovered)); if (g) this.hearth.look = { x: 0.75, y: (g.y - 0.4) * 1.2 }; else this.hearth.look = { x: 0, y: 0 }
  }
  go(room: string) { if (this.mode !== 'look' || room === this.room || !this.guide.allows('room', room)) return; this.decide(); this.chosen = null; this.playing = true; this.still = 0; this.seen.add(room); this.looked.add(room); this.taught('rooms'); this.coach(null); emit('room'); const eye = $('#eye'); eye.classList.add('blink'); setTimeout(() => { this.room = room; this.glass.off(true); this.spot = null; this.refresh() }, settings.reduced ? 0 : 90); setTimeout(() => eye.classList.remove('blink'), 200) }
  seek(t: number, stop = true) { if (this.mode !== 'look' || !this.guide.allows('time')) return; const s = this.def!.seconds; if (Math.abs(t - this.t) > 0.02) this.running(t < this.t); this.t = Math.min(s - 0.01, Math.max(0, t)); if (stop) this.playing = false; if (this.chosen) { this.chosen = null } this.refresh() }
  /** The picture runs back or forward under the hand, and says which. */
  private runs = 0
  private running(back: boolean) { const e = $('#eye'); e.dataset.run = back ? 'back' : 'on'; clearTimeout(this.runs); this.runs = window.setTimeout(() => { delete e.dataset.run }, 260) }
  /** The handle is a watch: the wall clock of the room if it has one, otherwise an hour that goes by with the scene. */
  private clock(k: number) { const c = this.def!.rooms.find((r) => r.id === this.room)?.clock, m = c ? c.from + (c.to - c.from) * k : 17 * 60 + k * 60, u = $('#rail u'); u.style.setProperty('--minute', `${m * 6}deg`); u.style.setProperty('--hour', `${m / 2}deg`) }
  // ---- The magnifying glass
  zoom(f: number, x = this.hand.on ? this.hand.x : 0.5, y = this.hand.on ? this.hand.y : 0.5) { if (this.mode !== 'look' || this.paused || this.guide.now) return; const was = this.glass.on; this.glass.by(f, x, y); this.zoomed(was) }
  unzoom() { const was = this.glass.on; this.glass.off(); this.zoomed(was); return was }
  lens() {
    if (this.mode !== 'look' || this.guide.now) return; if (this.unzoom()) return
    const b = this.chosen ? this.stage.boxes().find((q) => q.id === this.chosen) : null, at = b ? this.glass.base(b.x + b.w / 2, b.y + b.h / 2) : this.spot ?? { x: 0.5, y: 0.56 }
    this.glass.onto(2.3, at.x, at.y); this.zoomed(false)
  }
  private zoomed(was: boolean) { const on = this.glass.on; if (on === was) return; emit('zoom', on ? 1 : -1); $('#eye').classList.toggle('zoomed', on); if (on) this.taught('lens'); this.refresh() }
  // ---- Two things are shown once, on the first case, by a hand that is not yours: time runs back, and there is a glass.
  private lesson: null | { at: number; t: number } = null
  taught(what: string) { if (settings.taught.includes(what)) return; settings.taught += what + ' '; saveSettings(); $('#lens').classList.remove('teach') }
  /** The hand has let go: the scene runs again. */
  carryOn() { if (this.mode === 'look' && !this.chosen) { this.playing = true; this.refresh() } }
  private teach() {
    if (this.guide.on) return
    $('#lens').classList.toggle('teach', this.def?.id === 'canelons' && !!this.game?.run.rung && !settings.taught.includes('lens'))
    if (this.def?.id === 'canelons' && !this.game?.run.rung && !settings.taught.includes('rail') && this.speed === 1) this.lesson = { at: -4.2, t: 0 }
  }
  private learn(dt: number) {
    const l = this.lesson!, g = $('#ghost'); if (this.mode !== 'look' || this.dragging) { this.lesson = null; g.className = ''; return }
    l.at += dt; if (l.at < 0) { this.t = Math.min(this.def!.seconds - 0.1, this.t + dt); l.t = this.t; return }
    const ease = (v: number) => { const q = Math.min(1, Math.max(0, v)); return q * q * (3 - 2 * q) }, p = ease((l.at - 0.5) / 1.1) - ease((l.at - 1.9) / 0.8)
    const t = l.t - p * Math.min(l.t, 3.4); if (Math.abs(t - this.t) > 0.004) this.running(t < this.t); this.t = t
    g.className = l.at < 2.9 ? 'on' : ''; if (l.at > 3.2) { this.lesson = null; this.taught('rail') }
  }
  // ---- The other rooms. Those nobody has opened yet carry a question mark; whoever stays in one room is shown another.
  private seen = new Set<string>(); private looked = new Set<string>(); private still = 0; private lit: HTMLElement | null = null
  private hint(dt: number) {
    if (this.mode !== 'look' || this.guide.on || this.chosen || this.dragging || this.lesson || this.speed !== 1 || this.auto) { if (this.lit) this.coach(null); return }
    // The first time soon, to say that they exist. Later, only after a whole scene without leaving the room.
    const r = this.def!.rooms.find((q) => !this.looked.has(q.id)), first = !settings.taught.includes(r ? 'rooms' : 'point'), after = first ? tune.roomsFirst * (r ? 1 : 2) : this.def!.seconds + 2 // the proof has to go by before anybody can tap it
    this.still += dt; if (this.still < after) return
    if (this.still > after + tune.roomsStay) { this.still = 0; this.coach(null); return }
    if (!this.lit) { if (r) this.coach($(`#views [data-room="${r.id}"]`), tr(first ? S.moreRooms : S.andHere)); else if (rungNow(this.game!, this.def!)) this.coach($('#show'), tr(rungNow(this.game!, this.def!)!.ask!.text)) }
    if (this.lit) this.place()
  }
  /** A hand on one of the rooms, and a few words beside it. */
  private coach(at: HTMLElement | null, text = '') { this.lit = at; const c = $('#coach'); c.classList.toggle('on', !!at); if (at) { c.classList.toggle('words', at.id === 'show'); c.querySelector('p')!.textContent = text; this.place() } }
  private place() {
    const r = this.lit!.getBoundingClientRect(), c = $('#coach'), p = c.querySelector('p')!, w = p.offsetWidth, h = p.offsetHeight, in_ = (v: number, most: number) => Math.max(8, Math.min(most - 8, v))
    const hand = c.querySelector('i')!; hand.style.left = `${r.left + r.width / 2}px`; hand.style.top = `${r.top + r.height * 0.5}px`
    const [x, y] = innerWidth <= innerHeight || (this.lit!.id === 'show' && r.top > innerHeight / 2) ? [in_(r.left + r.width / 2 - w / 2, innerWidth - w), r.top - h - 12] : [r.left > innerWidth / 2 ? r.left - w - 14 : r.right + 14, in_(r.top + r.height / 2 - h / 2, innerHeight - h)]
    p.style.left = `${x}px`; p.style.top = `${y}px`
  }
  toggle() { if (this.mode !== 'look' || this.guide.now) return; this.playing = !this.playing; if (this.playing) this.chosen = null; this.refresh() }
  private lids(shut: boolean) { $('#eye').classList.toggle('shut', shut) }
  private bubble(text: string | null, who?: string) { const b = $('#bubble'); b.hidden = text === null; if (text !== null) { b.querySelector('span')!.textContent = text; b.querySelector('small')!.textContent = this.next(); b.className = (who === 'off' ? 'off' : who === 'tale' ? 'off tale' : '') + (this.waits ? ' wait' : ''); const g = who ? this.hearth.guests.findIndex((q) => q.id === who) : 0; b.style.setProperty('--from', String(g >= 0 ? (g + 0.5) / Math.max(1, this.hearth.guests.length) : 0.92)) } }
  private next() { return tr(matchMedia('(hover:hover)').matches ? S.keyOn : S.tapOn) }
  /** Something is on the small paper that can be read again, large. */
  private get claimed() { return !!this.def && (!!rungNow(this.game!, this.def) || !this.def.free) }
  private claim() { const c = $('#claim'), r = this.game && this.def ? rungNow(this.game, this.def) : null; c.hidden = this.mode !== 'look' || (!r && !!this.def?.free); if (c.hidden || !this.def) return; c.classList.toggle('done', !r); c.setAttribute('aria-label', `${tr(S.readAgain)}: ${tr(r?.claim ?? S.done)}`); $('#claim p').textContent = r ? quote(tr(r.claim)) : tr(S.done); void paintClaim($('#claim canvas'), r?.picture ?? []) }
  private views() {
    const box = $('#views'); box.replaceChildren(); if (this.def!.rooms.length < 2) return
    const head = document.createElement('p'); head.textContent = tr(S.where); box.append(head)
    this.def!.rooms.forEach((r, i) => { const b = document.createElement('button'), c = document.createElement('canvas'), s = document.createElement('span'); b.type = 'button'; c.width = 192; c.height = 120; c.dataset.room = r.id; s.textContent = tr(r.name); b.setAttribute('aria-label', `${tr(S.eyeTo)} ${tr(r.name)}`); b.title = String(i + 1); b.append(c, s); b.addEventListener('click', () => this.go(r.id)); box.append(b) })
  }
  refresh() {
    const look = this.mode === 'look', th = this.def?.things.find((x) => x.id === this.chosen?.split(':')[0]), held = this.chosen?.includes(':') ? HELD[(this.stage.boxes().find((b) => b.id === this.chosen)?.sprite ?? '').split(':')[0]] : null, show = $<HTMLButtonElement>('#show')
    $('#game').dataset.mode = this.mode; $('#game').toggleAttribute('data-point', !!this.chosen); show.disabled = !look; show.setAttribute('aria-disabled', String(!th)); show.classList.toggle('ready', !!th); $('#show b').textContent = tr(S.show); $('#show small').textContent = th ? tr(held ?? th.name) : tr((look && this.def && this.game && rungNow(this.game, this.def)?.ask?.text) || S.point)
    const over = !!this.def && !!this.game && !rungNow(this.game, this.def)
    for (const v of ['present', 'coal'] as const) { const b = $<HTMLButtonElement>('#' + v); b.disabled = !look; $(`#${v} b`).textContent = tr(S[v]); $(`#${v} small`).textContent = tr(!look || this.def?.free || over ? S.hold : this.game?.run.rung ? S.moreLeft : S.noProof); b.classList.toggle('pick', look && over) }
    const lens = $<HTMLButtonElement>('#lens'); lens.disabled = !look; lens.setAttribute('aria-pressed', String(this.glass.on)); lens.setAttribute('aria-label', tr(S.lens)); $('#eye').classList.toggle('zoomed', this.glass.on)
    $('#marks').replaceChildren(...(look && this.def ? this.game?.run.marks ?? [] : []).map((m) => { const b = document.createElement('b'); b.style.left = `${m.t / this.def!.seconds * 100}%`; if (m.room !== this.room) b.className = 'else'; return b }))
    document.querySelectorAll<HTMLButtonElement>('#views button').forEach((b) => { b.disabled = !look; const id = b.querySelector('canvas')!.dataset.room!; b.classList.toggle('now', id === this.room); b.classList.toggle('new', !this.seen.has(id)); b.setAttribute('aria-pressed', String(b.classList.contains('now'))) })
    const p = $<HTMLButtonElement>('#playpause'); p.disabled = !look; p.setAttribute('aria-label', tr(this.playing ? S.stop : S.run)); p.classList.toggle('playing', this.playing)
    $('#rail').setAttribute('aria-label', tr(S.time)); $('#rail').setAttribute('aria-valuemax', String(this.def?.seconds ?? 0))
    const n = $<HTMLButtonElement>('#nougat'); n.hidden = !look || !this.def?.bribe || !!this.game?.run.bribed || !(this.offered || this.game?.run.rung || this.game?.run.misses); if (this.game) this.beam.label(open(this.game))
  }
  private wire() {
    const eye = $('#eye'), rail = $('#rail')
    // Pressed and let go on one spot is pointing. Moving is time, or the picture itself when it is under the glass. Two fingers are the glass.
    const pair = () => { const [a, b] = [...this.hands.values()], r = this.stage.canvas.getBoundingClientRect(); return { x: ((a.x + b.x) / 2 - r.left) / r.width, y: ((a.y + b.y) / 2 - r.top) / r.height, d: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)) } }
    eye.addEventListener('pointerdown', (e) => {
      // A tap meant for the last bubble does not point at anything.
      if (this.mode !== 'look' || this.paused || (this.speed === 1 && performance.now() - this.since < 260)) return; this.lesson = null; $('#ghost').className = ''
      this.hands.set(e.pointerId, { x: e.clientX, y: e.clientY }); eye.setPointerCapture(e.pointerId)
      if (this.hands.size > 1 && !this.guide.now) { this.dead = true; this.dragging = null; return }
      if (!this.dead) this.dragging = { id: e.pointerId, x: e.clientX, y: e.clientY, t: this.t, moved: false }
    })
    eye.addEventListener('pointermove', (e) => {
      const p = this.at(e); this.hand = { x: p.x, y: p.y, on: e.pointerType === 'mouse' }; this.stage.hover = { x: p.x * 2 - 1, y: 1 - p.y * 2 }
      const h = this.hands.get(e.pointerId)
      if (h && this.hands.size === 2) { const was = pair(); h.x = e.clientX; h.y = e.clientY; const now = pair(), on = this.glass.on; this.glass.by(now.d / was.d, was.x, was.y); this.glass.pan(now.x - was.x, now.y - was.y); this.glass.snap(); this.zoomed(on); return }
      const d = this.dragging
      if (d && d.id === e.pointerId) {
        if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > (this.guide.now ? 26 : 9)) { d.moved = true; this.decide() }
        if (d.moved && this.glass.on) { if (h) { this.glass.pan((e.clientX - h.x) / p.w, (e.clientY - h.y) / p.h); this.glass.snap() } }
        else if (d.moved) { const was = Math.floor(this.t * 4); this.seek(d.t + ((e.clientX - d.x) / p.w) * this.def!.seconds); if (Math.floor(this.t * 4) !== was) emit('scrub') }
      } else if (this.mode === 'look' && !this.chosen) this.hovered = this.stage.pick(p.x, p.y, 0.01, 0.01)
      if (h) { h.x = e.clientX; h.y = e.clientY }
      eye.classList.toggle('over', !!this.hovered)
    })
    const up = (e: PointerEvent) => {
      this.hands.delete(e.pointerId); const d = this.dragging, dead = this.dead; if (!this.hands.size) this.dead = false
      if (dead || !d || d.id !== e.pointerId) return; this.dragging = null; if (d.moved || e.type === 'pointercancel') return
      const p = this.at(e), reach = e.pointerType === 'mouse' ? 8 : 22; this.spot = this.glass.base(p.x, p.y); const id = this.stage.pick(p.x, p.y, reach / p.w, reach / p.h); if (!id && !this.chosen) this.ring(p.x, p.y); this.choose(id)
    }
    eye.addEventListener('pointerup', up); eye.addEventListener('pointercancel', up); eye.addEventListener('pointerleave', () => { this.hand.on = false; this.hovered = null; this.stage.hover = { x: 0, y: 0 } })
    // The wheel is the glass, never time: time has its strip. A pinch on a trackpad arrives as a wheel with ctrl; two fingers sideways move the picture.
    eye.addEventListener('wheel', (e) => {
      e.preventDefault(); if (this.mode !== 'look' || this.paused) return; const p = this.at(e), unit = e.deltaMode === 1 ? 18 : 1, dx = e.deltaX * unit, dy = e.deltaY * unit
      if (!e.ctrlKey && this.glass.on && Math.abs(dx) > Math.abs(dy)) { this.glass.pan(-dx / p.w, 0); return }
      this.zoom(Math.exp(-Math.max(-60, Math.min(60, dy)) * (e.ctrlKey ? 0.012 : 0.0042)), p.x, p.y)
    }, { passive: false })
    // Safari on a computer tells a trackpad pinch in its own way.
    let pinch = 1; eye.addEventListener('gesturestart', () => { pinch = 1 }); eye.addEventListener('gesturechange', (e) => { const g = e as unknown as { scale: number; clientX: number; clientY: number }; if (this.hands.size) return; const p = this.at(g); this.zoom(g.scale / pinch, p.x, p.y); pinch = g.scale })
    $('#lens').addEventListener('click', (e) => { e.stopPropagation(); this.lens() })
    let held: number | null = null; const slide = (e: PointerEvent) => { const r = $('#rail i').getBoundingClientRect(); this.seek(((e.clientX - r.left) / r.width) * this.def!.seconds) }
    rail.addEventListener('pointerdown', (e) => { if (this.mode !== 'look') return; this.lesson = null; $('#ghost').className = ''; this.taught('rail'); held = e.pointerId; this.sliding = true; rail.setPointerCapture(e.pointerId); this.decide(); slide(e) }); rail.addEventListener('pointermove', (e) => { if (held === e.pointerId) { slide(e); emit('scrub') } }); for (const n of ['pointerup', 'pointercancel'] as const) rail.addEventListener(n, () => { held = null; this.sliding = false })
    $('#show').addEventListener('click', () => void this.show()); $('#playpause').addEventListener('click', () => this.toggle()); $('#nougat').addEventListener('click', () => void this.nougat())
    for (const v of ['present', 'coal'] as const) this.lever($<HTMLButtonElement>('#' + v), v)
    // While somebody talks the whole screen goes on, except the two buttons in the corners. The press must begin and end during the talk.
    const talking = () => this.mode === 'talk' || this.mode === 'verdict' || this.mode === 'film'; let pressed = false
    $('#game').addEventListener('pointerdown', () => { pressed = talking() }, true)
    $('#game').addEventListener('click', (e) => { if (pressed && talking() && !this.paused && !(e.target as Element).closest('#menu,#orders')) this.hurry() }, true)
    // Only its button: an impatient tap left over from the talk must not take it away unread.
    $('#card .btn').addEventListener('click', () => { if (this.mode === 'tell') this.untell() })
    $('#claim').addEventListener('click', () => void this.reread())
  }
  /** Held, not tapped: the one thing that cannot be taken back. */
  private lever(b: HTMLButtonElement, v: Verdict) {
    let from = 0, id: number | null = null, raf = 0
    const stop = () => { id = null; cancelAnimationFrame(raf); b.style.setProperty('--k', '0'); b.classList.remove('held') }
    const go = () => { const k = Math.min(1, (performance.now() - from) / tune.holdMs); b.style.setProperty('--k', String(k)); if (k >= 1) { stop(); this.pull(v) } else raf = requestAnimationFrame(go) }
    const start = () => { if (b.disabled || b.classList.contains('held')) return; from = performance.now(); b.classList.add('held'); emit('press'); go() }
    b.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; b.setPointerCapture(e.pointerId); start() })
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'] as const) b.addEventListener(n, stop)
    // Sliding off lets go, as with every other button.
    b.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const r = b.getBoundingClientRect(), m = 14; if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) stop() })
    b.addEventListener('contextmenu', (e) => e.preventDefault()); this.levers[v] = { start, stop }
    b.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); start() } }); b.addEventListener('keyup', stop)
  }
  levers = {} as Record<Verdict, { start: () => void; stop: () => void }>
  key(e: KeyboardEvent, down: boolean) {
    const k = e.key.toLowerCase()
    if (k === 'p' || k === 'c') { const l = this.levers[k === 'p' ? 'present' : 'coal']; if (down && !e.repeat) l.start(); else if (!down) l.stop(); return true }
    if (!down) return false
    if (this.mode === 'tell') { if (k === 'enter' || k === ' ') { if (!e.repeat) this.untell(); return true } return false }
    if (this.mode === 'talk' || this.mode === 'verdict' || this.mode === 'film') { if (k === 'enter' || k === ' ') { if (!e.repeat) this.hurry(); return true } return false }
    if (k === 'arrowleft' || k === 'arrowright') { this.seek(this.t + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1 : 0.25)); emit('scrub'); return true }
    if (k === 'enter' && this.chosen) { void this.show(); return true }
    if (k === ' ') { this.toggle(); return true }
    // Things can be pointed at without a mouse, one after another.
    if (k === 'arrowup' || k === 'arrowdown') { const l = this.stage.boxes().sort((a, b) => a.x - b.x); if (l.length) { const i = l.findIndex((b) => b.id === this.chosen); this.choose(l[(i + (k === 'arrowup' ? -1 : 1) + l.length) % l.length].id) } return true }
    if (k === '+' || k === '=' || k === '-') { this.zoom(k === '-' ? 1 / 1.35 : 1.35); return true }
    const n = Number(k); if (n >= 1 && n <= (this.def?.rooms.length ?? 0)) { this.go(this.def!.rooms[n - 1].id); return true }
    return false
  }
}
