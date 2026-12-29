import './style.css'
import { View } from './view.ts'
import { loadArt } from './art.ts'
import { createWorld, step, snapshot, nextWorld, hideYaw, STEP, type World } from './sim.ts'
import { inp, setInput, setupInput, applyLook, releaseKeys } from './input.ts'
import { setupHud, updateHud, onEvent, sub } from './hud.ts'
import { Bot } from './autopilot.ts'
import { sound } from './audio.ts'
import { S, t, lang } from './strings.ts'
import { tune } from './tuning.ts'

const $ = (id: string) => document.getElementById(id)!
const canvas = $('view') as HTMLCanvasElement
const view = new View(canvas)
const SAVE = 'nighthex.save'
type Save = { night: number; known: World['known']; graces: number; seed: number }
const load = (): Save | null => { try { return JSON.parse(localStorage.getItem(SAVE) || 'null') } catch { return null } }
const store = (s: Save | null) => { try { s ? localStorage.setItem(SAVE, JSON.stringify(s)) : localStorage.removeItem(SAVE) } catch {} }

// how much of the camera's shake the player wants; with none, the words, the sounds and the red picture still tell
const SHAKES = { full: 1, less: 0.4, none: 0 }
type Shake = keyof typeof SHAKES
const SHAKE = 'nighthex.shake'
let shake: Shake = 'full'
try { const s = localStorage.getItem(SHAKE); if (s && Object.hasOwn(SHAKES, s)) shake = s as Shake } catch {}
view.shakeSize = SHAKES[shake]

let world: World = createWorld(0, 1)
let screen: 'title' | 'play' | 'pause' | 'card' = 'title'
let bot: Bot | null = null, turbo = 1, acc = 0, cardAction: (() => void) | null = null
let eventsSeen = 0, howTo = 0, settle = 0, wasHidden = false
const PEEK = 65 * Math.PI / 180 // fixed: how far you can turn your head while hidden behind a curtain

// ---------- screens ----------
function texts() {
  document.documentElement.lang = lang
  $('ttitle').innerHTML = 'NIGHT<br>HEX'; $('tagline').textContent = S.tagline; $('intro').textContent = S.intro; $('keys').textContent = S.keys
  $('start').textContent = S.start; $('ptitle').textContent = S.pause; $('unpause').textContent = S.unpause; $('restart').textContent = S.restart; $('pkeys').textContent = S.keys
  const s = load(); const r = $('resume'); r.hidden = !s; if (s) r.textContent = t('resume', { n: s.night + 1 })
  soundLabel(); shakeLabel()
}
function soundLabel() { $('sound').textContent = t('sound', { on: sound.on ? S.on : S.off }) }
function shakeLabel() { $('shake').textContent = t('shake', { size: S[shake] }) }
function show(id: string | null) { for (const x of ['title', 'card', 'pause-menu']) ($(x) as HTMLElement).hidden = x !== id; $('hud').classList.toggle('off', id === 'title') }

export function start(night = 0, seed = Math.floor(Math.random() * 1e6), carry?: { known: World['known']; graces: number }) {
  world = createWorld(night, seed, carry ?? { known: ['gaze'], graces: tune.graces })
  inp.yaw = world.player.yaw; inp.pitch = 0; eventsSeen = 0; acc = 0
  screen = 'play'; show(null); sound.start()
  store({ night, known: world.known, graces: world.graces, seed })
  if (!$('title').hidden) $('title').hidden = true
  howTo = night === 0 ? 3.6 : 0 // after the camera lands: what the night is about
  if (!look_touch() && !bot) canvas.requestPointerLock?.()?.catch?.(() => {})
}
const look_touch = () => document.body.classList.contains('touch')
function fadeIn() { const f = $('fade'); f.style.transition = 'none'; f.style.opacity = '1'; requestAnimationFrame(() => { f.style.transition = 'opacity 1.4s'; f.style.opacity = '0' }) }

function card(small: string, title: string, text: string, button: string, action: () => void) {
  screen = 'card'; releaseKeys(); document.exitPointerLock?.()
  $('csmall').textContent = small; $('ctitle').textContent = title; $('ctext').textContent = text; $('cgo').textContent = button
  cardAction = action; show('card'); ($('cgo') as HTMLButtonElement).focus()
}
function endOfNight() {
  const w = world, n = nextWorld(w)
  if (w.phase === 'caught') {
    if (n) card(t('night', { n: w.night + 1 }), S.caught, (w.caughtBy === 'lockdown' ? S.caughtLock : S.caughtGuard) + '  ' + S.graces + ': ' + w.graces, S.retry, () => start(n.night, n.seed, { known: n.known, graces: n.graces }))
    else { store(null); card(t('night', { n: w.night + 1 }), S.over, S.overText, S.again, () => start(0)) }
  } else if (w.phase === 'won') {
    const text = t('wonText', { k: w.pieces.filter((p) => p.delivered).length, s: w.stats.scares, seen: w.stats.seen })
    if (n) { store({ night: n.night, known: n.known, graces: n.graces, seed: n.seed }); card(t('nightOf', { n: w.night + 1 }), t('won', { n: w.night + 1 }), text, S.next, () => start(n.night, n.seed, { known: n.known, graces: n.graces })) }
    else { store(null); card(t('nightOf', { n: 3 }), S.finished, text + ' ' + S.finishedText, S.again, () => start(0)) }
  }
}
function pause() {
  if (screen === 'play') { screen = 'pause'; releaseKeys(); document.exitPointerLock?.(); show('pause-menu'); sound.duck(true) }
  else if (screen === 'pause') unpause()
}
function unpause() { screen = 'play'; show(null); sound.duck(false); if (!look_touch() && !bot) canvas.requestPointerLock?.()?.catch?.(() => {}) }

$('start').addEventListener('click', () => { store(null); start(0) })
$('resume').addEventListener('click', () => { const s = load(); if (s) start(s.night, s.seed, { known: s.known, graces: s.graces }) })
$('cgo').addEventListener('click', () => { const a = cardAction; cardAction = null; a?.() })
$('unpause').addEventListener('click', unpause)
$('restart').addEventListener('click', () => start(world.night, world.seed + 1, { known: world.known, graces: world.graces }))
$('sound').addEventListener('click', () => { sound.toggle(); soundLabel() })
$('shake').addEventListener('click', () => {
  const all = Object.keys(SHAKES) as Shake[]
  shake = all[(all.indexOf(shake) + 1) % all.length]; view.shakeSize = SHAKES[shake]
  try { localStorage.setItem(SHAKE, shake) } catch {}
  shakeLabel()
})
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && screen === 'play' && !bot && !look_touch()) pause() })

setupInput(canvas, {
  pause, active: () => screen === 'play', casting: () => !!world.cast,
  castKey: (k) => { inp.castKey = k }, castHit: () => { inp.castHit = true },
})
setupHud(); texts(); show('title')
// the art: grey boxes until it arrives, or for good with ?grey
if (!new URLSearchParams(location.search).has('grey')) loadArt().then((a) => view.useArt(a)).catch((e) => console.error(e))

// ---------- the loop ----------
let last = performance.now()
function frame(now: number) {
  const real = Math.min(0.1, (now - last) / 1000); last = now
  if (screen === 'play') {
    applyLook(!!world.cast)
    // hidden: turn to face out of the curtain, and only peek so far to each side
    const p = world.player
    if (p.hidden >= 0 && !wasHidden) settle = 0.7 // slipping in: turn round to face out through the gap
    wasHidden = p.hidden >= 0
    if (p.hidden >= 0) {
      const out = hideYaw(p.z), off = Math.atan2(Math.sin(inp.yaw - out), Math.cos(inp.yaw - out))
      const want = settle > 0 ? out : out + Math.max(-PEEK, Math.min(PEEK, off))
      settle -= real
      inp.yaw += Math.atan2(Math.sin(want - inp.yaw), Math.cos(want - inp.yaw)) * Math.min(1, real * 7)
      inp.pitch = Math.max(-0.5, Math.min(0.4, inp.pitch))
    }
    if (howTo > 0 && (howTo -= real) <= 0) sub(t('howTo'), 10)
    acc += real * turbo
    let n = 0
    while (acc >= STEP && n < 400) {
      if (bot) bot.drive(world, inp)
      step(world, inp); acc -= STEP; n++
      for (; eventsSeen < world.events.length; eventsSeen++) { const e = world.events[eventsSeen]; onEvent(world, e); sound.event(world, e); if (e.type === 'scare' || e.type === 'botch' || e.type === 'spotted') view.shake = 1; if (e.type === 'caught' || e.type === 'spotted') view.hurt = 1 }
      if (world.events.length >= 200) { world.events.length = 0; eventsSeen = 0 }
      if (world.phase !== 'play') break
    }
    if (world.phase !== 'play' && world.phaseT === 0) { world.phaseT = 0.001; setTimeout(endOfNight, bot ? 50 : 1600) }
    sound.update(world, real)
  }
  view.update(world, real, screen === 'play')
  updateHud(world, real)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

// ---------- for tests and the control panel ----------
declare global { interface Window { __game: any } }
window.__game = {
  get state() { return { ...snapshot(world), screen, ready: true } },
  get world() { return world },
  get view() { return view },
  setInput, tuning: tune, start, pause,
  next: () => { const a = cardAction; cardAction = null; a?.() },
  autopilot: (on = true) => { bot = on ? new Bot() : null },
  turbo: (n: number) => { turbo = n },
}
