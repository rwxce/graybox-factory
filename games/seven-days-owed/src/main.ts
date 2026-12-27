import './style.css'
import { createSound } from './audio.ts'
import { drawPointer, grab, release, setupCapture } from './capture.ts'
import { EVENTS } from './events.ts'
import { inp, pointer, releaseInput, setupInput } from './input.ts'
import { clearSave, hasSave, load, save } from './save.ts'
import { Bot } from './sim/autopilot.ts'
import { STEP, clamp, newInput, type ClassId, type Input, type World } from './sim/core.ts'
import { createWorld, enter, recalc, snapshot, step } from './sim/sim.ts'
import { makeLevel } from './sim/levels.ts'
import { varied } from './settings.ts'
import { stage } from './stage.ts'
import { tune } from './tuning.ts'
import { createUi } from './ui/ui.ts'
import { createView } from './view.ts'
import { asked, fight, fightAsked, label } from './compare.ts'
import { BLOWS, tierOf, warned, wayOf, weight } from './weight.ts'
import { at as stageAt, screen as shown } from './view/stage.ts'

const canvas = document.getElementById('game') as HTMLCanvasElement
const view = createView(canvas), sound = createSound()
let world: World = createWorld('warrior', 7), bot: Bot | null = null, turbo = 1, acc = 0, last = performance.now(), ended = false, frozen = false, inRun = false, savedAt = 0
const heard: object[] = [] // what happened, for dev/hit/film.mjs
const SAVE_EVERY = 5000, SAFE = 2 // fixed: ms of play between two saves; seconds unharmed after coming back, to find where you are
const keep = () => { if (inRun && !frozen) { save(world); savedAt = performance.now() } }

const ui = createUi(document.getElementById('ui')!, {
  play: (cls) => begin(fightAsked ? fight(fightAsked) : from(createWorld(cls, (Date.now() & 0xffffff) | 1, varied))),
  resume: () => lock(),
  hasSave, load: () => { const w = load(createWorld('warrior', 7)); if (w) { recalc(w); w.hero.safe = Math.max(w.hero.safe, SAFE); begin(w) } },
  restart: () => begin(createWorld(world.hero.cls, world.seed + 1, !!world.flags.varied)),
  quit: () => { keep(); inRun = false; releaseInput(); release() },
  choose: (i) => { inp.choose = i }, menu: () => pause(),
  sound: (k) => sound.ui(k), mute: () => { sound.toggle() },
})
// ?road=4 starts on that road, and ?road=4&place=2 in its second place, with a hero grown the way the scripted player is by then: to judge one without playing the ones before.
function from(w: World) {
  const asked = new URLSearchParams(location.search), n = (k: string, max: number) => clamp(Math.floor(Number(asked.get(k)) || 1), 1, max), day = n('road', 7), place = n('place', 3) - 1
  const b = new Bot('decent', w.seed), i = newInput(); for (let k = 0; k < 9e5 && w.phase === 'play' && (w.day < day || (w.day === day && w.step < place)); k++) { b.drive(w, i); step(w, i); w.events.length = 0 }
  return w
}
function begin(w: World) { world = w; inRun = true; ended = false; frozen = false; acc = 0; releaseInput(); ui.close(); lock() }
const touch = () => document.body.classList.contains('touch')
function lock() { if (!bot && !touch()) grab() }
function pause() { if (ui.screen !== 'play') return; keep(); releaseInput(); ui.pause(); release() }
setupInput(canvas, { active: () => ui.screen === 'play', pause, world: () => world })
// Escape frees the mouse without a key event: it does what the key does, a step back in a panel that has one, or a pause.
setupCapture(canvas, () => { if (ui.screen === 'play' && !bot && !touch() && !ui.freed()) pause() }, () => ui.screen === 'play' && !!world.choice)
const away = () => { if (ui.screen === 'play' && !bot && !frozen) { releaseInput(); ui.pause(); release() } }
addEventListener('blur', () => { keep(); away() }); addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => { if (document.hidden) { keep(); away() } }) // a phone may never bring the page back

function frame(now: number) {
  const real = Math.min(0.1, (now - last) / 1000); last = now
  const playing = ui.screen === 'play' && !frozen
  if (playing) {
    if (inp.attack || inp.roll || inp.use || (bot && turbo > 1)) view.skip() // whoever is in a hurry does not wait for the look ahead
    if (view.looking()) acc = 0 // the world waits while the goal is shown
    else if (weight.on) acc += view.clock.pass(real * turbo, !warned(world)) // the stop eats the world's own time, and gives it back later
    else if (!view.holding()) acc += real * turbo // a hit-stop holds the world still for a few frames
    for (let n = 0; n < 600; n++) {
      if (weight.on && view.clock.left > 0) { if (turbo === 1) break; acc = view.clock.pass(acc) } // a stop begins at once, and what was left of the frame waits for its end. Fast-forwarded, a frame holds many
      if (acc < STEP) break
      if (bot) bot.drive(world, inp)
      step(world, inp); acc -= STEP; view.clock.ran(STEP); if (heard.length > 2000) heard.length = 0; if (asked) heard.push(...world.events.map((e) => ({ ...e, tier: weight.on && BLOWS.has(e.type) ? tierOf(world, e) : undefined, way: weight.on ? wayOf(e) : undefined, foe: world.zones.find((z) => z.kind === e.kind && Math.hypot(z.x - e.x, z.y - e.y) < 12)?.team !== 'hero', dx: e.x - world.hero.x })))
      for (const e of world.events) { view.event(world, e); sound.event(world, e); if (e.type === 'dawn') savedAt = 0; if (e.type === 'parry' && e.kind === 'nina') ui.say('note.nina') }
      world.events.length = 0
      if (world.phase !== 'play') break
    }
    if (now - savedAt > SAVE_EVERY) keep()
    if (world.phase !== 'play' && !ended) { ended = true; clearSave(); release(); setTimeout(() => ui.end(world), bot ? 50 : 1400) }
  }
  view.draw(world, playing || frozen ? real : 0, inRun ? 'play' : 'title')
  ui.update(world, real); drawPointer(); sound.update(inRun ? world : null, ui.screen, real)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame); label()

// ---------- for tests and the control panel ----------
declare global { interface Window { __game: any } }
window.__game = {
  get state() { return { ready: true, screen: ui.screen, ...snapshot(world) } },
  get world() { return world },
  start(cls: ClassId = 'warrior', seed = 7, rules = varied) { begin(createWorld(cls, seed, rules)) },
  jump(cls: ClassId = 'warrior', seed = 7) { begin(from(createWorld(cls, seed, varied))) }, // the place the address asks for
  setInput: (p: Partial<Input>) => { Object.assign(inp, p) },
  // Test help: put the hero in a place at once.   go('lair:stag', 7)
  go(place: string, day = world.day) { world.day = day; world.choice = null; world.queue = []; world.mode = place.startsWith('lair:') ? 'lair' : 'place'; world.level = makeLevel(place, day, world.rnd); enter(world) },
  autopilot: (on = true) => { bot = on ? new Bot() : null }, turbo: (n: number) => { turbo = n },
  // The look's target shots (design/look/shots.json): the world stands still in that moment.
  view: (id: string) => { if (id === 'title') return; begin(stage(id)); frozen = true },
  screenAt: () => [Math.round(world.hero.x - view.cam.x), Math.round(world.hero.y - view.cam.y)], // where the hero stands in the picture
  markAt: () => [(world.hero.x - view.cam.x + pointer.x) * shown.k, (world.hero.y - view.cam.y + pointer.y) * shown.k], // the aiming mark, in css pixels
  feel: { seen: view.counts, heard: sound.counts, missing: () => EVENTS.filter((e) => (view.counts[e] ?? 0) !== (sound.counts[e] ?? 0)) },
  tuning: tune,
  hit: { scene(id: string) { begin(fight(id)); bot = /^(kill|pile)/.test(id) ? null : new Bot('decent', 3); heard.length = 0 }, cam: view.cam, at: () => [stageAt.x, stageAt.y], events: heard, clock: view.clock, flashes: view.flashes, weight },
}
