// The night, chapter by chapter. Each chapter is a generator: one `yield` is one step of the game, so the story
// runs the same at any speed and the playtest can fast-forward it. Every scene change is one continuous shot.
import * as THREE from 'three'
import { tune } from './tuning.js'
import {
  G, state, world as W, sound, hud, post, camera, wait, until, say, use, page, text, choose, tuneIn, objective, enable, disable,
  setClock, setMode, placePlayer, breakRule, SEAT, SEAT_YAW, groundAt, speak, chooseText,
} from './game'
import { input } from './input'
import { nodes, inside, insideShed, ground, things, TOWER, HUT } from './world'
import { figureOff, clearAnomalies, spawnAnomaly, spawnSoon, startStalk, startBehind, activeAnomalies } from './fear'
import { pages, type PageId } from './lines'
import { CALLERS, ASK, CUT, OUTCOME, answer, wrongName, sees, tr, deal } from './calls'
import { pose, type Creature } from './creature'
import { copy, langIndex } from './strings'

const SAVE = 'open-channel:save'
type Gen = Generator<unknown, any, unknown>
const near = (node: string, r: number) => Math.hypot(G.pos.x - nodes[node][0], G.pos.z - nodes[node][1]) < r
const background: Gen[] = []
const bg = (g: Gen) => { background.push(g) }
export function tickBackground() { for (let i = background.length - 1; i >= 0; i--) if (background[i].next().done) background.splice(i, 1) }
function* tween(seconds: number, f: (k: number) => void) { const t0 = G.t; for (;;) { const k = Math.min(1, (G.t - t0) / seconds); f(k * k * (3 - 2 * k)); if (k >= 1) return; yield } }
function* optional(id: string, line: Parameters<typeof say>[0]) { enable(id); while (!G.uses.has(id)) yield; G.uses.delete(id); disable(id); yield* say(line) }
function* atRadio() { if (G.mode !== 'seated' && G.mode !== 'down') { yield* use('radio') } }
function* lookUp() { G.goal = { kind: 'lookup' }; while (G.mode === 'down') yield; G.goal = { kind: 'idle' } }
function* silence(k = 1) { yield* wait(tune.silence * k) }
// Scenes inside a chapter. If the presence takes you, the tape rewinds to the start of the scene you were in, not the
// start of the chapter: you never sit through a call you have already answered. Code outside a scene must only set
// the room up, because it runs again on every rewind.
let scenesDone = 0
function* scene(n: number, body: () => Gen) { if (scenesDone >= n) return; state.scene = n; yield* body(); scenesDone = n }
// The hourly routine: read the station outside, come back, write it in the logbook.
function* weather(line: Parameters<typeof say>[0]) { W.displayWeather(line); objective('weather'); yield* use('station'); bg(say(line)) }
function* writeLog() {
  objective('log'); things.book.label = 'write'; things.book.hold = 1.65
  yield* use('book'); sound.sfx('page')
  things.book.label = 'book'; things.book.hold = 0
}
const chirp = () => sound.sfx('static')
// The logbook is ahead of you. When a line Jan wrote comes true, his line appears, in his hand, as it happens.
// n counts the timed lines of the page (the date line is not one).
function* cameTrue(id: PageId, n: number, delay = 0) {
  yield* wait(delay)
  while (G.t < (G.flags.logBusy ?? 0) || G.pageOpen) yield
  const line = pages[id][langIndex].split('\n').filter((l) => /^\d\d:\d\d/.test(l))[n]
  if (!line) return
  G.flags.logBusy = G.t + 5
  hud.logLine(copy.logHead, line); sound.sfx('page'); state.logbookTrue++
  if (!G.flags.saidLogTrue) { G.flags.saidLogTrue = true; yield* wait(3); while (G.sub) yield; yield* say('m_log') }
}
const came = (id: PageId, n: number, delay = 0) => bg(cameTrue(id, n, delay))

// ---------------- the world as each chapter finds it (also when continuing a saved tape) ----------------
const SNOW = [0.05, 0.08, 0.22, 0.34, 0.5, 0.6, 0.72] // fixed: how high the snow is on the window sill, by chapter
const DRIFT = [0, 0, 3, 9, -14, 27, -41] // fixed: minutes the phone clock is off the cabin clock, by chapter
function setup(ch: number) {
  state.chapter = ch
  W.placeCup(ch >= 3)
  G.snowLevel = SNOW[ch]; W.sill.scale.y = SNOW[ch]; G.drift = DRIFT[ch]
  G.flags.keys = ch >= 2; G.power = ch >= 2; G.radio.on = ch >= 2 && ch !== 3; G.radio.station = 0
  G.hasHandheld = ch === 3; G.hand.on = ch === 3; G.torchOn = ch === 0 || ch === 3
  W.cabinDoor.target = W.cabinDoor.open = 0; W.shedDoor.target = W.shedDoor.open = 0
  W.prints.visible = ch === 4; W.handheld.visible = ch !== 3
  W.boxLed.material = new THREE.MeshBasicMaterial({ color: ch >= 4 ? 0x30ff40 : 0xff2010 })
  W.chair.position.set(-1.3, 0, 1.35); W.hutDoorPivot.rotation.y = -0.35; W.intruder.visible = false; W.relief.visible = false; W.printsOut.visible = false
  clearAnomalies(G as any)
  W.chair2.rotation.y = 0; W.treeLight.visible = false; W.coat.visible = true; W.print.visible = false; W.boots.visible = false
  figureOff(G as any)
  // the rules in play: the cabin changes in every chapter spent inside it; batteries are fresh; the presence ebbs
  G.flags.anomaliesOn = [false, false, true, false, true, true, true][ch]; G.flags.caught = null
  G.threat = Math.min(G.threat, 0.3); G.flags.wrongAt0 = state.anomalies.wrong; G.flags.trustedFake = false; G.battery = 1; G.flags.saidLow = G.flags.saidDead = false
  G.dawn = 0; G.whisper = 0; G.engine = 0; G.flags.whiteFog = 0; G.flags.doorLocked = false
  G.flags.fetchCan = G.flags.carryCan = G.flags.lastCup = G.flags.sipping = false
  for (const t of Object.values(things)) t.on = false
  G.clockRate = 4
  state.place = ['track', 'cabin', 'cabin', 'path', 'cabin', 'cabin', 'cabin'][ch]
}
function save(ch: number) {
  state.saved = ch
  try { localStorage.setItem(SAVE, JSON.stringify({ chapter: ch, choices: state.choices, flags: { deal: G.flags.deal, wentOut: G.flags.wentOut, carKeys: G.flags.carKeys, thread: G.flags.thread ?? [] }, fear: { roomChanges: state.roomChanges, rules: state.rules, logbookPage: state.logbookPage, ownVoiceHeard: state.ownVoiceHeard, figureSeen: state.figureSeen, anomalies: state.anomalies, calls: state.calls, deaths: state.deaths }, played: G.played })) } catch {}
}
export function loadSave() { try { const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null'); return s && s.chapter > 0 && s.chapter <= 6 ? s : null } catch { return null } }
export function clearSave() { try { localStorage.removeItem(SAVE) } catch {} }
export function restore(s: any) {
  Object.assign(state.choices, s.choices ?? {}); Object.assign(G.flags, s.flags ?? {})
  if (s.fear) { state.roomChanges = { ...s.fear.roomChanges }; state.rules = [...s.fear.rules]; state.rulesBroken = state.rules.length; state.logbookPage = s.fear.logbookPage; state.ownVoiceHeard = s.fear.ownVoiceHeard; state.figureSeen = s.fear.figureSeen; if (s.fear.anomalies) state.anomalies = { ...s.fear.anomalies }; if (s.fear.calls) state.calls = { ...s.fear.calls }; state.deaths = s.fear.deaths ?? 0 }
  G.played = s.played ?? 0
}

// ---------------- transitions: never a cut ----------------
const CLOCK_AT = new THREE.Vector3(-0.05, 2.0, 2.41), WINDOW_AT = new THREE.Vector3(-1.3, 1.4, 2.6)
function* clockShot(toH: number, toM = 0) {
  state.transitions.push('clock')
  objective('')
  if (G.mode === 'walk') { setMode('seated', 1.2); yield* wait(1.2) }
  G.cine = { pos: SEAT.clone(), look: CLOCK_AT.clone(), fov: 30 }; setMode('cine', 1.4)
  yield* wait(1.6)
  const m0 = G.clockMin, m1 = (toH < 12 ? toH + 24 : toH) * 60 + toM, s0 = G.snowLevel, d = tune.transitionSeconds * 0.6
  const rate = G.clockRate; G.clockRate = 0
  yield* tween(d, (k) => { G.clockMin = m0 + (m1 - m0) * k; G.snowLevel = s0 + (SNOW[Math.min(6, state.chapter + 1)] - s0) * k; G.cine!.fov = 30 - 6 * k; G.flags.blinkPower = k > 0.45 && k < 0.5 })
  G.clockRate = rate
  G.cine.look = CLOCK_AT.clone()
  yield* tween(1.8, (k) => { G.cine!.look.lerpVectors(CLOCK_AT, WINDOW_AT, k); G.cine!.fov = 24 + 30 * k })
  yield* wait(0.8)
  setMode('seated', 1.4); yield* wait(1.4)
}
function* steamShot() {
  state.transitions.push('steam')
  objective('')
  G.flags.sipping=true
  const steam: THREE.Sprite[] = []
  const mat = new THREE.SpriteMaterial({ color: 0xdfe4ea, transparent: true, opacity: 0.0, depthWrite: false, fog: false })
  for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(mat.clone()); s.position.set(0.02 + (Math.random() - 0.5) * 0.05, -0.14, -0.34); camera.add(s); steam.push(s) }
  G.cine = { pos: camera.position.clone(), look: camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).setY(-0.6)), fov: 60 }
  setMode('cine', 1.0)
  yield* wait(0.8)
  const animate = (k: number, rise: number) => steam.forEach((s, i) => {
    const ph = ((G.t * 0.25 + i / steam.length) % 1)
    s.position.y = -0.14 + ph * rise; s.position.x = 0.02 + Math.sin(G.t + i) * 0.03 * (1 + ph * 3)
    const sc = 0.04 + ph * 0.35 * (1 + k * 3); s.scale.set(sc, sc, 1); (s.material as THREE.SpriteMaterial).opacity = (1 - ph) * (0.25 + k * 0.6)
  })
  yield* tween(tune.transitionSeconds * 0.45, (k) => { animate(k, 0.3 + k * 0.4); post.u.white.value = Math.max(0, k * 1.15 - 0.15); G.cine!.fov = 60 - k * 25 })
  // white: the steam is everywhere. Now it is fog, and you are on the path.
  G.flags.sipping=G.flags.lastCup=false
  placePlayer('p1', Math.atan2(-(nodes.p2[0] - nodes.p1[0]), -(nodes.p2[1] - nodes.p1[1])))
  G.torchOn = true; G.hand.on = true; G.hasHandheld = true; W.handheld.visible = false
  G.flags.whiteFog = 1; setMode('walk', 0)
  state.place = 'path'
  yield* tween(tune.transitionSeconds * 0.4, (k) => { animate(1 - k, 0.7); post.u.white.value = 1 - k; G.flags.whiteFog = 1 - k * 0.5 })
  for (const s of steam) camera.remove(s)
  yield* tween(4, (k) => { G.flags.whiteFog = 0.5 * (1 - k) })
  G.flags.whiteFog = 0
}
// A vertical line on screen becomes another: the radio mast becomes the needle, the needle becomes the tree line.
function* lineShot(to: 'dial' | 'trees') {
  state.transitions.push(to === 'dial' ? 'mast-needle' : 'needle-trees')
  objective('')
  const d = tune.transitionSeconds
  if (to === 'dial') {
    const back = new THREE.Vector3(nodes.p2[0] - nodes.p1[0], 0, nodes.p2[1] - nodes.p1[1]).normalize()
    const mast = new THREE.Vector3(nodes.p1[0] + back.x * 14 + back.z * 1.5, groundAt(nodes.p1[0], nodes.p1[1]) + 3.2, nodes.p1[1] + back.z * 14 - back.x * 1.5)
    void TOWER
    G.cine = { pos: camera.position.clone(), look: camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(5)), fov: 70 }; setMode('cine', 0.01)
    const l0 = G.cine.look.clone()
    yield* tween(d * 0.35, (k) => { G.cine!.look.lerpVectors(l0, mast, k); G.cine!.fov = 70 - k * 58 })
  } else {
    G.radio.freq = 5; G.cine = { pos: camera.position.clone(), look: new THREE.Vector3(-1.36, 0.95, 2.0), fov: camera.fov }; setMode('cine', 0.01)
    yield* tween(d * 0.35, (k) => { G.cine!.fov = 34 - k * 26; G.cine!.look.set(-1.36, 0.92 + k * 0.03, 2.0) })
  }
  post.freeze(); post.u.prevMix.value = 1; post.u.lineX.value = 0.5; post.u.lineW.value = 0.16
  if (to === 'dial') {
    G.radio.on = true; G.radio.freq = 5; G.power = true
    G.pos.set(-1.3, 0, 1.35); state.place = 'cabin'; G.torchOn = false; G.hand.on = false
    G.cine = { pos: new THREE.Vector3(-1.36, 1.07, 1.64), look: new THREE.Vector3(-1.36, 0.95, 2.0), fov: 6 }; setMode('cine', 0.01)
  } else {
    placePlayer('w4', Math.atan2(-(nodes.bridgeE[0] - nodes.w4[0]), -(nodes.bridgeE[1] - nodes.w4[1])))
    G.torchOn = true; G.hand.on = true; G.hasHandheld = true; state.place = 'stream'
    const eye = new THREE.Vector3(G.pos.x, G.pos.y + 1.62, G.pos.z)
    G.cine = { pos: eye, look: new THREE.Vector3(-40.5, ground(-40.5, -18) + 3, -18.5), fov: 8 }; setMode('cine', 0.01)
  }
  yield* tween(d * 0.65, (k) => { post.u.prevMix.value = 1 - k; post.u.prevZoom.value = 1 + k * 2; G.cine!.fov = (to === 'dial' ? 6 + k * 28 : 8 + k * 62) })
  post.u.prevMix.value = 0; post.u.lineW.value = 0; post.u.prevZoom.value = 1
  if (to === 'dial') { G.mode = 'cine'; setMode('down', 0.3) } else { G.yaw = Math.atan2(-(G.cine.look.x - G.pos.x), -(G.cine.look.z - G.pos.z)); G.pitch = 0.05; setMode('walk', 0.6) }
}
function* blinkShot(toH: number) {
  state.transitions.push('blink')
  objective('')
  yield* tween(1.2, (k) => { post.u.lid.value = k * 0.7 })
  yield* tween(0.8, (k) => { post.u.lid.value = 0.7 - k * 0.3 })
  yield* tween(0.9, (k) => { post.u.lid.value = 0.4 + k * 0.6 })
  setClock(toH, 0); G.snowLevel = SNOW[5]; W.sill.scale.y = SNOW[5] - 0.05
  yield* wait(0.9)
  yield* tween(0.6, (k) => { post.u.lid.value = 1 - k * 0.5 })
  yield* tween(0.4, (k) => { post.u.lid.value = 0.5 + k * 0.3 })
  yield* tween(1.4, (k) => { post.u.lid.value = 0.8 * (1 - k) })
  post.u.lid.value = 0
}
function* rewindShot() {
  state.transitions.push('rewind')
  sound.sfx('rewind'); document.getElementById('play')!.textContent = '◀◀ ' + copy.caught
  yield* tween(2.2, (k) => { post.u.rewind.value = Math.sin(k * Math.PI) })
  post.u.rewind.value = 0; document.getElementById('play')!.textContent = 'PLAY ▶'
}

// It has you. In the cabin it comes first as the lamp dying and steps on the boards behind you; then it is right
// in front of you, for less than a second. Then the tape shows you why, and rewinds.
function* caughtShot(who: THREE.Object3D, figure: boolean) {
  state.deaths++
  // what brought it: the changes you left (oldest first), the wrong marks, a false voice believed
  const missed = figure ? [] : activeAnomalies().sort((a, b) => a.at - b.at).map((a) => ({ id: a.id, obj: a.obj }))
  const wrong = state.anomalies.wrong - (G.flags.wrongAt0 ?? 0), radio = !!G.flags.trustedFake, why = G.flags.caughtWhy as string | undefined
  G.choiceOpts = null; hud.choices(null); G.pageOpen = false; hud.page(null); G.action = null; G.sub = null; objective('')
  if (G.phoneOpen) { G.phoneOpen = false; hud.phoneShow(false) }
  G.radio.station = 0; G.flags.anomaliesOn = false; G.flags.lock7 = false
  if (figure) G.flags.figure = 'pinned'
  if (!figure) {
    // the lamp goes; three steps on the boards, closer each time
    G.flags.blinkPower = true; sound.sfx('off')
    yield* wait(0.9)
    for (let i = 0; i < 3; i++) { sound.sfx('stepWood', 0.5 + i * 0.25); yield* wait(0.55 - i * 0.08) }
    yield* wait(0.35)
  }
  const C = who as Creature, eye = camera.position.clone(), dir = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize()
  C.userData.blink = 0
  const x = eye.x + dir.x * 1.05, z = eye.z + dir.z * 1.05
  pose(C, 0.3); C.position.set(x, eye.y - 1.98, z); C.rotation.set(0, Math.atan2(eye.x - x, eye.z - z), 0); C.scale.y = 1.08; C.visible = true
  G.cine = { pos: eye.clone(), look: new THREE.Vector3(x, eye.y + 0.02, z), fov: 62 }; setMode('cine', 0.08)
  for (const e of C.userData.eyes) e.material.opacity = 1
  sound.sfx('sting'); G.flicker = 1.0; G.threat = 0
  // the lights strobe; between flashes there is only its eyes
  const look = new THREE.Vector3(x, eye.y + 0.02, z)
  yield* tween(1.0, (k) => {
    G.flags.blinkPower = Math.floor(k * 13) % 3 !== 0; G.flicker = Math.max(G.flicker, 0.3)
    G.cine!.fov = 62 - k * 18; G.cine!.pos.lerpVectors(eye, look, k * 0.3)
    G.cine!.look.set(look.x + (Math.random() - 0.5) * 0.04, look.y + (Math.random() - 0.5) * 0.04, look.z)
  })
  G.flags.blinkPower = false
  C.visible = false
  yield* whyShot(eye, look, missed, wrong, radio, figure ? why : 'cabin')
  yield* rewindShot()
  if (figure) figureOff(G as any)
  G.flags.caughtWhy = undefined; G.flags.wrongAt0 = state.anomalies.wrong; G.flags.trustedFake = false
}
// Why it got you. The tape stops on the room as it was: the camera goes to each thing you left unmarked and says
// what it was, then the rule. In the forest, what you did, and the rule for that walk.
function* whyShot(eye: THREE.Vector3, from: THREE.Vector3, missed: { id: string; obj: THREE.Object3D }[], wrong: number, radio: boolean, why?: string) {
  const c = copy.why, P = document.getElementById('play')!
  P.textContent = '❚❚ PAUSE'
  G.cine = { pos: eye.clone(), look: from.clone(), fov: 50 }; G.flicker = 0
  const hold = function* (secs: number) { const end = G.t + secs; while (G.t < end && !input.use) yield; input.use = false }
  if (why === 'cabin') {
    for (const m of missed.slice(0, 3)) {
      // stand where it can be seen: inside, between it and the middle of the room; outside, at the window
      const to = m.obj.getWorldPosition(new THREE.Vector3()), a = G.cine.look.clone(), p0 = G.cine.pos.clone()
      const at = inside(to.x, to.z) ? to.clone().add(new THREE.Vector3(-to.x, 0, -to.z).setLength(1.9)).setY(1.55) : new THREE.Vector3(-1.3, 1.5, 1.95)
      hud.why(c.head, (c.missed as Record<string, string>)[m.id] + ' ' + c.unmarked)
      sound.sfx('click')
      yield* tween(1.5, (k) => { G.cine!.pos.lerpVectors(p0, at, k); G.cine!.look.lerpVectors(a, to, k); G.cine!.fov = 50 - 8 * k })
      yield* hold(2.6)
    }
    if (wrong > 0) { hud.why(c.head, c.wrong); yield* hold(3) }
    if (radio) { hud.why(c.head, c.radio); yield* hold(3) }
    hud.why(c.rule, c.cabin); yield* hold(4.5)
  } else {
    const what = why === 'turn' ? c.turn : why === 'slow' ? c.slow : c.stalk, rule = why === 'stalk' ? c.stalkRule : c.backRule
    hud.why(c.head, what); yield* hold(3)
    hud.why(c.rule, rule); yield* hold(3.5)
  }
  hud.why('', '')
}
// A stretch of the night you can die in: if it catches you, the tape rewinds to where the stretch began.
function* survive(stretch: () => Gen, reset: () => void) {
  for (;;) {
    const g = stretch(); let caught = false
    for (;;) { const r = g.next(); if (r.done) break; if (G.flags.caught === 'forest') { caught = true; break } yield }
    if (!caught) return
    background.length = 0
    yield* caughtShot(W.figure, true)
    G.flags.caught = null
    reset()
  }
}
const yawTo = (from: string, to: string) => Math.atan2(-(nodes[to][0] - nodes[from][0]), -(nodes[to][1] - nodes[from][1]))

// ---------------- strangers on the radio ----------------
// One call: who they say they are, what they want. You can ask the time, trust them, or cut them off.
function* visitorCall(i: number) {
  const D = (G.flags.deal ??= deal()), C = CALLERS[D.order[i]], fake = D.fakes[i], tell = D.tells[i]
  G.flags.callFake = fake
  chirp(); objective('listen'); enable('radio')
  yield* atRadio()
  yield* tuneIn(C.ch)
  // Real voices end with the click of the mic; the false ones breathe after it.
  const over = function* () { yield* wait(0.25); sound.sfx('click'); if (fake) { yield* wait(0.5); sound.breath('desk') } yield* wait(fake ? 2.2 : 0.6) }
  yield* speak(C.who, tr(C.intro), 'desk'); yield* silence(0.4)
  yield* speak(C.who, tr(C.ask), 'desk'); yield* over()
  let pick = yield* chooseText('callA' + i, [tr(ASK), tr(C.trust), tr(CUT)])
  if (pick === 0) {
    yield* silence(0.6)
    const now = state.clock, [h, m] = now.split(':').map(Number), off = ((h * 60 + m - 130) % 1440 + 1440) % 1440
    const wrongTime = String(Math.floor(off / 60)).padStart(2, '0') + ':' + String(off % 60).padStart(2, '0')
    if (!fake) yield* speak(C.who, tr(answer(now)), 'desk')
    else if (tell === 'time') yield* speak(C.who, tr(answer(wrongTime)), 'desk')
    else if (tell === 'name') yield* speak(C.who, tr(wrongName(now)), 'desk')
    else if (tell === 'see') yield* speak(C.who, tr(sees), 'desk')
    else yield* speak('jan', tr(ASK), 'desk') // your own voice asks it back
    yield* over()
    pick = 1 + (yield* chooseText('callB' + i, [tr(C.trust), tr(CUT)]))
  }
  const trusted = pick === 1
  if (fake) state.calls.fake++; else state.calls.real++
  if (trusted === !fake) state.calls.right++; else state.calls.wrong++
  G.radio.station = 0
  yield* silence(0.6)
  if (trusted && !fake) { G.threat = Math.max(0, G.threat - 0.15); yield* speak('me', tr(OUTCOME.trustReal)) }
  else if (!trusted && !fake) { G.threat = Math.min(0.95, G.threat + 0.1); yield* speak('me', tr(OUTCOME.cutReal)) }
  else if (!trusted && fake) { G.radio.station = C.ch; G.flags.lock7 = true; yield* speak('v7', tr(OUTCOME.cutFake), 'desk'); G.radio.station = 0; G.flags.lock7 = false; yield* speak('me', tr(OUTCOME.cutFakeThought)) }
  else {
    // it knows where you are now
    G.threat = Math.min(0.95, G.threat + 0.35); G.flags.trustedFake = true
    if (C.risk === 'power') { G.power = false; G.radio.on = false; sound.sfx('thud'); yield* wait(4); sound.sfx('start'); G.power = true; G.radio.on = true }
    else if (C.risk === 'door') { sound.sfx('knock'); yield* wait(1.4); sound.sfx('knock') }
    else spawnAnomaly(G as any, 'watcher')
    yield* speak('me', tr(OUTCOME.trustFake))
  }
  yield* lookUp(); yield* wait(tune.beat)
}

// ---------------- the chapters ----------------
function* prologue() {
  setup(0); setClock(18, 0); save(0)
  const car = W.myCar; G.flags.carObj = car
  G.yaw = 0; G.pitch = -0.12; setMode('car', 0)
  G.engine = 1; G.torchOn = false; W.headL.intensity = 180
  bg(say('p_drive'))
  const start = G.t
  for (;;) {
    const t = Math.min(1, (G.t - start) / 7.5)
    // Constant cruise, then brake into the lay-by. Follow the tangent of the turn.
    const z = 33 + 54 * (1-t) ** 1.45
    const u = THREE.MathUtils.clamp((51-z)/17,0,1)
    const x = 4.65 * u*u*(3-2*u)
    car.position.set(x, ground(x,z), z)
    car.rotation.y = -Math.atan(4.65*6*u*(1-u)/17)
    car.rotation.x = .045 * THREE.MathUtils.smoothstep(z,36,39)
    car.wheel.rotation.z = -Math.sin(2*Math.PI*u)*.94
    car.blade.rotation.z = -1.52 + 1.51*Math.sin(Math.PI*Math.min(1,(t*4)%1*2))**2
    G.engine = .32+.68*(1-t)**.45
    car.needles[0].rotation.z=2.28-G.engine*1.35
    car.needles[1].rotation.z=2.28-.7*(1-t)**.45
    if(t===1) break
    yield
  }
  G.engine = 0; sound.sfx('thud')
  car.needles[0].rotation.z=2.28
  bg(say('p_barrier'))
  objective('phone')
  yield* text('t0')
  objective('')
  sound.sfx('door')
  yield* tween(.64,k=>{car.door.rotation.y=-1.16*k; G.yaw=k*.87; W.headL.intensity=180*(1-k)})
  placePlayer('car', -.06); setMode('walk', 1.05); G.torchOn = true
  yield* wait(1.05)
  bg(tween(.48,k=>{car.door.rotation.y=-1.16*(1-k)}))
  sound.sfx('door')
  objective('walk'); G.goal = { kind: 'reach', node: 'yard' }
  bg(say('p_walk'))
  yield* until(() => G.pos.z < 28)
  // the light goes while you walk: dusk becomes night in one long breath
  state.transitions.push('dusk')
  const m0 = G.clockMin
  bg(tween(tune.transitionSeconds * .65, (k) => { G.clockMin = Math.max(G.clockMin, m0 + (19 * 60 - m0) * k) }))
  yield* until(() => G.pos.z < 17)
  bg(say('p_cabin'))
  yield* until(() => near('yard', 4) || near('door_out', 3))
}

function* chapter1() {
  setup(1); setClock(19, 2); save(1); G.torchOn = true
  objective('enter')
  yield* use('door')
  bg(say('c1_door'))
  G.goal = { kind: 'reach', node: 'room' }
  yield* until(() => inside(G.pos.x, G.pos.z) && G.pos.z < 1.8)
  objective('dinner'); yield* use('dinner'); bg(say('c1_dinner'))
  bg(optional('bunk', 'c1_bunk'))
  objective('keys')
  yield* use('coat'); bg(say('c1_coat'))
  yield* use('tin'); G.flags.keys = true
  bg(say('c1_tin'))
  objective('rules')
  yield* use('rules'); yield* page('rules'); bg(say('c1_rules'))
  objective('power')
  G.goal = { kind: 'reach', node: 'shed_out' }
  yield* until(() => near('shed_out', 3))
  if (W.shedDoor.target < 0.5) yield* use('shedDoor')
  G.goal = { kind: 'reach', node: 'shed_in', r: 0.4 }
  yield* until(() => insideShed(G.pos.x, G.pos.z))
  bg(say('c1_shed'))
  objective('fuel'); things.can.hold = tune.fillSeconds
  yield* use('can')
  objective('pull')
  for (let i = 0; i < 2; i++) {
    yield* use('generator')
    if (i === 0) bg(say('c1_pull'))
  }
  sound.sfx('start'); G.power = true; G.radio.on = true
  bg(say('c1_light'))
  objective('phone')
  yield* text('t1')
  bg(say('c2_older'))
  objective('book')
  yield* use('book'); yield* page('log1'); bg(say('c1_book'))
  setClock(20, 0)
  yield* weather('c1_station')
  yield* writeLog()
  // the first look down: the radio check
  objective('check'); enable('radio')
  yield* atRadio()
  G.flags.anomaliesOn = true; spawnSoon(G as any, 1e9) // the first change is the lesson: no presence yet
  yield* tuneIn(2)
  yield* say('c1_beacon', 'desk'); yield* silence()
  while (!state.anomalies.made) { spawnAnomaly(G as any, 'chair') || spawnAnomaly(G as any); yield }
  yield* say('c1_beacon2', 'desk'); yield* silence()
  G.radio.station = 0
  yield* lookUp()
  if (W.chair2.rotation.y !== 0) came('log1', 3, 0.6)
  yield* say('m_first')
  if (!state.anomalies.reported) { objective('mark'); yield* until(() => state.anomalies.reported > 0) }
  objective('')
  yield* wait(tune.beat)
  yield* clockShot(21, 0)
}

function* chapter2() {
  setup(2); setClock(21, 0); save(2)
  if (G.mode !== 'seated') { G.pos.set(-1.3, 0, 1.35); setMode('seated', 0.01) }
  yield* scene(1, function* () {
    objective('coffee')
    yield* use('coffee')
    bg(say('c2_brew'))
    const brewed = G.t + tune.brewSeconds
    yield* weather('c2_station')
    objective('log')
    yield* use('book'); yield* page('log2')
    if (G.t < brewed) { objective('cup'); yield* until(() => G.t >= brewed) }
    objective('cup'); yield* use('cup'); bg(say('c2_cup'))
  })
  // Bruno, stuck below the pass
  yield* scene(2, function* () {
    setClock(21, 20); chirp(); objective('listen'); enable('radio')
    yield* atRadio()
    yield* tuneIn(3)
    yield* say('b1', 'desk'); yield* silence(0.5)
    yield* choose('bruno', ['b1a', 'b1b']); yield* silence()
    yield* say('b2', 'desk'); yield* silence(0.5)
    yield* choose('plough', ['b2a', 'b2b']); yield* silence()
    yield* say('b3', 'desk'); came('log2', 1); yield* silence()
    yield* say('b4', 'desk')
    G.radio.station = 0
    yield* lookUp(); yield* wait(tune.beat)
  })
  // the boy who should be asleep
  yield* scene(3, function* () {
    setClock(21, 40); chirp(); objective('listen')
    yield* atRadio()
    yield* tuneIn(4)
    yield* say('pa1', 'desk'); yield* silence(0.5)
    yield* choose('pau', ['pa1a', 'pa1b']); yield* silence()
    yield* say('pa2', 'desk'); yield* silence()
    yield* say('pa3', 'desk'); came('log2', 2); yield* silence(0.5)
    yield* choose('other', ['pa3a', 'pa3b']); yield* silence()
    yield* say('pa4', 'desk'); yield* silence()
    yield* say('pa5', 'desk')
    G.radio.station = 0
    yield* lookUp(); yield* wait(tune.beat)
  })
  yield* scene(4, function* () { setClock(21, 50); yield* visitorCall(0) })
  // Bruno again: the plough came, and the barrier is open
  yield* scene(5, function* () {
    setClock(22, 15); chirp(); objective('listen'); enable('radio')
    yield* atRadio()
    yield* tuneIn(3)
    W.placeCup(true)
    yield* say('b5', 'desk'); yield* silence(0.5)
    yield* choose('barrier', ['b5a', 'b5b']); yield* silence()
    yield* say('b6', 'desk')
    G.radio.station = 0
    yield* lookUp(); yield* wait(tune.beat)
  })
  yield* scene(6, function* () {
    W.placeCup(true)
    setClock(22, 30)
    objective('cup'); yield* use('cup'); came('log2', 3); yield* say('c2_cold')
    // 23:10 the signal drops, as the logbook said
    setClock(23, 10); sound.sfx('static'); G.radio.station = 0; G.flags.linkDown = true
    bg(say('c2_dead')); came('log2', 4)
    yield* text('t2')
    objective('handheld')
    yield* use('handheld'); W.handheld.visible = false; G.hasHandheld = true; G.hand.on = true
    bg(say('c2_handheld'))
    G.flags.lastCup=true
    objective('cup'); yield* use('cup')
    yield* say('c2_sip')
    yield* steamShot()
  })
}

function* chapter3() {
  setup(3); setClock(23, 14); save(3)
  state.place = 'path'
  objective('tower'); G.goal = { kind: 'reach', node: 'tower' }
  yield* wait(1)
  yield* say('g1', 'hand'); yield* silence(0.4)
  yield* choose('guide', ['g1a'], 'hand')
  yield* silence(2)
  G.goal = { kind: 'reach', node: 'camp' }
  yield* until(() => near('camp', 13))
  state.place = 'camp'
  yield* say('g2', 'hand')
  yield* until(() => near('camp', 8))
  bg(say('c3_camp'))
  yield* use('tent'); G.battery = Math.min(1, G.battery + 0.5); bg(say('c3_tent')); yield* wait(2.5); bg(say('c3_batt'))
  yield* use('chair'); bg(say('c3_chair'))
  // the way out: someone follows, and only moves while you are not looking at it
  yield* wait(2)
  yield* say('g_look', 'hand')
  const fixed = { box: false, cable: false }
  yield* survive(function* () {
    startStalk(G as any, 22)
    objective('follow'); G.goal = { kind: 'reach', node: 'tower' }; state.place = 'path'
    yield* until(() => near('fork', 7))
    yield* say('g3', 'hand'); yield* wait(1)
    yield* say('c3_how')
    yield* until(() => near('tower', 7))
    state.place = 'tower'
    if (!fixed.box) {
      yield* say('g5', 'hand')
      objective('box')
      yield* use('box')
      bg(say('c3_fault'))
      objective('cable'); G.goal = { kind: 'reach', node: 'jbox' }
      yield* use('junction'); W.jled.material = new THREE.MeshBasicMaterial({ color: 0x30ff40 }); sound.sfx('click'); fixed.cable = true
      bg(say('c3_loose'))
      objective('box')
      yield* use('box'); fixed.box = true
      W.boxLed.material = new THREE.MeshBasicMaterial({ color: 0x30ff40 }); sound.sfx('click')
      yield* say('c3_green')
      yield* wait(1.5)
    }
  }, () => {
    if (fixed.box) placePlayer('tower', yawTo('tower', 'p9'))
    else { placePlayer('camp', yawTo('camp', 'p6')); fixed.cable = false; W.jled.material = new THREE.MeshBasicMaterial({ color: 0xff2010 }) }
    setMode('walk', 0.4); G.torchOn = true; G.battery = Math.max(G.battery, 0.6)
  })
  // the walk back: it is right behind you now. Do not turn round, do not stop.
  figureOff(G as any)
  bg(say('c3_home'))
  yield* say('g4', 'hand')
  yield* survive(function* () {
    startBehind(G as any, 12)
    objective('homeBack'); G.goal = { kind: 'reach', node: 'p1' }; state.place = 'path'
    bg(say('g_walk', 'hand'))
    yield* until(() => near('p4', 8))
    bg(say('c3_far'))
    yield* until(() => near('p1', 2.5))
  }, () => { placePlayer('tower', yawTo('tower', 'p9')); setMode('walk', 0.4); G.torchOn = true; G.battery = Math.max(G.battery, 0.5) })
  figureOff(G as any)
  yield* lineShot('dial')
}

function* chapter4() {
  setup(4); setClock(1, 0); save(4)
  G.radio.on = true
  if (G.mode !== 'down' && G.mode !== 'seated') { G.pos.set(-1.3, 0, 1.35); setMode('seated', 0.01) }
  yield* scene(1, function* () {
    objective('book4')
    yield* use('book'); yield* page('log3'); bg(say('c4_book'))
    // channel 7 opens by itself: the needle moves with nobody touching it
    objective('listen'); sound.sfx('static')
    G.goal = { kind: 'sit' }
    if (G.mode !== 'down') { yield* atRadio(); if (G.mode === 'seated') setMode('down', 0.8) }
    const f0 = G.radio.freq
    yield* tween(3, (k) => { G.radio.freq = f0 + (7 - f0) * k })
    G.radio.station = 7; G.flags.lock7 = true
    yield* say('v1', 'desk'); came('log3', 0); yield* silence()
    yield* say('v2', 'desk'); yield* silence()
    yield* say('v3', 'desk'); yield* silence(0.5)
    const a = yield* choose('seven', ['v3a', 'v3b', 'v3c'])
    breakRule(0)
    yield* silence()
    yield* say((['v4a', 'v4b', 'v4c'] as const)[a], 'desk')
    yield* silence(1.5)
    // in the static: you, calling for help, saying what you have not said yet
    sound.sfx('static')
    enable('off'); G.flags.offWatch = true
    bg((function* () {
      while (G.flags.offWatch) {
        if (G.uses.has('off')) {
          G.uses.delete('off'); sound.sfx('off'); G.radio.on = false; G.flags.switchedOff = true
          yield* wait(1.6); G.radio.on = true; sound.sfx('click'); G.flags.cameBack = true
        }
        yield
      }
    })())
    state.ownVoiceHeard = true
    yield* say('s1', 'desk'); yield* silence(0.5)
    yield* say('s2', 'desk'); came('log3', 1)
    G.flags.offWatch = false; disable('off')
    breakRule(2)
    yield* silence()
    if (G.flags.cameBack) yield* say('c4_back')
    yield* say('c4_mine')
    G.radio.station = 0; G.flags.lock7 = false
    yield* lookUp()
    yield* wait(3)
  })
  yield* scene(2, function* () {
    // the power goes; the handheld is dead; going out without a radio is the second rule
    G.power = false; G.radio.on = false; sound.sfx('thud')
    yield* say('c4_power'); yield* say('c4_dead')
    W.prints.visible = true; G.flags.keys = true
    objective('gen')
    G.goal = { kind: 'reach', node: 'shed_out' }
    if (G.mode !== 'walk') setMode('walk', 0.8)
    yield* until(() => !inside(G.pos.x, G.pos.z))
    breakRule(1); G.torchOn = true
    yield* until(() => near('shed_out', 4))
    bg(say('c4_steps')); came('log3', 2, 1)
    if (W.shedDoor.target < 0.5) yield* use('shedDoor')
    G.goal = { kind: 'reach', node: 'shed_in', r: 0.4 }
    yield* until(() => insideShed(G.pos.x, G.pos.z))
    bg(say('c4_cap'))
    G.flags.fetchCan=true
    objective('fuel'); yield* use('can')
    bg(say('c4_empty'))
    objective('drum'); yield* use('drum')
    G.goal = { kind: 'reach', node: 'shed_in', r: 0.4 }
    yield* until(() => insideShed(G.pos.x, G.pos.z))
    objective('fuel'); yield* use('generator')
    objective('pull'); yield* use('generator'); yield* wait(0.6)
    sound.sfx('start'); G.power = true; G.radio.on = true
    yield* text('t3')
  })
  yield* scene(3, function* () {
    yield* visitorCall(1)
  })
  yield* scene(4, function* () {
    setClock(2, 0)
    yield* weather('c4_station')
    yield* writeLog()
  })
  yield* scene(5, function* () {
    // the boy again, whispering
    setClock(2, 30); chirp(); objective('listen'); enable('radio')
    yield* atRadio()
    yield* tuneIn(4)
    yield* say('pa6', 'desk'); yield* silence()
    yield* say('pa7', 'desk'); yield* silence(0.5)
    yield* choose('pau2', ['pa7a', 'pa7b']); yield* silence()
    yield* say('pa8', 'desk')
    G.radio.station = 0
    yield* lookUp(); yield* wait(tune.beat)
    objective('back')
    yield* wait(2)
    yield* say('c4_tired')
    yield* blinkShot(3)
  })
}

function* chapter5() {
  setup(5); setClock(3, 0); save(5)
  if (G.mode !== 'seated' && G.mode !== 'down') { G.pos.set(-1.3, 0, 1.35); setMode('seated', 0.01) }
  yield* scene(1, function* () {
    objective('book5')
    yield* use('book'); yield* page('log4'); bg(say('c5_book'))
  })
  yield* scene(2, function* () { yield* visitorCall(2) })
  yield* scene(3, function* () {
    setClock(3, 15)
    chirp(); objective('listen'); enable('radio')
    yield* atRadio()
    yield* tuneIn(5)
    yield* say('o1', 'desk'); yield* silence()
    yield* say('o2', 'desk'); came('log4', 0); yield* silence(0.5)
    G.flags.wentOut = (yield* choose('ona', ['o2a', 'o2b'])) === 0
    came('log4', 1)
    G.radio.station = 0
  })
  const go = !!G.flags.wentOut
  if (go) yield* scene(4, function* () {
    yield* wait(1.5)
    W.handheld.visible = false
    G.flags.anomaliesOn = false; clearAnomalies(G as any)
    yield* lineShot('trees')
    let sawCar = false, sawHut = false
    yield* survive(function* () {
      startStalk(G as any, 24)
      if (!sawCar) {
        objective('car'); G.goal = { kind: 'reach', node: 'opcar' }
        bg((function* () { yield* until(() => near('w4', 6) || near('carSpur', 6)); yield* say('o3', 'hand') })())
        yield* use('car'); state.place = 'bridge'
        came('log4', 2); yield* say('c5_car'); yield* wait(1); yield* say('c5_phone'); G.flags.carKeys = true; sawCar = true
      }
      if (!sawHut) {
        objective('hut'); G.goal = { kind: 'reach', node: 'hut' }
        yield* use('hut'); state.place = 'refuge'
        // inside the hut it leaves you alone: it waits out among the trees
        figureOff(G as any)
        sound.sfx('creak'); const d0 = W.hutDoorPivot.rotation.y
        yield* tween(1.6, (k) => { W.hutDoorPivot.rotation.y = d0 + (-1.5 - d0) * k })
        W.hutLed.intensity = 1.2
        yield* say('c5_hut'); yield* wait(1)
        yield* say('o4', 'far'); yield* wait(1)
        yield* say('c5_same'); sawHut = true
        // out again: only once you are clear of the door does it pick you up, far back, and you hear it first
        objective('home'); G.goal = { kind: 'reach', node: 'door_in' }; state.place = 'stream'
        yield* until(() => Math.hypot(G.pos.x - HUT[0], G.pos.z - HUT[1]) > 7)
        sound.sfx('stepBehind', 0.35); yield* wait(0.8); sound.sfx('stepBehind', 0.3)
        startStalk(G as any, 26)
      }
      objective('home'); G.goal = { kind: 'reach', node: 'door_in' }; state.place = 'stream'
      yield* until(() => near('yard', 10))
    }, () => { placePlayer(sawHut ? 'hut' : sawCar ? 'opcar' : 'w4', 0); setMode('walk', 0.4); G.torchOn = true; G.battery = Math.max(G.battery, 0.6) })
  })
  if (go) yield* scene(5, function* () {
    figureOff(G as any); state.place = 'cabin'; G.flags.anomaliesOn = true; spawnSoon(G as any, 20)
    yield* until(() => inside(G.pos.x, G.pos.z))
    objective('back'); enable('radio'); yield* atRadio()
  })
  if (!go) {
    yield* scene(4, function* () {
      yield* lookUp(); yield* wait(tune.beat)
      setClock(3, 40); chirp(); objective('listen')
      yield* atRadio(); yield* tuneIn(1)
      yield* say('pt1', 'desk'); yield* silence()
      yield* say('pt2', 'desk')
      G.radio.station = 0
      yield* lookUp(); yield* wait(tune.beat)
    })
    yield* scene(5, function* () {
      setClock(4, 0)
      yield* weather('c5_station')
      yield* writeLog()
    })
    yield* scene(6, function* () {
      setClock(4, 50); chirp(); objective('listen')
      yield* atRadio(); yield* tuneIn(5)
      yield* say('o5', 'desk'); yield* silence(2)
      yield* say('o6', 'desk'); came('log4', 3)
      G.radio.station = 0
      yield* lookUp(); yield* wait(tune.beat)
    })
  }
  yield* scene(7, function* () {
    yield* text('t4')
    yield* wait(1)
    yield* say('c5_shut')
    yield* wait(2)
    yield* clockShot(5, 0)
  })
}

// ---------------- dawn: the climax and the endings ----------------
const ROUTE: [number, number, number][] = [[0, 0.75, 3.4], [6, 0.75, 3.0], [9, 0.75, 1.7], [16, 0.5, 0.3], [24, 1.2, -0.2], [32, -0.2, 0.7], [42, -1.0, 1.05], [52, -1.0, 1.05], [58, 0.75, 1.6], [62, 0.75, 3.4]] // fixed: where the intruder walks (seconds of a 70 s scene, x, z)
function intruderAt(s: number) {
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const [t0, x0, z0] = ROUTE[i], [t1, x1, z1] = ROUTE[i + 1]
    if (s <= t1) { const k = Math.max(0, (s - t0) / (t1 - t0)); return [x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, Math.atan2(x1 - x0, z1 - z0)] }
  }
  return [0.75, 3.4, 0]
}
// The intruder's torch, made once and carried in its hand.
function intruderTorch() {
  const I = W.intruder
  if (!I.userData.torch) {
    const t = new THREE.SpotLight(0xfff0d0, 0, 14, 0.42, 0.5, 1.4); t.position.set(0.3, 1.35, 0.25); I.add(t); W.root.add(t.target); I.userData.torch = t
  }
  return I.userData.torch as THREE.SpotLight
}
const torchOff = () => { if (W.intruder.userData.torch) W.intruder.userData.torch.intensity = 0 }
function* climax() {
  for (;;) {
    // the lamp is dead: the only light is the torch of whoever comes in
    setMode('hide', 1.2); W.chair.position.set(-1.6, 0, 0.6); G.hand.on = true; G.power = false
    const torch = intruderTorch()
    objective('volume'); G.goal = { kind: 'volume' }
    let vol = 0.3, heard = 0, caught = false; input.volStep = 0
    const hearAt = tune.hearAt + 0.08 * Math.min(state.caught, 2) // it forgives a little after each rewind
    const t0 = G.t, len = tune.climaxSeconds, sc = len / 70
    const said = new Set<string>()
    const I = W.intruder
    let spoken = 0
    while (G.t - t0 < len) {
      const s = (G.t - t0) / sc
      // the door opens; someone walks in, looks round, stands by the desk, leaves
      if (s > 5.5 && W.cabinDoor.target < 0.5 && s < 60) { W.cabinDoor.target = 1; sound.sfx('door') }
      if (s > 63 && W.cabinDoor.target > 0.5) { W.cabinDoor.target = 0; sound.sfx('thud') }
      I.visible = s > 6 && s < 62
      if (I.visible) { const [x, z, a] = intruderAt(s); I.position.set(x, 0, z); if (s < 42 || s > 52) I.rotation.y = a; I.position.y = Math.abs(Math.sin(s * 5)) * 0.02; if (Math.floor(s * 1.6) !== Math.floor((s - G.dt / sc) * 1.6) && (s < 42 || s > 52)) sound.sfx('stepWood') }
      // the radio in your hand whispers your name, louder and louder
      for (const [at, id] of [[10, 'w1'], [24, 'w2'], [40, 'w3'], [54, 'w1']] as const) if (s > at && !said.has(at + id)) { said.add(at + id); bg(say(id, 'whisper')) }
      if (s > 17 && spoken === 0) { spoken = 1; bg((function* () { yield* choose('own1', ['s1'], 'whisper'); state.ownLinesSpoken++ })()) }
      if (s > 34 && spoken === 1 && !G.choiceOpts) { spoken = 2; bg((function* () { yield* choose('own2', ['s2'], 'whisper'); state.ownLinesSpoken++ })()) }
      const turn = THREE.MathUtils.clamp(input.mz + input.vol * 3, -1, 1); input.vol = 0
      vol += tune.whisperRise * (0.7 + 0.6 * Math.max(0, Math.sin(G.t * 0.8))) * G.dt + turn * tune.turnDown * G.dt + input.volStep; input.volStep = 0
      vol = THREE.MathUtils.clamp(vol, 0.05, 1)
      const dist = I.visible ? Math.hypot(I.position.x + 1.1, I.position.z - 2.1) : 99, prox = I.visible ? THREE.MathUtils.clamp(1.4 - dist / 5, 0.1, 1) : 0
      if (vol > hearAt) heard += (vol - hearAt) * 2.4 * prox * G.dt; else heard = Math.max(0, heard - 0.04 * G.dt)
      G.threat = Math.min(0.99, heard) // your heart: the closer it is to hearing you, the louder
      // its torch sweeps the room; once it has half heard something, it swings towards the desk
      if (I.visible) { const a = I.rotation.y + Math.sin(G.t * 0.9) * 0.5, d = THREE.MathUtils.clamp(heard * 1.6, 0, 1)
        torch.target.position.set(I.position.x + Math.sin(a) * 3 * (1 - d) + (-1.1 - I.position.x) * d, 0.3, I.position.z + Math.cos(a) * 3 * (1 - d) + (2.1 - I.position.z) * d) }
      torch.intensity = I.visible ? 60 : 0
      state.volume = Math.round(vol * 100) / 100; state.heard = Math.round(heard * 100) / 100; G.whisper = vol
      if (heard >= 1) { caught = true; break }
      yield
    }
    G.whisper = 0; G.threat = 0
    if (!caught) break
    // heard: it stops, turns, comes to the desk and crouches; the tape rewinds and the scene starts again
    state.caught++
    G.choiceOpts = null; hud.choices(null)
    const [x0, z0] = [I.position.x, I.position.z]
    I.rotation.y = Math.atan2(-1.1 - x0, 1.6 - z0)
    yield* tween(1.6, (k) => { I.position.set(x0 + (-1.1 - x0) * k, 0, z0 + (1.55 - z0) * k) })
    yield* tween(0.9, (k) => { I.scale.y = 1 - k * 0.45; I.rotation.x = k * 0.3 })
    G.flicker = 0.6
    yield* rewindShot()
    I.scale.y = 1; I.rotation.x = 0; I.visible = false; W.cabinDoor.target = W.cabinDoor.open = 0
  }
  W.intruder.visible = false; torchOff(); G.goal = { kind: 'idle' }; objective(''); G.power = true
  yield* wait(2)
  yield* say('c6_gone')
}

function* chapter6() {
  setup(6); setClock(5, 0); save(6); G.radio.on = true
  if (G.mode !== 'seated' && G.mode !== 'down') { G.pos.set(-1.3, 0, 1.35); setMode('seated', 0.01) }
  if (G.mode === 'down') setMode('seated', 0.5)
  yield* scene(1, function* () {
    objective('book')
    yield* use('book'); yield* page('log5'); bg(say('c6_book'))
  })
  yield* scene(2, function* () { yield* weather('c6_station') })
  yield* scene(3, function* () {
    objective('back'); enable('radio'); yield* atRadio(); disable('radio')
    yield* wait(tune.beat)
    for (let i = 0; i < 6; i++) { sound.sfx('step'); yield* wait(0.7) }
    yield* say('c6_steps')
    sound.sfx('knock'); yield* wait(2)
    G.flags.anomaliesOn = false
    objective('hide'); enable('desk'); G.goal = { kind: 'use', id: 'desk' }
    yield* until(() => G.uses.has('desk')); G.uses.delete('desk'); disable('desk')
    yield* climax()
    const ending = state.choices.seven === 2 ? 'door' : G.flags.wentOut ? 'drive' : 'hold'
    G.flags.endingKind = ending
    if (ending === 'drive') yield* driveAway()
    else if (ending === 'hold') yield* holdOut()
    else yield* openDoor()
    finish(ending)
  })
}
function* reliefArrives(stopZ: number, seconds: number) {
  const R = W.relief; R.visible = true; R.rotation.y = 0; W.reliefLight.intensity = 40
  for (const m of R.children) if (m.name === 'lamp') ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(0xfff4d0)
  yield* tween(seconds, (k) => { const z = 87 - (87 - stopZ) * k
    if(stopZ < 28) W.pole.rotation.z = 1.48*THREE.MathUtils.smoothstep(40-z,0,8)
    const x = -1.6*THREE.MathUtils.smoothstep(25-z,0,9)
    R.position.set(x, ground(x, z), z) })
}
function* driveAway() {
  setMode('seated', 0.8); yield* wait(0.8); setMode('walk', 0.8)
  yield* say('e_drive')
  W.cabinDoor.target = 1
  objective('leave'); G.goal = { kind: 'reach', node: 'car' }
  yield* use('mycar')
  G.flags.carObj = W.myCar; G.yaw = 0; G.pitch = 0; setMode('car', 1.2); G.engine = 0.8; sound.sfx('start')
  bg(tween(25, (k) => { G.dawn = k * 0.8 }))
  yield* wait(3)
  bg(reliefArrives(39, 14))
  yield* tween(3, (k) => { G.yaw = k * 2.52 })
  yield* until(() => W.relief.position.z < 80)
  yield* say('e_car')
  yield* wait(6)
}
function* holdOut() {
  setMode('seated', 1.2)
  objective('holdOut'); G.goal = { kind: 'stay' }
  yield* say('e_hold')
  const m0 = G.clockMin
  bg(tween(24, (k) => { G.dawn = k; G.clockMin = m0 + 80 * k }))
  yield* wait(10)
  G.radio.station = 1; G.flags.lock7 = true; G.radio.freq = 1
  yield* say('pt3', 'desk'); G.radio.station = 0
  yield* wait(6)
  yield* reliefArrives(9, 16)
  yield* wait(2); sound.sfx('door'); yield* wait(3)
  for (let i = 0; i < 5; i++) { sound.sfx('step'); yield* wait(0.7) }
  for (let k = 0; k < 3; k++) { sound.sfx('knock'); yield* wait(4) }
  yield* say('r1', 'far'); came('log5', 0); yield* wait(5)
  sound.sfx('knock'); yield* wait(6)
  yield* say('r2', 'far'); yield* wait(4)
}
function* openDoor() {
  setMode('seated', 0.8); yield* wait(1)
  G.radio.station = 7; G.flags.lock7 = true; G.radio.freq = 7
  yield* say('v5', 'desk')
  G.radio.station = 0
  setMode('walk', 0.8)
  objective('open')
  W.printsOut.visible = true
  yield* use('door')
  bg(tween(20, (k) => { G.dawn = k * 0.9 }))
  G.goal = { kind: 'reach', node: 'yard' }
  yield* until(() => G.pos.z > 3.6)
  yield* say('e_door')
  // follow them to the trees, then look back at the window
  G.goal = { kind: 'reach', node: 'pe2' }
  yield* until(() => near('pe2', 1.5))
  G.goal = { kind: 'idle' }
  const I = W.intruder; I.visible = true; I.position.set(-1.3, -0.35, 1.3); I.rotation.y = 0
  G.cine = { pos: camera.position.clone(), look: new THREE.Vector3(-1.3, 1.3, 2.5), fov: 70 }; setMode('cine', 2.5)
  yield* tween(4, (k) => { G.cine!.fov = 70 - k * 48 })
  yield* say('e_door2')
  yield* wait(2)
  bg(reliefArrives(16, 14))
  yield* tween(3, (k) => { G.cine!.look.lerpVectors(new THREE.Vector3(-1.3, 1.3, 2.5), new THREE.Vector3(0, 1, 40), k); G.cine!.fov = 22 + k * 40 })
  yield* wait(10)
}
function finish(ending: string) {
  state.ending = ending; state.finished = true; G.running = false
  objective(''); clearSave()
  const [name, line] = (copy.endings as any)[ending]
  document.getElementById('etape')!.textContent = copy.tapeEnd
  document.getElementById('ename')!.textContent = name
  document.getElementById('etext')!.textContent = line
  document.getElementById('eshut')!.textContent = copy.shut
  document.getElementById('end')!.hidden = false
  document.body.classList.remove('playing')
  if (document.pointerLockElement) document.exitPointerLock()
}

const CHAPTERS = [prologue, chapter1, chapter2, chapter3, chapter4, chapter5, chapter6]
export function* night(from = 0): Gen {
  for (let c = from; c < CHAPTERS.length; c++) {
    if (c > from || from > 0) setupEntry(c)
    scenesDone = 0; state.scene = 0
    // if the presence takes you in the cabin, the tape rewinds to the start of the chapter
    for (;;) {
      const g = CHAPTERS[c](); let caught = false
      for (;;) { const r = g.next(); if (r.done) break; if (G.flags.caught === 'cabin') { caught = true; break } yield }
      if (!caught) break
      background.length = 0; G.whisper = 0
      yield* caughtShot(W.intruder, false)
      G.flags.caught = null; G.goal = { kind: 'idle' }
      setupEntry(c)
    }
  }
}
// Continuing from a save: put the player where the chapter starts.
function setupEntry(c: number) {
  if (G.mode === 'cine' || G.mode === 'walk' || G.mode === 'car') {
    if (c === 1) { if (!near('yard', 8) && !near('door_out', 6)) placePlayer('yard', 0) }
    else if (c === 3) { if (G.mode !== 'walk') { placePlayer('p1', -2.3); setMode('walk', 0.01) } }
    else if (c !== 0) { G.pos.set(-1.3, 0, 1.35); setMode('seated', 0.01) }
  }
  if (c === 0) placePlayer('car', 0)
}
export const startPositions = { setupEntry }
export { SEAT_YAW }
