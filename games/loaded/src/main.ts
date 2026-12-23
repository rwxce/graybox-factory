import './style.css'
import { audio } from './audio.ts'
import type { EventName } from './events.ts'
import { line, type Moment } from './lines.ts'
import { act, can, guilty, myCount, step, type Act, type Duel } from './sim/duel.ts'
import { Bot, type Kind } from './sim/bot.ts'
import { CLOTHES, RIVALS } from './sim/rivals.ts'
import { leave, newRun, sit, type Run } from './sim/run.ts'
import { settings } from './settings.ts'
import { clearSave, hasSave, learned, load, save, setLearned } from './save.ts'
import { t } from './strings.ts'
import { Bench } from './ui/bench.ts'
import { Coach } from './ui/coach.ts'
import { Hud } from './ui/hud.ts'
import { Menus } from './ui/menus.ts'
import { Road } from './ui/road.ts'
import { hand, setupTouch } from './ui/touch.ts'
import { Fx } from './view/fx.ts'
import { RivalView } from './view/rival.ts'
import { createSet, dress, moveSet } from './view/set.ts'
import { camera, leanIn, moveCamera, onPage, renderer, resize, scene, shake } from './view/stage.ts'
import { spot, TableDice } from './view/tabledice.ts'
import { initPhysics } from './view/throw.ts'

type Screen = 'title' | 'play' | 'pause' | 'road' | 'bench' | 'end'
const ui = document.querySelector('#ui')!, veil = document.createElement('div'); veil.className = 'veil'; ui.after(veil)
await Promise.all([initPhysics(), document.fonts.ready]); createSet(); resize()
let run: Run = newRun(Math.floor(Math.random() * 2 ** 31)), screen: Screen = 'title', stamp = '', bot: Bot | null = null, speed = 1, time = 0, over = 0
const duel = () => run.duel as Duel
const dice = new TableDice(), rival = new RivalView(), fx = new Fx()
const log: { t: number; type: EventName; kind?: string }[] = [], shown: Record<string, number> = {}
const live = () => (screen === 'play' && run.duel ? run.duel : null)
const send = (a: Act) => { audio.unlock(); const d = live(); return !!d && !menus.current && !road.open && coach.allows(a, d) && act(d, a) }
const hud = new Hud(ui, send, () => pause()), road = new Road(ui), bench = new Bench(ui), coach = new Coach(ui)
const menus = new Menus(ui, { play: () => begin(true), continue: () => begin(false), learn: () => { void lesson().then((whole) => { if (whole) quit() }) }, hasSave, resume, restart, quit, changed: () => { audio.levels(); hud.words() }, table: () => run.table })
for (const type of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(type, () => audio.unlock(), { passive: true, capture: true })

// ---------- where we are ----------
const keep = () => { if (stamp && !coach.teaching) save({ run: { ...run, duel: stamp === 'none' ? null : JSON.parse(stamp) }, taught: hud.known() }) }
/** The table as the hand began: what Continue gives back. */
function mark() { if (coach.teaching) return; stamp = run.duel ? JSON.stringify({ ...run.duel, events: [] }) : 'none'; keep() }
function go(s: Screen) { screen = s; hud.root.hidden = s !== 'play' && s !== 'pause'; audio.scene(s === 'pause' || s === 'road' ? 'duel' : s === 'play' ? 'duel' : s, run.table) }
/** The lamp goes down, something changes in the dark, and it comes up again. Never a plain cut. */
async function dark(change: () => void | Promise<void>) { veil.classList.add('on'); await wait(330); await change(); await wait(60); veil.classList.remove('on') }
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
async function begin(fresh: boolean) {
  const kept = fresh ? null : load(); menus.close()
  if (!kept) { clearSave(); run = newRun(Math.floor(Math.random() * 2 ** 31)); hud.recall([]); go('road'); await road.intro(); if (!learned() && !(await lesson())) return; run = newRun(run.seed) } else { run = kept.run; hud.recall(kept.taught) }
  await enter()
}
/** The guided hand, at the first table and with a run of its own. False: they left for the title. */
async function lesson() {
  stamp = ''; run = newRun(1); const end = coach.teach(duel()); await dark(seat); const whole = await end
  if (whole) { setLearned(); hud.recall(['throw', 'keep', 'tip', 'stop', 'letgo']) } return whole
}
async function enter() { // whatever this run says comes next
  if (run.stage === 'end') { clearSave(); stamp = ''; go('end'); await road.end(run); return quit() }
  if (run.stage === 'bench') { mark(); await dark(() => { go('bench'); bench.open(run, () => { bench.close(); sit(run); void enter() }, mark) }); return }
  if (!run.duel) sit(run)
  await dark(() => { seat() }); over = 0
}
function seat() { dice.clear(); dress(run.table); rival.show(RIVALS[run.table].id); hud.reset(); leanIn(0); go('play'); mark(); last = -9 }
async function finish() { // a table is over
  const d = duel(), won = d.phase === 'won', from = run.table, lost = run.lost
  const news = won ? { won: RIVALS[from].prize, back: lost ? CLOTHES[lost - 1] : undefined } : { lost: lost < CLOTHES.length ? CLOTHES[lost] : undefined, caught: d.caught }
  leave(run); mark(); go('road'); if (run.stage !== 'end' || !won) await road.stairs(run.table, news); await enter()
}
function pause() {
  if (menus.current || road.open || !(screen === 'play' || bench.isOpen)) return
  const d = live(); if (d && (d.push || d.pull)) act(d, { do: 'release' }); if (screen === 'play') go('pause'); menus.open('pause')
}
bench.onPause = pause; hud.chin = () => rival.box().chin
function resume() { menus.close(); if (screen === 'pause') go('play') }
/** The same table from its first hand. From the workshop there is nothing to start again, so it is the way back to work. */
function restart() { if (bench.isOpen) return resume(); menus.close(); if (coach.teaching) { run = newRun(1); coach.again(duel()); return void dark(seat) } run.tries[run.table]--; sit(run); void dark(seat) }
/** The title: one after another they sit down in the dark, and their eyes follow a throw that is too good to be true. Never the last of them. */
const lobby = {
  left: 0, who: -1, d: newRun(1).duel as Duel, x: 0,
  start() { dice.clear(); dress(0); leanIn(0); this.left = 0; this.d.me.thrown = false },
  update(dt: number) {
    const d = this.d
    if ((this.left -= dt) <= 0) {
      this.left = 7; this.who = (this.who + 1) % (RIVALS.length - 1); rival.show(RIVALS[this.who].id); d.seed = Math.floor(Math.random() * 1e9); d.me.thrown = true
      d.me.lies = d.me.dice.map(() => ({ top: Math.random() < 0.7 ? 6 : 5, front: Math.random() < 0.5 ? 3 : 4 })); if (!settings.reduced || !dice.mine[0]) dice.thrown(d, false, [0, 1, 2, 3, 4])
    }
    dice.update(d, dt); const on = Math.min(1, (7 - this.left) / 0.8, this.left / 0.6), roll = dice.flights.length ? 0.3 : 0; this.x += ((roll || Math.sin(time * 0.9) * 0.8) - this.x) * Math.min(1, dt * 4); rival.idle(dt, time, Math.max(0, on), this.x * 0.6, 0.98)
  },
}
function quit() { menus.close(); coach.stop(false); if (screen === 'bench') bench.close(); void dark(() => { go('title'); menus.open('title'); lobby.start() }) }
addEventListener('keydown', (e) => {
  if (e.code !== 'Escape' && e.code !== 'KeyP') return
  if (menus.current) { if (e.code === 'Escape' && !menus.back() && menus.current === 'pause') resume() } else pause()
})
addEventListener('visibilitychange', () => { if (document.hidden) { keep(); pause() } }); addEventListener('pagehide', keep)

// ---------- what happens at the table ----------
setupTouch(() => (menus.current || road.open ? null : live()), send, (key) => hud.why(t(key)))
dice.onHit = (f, on, heavy, x, z) => { audio.hit(f, on, heavy, x); fx.dust(x, z, f); if (f > 0.5) shake(f * 0.1) }
// Nobody talks over a decision, so the frequent ones are only said now and then.
const SAYS: Partial<Record<EventName, [Moment, number]>> = { seen: ['seen', 1], nearly: ['nearly', 1], handsUp: ['handsUp', 1], sorry: ['sorry', 1], caught: ['caught', 1], swallow: ['swallow', 1], right: ['accused', 1], wrong: ['innocent', 1], distract: ['distract', 1], pleased: ['pleased', 1], offended: ['offended', 1], cheat: ['cheat', 1], away: ['away', 0.3], turn: ['suspicious', 0.35], winHand: ['loseHand', 0.7], loseHand: ['winHand', 0.7], double: ['double', 1], fold: ['fold', 1], win: ['lost', 1], lose: ['won', 1] }
let last = -9, still = false
function speak(m: Moment, always: boolean) { if (coach.teaching) return; if (!always && time - last < 3) return; const id = RIVALS[run.table].id, s = line(id, m); if (!s) return; last = time; hud.say(s); audio.voice(id, s.length) }
function events(d: Duel) {
  for (const e of d.events.splice(0)) {
    coach.fix(e, d)
    log.push({ t: d.t, type: e.type, kind: e.kind }); audio.event(e, { table: d.table, suspicion: d.suspicion }); hud.event(e, d); rival.event(e, d); if (fx.event(e, d)) shown[e.type] = (shown[e.type] ?? 0) + 1
    const s = SAYS[e.type]
    if (e.type === 'hand' && d.hand === 0) speak(d.bare >= CLOTHES.length ? 'barrel' : run.tries[run.table] > 1 ? 'again' : 'greet', true)
    else if (e.type === 'bust') speak(e.who === 'me' ? 'myBust' : 'bust', true)
    else if (s && !(e.type === 'lose' && d.caught) && !(e.who === 'me' && (e.type === 'double' || e.type === 'fold')) && Math.random() < s[1]) speak(e.type === 'winHand' && (e.n ?? 0) >= 120 ? 'bigHand' : s[0], s[1] === 1)
    if (e.type === 'throw') dice.thrown(d, e.who === 'him', e.dice!)
    if (e.type === 'hand' && d.hand === 0 && !bot && !hud.known().includes('new.' + d.table)) { coach.news(d.table); hud.learn('new.' + d.table) }
    if (e.type === 'hand') { leanIn(0); if (d.hand > 0) { run.stats.hands = d.hand; mark() } }
    if (e.type === 'tip' || e.type === 'sleeve') run.stats.tricks++; if (e.type === 'seen') run.stats.seen++; if (e.type === 'winHand' && (e.n ?? 0) >= 90) { shake(0.45); for (let i = 0; i < 5; i++) dice.hop(i, 0.5 + i * 0.12) } if (e.type === 'winHand') run.stats.best = Math.max(run.stats.best, e.n ?? 0)
    if (e.type === 'gift') { hud.hush(); void road.gift(run.tries[0] > 1).then(() => { act(d, { do: 'gift' }) }) }
    if (e.type === 'handsUp') leanIn(1); if (e.type === 'sorry') leanIn(0)
    if (e.type === 'hop') dice.hop(e.i!, 1); if (e.type === 'cheat' && e.kind === 'thump') { shake(0.8); for (let i = 0; i < 5; i++) dice.hop(i, 0.4 + Math.random() * 0.5, true) }
    if (e.type === 'seen') shake(0.6)
    if (e.type === 'seen' || e.type === 'hand') hand.die = hand.dir = null // a finger still down holds nothing any more
  }
}
let before = performance.now(), frames = 0
function frame(now: number) {
  const dt = Math.min(0.05, (now - before) / 1000); before = now; frames++; time += dt
  const d = live(), playing = d && !menus.current && !road.open
  if (d && playing) {
    const n = Math.max(1, Math.round(speed)) * (hand.hurry ? 3 : 1)
    for (let i = 0; i < n; i++) { if (!still && !coach.frozen) { bot?.drive(d, dt); step(d, dt) } events(d); dice.update(d, dt) }
    if ((d.phase === 'won' || d.phase === 'lost') && (over += dt * Math.max(1, speed / 4)) > 2.4) { over = -1e9; void finish() }
  } else if (d && screen === 'play') { events(d); dice.update(d, dt) }
  if (run.duel && screen === 'play') { hud.coached = coach.on; coach.update(run.duel, hud.root) }
  if (run.duel && screen !== 'title') { rival.update(run.duel, dt, time); hud.update(run.duel, playing ? dt : 0); hud.hint(run.duel, hand.die, hand.dir) } else if (screen === 'title') lobby.update(dt)
  const s = run.duel?.suspicion ?? 0; audio.tick(screen === 'play' ? s : 0)
  if (bench.isOpen) { if (bot && bot.kind !== 'honest') { /* tools drive the bench through window.__game */ } bench.update(dt, time); renderer.render(bench.scene, bench.camera) } else { moveSet(time, screen === 'title' ? 0 : s, settings.reduced, screen === 'title'); fx.update(dt, time); moveCamera(dt, time); renderer.render(scene, camera) }
  requestAnimationFrame(frame)
}
addEventListener('resize', () => { resize(); bench.resize(innerWidth, innerHeight) }); bench.resize(innerWidth, innerHeight)
go('title'); menus.open('title'); lobby.start(); requestAnimationFrame(frame)

/** The moments the look is judged by (design/look/shots.json), each one held still. */
async function view(id: string) {
  still = false; hand.die = hand.dir = null; menus.close(); if (bench.isOpen) bench.close(); hud.recall(['throw', 'keep', 'tip', 'stop', 'sleeve', 'distract', 'double', 'accuse', 'letgo', ...NEWS_SEEN]); coach.stop(false)
  const six = (n: number) => ({ ...run.dice[0], id: 50 + n, pips: [0, 6, 2, 3, 4, 6, 6], paint: [1, 5] as (1 | 5)[], lead: 0 as const, file: [], part: undefined, gold: false })
  if (id === 'title') { go('title'); menus.open('title'); lobby.start(); lobby.who = 2; await wait(3600); return }
  run = newRun(7); run.table = id === 'caught' ? 1 : id === 'workshop' ? 4 : 3
  if (id === 'workshop') { run.duel = null; run.stage = 'bench'; run.jobs = 2; run.offer = ['twin', 'mirror', 'cat']; run.dice[0] = { ...run.dice[0], file: [6], paint: [5], pips: [0, 1, 2, 3, 4, 6, 6] }; void enter(); await wait(1200); document.querySelectorAll<HTMLElement>('.bn-face')[5]?.click(); await wait(1200); return }
  run.duel = null; sit(run); const d = duel(); seat(); still = true; d.events.length = 0; d.phase = 'mine'; d.wait = 0; d.cheat = null; d.me.thrown = d.him.thrown = true; d.me.left = 1; d.me.dice = [0, 1, 2, 3, 4].map((n) => (n === 1 || n === 3 ? six(n) : { ...d.me.dice[n]! })); d.him.lies = [6, 6, 4, 6, 2].map((top) => ({ top, front: top === 2 ? 1 : 2 })) as typeof d.him.lies
  d.me.lies = [6, 6, 6, 6, 4].map((top, n) => ({ top, front: top === 4 ? 6 : n % 2 ? 5 : 3 })) as typeof d.me.lies; Object.assign(d.eyes, { on: false, warned: false, left: 9 })
  if (id === 'trick') { d.push = { i: 4, dir: 'up', p: 0.55 } as typeof d.push; hand.die = 4; hand.dir = 'up'; d.suspicion = 30; hud.say(line('dolores', 'cheat')) }
  if (id === 'caught') { d.suspicion = 100; d.phase = 'hands'; d.wait = 3; Object.assign(d.eyes, { on: true, at: 3, to: 3 }); leanIn(1); rival.event({ type: 'handsUp' } as Duel['events'][0], d); hud.say(line('odile', 'handsUp')) }
  await wait(1300)
}
const state = () => { const d = run.duel; return { ready: true, screen, coach: coach.step, menu: menus.current, talking: road.open, stage: run.stage, table: run.table, lost: run.lost, jobs: run.jobs, tries: run.tries[run.table], hand: d?.hand ?? 0, phase: d?.phase ?? '', turn: d && (d.phase === 'mine' || d.phase === 'roll') ? 'me' : 'him', throwsLeft: d?.me.left ?? 0, score: d ? myCount(d).total : 0, rivalScore: d?.told ?? 0, matches: d?.matches[0] ?? 0, rivalMatches: d?.matches[1] ?? 0, suspicion: s0(d), eyes: d?.eyes.on ?? false, eyesAt: d?.eyes.at ?? 0, tricksLeft: d?.tricks ?? 0, distractions: d?.distractions ?? 0, guilty: d ? guilty(d) : 0, caught: d?.caught ?? false, won: run.stage === 'end', frames } }
const NEWS_SEEN = RIVALS.map((_, i) => 'new.' + i) // a table opened by hand comes without its introduction
const s0 = (d: Duel | null) => d?.suspicion ?? 0
Object.assign(window, { __game: {
  get state() { return state() }, get run() { return run }, get duel() { return run.duel }, log, shown, sounds: audio.counts, tune: null, t,
  act: send, can: (w: Act['do']) => !!run.duel && can(run.duel, w), view, start: (table = 0, bare = false, fresh = false) => { still = false; menus.close(); if (bench.isOpen) bench.close(); run = newRun(7); if (bare) run.table = table; else while (run.table < table) { sit(run); run.duel!.phase = 'won'; leave(run); new Bot('careful', () => 0.5).bench(run) } run.duel = null; sit(run); // with the dice of somebody who has played this far, unless bare
    coach.stop(false); hud.recall(fresh ? [] : NEWS_SEEN); seat() }, sit: (r: Run) => { run = r; menus.close(); return enter() },
  setBot: (k: Kind | null) => { bot = k && new Bot(k, Math.random) }, workshop: (k: Kind) => { new Bot(k, Math.random).bench(run) }, speed: (n: number) => { speed = n },
  where: (i: number, his = false) => { const s = spot(i, his); return onPage(s.x, s.y, s.z + (!his && run.duel?.me.kept[i] ? 0.5 : 0)) }, face: () => rival.box(),
} })
