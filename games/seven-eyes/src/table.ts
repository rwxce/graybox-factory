// One case at the hearth: who talks, what the eye shows, the finger, the levers. It knows nothing about nights or menus.
import type { Case, HeadId, Line, Mood, Verdict } from './types.ts'
import { hush } from './audio.ts'
import { heat, judge, point, rungNow, takeBribe, open, type Game, type Judged } from './sim.ts'
import { Stage } from './scene/stage.ts'
import { Hearth } from './scene/hearth.ts'
import { emit } from './events.ts'
import { settings, tr } from './settings.ts'
import { tune } from './tuning.ts'
import { S } from './strings.ts'
import { paintClaim } from './ui/claim.ts'
import { Beam } from './ui/beam.ts'
import { HELD } from './art/names.ts'

const $ = <E extends HTMLElement>(q: string) => document.querySelector<E>(q)!
export type Mode = 'idle' | 'talk' | 'look' | 'verdict' | 'film'
export class Table {
  stage = new Stage($('#stage')); hearth = new Hearth($('#kid')); beam = new Beam($('#beam'))
  game: Game | null = null; def: Case | null = null; variant: 0 | 1 = 0
  mode: Mode = 'idle'; t = 0; room = ''; playing = false; chosen: string | null = null; hovered: string | null = null
  paused = false; elapsed = 0; decisions: number[] = []
  private skip: (() => void) | null = null; private dragging: null | { id: number; x: number; t: number; moved: boolean } = null; private alive = 0; private thumbAt = 0; private rest = 0
  onVerdict: (v: Verdict, j: Judged) => void = () => {}
  constructor() { this.wire() }

  // ---- A case arrives
  async enter(game: Game, def: Case, variant: 0 | 1, greeting: readonly Line[] = []) {
    const life = ++this.alive; this.game = game; this.def = def; this.variant = variant; this.mode = 'idle'; this.chosen = null; this.playing = false; this.offered = false; this.t = 0; this.room = def.rooms[0].id
    this.bubble(null); this.claim(); this.lids(true); this.beam.set(game.eyes)
    await Promise.all([this.stage.load(def), this.hearth.seat(def.who)])
    if (life !== this.alive) return
    this.views(); emit('arrive', def.who[0]); this.refresh()
    await this.sleep(500); if (life !== this.alive) return
    const from = game.run.rung
    if (!from) await this.say([...greeting, ...def.opening], life)
    if (life !== this.alive) return
    this.look()
  }
  /** Somebody at the fire who is not being judged: the page, or a family on the morning of the Kings. */
  async talk(who: readonly HeadId[], lines: readonly Line[], stay = false) {
    const life = ++this.alive; this.def = null; this.mode = 'idle'; this.chosen = null; this.playing = false; this.bubble(null); this.claim(); this.lids(true); $('#views').replaceChildren(); this.refresh()
    await this.hearth.seat(who); if (life !== this.alive) return
    await this.sleep(450); await this.say(lines, life); if (life !== this.alive) return
    this.mode = 'idle'; if (!stay) { this.hearth.leave(); await this.sleep(450) }
  }
  /** Plays a scene by itself, once or for ever. Nobody judges anything. */
  async film(def: Case, { faces = [] as readonly HeadId[], mood = 'calm' as Mood, text = null as string | null, loop = false } = {}) {
    const life = ++this.alive; this.def = null; this.mode = 'idle'; this.bubble(null); this.lids(true); $('#views').replaceChildren(); this.claim(); this.refresh()
    await Promise.all([this.stage.load(def), this.hearth.seat(faces)]); if (life !== this.alive) return
    this.def = def; this.room = def.rooms[0].id; this.t = 0; this.mode = 'film'; this.looped = loop; for (const f of faces) this.hearth.mood(f, mood)
    this.lids(false); emit('eyeopen'); this.refresh(); if (text) this.bubble(text, 'off')
    if (loop) return
    await this.sleep(Math.max(def.seconds * 1000, text ? (tune.readBase + text.length * tune.readMs) * settings.pace : 0) + (settings.wait ? 1e9 : 0), true); if (life !== this.alive) return
    this.bubble(null); this.lids(true); this.hearth.leave(); await this.sleep(350)
  }
  private looped = false
  /** Cuts the talk short and looks: for films, pictures and tests. */
  lookNow(room = '', t = 0, play = true) { this.alive++; this.bubble(null); this.look(); this.hearth.hush(); this.hearth.settle(); this.room = room || this.def!.rooms[0].id; this.t = t; this.playing = play; this.refresh(); this.draw(1) }
  leave() { this.alive++; this.mode = 'idle'; this.playing = false; this.bubble(null); this.hearth.leave(); this.lids(true); this.refresh() }

  private look() {
    this.mode = 'look'; this.lids(false); emit('eyeopen'); this.playing = true; this.claim(); this.refresh()
    for (const g of this.hearth.guests) if (!rungNow(this.game!, this.def!) && !this.def!.free) this.hearth.mood(g.id, 'sulk')
  }
  // ---- Talking. Every line can be hurried; none is lost if you do nothing.
  async say(lines: readonly Line[], life = this.alive) {
    this.mode = this.mode === 'verdict' ? 'verdict' : 'talk'; this.refresh()
    for (const l of lines) {
      if (life !== this.alive) return
      if (l.peek !== undefined) await this.hearth.peekIn(l.peek)
      if (l.who !== 'off' && !this.hearth.who(l.who)) await this.hearth.peekIn(l.who)
      if (l.wait) { this.hearth.hush(); this.bubble(null); if (l.mood) this.hearth.mood(l.who, l.mood); await this.sleep(l.wait * 1000) }
      if (life !== this.alive) return
      const text = tr(l.text); this.hearth.speak(l.who, l.mood, l.marks, l.up); this.bubble(text, l.who); emit('talk', { who: l.who, text, mood: l.mood })
      await this.sleep(text.length * tune.typeMs, true); this.hearth.hush()
      if (settings.wait) await this.sleep(1e9, true); else await this.sleep((tune.readBase + text.length * tune.readMs) * settings.pace - text.length * tune.typeMs * 0.5, true)
    }
    if (life === this.alive) { this.bubble(null); await this.hearth.peekIn(null) }
  }
  private sleep(ms: number, skippable = false) {
    return new Promise<void>((ok) => {
      let left = ms; const life = this.alive, step = 40
      const id = setInterval(() => { if (!this.paused) left -= step * this.speed; if (left <= 0 || life !== this.alive) end() }, step)
      const end = () => { clearInterval(id); if (this.skip === end) this.skip = null; ok() }
      if (skippable) this.skip = end
    })
  }
  hold(ms: number) { return this.sleep(ms) }
  /** After a change of language: everything on screen says it again. */
  relabel() { this.claim(); document.querySelectorAll<HTMLElement>('#views button').forEach((b, i) => { const r = this.def?.rooms[i]; if (r) b.querySelector('span')!.textContent = tr(r.name) }) }
  /** Tests hurry the clock; players do not. */
  speed = 1
  hurry() { if (this.skip) { this.hearth.hush(); hush(); this.skip() } }

  // ---- The finger
  choose(id: string | null) {
    if (this.mode !== 'look') return
    // A miss never moves the scene.
    if (id === this.chosen) return
    this.chosen = id; if (id) this.playing = false; emit(id ? 'point' : 'letgo'); if (id) this.decide(); this.refresh()
  }
  private decide() { this.decisions.push(this.elapsed) }
  async show() {
    const g = this.game, def = this.def; if (this.mode !== 'look' || !this.chosen || !g || !def) return
    this.decide(); const life = this.alive, r = point(g, def, this.chosen, this.room, this.t), first = def.who[0]
    if (r.kind === 'again' || r.kind === 'early') { emit('again'); await this.say([{ who: first, mood: 'smug', text: r.kind === 'early' ? S.early : S.again2 }], life) }
    else if (r.kind === 'nothing') { emit('nothing'); this.beam.set(g.eyes, r.shut); for (const _ of r.shut) emit('shut'); await this.say(r.answer.length ? r.answer : [{ who: first, mood: 'smug', text: ['I què?', '¿Y qué?', 'So what?'] }], life) }
    else { emit(r.kind); $('#game').classList.add('caught'); await this.say(r.answer, life); $('#game').classList.remove('caught') }
    if (life !== this.alive) return
    this.chosen = null
    // Caught once, whoever has nougat remembers it.
    if (def.bribe && !this.offered && g.over !== 'lost' && r.kind !== 'again' && r.kind !== 'early') { this.offered = true; await this.say(def.bribe.offer, life); if (life !== this.alive) return }
    if (g.over === 'lost') { this.mode = 'idle'; this.refresh(); this.onVerdict('coal', { blind: false, right: false, shut: [], washed: null, full: false }); return }
    this.look()
  }
  async verdict(v: Verdict) {
    const g = this.game, def = this.def; if (this.mode !== 'look' || !g || !def) return
    this.decide(); const life = this.alive; this.mode = 'verdict'; this.chosen = null; this.playing = false; this.lids(true); this.claim(); this.refresh()
    emit('lever', v); await this.sleep(350); emit(v); this.drop(v); await this.sleep(700)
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
    const g = this.game, def = this.def; if (this.mode !== 'look' || !g || !def?.bribe || g.run.bribed) return
    this.decide(); const eye = takeBribe(g); emit('bribe'); if (eye !== null) { this.beam.set(g.eyes, [], eye); emit('wash') } this.refresh(); await this.say(def.bribe.taken); this.look()
  }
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
    if (this.mode === 'look' && this.playing && !this.dragging) { if (this.rest > 0) this.rest -= dt; else { this.t += dt; if (this.t >= def.seconds) { this.t = 0; this.rest = 0.35 } } }
    if (this.mode === 'film') { this.t = Math.min(def.seconds - 0.01, this.t + dt); if (this.looped && this.t >= def.seconds - 0.02) this.t = 0 }
    if (this.mode === 'look') this.hearth.heat = heat(this.game!, def, this.room, this.t, this.chosen ?? this.hovered); else this.hearth.heat *= 0.94
    this.draw(dt)
  }
  draw(dt: number) {
    const def = this.def, st = this.stage; if (!def || st.def !== def) return
    // The other eyes keep watching, small, one of them each turn.
    if (def.rooms.length > 1 && this.mode === 'look' && ++this.thumbAt % 5 === 0) {
      const others = [...document.querySelectorAll<HTMLCanvasElement>('#views canvas')], c = others[(this.thumbAt / 5) % others.length]
      if (c) { st.pose(c.dataset.room!, this.t); const f = st.from.clone(), l = st.look.clone(); st.aim(null, 1, st.canvas.width, st.canvas.height); st.draw(); c.getContext('2d')!.drawImage(st.canvas, 0, 0, c.width, c.height); st.from.copy(f); st.look.copy(l) }
    }
    st.pose(this.room, this.t); st.aim(st.actor(this.chosen), dt >= 1 ? 1 : 1 - Math.exp(-dt * 6), st.canvas.width, st.canvas.height); st.draw(); this.hearth.draw(); this.finger()
    const k = this.t / def.seconds; $('#rail').style.setProperty('--t', String(k)); $('#rail').setAttribute('aria-valuenow', this.t.toFixed(1))
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2.5), box = (e: HTMLElement) => ({ w: Math.max(1, e.clientWidth), h: Math.max(1, e.clientHeight) }), s = box(this.stage.canvas.parentElement!), k = box(this.hearth.canvas.parentElement!)
    this.stage.size(s.w, s.h, dpr); this.hearth.canvas.width = k.w * dpr; this.hearth.canvas.height = k.h * dpr
  }

  // ---- The page
  private at(e: { clientX: number; clientY: number }) { const r = this.stage.canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, w: r.width, h: r.height } }
  private hand = { x: 0.8, y: 0.9, on: false }
  private finger() {
    const f = $('#finger'), box = this.chosen ? this.stage.boxes().find((b) => b.id === this.chosen) : null
    const p = box ? { x: box.x + box.w * 0.62, y: box.y + Math.min(box.h * 0.4, box.h) } : this.hand
    f.classList.toggle('on', this.mode === 'look' ? !!box || this.hand.on : !!box); f.classList.toggle('hot', !!box)
    f.style.left = `${Math.min(0.97, Math.max(0.03, p.x)) * 100}%`; f.style.top = `${Math.min(0.97, Math.max(0.03, p.y)) * 100}%`
    const g = this.stage.boxes().find((b) => b.id === (this.chosen ?? this.hovered)); if (g) this.hearth.look = { x: 0.75, y: (g.y - 0.4) * 1.2 }; else this.hearth.look = { x: 0, y: 0 }
  }
  go(room: string) { if (this.mode !== 'look' || room === this.room) return; this.decide(); this.chosen = null; this.playing = true; emit('room'); const eye = $('#eye'); eye.classList.add('blink'); setTimeout(() => { this.room = room; this.refresh() }, settings.reduced ? 0 : 90); setTimeout(() => eye.classList.remove('blink'), 200) }
  seek(t: number, stop = true) { if (this.mode !== 'look') return; const s = this.def!.seconds; this.t = Math.min(s - 0.01, Math.max(0, t)); if (stop) this.playing = false; if (this.chosen) { this.chosen = null } this.refresh() }
  toggle() { if (this.mode !== 'look') return; this.playing = !this.playing; if (this.playing) this.chosen = null; this.refresh() }
  private lids(shut: boolean) { $('#eye').classList.toggle('shut', shut) }
  private bubble(text: string | null, who?: string) { const b = $('#bubble'); b.hidden = text === null; if (text !== null) { b.textContent = text; b.className = who === 'off' ? 'off' : ''; const g = who ? this.hearth.guests.findIndex((q) => q.id === who) : 0; b.style.setProperty('--from', String(g >= 0 ? (g + 0.5) / Math.max(1, this.hearth.guests.length) : 0.92)) } }
  private claim() { const c = $('#claim'), r = this.game && this.def ? rungNow(this.game, this.def) : null; c.hidden = this.mode !== 'look' || (!r && !!this.def?.free); if (c.hidden || !this.def) return; c.classList.toggle('done', !r); $('#claim p').textContent = r ? `«${tr(r.claim)}»` : tr(S.done); void paintClaim($('#claim canvas'), r?.picture ?? []) }
  private views() {
    const box = $('#views'); box.replaceChildren(); if (this.def!.rooms.length < 2) return
    this.def!.rooms.forEach((r, i) => { const b = document.createElement('button'), c = document.createElement('canvas'), s = document.createElement('span'); b.type = 'button'; c.width = 192; c.height = 120; c.dataset.room = r.id; s.textContent = tr(r.name); b.setAttribute('aria-label', `${tr(S.eyeTo)} ${tr(r.name)}`); b.title = String(i + 1); b.append(c, s); b.addEventListener('click', () => this.go(r.id)); box.append(b) })
  }
  refresh() {
    const look = this.mode === 'look', th = this.def?.things.find((x) => x.id === this.chosen?.split(':')[0]), held = this.chosen?.includes(':') ? HELD[(this.stage.boxes().find((b) => b.id === this.chosen)?.sprite ?? '').split(':')[0]] : null, show = $<HTMLButtonElement>('#show')
    $('#game').dataset.mode = this.mode; $('#game').toggleAttribute('data-point', !!this.chosen); show.disabled = !look || !th; show.classList.toggle('ready', !!th); $('#show b').textContent = tr(S.show); $('#show small').textContent = th ? tr(held ?? th.name) : tr(S.point)
    for (const v of ['present', 'coal'] as const) { const b = $<HTMLButtonElement>('#' + v); b.disabled = !look; $(`#${v} b`).textContent = tr(S[v]); $(`#${v} small`).textContent = tr(look && !this.def?.free && !this.game?.run.rung ? S.noProof : S.hold) }
    document.querySelectorAll<HTMLButtonElement>('#views button').forEach((b) => { b.disabled = !look; b.classList.toggle('now', b.querySelector('canvas')!.dataset.room === this.room); b.setAttribute('aria-pressed', String(b.classList.contains('now'))) })
    const p = $<HTMLButtonElement>('#playpause'); p.disabled = !look; p.setAttribute('aria-label', tr(this.playing ? S.stop : S.run)); p.classList.toggle('playing', this.playing)
    $('#rail').setAttribute('aria-label', tr(S.time)); $('#rail').setAttribute('aria-valuemax', String(this.def?.seconds ?? 0))
    const n = $<HTMLButtonElement>('#nougat'); n.hidden = !look || !this.def?.bribe || !!this.game?.run.bribed || !(this.offered || this.game?.run.rung || this.game?.run.misses); if (this.game) this.beam.label(open(this.game))
  }
  private wire() {
    const eye = $('#eye'), rail = $('#rail')
    // Pressed and let go on one spot is pointing; moving is time.
    eye.addEventListener('pointerdown', (e) => { if (this.mode !== 'look' || this.paused) return; this.dragging = { id: e.pointerId, x: e.clientX, t: this.t, moved: false }; eye.setPointerCapture(e.pointerId) })
    eye.addEventListener('pointermove', (e) => {
      const p = this.at(e); this.hand = { x: p.x, y: p.y, on: e.pointerType === 'mouse' }; this.stage.hover = { x: p.x * 2 - 1, y: 1 - p.y * 2 }
      const d = this.dragging
      if (d && d.id === e.pointerId) { if (!d.moved && Math.abs(e.clientX - d.x) > 9) { d.moved = true; this.decide() } if (d.moved) { const was = Math.floor(this.t * 4); this.seek(d.t + ((e.clientX - d.x) / p.w) * this.def!.seconds); if (Math.floor(this.t * 4) !== was) emit('scrub') } }
      else if (this.mode === 'look' && !this.chosen) this.hovered = this.stage.pick(p.x, p.y, 0.01, 0.01)
      eye.classList.toggle('over', !!this.hovered)
    })
    const up = (e: PointerEvent) => { const d = this.dragging; if (!d || d.id !== e.pointerId) return; this.dragging = null; if (d.moved || e.type === 'pointercancel') return; const p = this.at(e), reach = e.pointerType === 'mouse' ? 8 : 22; this.choose(this.stage.pick(p.x, p.y, reach / p.w, reach / p.h)) }
    eye.addEventListener('pointerup', up); eye.addEventListener('pointercancel', up); eye.addEventListener('pointerleave', () => { this.hand.on = false; this.hovered = null; this.stage.hover = { x: 0, y: 0 } })
    eye.addEventListener('wheel', (e) => { if (this.mode !== 'look') return; e.preventDefault(); this.seek(this.t + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 0.006); emit('scrub') }, { passive: false })
    let held: number | null = null; const slide = (e: PointerEvent) => { const r = $('#rail i').getBoundingClientRect(); this.seek(((e.clientX - r.left) / r.width) * this.def!.seconds) }
    rail.addEventListener('pointerdown', (e) => { if (this.mode !== 'look') return; held = e.pointerId; rail.setPointerCapture(e.pointerId); this.decide(); slide(e) }); rail.addEventListener('pointermove', (e) => { if (held === e.pointerId) { slide(e); emit('scrub') } }); for (const n of ['pointerup', 'pointercancel'] as const) rail.addEventListener(n, () => { held = null })
    $('#show').addEventListener('click', () => void this.show()); $('#playpause').addEventListener('click', () => this.toggle()); $('#nougat').addEventListener('click', () => void this.nougat())
    for (const v of ['present', 'coal'] as const) this.lever($<HTMLButtonElement>('#' + v), v)
    for (const q of ['#kidbox', '#bubble', '#eyebox']) $(q).addEventListener('click', () => { if (this.mode !== 'look') this.hurry() })
  }
  /** Held, not tapped: the one thing that cannot be taken back. */
  private lever(b: HTMLButtonElement, v: Verdict) {
    let from = 0, id: number | null = null, raf = 0
    const stop = () => { id = null; cancelAnimationFrame(raf); b.style.setProperty('--k', '0'); b.classList.remove('held') }
    const go = () => { const k = Math.min(1, (performance.now() - from) / tune.holdMs); b.style.setProperty('--k', String(k)); if (k >= 1) { stop(); void this.verdict(v) } else raf = requestAnimationFrame(go) }
    const start = () => { if (b.disabled || b.classList.contains('held')) return; from = performance.now(); b.classList.add('held'); emit('press'); go() }
    b.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; b.setPointerCapture(e.pointerId); start() })
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'] as const) b.addEventListener(n, stop)
    b.addEventListener('contextmenu', (e) => e.preventDefault()); this.levers[v] = { start, stop }
    b.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); start() } }); b.addEventListener('keyup', stop)
  }
  levers = {} as Record<Verdict, { start: () => void; stop: () => void }>
  key(e: KeyboardEvent, down: boolean) {
    const k = e.key.toLowerCase()
    if (k === 'p' || k === 'c') { const l = this.levers[k === 'p' ? 'present' : 'coal']; if (down && !e.repeat) l.start(); else if (!down) l.stop(); return true }
    if (!down) return false
    if (this.mode === 'talk' || this.mode === 'verdict' || this.mode === 'film') { if (k === 'enter' || k === ' ') { if (!e.repeat) this.hurry(); return true } return false }
    if (k === 'arrowleft' || k === 'arrowright') { this.seek(this.t + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1 : 0.25)); emit('scrub'); return true }
    if (k === 'enter' && this.chosen) { void this.show(); return true }
    if (k === ' ') { this.toggle(); return true }
    // Things can be pointed at without a mouse, one after another.
    if (k === 'arrowup' || k === 'arrowdown') { const l = this.stage.boxes().sort((a, b) => a.x - b.x); if (l.length) { const i = l.findIndex((b) => b.id === this.chosen); this.choose(l[(i + (k === 'arrowup' ? -1 : 1) + l.length) % l.length].id) } return true }
    const n = Number(k); if (n >= 1 && n <= (this.def?.rooms.length ?? 0)) { this.go(this.def!.rooms[n - 1].id); return true }
    return false
  }
}
