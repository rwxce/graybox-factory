import './style.css'
import { audio } from './audio.ts'
import type { Ev } from './events.ts'
import { line, type Moment } from './lines.ts'
import { act, createDuel, myCount, step, type Act, type Duel } from './sim/duel.ts'
import { plain } from './sim/dice.ts'
import { Bot } from './sim/bot.ts'
import { RIVALS } from './sim/rivals.ts'
import { settings } from './settings.ts'
import { Hud } from './ui/hud.ts'
import { hand, setupTouch } from './ui/touch.ts'
import { RivalView } from './view/rival.ts'
import { createSet, moveSet } from './view/set.ts'
import { camera, leanIn, moveCamera, onPage, renderer, resize, scene, shake } from './view/stage.ts'
import { spot, TableDice } from './view/tabledice.ts'
import { initPhysics } from './view/throw.ts'

const q = new URLSearchParams(location.search), ui = document.querySelector('#ui')!
await initPhysics(); createSet(); resize()
const dice = new TableDice(), rival = new RivalView()
let duel: Duel = createDuel(Number(q.get('table') ?? 0), [1, 2, 3, 4, 5].map(plain), null, Number(q.get('seed') ?? 7)), bot: Bot | null = null, speed = 1, paused = false, time = 0
const log: { t: number; type: string }[] = []
const send = (a: Act) => { audio.unlock(); return !paused && act(duel, a) }
const hud = new Hud(ui, send, () => { paused = !paused })
setupTouch(() => (paused ? null : duel), send)
dice.onHit = (f, on, heavy) => { audio.hit(f, on, heavy); if (f > 0.5) shake(f * 0.12) }

// What the rival says to each thing. Nobody talks over a decision, so the frequent ones are only said now and then.
const SAYS: Partial<Record<Ev['type'], [Moment, number]>> = { seen: ['seen', 1], nearly: ['nearly', 1], handsUp: ['handsUp', 1], sorry: ['sorry', 1], caught: ['caught', 1], swallow: ['swallow', 1], right: ['accused', 1], wrong: ['innocent', 1], distract: ['distract', 1], pleased: ['pleased', 1], offended: ['offended', 1], cheat: ['cheat', 1], away: ['away', 0.3], turn: ['suspicious', 0.4], winHand: ['loseHand', 0.7], loseHand: ['winHand', 0.7] }
let last = -9
function speak(m: Moment, always = false) { if (!always && time - last < 3) return; const id = RIVALS[duel.table].id, s = line(id, m); if (!s) return; last = time; hud.say(s); audio.voice(id, s.length) }
function events(d: Duel) {
  for (const e of d.events.splice(0)) {
    log.push({ t: d.t, type: e.type }); audio.event(e, { table: d.table, suspicion: d.suspicion }); hud.event(e, d)
    const s = SAYS[e.type]; if (s && Math.random() < s[1]) speak(e.type === 'winHand' && (e.n ?? 0) >= 120 ? 'bigHand' : s[0], s[1] === 1)
    if (e.type === 'bust') speak(e.who === 'me' ? 'myBust' : 'bust', true); if (e.type === 'win') speak('lost', true); if (e.type === 'lose' && !d.caught) speak('won', true); if (e.type === 'hand' && e.n === 0) speak('greet', true)
    if (e.type === 'throw') dice.thrown(d, e.who === 'him', e.dice!)
    if (e.type === 'away') rival.away(); if (e.type === 'seen') { shake(0.7); rival.jump = 1 }
    if (e.type === 'hop') dice.hop(e.i!, 1); if (e.type === 'cheat' && e.kind === 'thump') { shake(0.8); for (let i = 0; i < 5; i++) dice.hop(i, 0.5 + Math.random() * 0.5, true) }
    if (e.type === 'handsUp') leanIn(1); if (e.type === 'sorry' || e.type === 'hand') leanIn(0)
  }
}
let before = performance.now()
function frame(now: number) {
  const dt = Math.min(0.05, (now - before) / 1000); before = now
  if (!paused) {
    const n = Math.max(1, Math.round(speed)) * (hand.hurry ? 3 : 1)
    for (let i = 0; i < n; i++) { bot?.drive(duel, dt); step(duel, dt); events(duel); dice.update(duel, dt) }
    time += dt; rival.update(duel, dt, time); hud.update(duel, dt); hud.hint(duel, hand.die, hand.dir)
  }
  moveSet(time, duel.suspicion, settings.reduced); moveCamera(dt, time); audio.tick(duel.suspicion); renderer.render(scene, camera); requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
Object.assign(window, { __game: { get duel() { return duel }, get state() { return { ready: true, table: duel.table, hand: duel.hand, phase: duel.phase, turn: duel.phase === 'mine' || duel.phase === 'roll' ? 'me' : 'him', throwsLeft: duel.me.left, score: myCount(duel).total, rivalScore: duel.told, matches: duel.matches[0], rivalMatches: duel.matches[1], suspicion: duel.suspicion, eyes: duel.eyes.on, tricksLeft: duel.tricks } }, act: send, log, face: () => rival.box(), where: (i: number) => { const s = spot(i); return onPage(s.x, s.y, s.z + (duel.me.kept[i] ? 0.5 : 0)) }, setBot: (k: 'honest' | 'careful' | 'reckless' | null) => { bot = k && new Bot(k, Math.random) }, speed: (n: number) => { speed = n }, set: (d: Duel) => { duel = d; dice.clear() } } })
