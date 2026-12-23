// The cockpit glass: gauges, radio, scan cards, menus, and the overlay that marks things in the water.
import * as THREE from 'three'
import { isMuted } from './audio'
import { SPECIES, type Species } from './fauna'
import { copy, lang } from './strings'
import { metres } from './terrain'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const hud = $('hud'), panel = $<HTMLDialogElement>('panel'), overlay = $<HTMLCanvasElement>('overlay'), g2 = overlay.getContext('2d')!
const SOUND_ON = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>'
const SOUND_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5"/></svg>'

export function setupHUD() {
  document.documentElement.lang = lang
  document.title = 'FOSCA · ' + copy.tagline
  $('hullName').textContent = copy.hull; $('powerName').textContent = copy.power
  $('pause').setAttribute('aria-label', copy.pause)
  $('sound').setAttribute('aria-label', copy.sound)
  for (const [id, text] of [['t-boost', copy.boost], ['t-lamp', copy.lamp], ['t-flare', copy.flare], ['t-sonar', copy.sonar]]) $(id).textContent = text
  $('t-up').setAttribute('aria-label', copy.up); $('t-down').setAttribute('aria-label', copy.down)
  soundIcon()
}
export const soundIcon = () => { $('sound').innerHTML = isMuted() ? SOUND_OFF : SOUND_ON }
export const showHUD = (show: boolean) => { hud.hidden = !show }

let lastGoal = ''
export function setGoal(title: string, detail: string) {
  if (title + detail === lastGoal) return
  lastGoal = title + detail
  $('goal').firstElementChild!.textContent = title
  $('goal').lastElementChild!.textContent = detail
}
// On a phone the beacon lights by itself, and the goal fills up while it does.
export const goalProgress = (progress: number) => $('goal').style.setProperty('--p', String(progress))
const DEEPEST = 1060
let tools = -1
export function setGauges(y: number, limit: number, hull: number, power: number, pearls: number, combo: number, flares: number, zone: number, beacons: number) {
  const m = metres(y)
  $('depth').querySelector('output')!.textContent = m + ' m'
  $('mark').style.top = Math.min(100, (m / DEEPEST) * 100) + '%'
  const lim = $('limit')
  lim.hidden = limit < -9000
  lim.style.top = Math.min(100, (metres(limit) / DEEPEST) * 100) + '%'
  lim.firstElementChild!.textContent = copy.limit + ' ' + metres(limit) + ' m'
  $<HTMLMeterElement>('hull').value = hull; $<HTMLMeterElement>('power').value = power
  $('pearls').textContent = combo > 1 ? `${pearls}  ×${combo}` : String(pearls)
  $('pearls').classList.toggle('hot', combo > 1)
  $('flareCount').textContent = flares < 0 ? '' : '✦'.repeat(flares) + '·'.repeat(3 - flares)
  // tools appear on the touch pad as the station unlocks them
  if (tools !== beacons) { tools = beacons; $('t-boost').hidden = beacons < 1; $('t-flare').hidden = beacons < 2 }
  $('zone').textContent = copy.zones[zone]
}

export function prompt(html: string | null, progress = 0) {
  const p = $('prompt')
  p.hidden = !html
  if (html && p.dataset.html !== html) { p.innerHTML = html; p.dataset.html = html }
  p.style.setProperty('--p', String(progress))
}
export function alert(text: string | null) {
  const a = $('alert')
  a.hidden = !text
  if (text) a.textContent = text
}

// Radio: one line at a time, typed out, queued.
const queue: string[] = []
let radioUntil = 0, typing = 0, line = ''
export function radio(key: keyof typeof copy.radio) { queue.push(copy.radio[key]) }
export function updateRadio(time: number, dt: number, tick: () => void) {
  const box = $('radio')
  if (!line && queue.length && time > radioUntil) {
    line = queue.shift()!; typing = 0
    box.hidden = false
    box.firstElementChild!.textContent = copy.radioName
  }
  if (!line) { if (time > radioUntil && !box.hidden) box.hidden = true; return }
  const before = Math.floor(typing)
  typing = Math.min(line.length, typing + dt * 46)
  if (Math.floor(typing) !== before) {
    box.lastElementChild!.textContent = line.slice(0, Math.floor(typing))
    if (Math.floor(typing) % 3 === 0) tick()
  }
  if (typing >= line.length) { radioUntil = time + 2.6 + line.length * 0.045; line = '' }
}

let cardTimer = 0, titleTimer = 0
export function card(kicker: string, title: string, text: string) {
  const c = $('card')
  c.children[0].textContent = kicker; c.children[1].textContent = title; c.children[2].textContent = text
  c.classList.toggle('long', text.length > 36) // a phone shows only the title of a long one; the journal keeps the text
  c.hidden = true; void c.offsetWidth; c.hidden = false
  clearTimeout(cardTimer)
  cardTimer = window.setTimeout(() => { c.hidden = true }, 6500)
}
export function titleCard(kicker: string, title: string) {
  const c = $('title-card')
  c.children[0].textContent = kicker; c.children[1].textContent = title
  c.hidden = true; void c.offsetWidth; c.hidden = false
  clearTimeout(titleTimer)
  titleTimer = window.setTimeout(() => { c.hidden = true }, 4700)
}
export const veil = (opacity: number, colour = '#eafcff', seconds = 1.6) => {
  const v = $('veil')
  v.style.transitionDuration = seconds + 's'; v.style.background = colour; v.style.opacity = String(opacity)
}

// ---------- menus
type Actions = { start: () => void; resume: () => void; restart: () => void; canContinue: boolean; scanned: Species[] }
const keysHTML = () => `<div class="keys">${copy.keys.map(([k, v]) => `<kbd>${k}</kbd><span>${v}</span>`).join('')}</div>`
function open(html: string) {
  panel.innerHTML = `<section>${html}</section>`
  if (!panel.open) panel.showModal()
  ;(panel.querySelector('button.go') as HTMLElement | null)?.focus()
}
export const closePanel = () => { if (panel.open) panel.close() }
export const panelOpen = () => panel.open
const bind = (id: string, fn: () => void) => panel.querySelector<HTMLElement>('#' + id)?.addEventListener('click', fn)

export function titleScreen(a: Actions, isTouch: boolean) {
  open(`<p class="tag">${copy.tagline}</p><h1>FOSCA</h1><p>${copy.intro}</p>
    <div class="row">${a.canContinue ? `<button class="go" id="resume">${copy.resume}</button><button id="start">${copy.restart}</button>` : `<button class="go" id="start">${copy.start}</button>`}<button id="log">${copy.journal}</button></div>
    ${isTouch ? `<p style="font-size:14px">${copy.touch}</p>` : keysHTML()}`)
  bind('start', a.start); bind('resume', a.resume); bind('log', () => journal(a, () => titleScreen(a, isTouch)))
}
export function pauseScreen(a: Actions, isTouch: boolean) {
  open(`<p class="tag">FOSCA</p><h2>${copy.pause}</h2>
    <div class="row"><button class="go" id="resume">${copy.resume}</button><button id="log">${copy.journal}</button><button id="start">${copy.restart}</button></div>
    ${isTouch ? `<p style="font-size:14px">${copy.touch}</p>` : keysHTML()}`)
  bind('resume', a.resume); bind('start', a.restart); bind('log', () => journal(a, () => pauseScreen(a, isTouch)))
}
function journal(a: Actions, back: () => void) {
  open(`<p class="tag">${a.scanned.length} / ${SPECIES.length}</p><h2>${copy.journal}</h2><div class="log">${SPECIES.map((id) => (a.scanned.includes(id)
    ? `<article class="new"><b>${copy.species[id][0]}</b><span>${copy.species[id][1]}</span></article>`
    : `<article><b>? ? ?</b><span>${copy.unknown}</span></article>`)).join('')}</div><div class="row"><button class="go" id="back">${copy.back}</button></div>`)
  bind('back', back)
}
export function endScreen(a: Actions, stats: [string, string][], rank: string) {
  open(`<p class="tag">${copy.endTitle}</p><h2>${rank}</h2><p>${copy.endText}</p>
    <dl>${stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <div class="row"><button class="go" id="start">${copy.again}</button><button id="resume">${copy.free}</button><button id="log">${copy.journal}</button></div>`)
  bind('start', a.restart); bind('resume', a.resume); bind('log', () => journal(a, () => endScreen(a, stats, rank)))
}

// ---------- overlay: markers and the scan reticle, drawn over the 3D view
const v = new THREE.Vector3()
let w = 0, h = 0, ratio = 1
export function resizeOverlay() {
  ratio = Math.min(devicePixelRatio, 2)
  w = innerWidth; h = innerHeight
  overlay.width = w * ratio; overlay.height = h * ratio
}
export type Marker = { pos: THREE.Vector3; kind: 'beacon' | 'pearl' | 'capsule' | 'danger'; alpha: number; label?: string }
export function drawOverlay(camera: THREE.Camera, markers: Marker[], scan: { pos: THREE.Vector3; progress: number; label: string } | null, time: number) {
  g2.setTransform(ratio, 0, 0, ratio, 0, 0)
  g2.clearRect(0, 0, w, h)
  g2.font = '500 12px "IBM Plex Mono", monospace'
  g2.textAlign = 'center'
  for (const m of markers) {
    v.copy(m.pos).project(camera)
    const behind = v.z > 1
    let x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h
    const colour = m.kind === 'beacon' ? '255,196,107' : m.kind === 'capsule' ? '255,138,216' : m.kind === 'danger' ? '255,106,90' : '255,226,150'
    g2.globalAlpha = m.alpha
    if (m.kind === 'pearl') {
      if (behind || x < 0 || x > w || y < 0 || y > h) continue
      g2.fillStyle = `rgb(${colour})`
      g2.beginPath(); g2.arc(x, y, 2.2, 0, 6.283); g2.fill()
      continue
    }
    const pad = 54, off = behind || x < pad || x > w - pad || y < pad + 40 || y > h - pad
    if (off) {
      // pin to the edge with an arrow pointing the way
      let dx = x - w / 2, dy = y - h / 2
      if (behind) { dx = -dx; dy = -dy }
      const s = Math.min((w / 2 - pad) / Math.abs(dx || 1e-3), (h / 2 - pad - 20) / Math.abs(dy || 1e-3))
      x = w / 2 + dx * s; y = h / 2 + dy * s
      const a = Math.atan2(dy, dx)
      g2.save(); g2.translate(x, y); g2.rotate(a)
      g2.fillStyle = `rgb(${colour})`
      g2.beginPath(); g2.moveTo(16, 0); g2.lineTo(-6, -9); g2.lineTo(-1, 0); g2.lineTo(-6, 9); g2.closePath(); g2.fill()
      g2.restore()
    } else {
      const r = 11 + Math.sin(time * 3) * 1.5
      g2.strokeStyle = `rgb(${colour})`; g2.lineWidth = 2
      g2.save(); g2.translate(x, y); g2.rotate(Math.PI / 4); g2.strokeRect(-r / 2, -r / 2, r, r); g2.restore()
    }
    if (m.label) { g2.fillStyle = `rgb(${colour})`; g2.fillText(m.label, x, y + (off ? 30 : 28)) }
  }
  g2.globalAlpha = 1
  if (scan) {
    v.copy(scan.pos).project(camera)
    if (v.z < 1) {
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h, r = 34
      g2.lineWidth = 2; g2.strokeStyle = 'rgba(107,255,230,.35)'
      for (let i = 0; i < 4; i++) { g2.beginPath(); g2.arc(x, y, r, i * 1.571 + 0.25 + time, i * 1.571 + 1.32 + time); g2.stroke() }
      g2.strokeStyle = '#6bffe6'; g2.lineWidth = 4
      g2.beginPath(); g2.arc(x, y, r + 8, -1.571, -1.571 + scan.progress * 6.283); g2.stroke()
      g2.fillStyle = '#6bffe6'; g2.fillText(scan.label, x, y + r + 30)
    }
  }
}
