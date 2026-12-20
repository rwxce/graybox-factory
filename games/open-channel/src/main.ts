// OPEN CHANNEL. Boots the tape: title, the loop, pause, and window.__game for the playtest.
import '@fontsource/vt323/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import '@fontsource/caveat/latin-500.css'
import '@fontsource/barlow-condensed/latin-700.css'
import keyart from '../art/icon-source.png?inline'
import './style.css'
import { G, state, step, render, resize, sound, setMode, placePlayer, world, camera } from './game'
import { input, setInput, setupInput } from './input'
import { night, tickBackground, loadSave, clearSave, restore } from './story'
import { drive, setPlan, active as autopilotOn, unstick, type Plan } from './autopilot'
import { copy, lang } from './strings'
import { activeAnomalies, spawnAnomaly } from './fear'
import { tune } from './tuning.js'

const $ = (id: string) => document.getElementById(id)!
document.documentElement.lang = lang
;($('keyart') as HTMLImageElement).src=keyart
$('tagline').textContent = copy.tagline; $('intro').textContent = copy.intro; $('keys').textContent = copy.keys; $('pkeys').textContent = copy.keys
$('start').textContent = copy.start; $('unpause').textContent = copy.back; $('restart').textContent = copy.restart; $('again').textContent = copy.again
$('ptitle').textContent = copy.pause; $('pname').textContent = copy.teresa; $('send').textContent = copy.send
$('b-use').textContent = copy.use; $('b-torch').textContent = copy.torch; $('b-phone').textContent = copy.phone; $('b-up').textContent = copy.lookUp; $('b-mark').textContent = copy.mark
const soundLabel = () => { $('sound').textContent = copy.sound + ': ' + (sound.enabled ? 'ON' : 'OFF') }
soundLabel()
const saved = loadSave()
if (saved) { const b = $('resume') as HTMLButtonElement; b.hidden = false; b.textContent = copy.resume.replace('{c}', copy.chapters[saved.chapter]) }

let story: Generator | null = null
function begin(from: number, savedGame?: any) {
  sound.start()
  if (savedGame) restore(savedGame); else clearSave()
  $('title').hidden = true; $('end').hidden = true
  document.body.classList.add('playing')
  G.running = true; state.running = true
  story = night(from)
  if (from === 0) placePlayer('car', 0)
}
$('start').addEventListener('click', () => { begin(0); if (!input.touched && matchMedia('(pointer: fine)').matches) $('view').requestPointerLock?.()?.catch?.(() => {}) })
$('resume').addEventListener('click', () => saved && begin(saved.chapter, saved))
$('again').addEventListener('click', () => { clearSave(); location.reload() })
$('restart').addEventListener('click', () => { clearSave(); location.reload() })
$('unpause').addEventListener('click', () => pause(false))
$('sound').addEventListener('click', () => { sound.setEnabled(!sound.enabled); soundLabel() })
$('stow').addEventListener('click', () => { input.phone = true })
$('send').addEventListener('click', (e) => { e.stopPropagation(); input.use = true })
$('notify').addEventListener('click', (e) => { e.stopPropagation(); input.phone = true })
$('b-use').addEventListener('click', (e) => { e.stopPropagation(); input.use = true })
$('b-torch').addEventListener('click', (e) => { e.stopPropagation(); input.torch = true })
$('b-mark').addEventListener('click', (e) => { e.stopPropagation(); input.mark = true })
$('b-phone').addEventListener('click', (e) => { e.stopPropagation(); input.phone = true })
$('b-up').addEventListener('click', (e) => { e.stopPropagation(); input.back = true })
$('b-pause').addEventListener('click', (e) => { e.stopPropagation(); pause(true) })
$('page').addEventListener('click', () => { input.use = true })
function pause(p: boolean) {
  if (!G.running || state.finished) return
  G.paused = p; $('pause-menu').hidden = !p; sound.pause(p)
  if (p && document.pointerLockElement) document.exitPointerLock()
}
setupInput($('view'), () => pause(!G.paused), () => G.running && !G.paused)
document.addEventListener('visibilitychange', () => { if (document.hidden && G.running && !autopilotOn()) pause(true) })
addEventListener('error', () => { state.errors++ })
addEventListener('unhandledrejection', () => { state.errors++ })
addEventListener('resize', resize)
resize()

let turbo = 1, last = performance.now()
function tick(dt: number) {
  if (autopilotOn()) drive(dt)
  if (story && G.running) { if (story.next().done) story = null; tickBackground() }
  step(dt)
  unstick(dt)
}
function frame(now: number) {
  requestAnimationFrame(frame)
  const real = Math.min(0.1, (now - last) / 1000); last = now
  if (G.paused || !G.running) return
  try {
    if (turbo > 1) { sound.quiet = true; for (let i = 0; i < turbo; i++) tick(1 / 30) }
    else { sound.quiet = false; let left = real; while (left > 1e-4) { const d = Math.min(left, 1 / 30); tick(d); left -= d } }
    render()
  } catch (e) { state.errors++; console.error(e) }
}
requestAnimationFrame(frame)
state.ready = true

declare global { interface Window { __game: any } }
window.__game = {
  state, G, setInput, world, camera,
  start: (from = 0) => begin(from),
  autopilot: (plan: Plan | null) => setPlan(plan),
  turbo: (n: number) => { turbo = Math.max(1, Math.floor(n)) },
  mode: (m: any) => setMode(m),
  tune,
  anoms: () => activeAnomalies().map((a) => a.id),
  spawn: (id?: string) => spawnAnomaly(G as any, id),
}
