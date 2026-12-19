// SPOOK HEIST: the loop, the input, the HUD, the menus, saving, and the scenes between rooms.
import '@fontsource/patrick-hand'
import '@fontsource/chewy'
import './style.css'
import { tune } from './tuning.ts'
import { create, noInput, step, STEP, view, nearestUsable, phase } from './sim.ts'
import type { Input, Sim, Ev } from './sim.ts'
import { FLOOR_H, LEVELS } from './levels.ts'
import { copy, fill } from './strings.ts'
import { drawRoom } from './draw.ts'
import * as art from './art.ts'
import type { Cam } from './draw.ts'
import { setBoil } from './pen.ts'
import * as scenes from './scenes.ts'
import { sound } from './audio.ts'
import { manual } from './manual.ts'

const canvas = document.getElementById('view') as HTMLCanvasElement
const ctx = canvas.getContext('2d')!
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const hud = $('hud'), screen = $('screen')
const touch = matchMedia('(pointer: coarse)').matches
document.body.classList.toggle('touch', touch)

// ---------- saving ----------
interface Save { unlocked: number; stars: boolean[][]; manual?: boolean; guided?: boolean }
const SAVE_KEY = 'spook-heist:save'
function load(): Save {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? ''); if (s && Array.isArray(s.stars)) return s } catch {}
  return { unlocked: 0, stars: LEVELS.map(() => [false, false, false]) }
}
let save = load()
function store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)) } catch {} }

// ---------- state ----------
type Mode = 'title' | 'play' | 'pause' | 'scene' | 'card'
let mode: Mode = 'title'
let sim: Sim = create(0)
let input: Input = noInput()
let speed = 1
let clock = 0 // seconds since load, real time scaled by speed
let acc = 0
const state: Record<string, unknown> = {}
const events: Ev[] = []
let hintT = 0
let shake = 0

// A queue of scenes between rooms: each draws itself for `dur` seconds, then the next one starts.
interface Scene { dur: number; t: number; draw: (ctx: CanvasRenderingContext2D, p: number, w: number, h: number) => void; start?: () => void; end?: () => void }
let queue: Scene[] = []
function play(...list: Scene[]) { queue.push(...list); if (mode !== 'scene') { mode = 'scene'; queue[0].start?.() } }

// ---------- camera ----------
// The whole building always fits the hole the HUD leaves (#stage): every guard, prop and the monster stay in
// view at once, which matters more in a game of timing patrols than a close-up. On a phone in portrait it fits
// the width; the HUD sits above and below it and never on it.
let camX = 0
const stageEl = $('stage')
let stageBox = { x: 0, y: 0, w: 0, h: 0 }
function measure() {
  const r = stageEl.getBoundingClientRect()
  if (r.width > 40 && r.height > 40) stageBox = { x: r.left, y: r.top, w: r.width, h: r.height }
  fitName()
}
new ResizeObserver(measure).observe(stageEl)
addEventListener('resize', measure)
let film: { x: number; y: number; span: number } | null = null // a fixed close-up, for the manual's films
function camFor(s: Sim, w: number, h: number, _focus: number | null): Cam {
  if (film) { const sc = w / film.span; return { s: sc, ox: w / 2 - film.x * sc, oy: h / 2 + film.y * sc } }
  const L = s.level
  const b = stageBox.w ? stageBox : { x: 8, y: 70, w: w - 16, h: h - 190 }
  // the roof peaks 2.3 m over the top floor and its eaves stick out 1.5 m each side; the ground is 0.7 m deep
  const H = L.floors.length * FLOOR_H + 3.0, W = L.width + 3.0
  const sc = Math.min(b.w / W, b.h / H)
  return { s: sc, ox: b.x + (b.w - L.width * sc) / 2, oy: b.y + (b.h + H * sc) / 2 - 0.7 * sc }
}
function fitName() {
  const el = $('roomName')
  el.style.fontSize = ''
  let f = parseFloat(getComputedStyle(el).fontSize)
  while (el.scrollWidth > el.clientWidth + 0.5 && f > 11) { f -= 1; el.style.fontSize = f + 'px' }
}
void document.fonts?.ready.then(measure)

// ---------- the room ----------
function startRoom(room: number, carry?: { seen: number; roomTime: number }) {
  sim = create(room, carry)
  input = noInput()
  hintT = 0; gd = { t: 0, acted: false, pick: null, pickT: -9 }
  if (!carry) camX = sim.monster.x
}

function enterRoom(room: number, from: 'title' | 'plan' | 'room') {
  const before = sim
  const w = innerWidth, h = innerHeight
  startRoom(room)
  const next = sim
  const list: Scene[] = []
  if (from !== 'room') list.push(scenes.planScene(room, save.stars, 3.2))
  list.push({
    dur: 1.4, t: 0,
    draw: (c, p) => {
      if (from === 'room') scenes.wallSlide(c, p, w, h, (cc) => drawRoom(cc, before, camFor(before, w, h, camX), clock), (cc) => drawRoom(cc, next, camFor(next, w, h, next.monster.x), clock))
      else scenes.planToRoom(c, p, room, w, h, (cc) => drawRoom(cc, next, camFor(next, w, h, next.monster.x), clock), save.stars)
    },
    end: () => { mode = 'play'; showHud(true) },
  })
  showHud(false)
  play(...list)
}

function restartAfterSeen() {
  const old = sim
  const w = innerWidth, h = innerHeight
  let swapped = false
  play({
    dur: 1.3, t: 0,
    draw: (c, p) => {
      if (p > 0.5 && !swapped) { swapped = true; startRoom(old.room, { seen: old.seen, roomTime: old.roomTime }) }
      const s = swapped ? sim : old
      drawRoom(c, s, camFor(s, w, h, s.monster.x), clock)
      scenes.shutter(c, p, w, h)
    },
    end: () => { mode = 'play' },
  })
}

function wonRoom() {
  const s = sim
  const best = save.stars[s.room]
  save.stars[s.room] = best.map((b, i) => b || s.stars[i])
  save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length - 1, s.room + 1))
  if (s.room === 0) save.guided = true
  if (s.room === LEVELS.length - 1) save.unlocked = LEVELS.length - 1
  store()
  sound.won()
  const w = innerWidth, h = innerHeight
  showHud(false)
  play(
    { dur: 0.9, t: 0, draw: (c, p) => scenes.zoomToVent(c, p, w, h, s, (cc, cam) => drawRoom(cc, s, cam, clock), camFor(s, w, h, camX)) },
    { dur: 2.6, t: 0, draw: (c, p) => scenes.ductCrawl(c, p, w, h, s.room) },
    { dur: 1.4, t: 0, draw: (c, p) => scenes.planScene(s.room, save.stars, 1.4, true).draw(c, p, w, h), end: () => card(s) },
  )
}

// ---------- the loop ----------
let last = performance.now()
function frame(now: number) {
  const real = Math.min(0.1, (now - last) / 1000)
  last = now
  const dt = real * speed
  clock += dt
  setBoil(clock)
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight
  if (mode === 'play') {
    acc += dt
    let steps = 0
    while (acc >= STEP && steps < 2400) {
      acc -= STEP; steps++
      readKeys()
      if (driver) { const want = driver(view(sim)); if (want) Object.assign(input, want) }
      step(sim, input, tune)
      input.interact = false; input.trigger = false; input.target = null; input.act = null
      for (const e of sim.events) { events.push(e); react(e) }
      if (sim.caught && sim.caught.t >= tune.caughtTime) { restartAfterSeen(); break }
      if (sim.won) { wonRoom(); break }
    }
    if (events.length > 200) events.splice(0, events.length - 200)
  } else acc = 0
  if (mode === 'scene' && queue.length) {
    const sc = queue[0]
    sc.t += dt
    if (sc.t >= sc.dur) { queue.shift(); sc.end?.(); if (queue.length) queue[0].start?.(); else if (mode === 'scene') mode = 'play' }
  }
  sound.update(dt, sim, mode === 'play' || mode === 'scene')
  if (mode === 'play') { gd.t += dt; guide = steer() } else guide = null
  render(w, h, real)
  Object.assign(state, view(sim), { mode, scene: queue.length, unlocked: save.unlocked, speed, guide: guide?.step ?? null })
  updateHud()
  requestAnimationFrame(frame)
}

function render(w: number, h: number, real: number) {
  const dpr = Math.min(2, devicePixelRatio || 1)
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr) }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  scenes.backdrop(ctx, w, h, clock)
  if (mode === 'title') { scenes.title(ctx, w, h, clock); return }
  if (mode === 'scene' && queue.length) { const sc = queue[0]; sc.draw(ctx, Math.min(1, sc.t / sc.dur), w, h); return }
  if (mode === 'card') { scenes.planScene(sim.room, save.stars, 1, true).draw(ctx, 1, w, h); return }
  camX += (sim.monster.x - camX) * Math.min(1, real * 4)
  const cam = camFor(sim, w, h, camX)
  shake = Math.max(0, shake - real * 2.5)
  const sx = (Math.random() - 0.5) * shake * 10 * tune.shake, sy = (Math.random() - 0.5) * shake * 10 * tune.shake
  ctx.save(); ctx.translate(sx, sy)
  drawRoom(ctx, sim, cam, clock)
  ctx.restore()
  if (guide?.at && !film) pointAt(ctx, cam, guide.at, clock)
  lastCam = cam
}
let lastCam: Cam = { s: 30, ox: 0, oy: 0 }

function react(e: Ev) {
  sound.event(e, sim)
  art.onEvent(sim, e.type, e.id, e.n)
  if (e.type === 'fire') shake = Math.min(1, shake + 0.35 + (e.n ?? 1) * 0.05)
  if (e.type === 'flee') shake = Math.min(1.2, shake + 0.6)
  if (e.type === 'seen') shake = 0.8
}

// ---------- input ----------
const held = new Set<string>()
addEventListener('keydown', (e) => {
  if (e.repeat) return
  held.add(e.code)
  if (mode === 'play') {
    gd.acted = true
    if (e.code === 'KeyE' || e.code === 'Enter') input.interact = true
    if (e.code === 'Space') { input.trigger = true; e.preventDefault() }
    if (e.code === 'Escape' || e.code === 'KeyP') pauseMenu()
  } else if (mode === 'pause' && (e.code === 'Escape' || e.code === 'KeyP') && !screen.querySelector('.manual')) resume()
  sound.unlock()
})
addEventListener('keyup', (e) => held.delete(e.code))
addEventListener('blur', () => held.clear())
let testInput: Partial<Input> | null = null
let driver: ((v: ReturnType<typeof view>) => Partial<Input> | null) | null = null
function readKeys() {
  const left = held.has('KeyA') || held.has('ArrowLeft'), right = held.has('KeyD') || held.has('ArrowRight')
  const up = held.has('KeyW') || held.has('ArrowUp'), down = held.has('KeyS') || held.has('ArrowDown')
  input.moveX = (right ? 1 : 0) - (left ? 1 : 0)
  input.climb = (up ? 1 : 0) - (down ? 1 : 0)
  if (testInput) {
    Object.assign(input, testInput)
    testInput = { moveX: testInput.moveX ?? 0, climb: testInput.climb ?? 0 }
    if (!testInput.moveX && !testInput.climb) testInput = null
  }
}

canvas.addEventListener('pointerdown', (e) => {
  sound.unlock()
  if (mode !== 'play') return
  gd.acted = true
  const cam = lastCam
  const x = (e.clientX - cam.ox) / cam.s, y = (cam.oy - e.clientY) / cam.s
  const floor = Math.floor(y / FLOOR_H)
  if (floor < 0 || floor >= sim.level.floors.length) return
  const f = sim.level.floors[floor]
  const prop = sim.traps.filter((t) => (t.floors ?? [t.floor]).includes(floor) && Math.abs(t.x - x) < (t.kind === 'dino' ? 3 : Math.max(0.9, 20 / cam.s)) && !t.spent).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]
  const pc = sim.level.piece
  if (pc.floor === floor && Math.abs(pc.x - x) < Math.max(0.8, 18 / cam.s) && !sim.hasPiece) { input.act = 'case'; return }
  if (prop && !prop.armed) { input.act = prop.id; return }
  if (prop && prop.armed && sim.monster.inside === prop.id) return
  input.target = { floor, x: Math.max(f.x0 + 0.4, Math.min(f.x1 - 0.4, x)) }
})

const press = (id: string, fn: () => void) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sound.unlock(); fn() })
press('t-fire', () => { if (mode === 'play') { input.trigger = true; gd.acted = true } })
press('t-use', () => { if (mode === 'play') { input.interact = true; gd.acted = true } })
press('tipsOff', () => { save.guided = true; store() })
press('pause', () => (mode === 'play' ? pauseMenu() : resume()))
press('sound', () => { sound.toggle(); updateSoundButton() })
function updateSoundButton() { $('sound').innerHTML = sound.muted ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM17 8c2 2 2 6 0 8"/></svg>' }
updateSoundButton()

// ---------- HUD ----------
const cache: Record<string, string> = {}
function set(id: string, html: string) { if (cache[id] !== html) { cache[id] = html; $(id).innerHTML = html; if (id === 'roomName') fitName() } }
function showHud(on: boolean) { hud.classList.toggle('off', !on); if (on) measure() }
const trapName = (id: string) => (copy.traps as Record<string, string>)[sim.traps.find((t) => t.id === id)!.kind]

function updateHud() {
  if (hud.classList.contains('off')) return
  const s = sim
  set('night', fill(copy.night, { n: s.room + 1 }) + ' · ' + copy.phase[phase(s)])
  set('roomName', copy.rooms_[s.room])
  const live = [s.seen === 0, true, s.chain.count <= 1]
  set('stars', copy.stars.map((t, i) => `<li class="${live[i] ? 'on' : 'off'}${save.stars[s.room][i] ? ' got' : ''}" title="${t}"><span>★</span>${t}</li>`).join(''))
  // the queue: the next prop by name, the rest by number, on one line
  set('queue', s.queue.length ? s.queue.map((id, i) => i === 0 ? `<span class="chip first"><b>1</b><em>${trapName(id)}</em></span>` : `<span class="chip"><b>${i + 1}</b></span>`).join('') : `<span class="chip none">${copy.empty}</span>`)
  const ch = $('chain')
  ch.hidden = s.chain.length === 0
  if (s.chain.length) { ch.querySelector('b')!.textContent = fill(copy.chain, { n: s.chain.length }); (ch.querySelector('span') as HTMLElement).style.width = `${(s.chain.timer / tune.chainWindow) * 100}%` }
  // what E does here (the Prepare button says it on a phone)
  const u = nearestUsable(s)
  let prompt = ''
  if (s.monster.inside) prompt = s.traps.find((t) => t.id === s.monster.inside)!.armed ? copy.leave : trapName(s.monster.inside)
  else if (u === 'case') prompt = copy.open
  else if (u) prompt = trapName(u)
  else if (!s.hasPiece && Math.abs(s.level.piece.x - s.monster.x) < 1.2 && s.level.piece.floor === s.monster.floor) prompt = copy.needKeys
  if (s.monster.busy) prompt = ''
  $('prompt').hidden = !prompt || touch
  set('prompt', prompt && !touch ? '<kbd>E</kbd> ' + prompt : '')
  set('t-use', prompt && u ? prompt : copy.use)
  $('t-use').classList.toggle('ready', !!u || !!s.monster.inside)
  set('t-fire', `${copy.fire}${s.queue.length ? ` <b>${s.queue.length}</b>` : ''}`)
  $('t-fire').classList.toggle('ready', s.queue.length > 0)
  $('t-fire').classList.toggle('nudge', !!guide?.fire)
  // the band: night 1 says what to do next; the other nights name their guards, one at a time
  hintT += 1 / 60
  let hint = ''
  const line = (main: string, sub = '') => `<b>${main}</b>${sub ? `<small>${sub}</small>` : ''}`
  if (guide) hint = line(guide.main, guide.sub)
  else if (s.caught) hint = line(copy.seen)
  else if (s.hasPiece) hint = line(copy.toVent)
  else {
    const types = [...new Set(s.guards.map((g) => g.type))]
    const k = Math.floor(s.time / 4.5)
    if (k < types.length) hint = line(copy.guard[types[k]], copy.guardTip[types[k]])
  }
  set('hint', hint)
  $('tipsOff').hidden = !guide
  $('tipsOff').title = copy.guide.off
}

// ---------- night 1: one short instruction at a time, pointing at the thing ----------
interface Guide { step: string; main: string; sub: string; at: { floor: number; x: number; h: number } | null; fire?: boolean }
let guide: Guide | null = null
let gd: { t: number; acted: boolean; pick: string | null; pickT: number } = { t: 0, acted: false, pick: null, pickT: -9 }
const alive = (g: Sim['guards'][number]) => g.type !== 'dog' && g.state !== 'gone' && g.state !== 'flee'
function reaches(id: string) {
  const t = sim.traps.find((q) => q.id === id)!
  return sim.guards.some((g) => alive(g) && !g.transit && (t.floors ?? [t.floor]).includes(g.floor) && Math.abs(g.x - t.x) <= t.radius && !(t.sense === 'sound' && g.type === 'headphones'))
}
// a prop the monster can reach and prepare without a guard walking into it, nearest first
function safeProp(): string | null {
  const m = sim.monster
  const floorOf = sim.queue.length ? sim.traps.find((t) => t.id === sim.queue[0])!.floor : null
  const list = sim.traps.filter((t) => !t.armed && !t.spent && !t.passive && (floorOf === null || t.floor === floorOf))
    .filter((t) => !sim.guards.some((g) => g.floor === t.floor && g.type === 'headphones') || t.sense !== 'sound')
    .sort((a, b) => Math.abs(a.floor - m.floor) * 12 + Math.abs(a.x - m.x) - (Math.abs(b.floor - m.floor) * 12 + Math.abs(b.x - m.x)))
  for (const t of list.slice(0, 4)) {
    const secs = Math.abs(t.x - m.x) / 2 + Math.abs(t.floor - m.floor) * 6 + t.prep * tune.prepScale * (1 - t.work / (t.prep * tune.prepScale || 1)) + 2.5
    if (forecast({ act: t.id }, secs) === Infinity) return t.id
  }
  return null
}
function steer(): Guide | null {
  const s = sim, m = s.monster, G = copy.guide
  if (s.room !== 0 || save.guided) return null
  const P = s.level.piece, V = s.level.vent
  const at = (floor: number, x: number, h: number) => ({ floor, x, h })
  const guardNear = (floor: number, x: number) => s.guards.filter((g) => alive(g) && g.floor === floor).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]
  if (s.caught) return { step: 'seen', main: G.seen, sub: G.seenSub, at: null }
  if (s.hasPiece) return { step: 'vent', main: G.vent, sub: G.ventSub, at: at(V.floor, V.x, 1.7) }
  if (m.keys > 0) return { step: 'case', main: G.case, sub: '', at: at(P.floor, P.x, 2.3) }
  if (s.keys.length) { const k = s.keys[0]; return { step: 'keys', main: G.keys, sub: '', at: at(k.floor, k.x, 1) } }
  if (gd.t < 4.5 && !gd.acted) return { step: 'goal', main: fill(G.goal, { piece: copy.pieces[0] }), sub: G.goalSub, at: at(P.floor, P.x, 2.3) }
  if (m.busy && m.busy.what !== 'case') return { step: 'ring', main: G.ring, sub: G.ringSub, at: at(m.floor, m.x, 2.3) }
  if (s.chain.length && s.queue.length) {
    const g = s.guards.filter(alive).sort((a, b) => b.fear - a.fear)[0]
    return { step: 'chain', main: G.chain, sub: G.chainSub, at: g ? at(g.floor, g.x, 2.7) : null, fire: true }
  }
  if (s.queue.length >= 3) {
    const t = s.traps.find((q) => q.id === s.queue[0])!
    if (reaches(t.id)) return { step: 'fire', main: touch ? G.fire : G.fireKey, sub: G.fireSub, at: at(t.floor, t.x, 3.2), fire: true }
    const g = guardNear(t.floor, t.x)
    return { step: 'aim', main: G.aim, sub: G.aimSub, at: g ? at(g.floor, g.x, 2.7) : at(t.floor, t.x, 3.2) }
  }
  if (gd.t - gd.pickT > 0.5 || (gd.pick && s.traps.find((t) => t.id === gd.pick)!.armed)) { gd.pick = safeProp(); gd.pickT = gd.t }
  if (!gd.pick) { const g = guardNear(m.floor, m.x); return { step: 'wait', main: G.wait, sub: G.waitSub, at: g ? at(g.floor, g.x, 2.7) : null } }
  const t = s.traps.find((q) => q.id === gd.pick)!
  const tall = t.hide ? 2.9 : t.kind === 'painting' ? 3.6 : 2.4
  if (!s.queue.length) return { step: 'prep', main: touch ? G.prep : G.prepKeys, sub: G.prepSub, at: at(t.floor, t.x, tall) }
  return { step: 'more', main: fill(G.more, { n: 3 - s.queue.length }), sub: G.moreSub, at: at(t.floor, t.x, tall) }
}
// a bouncing hand-drawn arrow over the thing to use
function pointAt(c: CanvasRenderingContext2D, cam: Cam, p: { floor: number; x: number; h: number }, time: number) {
  const x = cam.ox + p.x * cam.s, y = cam.oy - (p.floor * FLOOR_H + p.h) * cam.s - Math.abs(Math.sin(time * 4)) * 8
  const k = Math.max(15, cam.s * 0.9)
  c.save()
  c.beginPath()
  c.moveTo(x, y); c.lineTo(x - k * 0.62, y - k * 0.7); c.lineTo(x - k * 0.24, y - k * 0.66); c.lineTo(x - k * 0.26, y - k * 1.45)
  c.lineTo(x + k * 0.26, y - k * 1.42); c.lineTo(x + k * 0.22, y - k * 0.68); c.lineTo(x + k * 0.6, y - k * 0.72); c.closePath()
  c.fillStyle = '#ffd95a'; c.strokeStyle = '#2a2238'; c.lineWidth = Math.max(2.5, k * 0.13); c.lineJoin = 'round'
  c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowOffsetY = 2; c.fill(); c.shadowColor = 'transparent'; c.stroke()
  c.restore()
}

// ---------- menus ----------
function menu(html: string, wire: Record<string, () => void>) {
  screen.innerHTML = html
  screen.hidden = false
  for (const [id, fn] of Object.entries(wire)) screen.querySelector<HTMLElement>('#' + id)?.addEventListener('click', () => { sound.unlock(); sound.click(); fn() })
}
function closeMenu() { screen.hidden = true; screen.innerHTML = '' }

function titleMenu() {
  mode = 'title'
  showHud(false)
  const any = save.stars.some((s) => s.some(Boolean))
  const rooms = LEVELS.map((_, i) => `<button class="room" id="room${i}" ${i > save.unlocked ? 'disabled' : ''}><b>${i + 1}</b><span>${copy.rooms_[i]}</span><em>${save.stars[i].map((s) => (s ? '★' : '☆')).join('')}</em></button>`).join('')
  menu(`<div class="card title"><img src="${($('logo') as HTMLImageElement).src}" alt=""><h1>${copy.title}</h1><p class="tag">${copy.tagline}</p><p>${copy.intro}</p>
    <button id="go" class="big">${any ? copy.resume : copy.play}</button>
    <button id="how">${copy.how}</button>
    <div class="rooms">${rooms}</div>
    <ul class="keys">${(touch ? [] : copy.keys).map(([k, v]) => `<li><kbd>${k}</kbd> ${v}</li>`).join('')}${touch ? `<li>${copy.touch}</li>` : ''}</ul>
    <small>${copy.credits}</small></div>`, {
    go: () => begin(Math.min(save.unlocked, firstUnfinished())),
    how: () => openManual(false, titleMenu),
    ...Object.fromEntries(LEVELS.map((_, i) => [`room${i}`, () => begin(i)])),
  })
}
// the manual opens by itself before the first night
function begin(room: number) { if (save.manual) { closeMenu(); enterRoom(room, 'title') } else openManual(false, () => enterRoom(room, 'title')) }
function openManual(reopen: boolean, then: () => void) {
  manual(screen, reopen, () => { save.manual = true; store(); closeMenu(); then() }, () => { sound.unlock(); sound.click() })
}
function firstUnfinished() { const i = save.stars.findIndex((s) => !s.some(Boolean)); return i < 0 ? 0 : i }

function pauseMenu() {
  if (mode !== 'play') return
  mode = 'pause'
  pauseCard()
}
function pauseCard() {
  menu(`<div class="card"><h2>${copy.pause}</h2><p>${copy.rooms_[sim.room]}</p><button id="resume" class="big">${copy.resume}</button><button id="how">${copy.how}</button><button id="restart">${copy.restart}</button><button id="tomenu">${copy.menu}</button></div>`, {
    resume, how: () => openManual(true, pauseCard), restart: () => { closeMenu(); mode = 'play'; restartAfterSeen() }, tomenu: () => { closeMenu(); titleMenu() },
  })
}
function resume() { closeMenu(); mode = 'play' }

function card(s: Sim) {
  mode = 'card'
  const last = s.room === LEVELS.length - 1
  menu(`<div class="card won"><small>${fill(copy.night, { n: s.room + 1 })} · ${copy.rooms_[s.room]}</small><h2>${copy.wonTitle}</h2><p>${fill(copy.wonText, { piece: copy.pieces[s.room] })}</p>
    <ol class="result">${copy.stars.map((t, i) => `<li class="${s.stars[i] ? 'on' : 'off'}"><span>★</span>${t}</li>`).join('')}</ol>
    ${last ? `<p>${copy.allDone}</p>` : ''}
    <button id="next" class="big">${last ? copy.menu : copy.next}</button><button id="again">${copy.again}</button></div>`, {
    next: () => { closeMenu(); if (last) titleMenu(); else enterRoom(s.room + 1, 'plan') },
    again: () => { closeMenu(); enterRoom(s.room, 'plan') },
  })
}

// ---------- for tests and tools ----------
function forecast(want: Partial<Input>, seconds: number, settle = 0, then: Partial<Input> | null = null, cut = Infinity) {
  const s = structuredClone(sim)
  let first: Input = { ...noInput(), ...want }, still = 0, next = then, worked = 0
  for (let t = 0; t < seconds; t += STEP) {
    step(s, first, tune)
    first = { ...noInput(), moveX: want.moveX ?? 0, climb: want.climb ?? 0 }
    if (s.caught) return t
    if (s.won) return Infinity
    const m = s.monster
    if (m.busy) worked += STEP
    still = m.route.length || m.transit || m.busy || m.goal ? 0 : still + STEP
    if (next && (still > 0.1 || worked >= cut)) { first = { ...noInput(), ...next }; next = null; still = 0; worked = -Infinity; continue }
    if (settle && still >= settle) return Infinity
  }
  return Infinity
}

function simulate(policy: (v: ReturnType<typeof view>) => Partial<Input> | null, seconds: number, until?: (v: ReturnType<typeof view>) => boolean) {
  const s = structuredClone(sim)
  let v = view(s)
  for (let t = 0; t < seconds; t += STEP) {
    if (until && until(v)) return v
    step(s, { ...noInput(), ...(policy(v) ?? {}) }, tune)
    v = view(s)
    if (s.caught) return v
  }
  return v
}

declare global { interface Window { __game: unknown } }
window.__game = {
  state,
  events,
  get level() { return sim.level },
  get sim() { return sim },
  setInput(p: Partial<Input>) { testInput = { ...(testInput ?? {}), ...p } },
  // a scripted player called before every step of the rules, whatever the speed (tests only)
  drive(fn: typeof driver) { driver = fn },
  forecast,
  simulate,
  start(room: number) { closeMenu(); queue = []; enterRoom(room, 'title') },
  skip() { while (queue.length) { const sc = queue.shift()!; sc.end?.() } if (mode === 'scene') mode = 'play' },
  menu: titleMenu,
  set speed(v: number) { speed = v },
  get speed() { return speed },
  // the manual's films: a fixed close-up on a point of the room, `span` metres wide; null goes back
  film(v: typeof film) { film = v },
  // where things are on screen, for the layout checks
  layout() {
    const c = lastCam, m = sim.monster, L = sim.level
    const H = L.floors.length * FLOOR_H, S = c.s * art.zoom(c.s)
    return {
      stage: stageBox,
      building: { x: c.ox - 1.5 * c.s, y: c.oy - (H + 2.3) * c.s, w: (L.width + 3) * c.s, h: (H + 3) * c.s },
      monster: { x: c.ox + m.x * c.s - 0.55 * S, y: c.oy - m.y * c.s - 1.6 * S, w: 1.1 * S, h: 1.6 * S },
    }
  },
  toScreen(floor: number, x: number, h = 0.8) { const c = lastCam; return { x: c.ox + x * c.s, y: c.oy - (floor * FLOOR_H + h) * c.s } },
  get guide() { return guide },
  resetSave() { save = { unlocked: 0, stars: LEVELS.map(() => [false, false, false]) }; store() },
  get save() { return save },
}

titleMenu()
requestAnimationFrame(frame)
