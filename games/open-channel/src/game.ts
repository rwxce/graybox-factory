import {directions,actionLabel} from './navigation'
import {Performance,duration} from './performance'
// The engine: the player and the camera modes (walking, seated, looking down at the dial, hiding, filmed), the
// radio and its signal, interaction, clocks, light, sound, and the little verbs the story is written with.
import * as THREE from 'three'
import { tune } from './tuning.js'
import { input } from './input'
import { build, collide, ground, inside, insideShed, things, EYE, nodes, type World } from './world'
import { Sound } from './audio'
import { Post } from './post'
import { Hud } from './hud'
import { lines, pages, texts, type LineId, type PageId, type TextId, type Who } from './lines'
import { copy, langIndex } from './strings'
import { updateAnomalies, updateFigure, initFear, report, behindDistance } from './fear'
import { creatureTime } from './creature'

export type Mode = 'walk' | 'seated' | 'down' | 'hide' | 'cine' | 'car'
export type Goal =
  | { kind: 'idle' } | { kind: 'use'; id: string } | { kind: 'tune'; ch: number } | { kind: 'choose' } | { kind: 'lookup' }
  | { kind: 'phone' } | { kind: 'page' } | { kind: 'reach'; node: string; r?: number } | { kind: 'volume' } | { kind: 'sit' } | { kind: 'stay' }

export const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view') as HTMLCanvasElement, antialias: false, powerPreference: 'high-performance' })
renderer.outputColorSpace = THREE.SRGBColorSpace
export const scene = new THREE.Scene()
export const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 400)
scene.add(camera)
export const world: World = build(scene)
const performanceRig=new Performance(world,camera)
export const sound = new Sound()
export const post = new Post(renderer)
export const hud = new Hud()
initFear(world, camera)
const hemi = new THREE.HemisphereLight(0x8a9cc8, 0x2a3040, 0.1); scene.add(hemi)
const moon = new THREE.DirectionalLight(0xa4b8e8, 0.1); moon.position.set(-30, 45, 40); scene.add(moon)
const torch = new THREE.SpotLight(0xfff2dc, 0, 18, 0.45, 0.85, 1.1); torch.position.set(0.15, -0.15, 0); camera.add(torch); camera.add(torch.target); torch.target.position.set(0, -0.12, -5)
const near = new THREE.PointLight(0xc8d0e0, 0, 5, 2); camera.add(near)
scene.fog = new THREE.FogExp2(0x06080d, 0.06)

export const SEAT = new THREE.Vector3(-1.3, 1.17, 1.12), SEAT_YAW = Math.PI + 0.35 // fixed: the chair at the desk
const DOWN_POS = new THREE.Vector3(-1.36, 1.07, 1.64), DOWN_AT = new THREE.Vector3(-1.36, 0.9, 2.0) // fixed: leaning over the dial
const HIDE_POS = new THREE.Vector3(-1.1, 0.42, 2.12) // fixed: under the desk

const initialState = () => ({
  ready: false, running: false, chapter: 0, clock: '18:00', phoneClock: '18:00', place: 'track', mode: 'walk' as Mode,
  signal: 0, tuning: { channel: 4, signal: 0 }, lookingDown: false, roomChanges: { seen: 0, made: 0 }, rulesBroken: 0, rules: [] as string[], logbookPage: 0,
  ownVoiceHeard: false, ownLinesSpoken: 0, figureVisible: false, figureSeen: 0, figureBehind: false, figureDistance: 99, turnedBack: 0,
  threat: 0, anomalies: { made: 0, reported: 0, wrong: 0 }, anomaliesActive: 0, calls: { right: 0, wrong: 0, fake: 0, real: 0 }, deaths: 0, scene: 0, battery: 1, choices: {} as Record<string, number>, ending: null as null | string,
  errors: 0, logbookTrue: 0, played: 0, objective: '', caught: 0, volume: 0, heard: 0, transitions: [] as string[], phoneEarly: 0, saved: -1, finished: false,
})
export const G = {
  t: 0, dt: 1 / 30, played: 0, running: false, paused: false, turbo: 1,
  mode: 'walk' as Mode, pos: new THREE.Vector3(0, 0, 131), yaw: 0, pitch: 0, bob: 0, stepAcc: 0,
  torchOn: false, hasHandheld: false, flicker: 0, battery: 1, threat: 0,
  state: initialState(),
  goal: { kind: 'idle' } as Goal,
  radio: { on: false, freq: 4, station: 0, signal: 0, targetFreq: 0 },
  hand: { on: false, signal: 1 },
  uses: new Set<string>(), action: null as null | { id: string; t: number; dur: number }, target: null as null | string,
  choiceOpts: null as null | LineId[], choicePick: -1, pageOpen: false, pageAt: 0, phoneOpen: false, draft: null as null | TextId, sent: false,
  flags: {} as Record<string, any>,
  cine: null as null | { pos: THREE.Vector3; look: THREE.Vector3; fov: number; snap?: boolean },
  clockMin: 18 * 60, clockRate: 4, drift: 0, hours: 18, dawn: 0,
  snowLevel: 0.05, power: false, whisper: 0, engine: 0, seatAllowed: true, standAllowed: true,
  sub: null as null | { who: Who; text: string; bus: string; until: number; opacity?: number },
}
export const state = G.state

// ---------------- the verbs the story is written in (generators: one yield = one step) ----------------
export function* wait(seconds: number) { const end = G.t + seconds; while (G.t < end) yield }
export function* until(cond: () => boolean) { while (!cond()) yield }
export const T = (id: LineId) => lines[id].t[langIndex]
export function lineSeconds(text: string) { return tune.lineBase + text.length * tune.lineRate }
export function objective(key: keyof typeof copy.obj | '') { state.objective = key; hud.objective(key ? copy.obj[key] : '') }
export function enable(...ids: string[]) { for (const id of ids) things[id].on = true }
export function disable(...ids: string[]) { for (const id of ids) { things[id].on = false; G.uses.delete(id) } }
export function setClock(h: number, m = 0) { G.clockMin = (h < 12 ? h + 24 : h) * 60 + m }

// One line: subtitles, a voice on the right bus. Thoughts have no voice.
export function* say(id: LineId, bus: 'desk' | 'hand' | 'room' | 'whisper' | 'far' = 'room') {
  const l = lines[id], text = l.t[langIndex], secs = lineSeconds(text)
  sound.speak(text, l.who, bus, secs)
  G.sub = { who: l.who, text, bus, until: G.t + secs + 0.4 }
  yield* wait(secs)
}
// A line that is not in the script: a stranger on the radio, an answer with tonight's time in it.
export function* speak(who: Who, text: string, bus: 'desk' | 'hand' | 'room' | 'whisper' | 'far' = 'room') {
  const secs = lineSeconds(text)
  sound.speak(text, who, bus, secs)
  G.sub = { who, text, bus, until: G.t + secs + 0.4 }
  yield* wait(secs)
}
// Choose a reply written on the spot. You say it in your own voice.
export function* chooseText(key: string, opts: string[], bus: 'desk' | 'hand' = 'desk') {
  G.choiceOpts = opts as any; G.choicePick = -1; G.flags.chooseKey = key; G.flags.chooseAt = G.t; G.flags.chooseTexts = opts
  hud.choices(opts, (i) => { G.choicePick = i })
  G.goal = { kind: 'choose' }
  while (G.choicePick < 0) yield
  const pick = G.choicePick
  G.choiceOpts = null; G.flags.chooseTexts = null; hud.choices(null)
  state.choices[key] = pick
  G.goal = { kind: 'idle' }
  yield* wait(0.3)
  yield* speak('jan', opts[pick], bus)
  return pick
}
// Wait for the player to use one thing.
export function* use(id: string, goal = true) {
  G.uses.delete(id); enable(id)
  if (goal) G.goal = { kind: 'use', id }
  let reminder = G.t + 10
  while (!G.uses.has(id)) {
    if (goal && G.mode === 'walk' && !G.phoneOpen && !G.pageOpen && G.t > reminder) {
      const label = things[id].label as keyof typeof copy.act
      if (copy.act[label]) hud.objective(copy.act[label])
      reminder = G.t + 23
    }
    yield
  }
  G.uses.delete(id); disable(id)
  G.goal = { kind: 'idle' }
}
// Read a page (the logbook, the rules). Turning a logbook page is the fear that the book is ahead of you.
export function* page(id: PageId) {
  sound.sfx('page')
  G.pageOpen = true; G.pageAt = G.t
  hud.page(pages[id][langIndex], id === 'rules' ? 'sheet' : 'book'); G.flags.pageChars = pages[id][langIndex].length
  if (id.startsWith('log')) state.logbookPage = Math.max(state.logbookPage, Number(id.slice(3)))
  G.goal = { kind: 'page' }
  while (G.pageOpen) yield
  G.goal = { kind: 'idle' }
}
// Your boss answers before you send. The phone buzzes; you open it; her answer is already there, a minute older.
export function* text(id: TextId) {
  G.flags.replyAt = id === "t0" ? "17:31" : phoneTime(-1)
  G.draft = id; G.sent = false; sound.sfx('buzz'); hud.notify(true)
  if (G.phoneOpen) renderPhone()
  G.goal = { kind: 'phone' }
  while (!G.sent) yield
  G.goal = { kind: 'idle' }
  yield* wait(.55)
  G.phoneOpen = false; hud.phoneShow(false)
}
export function phoneTime(offset = 0) {
  const m = Math.floor(G.clockMin + G.drift + offset), h = Math.floor(m / 60) % 24
  return String(h).padStart(2, '0') + ':' + String(((m % 60) + 60) % 60).padStart(2, '0')
}
// Choose a reply. When there is only one option, it is the only thing you can say.
export function* choose(key: string, opts: LineId[], bus: 'desk' | 'hand' | 'whisper' = 'desk') {
  G.choiceOpts = opts; G.choicePick = -1; G.flags.chooseKey = key; G.flags.chooseAt = G.t
  hud.choices(opts.map((o) => T(o)), (i) => { G.choicePick = i })
  G.goal = { kind: 'choose' }
  while (G.choicePick < 0) yield
  const pick = G.choicePick
  G.choiceOpts = null; hud.choices(null)
  state.choices[key] = pick
  G.goal = { kind: 'idle' }
  // pressing talk: a breath on the channel that is not yours
  sound.breath(bus === 'whisper' ? 'hand' : bus); yield* wait(0.5)
  yield* say(opts[pick], bus === 'whisper' ? 'hand' : bus)
  return pick
}
// A call on the desk radio: the station comes alive and waits until you have tuned it in.
export function* tuneIn(ch: number) {
  G.radio.station = ch
  G.goal = { kind: 'tune', ch }
  let locked = 0
  while (locked < 0.6) { locked = G.radio.signal >= tune.lockAt && G.mode === 'down' ? locked + G.dt : 0; yield }
  G.goal = { kind: 'idle' }
}
export function breakRule(n: number) { const k = ['seven', 'radio', 'yourself'][n]; if (!state.rules.includes(k)) { state.rules.push(k); state.rulesBroken = state.rules.length } }

// ---------------- modes and camera ----------------
const pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 70 }
const from = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 70 }
let blend = 1, blendTime = 0.7
const eul = new THREE.Euler(0, 0, 0, 'YXZ'), tmpM = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0)
export function setMode(m: Mode, seconds = 0.7) {
  if (m === G.mode) return
  const leavingSeat=G.mode==='seated'||G.mode==='down'
  from.pos.copy(camera.position); from.quat.copy(camera.quaternion); from.fov = camera.fov
  blend = seconds > 0 ? 0 : 1; blendTime = Math.max(0.01, seconds); G.mode = m
  if (m === 'seated') { G.yaw = SEAT_YAW; G.pitch = -0.08 }
  if (m === 'hide') { G.yaw = Math.PI * 0.15 + 0.2; G.pitch = 0.05 }
  if (m === 'walk' && (leavingSeat || from.pos.distanceTo(SEAT) < 0.6)) { G.pos.set(-1.3, 0, 0.75) }
}
export function placePlayer(node: string | [number, number], yaw: number) {
  const [x, z] = typeof node === 'string' ? nodes[node] : node
  G.pos.set(x, groundAt(x, z), z); G.yaw = yaw; G.pitch = 0
}
export function groundAt(x: number, z: number) {
  if (inside(x, z) || insideShed(x, z)) return 0
  if (x < -35.5 && x > -44.5 && Math.abs(z + 18.2) < 1) return Math.max(ground(x, z), ground(-40, -18.2) + 0.65)
  return ground(x, z)
}
function lookQuat(fromP: THREE.Vector3, at: THREE.Vector3, q: THREE.Quaternion) { tmpM.lookAt(fromP, at, up); q.setFromRotationMatrix(tmpM) }

function targetPose(dt: number) {
  const m = G.mode
  if (m === 'walk') {
    pose.pos.set(G.pos.x, G.pos.y + EYE + Math.sin(G.bob) * 0.035, G.pos.z)
    eul.set(G.pitch, G.yaw, Math.sin(G.bob * 0.5) * 0.006); pose.quat.setFromEuler(eul); pose.fov = 70
  } else if (m === 'seated') {
    pose.pos.copy(SEAT); eul.set(G.pitch, G.yaw, 0); pose.quat.setFromEuler(eul); pose.fov = 68
  } else if (m === 'down') {
    pose.pos.copy(DOWN_POS); pose.pos.y += Math.sin(G.t * 0.9) * 0.004
    lookQuat(pose.pos, DOWN_AT, pose.quat); pose.fov = Math.max(49, 66/Math.max(1,camera.aspect))
  } else if (m === 'hide') {
    pose.pos.copy(HIDE_POS); eul.set(G.pitch, G.yaw, 0); pose.quat.setFromEuler(eul); pose.fov = 74
  } else if (m === 'car') {
    const c = G.flags.carObj as THREE.Object3D
    c.updateMatrixWorld()
    pose.pos.set(-0.39, 1.29 + Math.sin(G.t * 12) * G.engine * 0.004, 0.09).applyMatrix4(c.matrixWorld)
    eul.set(G.pitch, G.yaw, 0); pose.quat.setFromEuler(eul).premultiply(c.quaternion); pose.fov = 68
  } else if (m === 'cine' && G.cine) {
    pose.pos.copy(G.cine.pos); lookQuat(pose.pos, G.cine.look, pose.quat); pose.fov = G.cine.fov
  }
  blend = Math.min(1, blend + dt / blendTime)
  const k = blend * blend * (3 - 2 * blend)
  camera.position.lerpVectors(from.pos, pose.pos, k)
  camera.quaternion.slerpQuaternions(from.quat, pose.quat, k)
  const fov = THREE.MathUtils.lerp(from.fov, pose.fov, k)
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix() }
}

// ---------------- interaction ----------------
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3()
function findTarget(): string | null {
  if (G.mode !== 'walk' && G.mode !== 'seated') return null
  camera.getWorldDirection(v1)
  let best: string | null = null, ba = 1e9
  for (const t of Object.values(things)) {
    const resume = t.id==='radio' && G.goal.kind==='tune'
    if (!resume && !t.on && t.id !== 'door' && t.id !== 'shedDoor') continue
    if (t.id === 'cup' && !inside(camera.position.x,camera.position.z)) continue
    if (t.id === 'shedDoor' && !G.flags.keys) { if (!t.on) continue }
    if (G.mode === 'seated' && (t.id === 'radio' || t.id === 'desk' || t.id === 'door' || t.id === 'shedDoor')) continue
    v2.copy(t.pos).sub(camera.position); const d = v2.length()
    if (d > (t.reach ?? 1.9)) continue
    const required=resume || (G.goal.kind==='use' && G.goal.id===t.id)
    if(required && v1.angleTo(v2)<1.02)return t.id
    if(t.id==='station' && (d<1.65 || v1.angleTo(v2)<1.04))return t.id
    const a = v1.angleTo(v2.normalize()) - (t.reach! > 3 ? 0.15 : 0)
    if (a < 0.5 && a < ba) { ba = a; best = t.id }
  }
  return best
}
function moveDoor(id: string) {
  if (id === 'door') { const d = world.cabinDoor; d.target = d.target > 0.5 ? 0 : 1; sound.sfx('door'); if (G.flags.doorLocked && d.target > 0.5) { d.target = 0 } }
  if (id === 'shedDoor' && G.flags.keys) { const d = world.shedDoor; d.target = d.target > 0.5 ? 0 : 1; sound.sfx('creak') }
}
function fire(id:string) { G.uses.add(id) }
function interact(dt: number) {
  const tid = findTarget()
  G.target = tid
  const action=G.action
  if (action) {
    const {id,dur}=action
    const cue=(id==='can'||(id==='generator'&&G.flags.carryCan)) ? .47 : .32
    if(action.t<cue*dur && action.t+dt>=cue*dur){
      if(id==='door'||id==='shedDoor')moveDoor(id)
      else if(id==='generator'&&!G.flags.carryCan) sound.sfx('pull')
      else if((id==='can'&&!G.flags.fetchCan)||id==='drum'||id==='coffee'||(id==='generator'&&G.flags.carryCan))sound.sfx('pour')
      else if(id==='tin'||id==='handheld'||id==='box'||id==='junction')sound.sfx('click')
    }
    action.t+=dt
    if(action.t>=dur){
      G.action=null
      if(id==='radio')setMode('seated',.45)
      if(id==='can'&&G.flags.fetchCan){G.flags.fetchCan=false;G.flags.carryCan=true}
      if(id==='generator')G.flags.carryCan=false
      if(id==='cup'&&G.flags.lastCup)G.flags.sipping=true
      fire(id)
    }
    input.use=false
  }
  if (input.mark) {
    input.mark = false
    if ((G.mode === 'walk' || G.mode === 'seated') && !G.pageOpen && !G.phoneOpen && !G.action && G.flags.anomaliesOn && G.t > (G.flags.markCool ?? 0)) {
      G.flags.markCool = G.t + 0.8
      const r = report(G as any)
      sound.sfx(r === 'right' ? 'static' : 'thud')
      if (!G.sub || G.sub.who === 'me') { const l = lines[r === 'right' ? 'm_right' : 'm_wrong']; G.sub = { who: 'me', text: l.t[langIndex], bus: 'room', until: G.t + 2.6 } }
    }
  }
  if (input.use) {
    if (G.pageOpen) { if (G.t - G.pageAt > 0.4) { G.pageOpen = false; hud.page(null) } }
    else if (G.phoneOpen) { if (G.draft && !G.sent) sendText() }
    else if (G.choiceOpts) { if (G.choiceOpts.length === 1) G.choicePick = 0 }
    else if ((G.mode === 'down' || G.mode === 'seated') && things.off.on) fire('off')
    else if ((G.mode === 'down' || G.mode === 'seated') && things.desk.on) G.uses.add('desk')
    else if (G.mode === 'down') setMode('seated', 0.6)
    else if (G.mode === 'seated' && !tid) { if (G.radio.on || things.radio.on) setMode('down', 0.6) }
    else if (tid && !G.action) {
      const t = things[tid]
      const seconds=tid==='can'&&G.flags.fetchCan?1.8:tid==='generator'&&G.flags.carryCan?3.5:(t.hold||duration[tid])
      if (seconds) G.action = { id: tid, t: 0, dur: seconds }
      else fire(tid)
    }
  }
  if (input.back && G.mode === 'down') setMode('seated', 0.6)
  if (input.phone && !G.pageOpen && !G.action) { G.phoneOpen = !G.phoneOpen; hud.phoneShow(G.phoneOpen); if (G.phoneOpen) hud.notify(false); renderPhone() }
  if (input.choice >= 0 && G.choiceOpts && input.choice < G.choiceOpts.length) G.choicePick = input.choice
  input.use = false; input.back = false; input.phone = false; input.choice = -1
  const t = tid ? things[tid] : null
  let label = ''
  if (t) label = tid === 'door' && world.cabinDoor.target > 0.5 ? copy.act.doorClose : actionLabel(G,t.id)
  if (G.mode === 'seated' && !tid && (G.radio.on || things.radio.on)) label = copy.tune
  if ((G.mode === 'seated' || G.mode === 'down') && things.off.on) label = copy.act.off
  if ((G.mode === 'seated' || G.mode === 'down') && things.desk.on) label = copy.act.desk
  if(G.action)label=""
  hud.prompt(G.pageOpen || G.phoneOpen || (G.choiceOpts && G.choiceOpts.length > 1) ? '' : label, G.action ? G.action.t / G.action.dur : 0)
}
export function sendText() {
  if (!G.draft) return
  const msg = texts[G.draft] as any
  G.flags.thread = [...(G.flags.thread ?? []), { id: G.draft, at: phoneTime(), herAt: G.flags.replyAt }]
  if (msg.her && G.draft !== 't0') state.phoneEarly++
  G.sent = true; G.draft = null; renderPhone()
}
export function renderPhone() {
  const thread: { id: TextId; at: string; herAt: string }[] = G.flags.thread ?? []
  const msgs: { mine: boolean; text: string; at: string }[] = []
  for (const m of thread) {
    const x = texts[m.id] as any
    if (m.id === 't0') { msgs.push({ mine: false, text: x.her[langIndex], at: '17:31' }, { mine: true, text: x.mine[langIndex], at: m.at }); continue }
    msgs.push({ mine: false, text: x.her[langIndex], at: m.herAt }, { mine: true, text: x.mine[langIndex], at: m.at })
  }
  if (G.draft) msgs.push({ mine: false, text: texts[G.draft].her[langIndex], at: G.flags.replyAt })
  hud.phoneRender(msgs, G.draft ? (texts[G.draft] as any).mine[langIndex] : null, phoneTime())
}

// ---------------- light and time ----------------
const night = new THREE.Color(0x1e283a), dusk = new THREE.Color(0x997586), dawnC = new THREE.Color(0x6a7a92), sky = new THREE.Color()
function light() {
  const h = G.hours
  let k: number // 0 night .. 1 day
  if (h < 19) k = THREE.MathUtils.clamp((19 - h) / 1.2, 0, 1) * 0.55
  else if (h > 29.4) k = THREE.MathUtils.clamp((h - 29.4) / 1.4, 0, 1)
  else k = 0
  k = Math.max(k, G.dawn)
  sky.copy(night).lerp(h < 24 ? dusk : dawnC, k)
  scene.background = sky; (scene.fog as THREE.FogExp2).color.copy(sky)
  const inCab = inside(camera.position.x, camera.position.z)
  ;(scene.fog as THREE.FogExp2).density = THREE.MathUtils.lerp(tune.fog, 0.018, k) * (G.flags.whiteFog ? 1 + G.flags.whiteFog * 6 : 1) * (inCab ? 0.4 : 1)
  hemi.intensity = (inCab ? 0.1 : 0.42) + k * 0.9; moon.intensity = (inCab ? 0.16 : 0.75) + k * 0.4
  const fl = G.power && !G.flags.blinkPower ? 1 - (Math.random() < 0.004 + G.threat * G.threat * 0.12 ? 0.6 + G.threat * 0.4 : 0) : 0
  world.bulb.intensity = fl * 14; (world.bulbMesh.material as THREE.MeshBasicMaterial).color.setHex(G.power ? 0xffe2b0 : 0x332a20)
  world.windowGlow.intensity = fl * 3; world.shedBulb.intensity = fl * 6; (world.shedBulbMesh.material as THREE.MeshBasicMaterial).color.setHex(G.power ? 0xffe8c0 : 0x302820)
  world.deskGlow.intensity = G.radio.on ? 1.2 : 0
  // landmarks: the mast lamp blinks, the window glows while there is power, the bridge lamp blinks slowly
  world.beaconGlow.visible = (G.t % 2.4) < 1.1
  world.winGlow.visible = G.power && !G.flags.blinkPower && !inCab
  const bOn = (G.t % 3.7) < 0.5; world.bridgeLamp.visible = bOn; world.bridgeLight.intensity = bOn ? 1.5 : 0.15
  world.genLight.intensity = G.power ? 0.7 : 0
  const flick = G.flicker > 0 ? (Math.random() < 0.5 ? 0 : 0.3) : 1
  const meterDistance=camera.position.distanceTo(things.station.pos)
  const p=G.action?G.action.t/G.action.dur:0
  const close=THREE.MathUtils.smoothstep(Math.min(p,1-p),0,.19)
  const exposure=Math.min(1-.84*close,.055+.945*THREE.MathUtils.smoothstep(meterDistance,.65,3.8))
  const cell = G.battery > 0.25 ? 1 : G.battery > 0.02 ? (0.3 + G.battery * 2.8) * (Math.random() < 0.06 ? 0.2 : 1) : 0
  torch.intensity = G.torchOn ? exposure * tune.torchPower * flick * cell * (0.97 + Math.random() * 0.03) : 0
  torch.distance = tune.torchRange; torch.angle = tune.torchAngle
  near.intensity = G.torchOn ? 0.25 * flick : (inCab ? 0 : 0.05)
  post.u.dawn.value = G.dawn
  post.extraGrain = G.threat * 0.09 + (G.flags.figure === 'behind' ? Math.max(0, 1 - behindDistance() / 10) * 0.08 : 0)
}

// ---------------- the step ----------------
export function step(dt: number) {
  G.dt = dt; G.t += dt
  if (G.running) { G.played += dt; state.played = Math.round(G.played) }
  G.clockMin += dt * G.clockRate / 60 * 1
  G.hours = (G.clockMin / 60)
  const cm = Math.floor(G.clockMin), ch = Math.floor(cm / 60) % 24
  state.clock = String(ch).padStart(2, '0') + ':' + String(cm % 60).padStart(2, '0')
  state.phoneClock = phoneTime()

  // look
  if(G.action||G.phoneOpen)input.lookX=input.lookY=0
  if (G.mode === 'walk' || G.mode === 'seated' || G.mode === 'hide' || G.mode === 'car') {
    G.yaw -= input.lookX; G.pitch = THREE.MathUtils.clamp(G.pitch - input.lookY, -1.35, 1.3)
    if (G.mode === 'seated') { G.yaw = THREE.MathUtils.clamp(G.yaw, SEAT_YAW - 1.9, SEAT_YAW + 1.6); G.pitch = THREE.MathUtils.clamp(G.pitch, -0.9, 0.7) }
    if (G.mode === 'hide') { G.yaw = THREE.MathUtils.clamp(G.yaw, -0.5, 1.6); G.pitch = THREE.MathUtils.clamp(G.pitch, -0.4, 0.25) }
    if (G.mode === 'car') { G.yaw = THREE.MathUtils.clamp(G.yaw, -2.95, 2.95); G.pitch = THREE.MathUtils.clamp(G.pitch, -0.5, 0.4) }
  }
  input.lookX = 0; input.lookY = 0
  const busy = G.pageOpen || G.phoneOpen || !!G.action
  // walk
  if (G.mode === 'walk' && !busy) {
    const sp = (input.run && !inside(G.pos.x, G.pos.z) ? tune.runSpeed : tune.walkSpeed) * dt
    const fx = -Math.sin(G.yaw), fz = -Math.cos(G.yaw), l = Math.min(1, Math.hypot(input.mx, input.mz))
    const mx = input.mx / Math.max(1, l), mz = input.mz / Math.max(1, l)
    const ox = G.pos.x, oz = G.pos.z
    G.pos.x += (fx * mz + Math.cos(G.yaw) * mx) * sp; G.pos.z += (fz * mz - Math.sin(G.yaw) * mx) * sp
    collide(G.pos, 0.3)
    G.pos.y = THREE.MathUtils.lerp(G.pos.y, groundAt(G.pos.x, G.pos.z), Math.min(1, dt * 10))
    const moved = Math.hypot(G.pos.x - ox, G.pos.z - oz)
    G.bob += moved * 3.6; G.stepAcc += moved
    if (G.stepAcc > 0.72) { G.stepAcc = 0; sound.sfx(inside(G.pos.x, G.pos.z) || insideShed(G.pos.x, G.pos.z) ? 'stepWood' : 'step') }
  } else if (G.mode === 'seated' && !busy && G.standAllowed && Math.hypot(input.mx, input.mz) > 0.5 && !G.choiceOpts) {
    setMode('walk', 0.6)
  }
  // the dial
  const r = G.radio
  if (G.mode === 'down' && !busy) {
    r.freq = THREE.MathUtils.clamp(r.freq + input.mx * tune.tuneSpeed * dt + input.tune * 0.25, 0.5, 9.5)
  }
  const tuning = G.mode==='down' && !busy && (Math.abs(input.mx)>.02 || Math.abs(input.tune)>.001)
  input.tune = 0
  const st = r.station && G.flags.lock7 ? r.station : r.station ? r.station + tune.drift * Math.sin(G.t * 0.21 + r.station) + tune.drift * 0.45 * Math.sin(G.t * 0.53 + 1) : -99
  r.targetFreq=st
  r.signal = r.on && r.station ? Math.pow(THREE.MathUtils.clamp(1 - Math.abs(r.freq - st) / 0.55, 0, 1), 1.2) : 0
  state.signal=r.signal
  state.tuning = { channel: Math.round(r.freq), signal: Math.round(r.signal * 100) / 100 }
  state.lookingDown = G.mode === 'down'
  state.mode = G.mode
  world.face.draw(r.freq, r.signal, r.on, G.mode === 'hide' ? state.volume : 0.5)
  world.tuner.rotation.y = -r.freq * 0.9 // its own axis: the cylinder is laid on X, so Y spins it in place
  ;(world.lamp.material as THREE.MeshBasicMaterial).color.setHex(r.on ? (r.signal > tune.lockAt ? 0x40ff60 : 0x205a20) : 0x0a1a0a)
  G.hand.signal = 0.75 + 0.25 * Math.sin(G.t * 1.7) * Math.sin(G.t * 0.6)

  interact(dt)
  // doors
  for (const [d, pivot, sgn] of [[world.cabinDoor, world.doorPivot, -1], [world.shedDoor, world.shedPivot, 1]] as const) {
    d.open += (d.target - d.open) * Math.min(1, dt * 3)
    pivot.rotation.y = sgn * d.open * 1.4
  }
  // clocks
  const hrs = (G.clockMin / 60) % 12, mins = G.clockMin % 60
  const back = G.flags.clockBack ? -1 : 1 // a change: the clock runs backwards
  world.clock.hourHand.rotation.z = -back * hrs / 12 * Math.PI * 2
  world.clock.minHand.rotation.z = -back * (G.flags.clockBack ? G.t * 6 : mins) / 60 * Math.PI * 2
  world.sill.scale.y += (G.snowLevel - world.sill.scale.y) * Math.min(1, dt * 0.8)
  world.sill.position.y = -0.47 + world.sill.scale.y / 2
  G.flicker = Math.max(0, G.flicker - dt)

  updateAnomalies(G as any, dt)
  presence(dt)
  creatureTime.value += dt
  updateFigure(G, dt)
  targetPose(dt)
  performanceRig.focus(G)
  if (G.phoneOpen) document.getElementById('ptime')!.textContent = phoneTime()
  light()

  // snow follows the camera, falls, and stays outside
  const sp = world.snow.geometry.attributes.position as THREE.BufferAttribute, arr = sp.array as Float32Array
  for (let i = 0; i < arr.length; i += 3) {
    arr[i + 1] -= dt * (0.6 + (i % 7) * 0.05); arr[i] += Math.sin(G.t * 0.7 + i) * dt * 0.15
    if (arr[i + 1] < -4) arr[i + 1] += 16
  }
  sp.needsUpdate = true
  world.snow.position.set(Math.round(camera.position.x / 40) * 40, camera.position.y, Math.round(camera.position.z / 40) * 40)
  ;(world.snow.material as THREE.PointsMaterial).opacity = Math.min(1, 0.7 * tune.snow)
  world.snow.visible = tune.snow > 0

  // subtitles
  if (G.sub && G.t > G.sub.until) G.sub = null
  if (G.sub) {
    const s = G.sub
    let signal = 1
    if (s.bus === 'desk') signal = r.on ? Math.max(r.signal, 0.02) : 0
    if (s.bus === 'hand') signal = G.hand.on ? G.hand.signal : 0.3
    const who = s.who === 'me' ? null : (copy.who as any)[s.who] ?? ''
    hud.subtitle(who, signal < 0.97 ? garble(s.text, signal) : s.text, s.who === 'me', s.who === 'whisper' ? 0.25 + state.volume * 1.5 : 1)
  } else hud.subtitle(null, '', false)

  const ins = inside(camera.position.x, camera.position.z) || insideShed(camera.position.x, camera.position.z)
  const dShed = Math.hypot(G.pos.x - 2.5, G.pos.z - 12)
  sound.update(dt, {
    tuning, receiving:G.sub?.bus==='hand',
    desk: r.on && Math.hypot(camera.position.x + 1.3, camera.position.z - 2) < 7, deskSignal: r.signal, hand: G.hand.on, handSignal: G.hand.signal,
    outside: ins ? 0.2 : 1, inside: inside(camera.position.x, camera.position.z), humNear: G.power ? Math.max(0.05, 1 - dShed / 25) * (insideShed(G.pos.x, G.pos.z) ? 1.6 : 1) : 0,
    whisper: G.whisper, engine: G.engine, dread: Math.max(G.threat, G.flags.figure === 'behind' ? 1 - behindDistance() / 12 : G.flags.figure === 'stalk' ? 1 - state.figureDistance / 20 : 0),
  })
  document.body.classList.toggle('aim', G.mode === 'walk' && !G.pageOpen && !G.phoneOpen && !G.choiceOpts && !G.action)
  document.body.classList.toggle('focused', !!G.target)
  directions(G,world)
  if(G.hours<22)world.cups.rotation.y+=dt*(G.hours<21?4:6)
  hud.osd(stamp(), counter(), copy.chapters[state.chapter], G.mode === 'down' ? copy.dial : G.mode === 'hide' ? copy.hideHelp + '   VOL ' + '▮'.repeat(Math.round(state.volume * 10)) + '▯'.repeat(10 - Math.round(state.volume * 10)) : '')
  hud.touchButtons(G.mode, !!G.target, G.torchOn)
  if (input.torch) { input.torch = false; if (G.mode === 'walk') { G.torchOn = !G.torchOn; sound.sfx('click') } }
}
// The torch battery, and what the presence does to you before it takes you: thoughts, steps behind you.
function presence(dt: number) {
  const ins = inside(G.pos.x, G.pos.z)
  if (G.torchOn && !ins && G.mode === 'walk') G.battery = Math.max(0, G.battery - tune.batteryDrain * dt)
  state.battery = Math.round(G.battery * 100) / 100
  const once = (key: string, id: LineId) => { if (!G.flags[key] && (!G.sub || G.sub.until < G.t)) { G.flags[key] = true; const l = lines[id]; G.sub = { who: 'me', text: l.t[langIndex], bus: 'room', until: G.t + 3.2 } } }
  if (G.flags.warnChange) { G.flags.warnChange = false; sound.sfx('creak', 0.7); G.flicker = Math.max(G.flicker, 0.35); if (G.t - (G.flags.warnSaidAt ?? -99) > 45) { G.flags.warnSaidAt = G.t; G.flags.warnSay = true } }
  if (G.flags.warnSay && (!G.sub || G.sub.until < G.t)) { G.flags.warnSay = false; const l = lines.m_wrongish; G.sub = { who: 'me', text: l.t[langIndex], bus: 'room', until: G.t + 3.2 } }
  if (G.threat > 0.5) once('saidNear' + state.chapter, 'm_near')
  if (G.threat > 0.8) once('saidClose' + state.chapter, 'm_close')
  if (G.torchOn && G.battery < 0.25 && G.battery > 0.02) once('saidLow', 't_low')
  if (G.torchOn && G.battery <= 0.02 && !ins) once('saidDead', 't_dead')
  // its steps behind yours, a moment late
  if (G.flags.figure === 'behind' && W_visibleBehind()) {
    G.flags.stepAcc2 = (G.flags.stepAcc2 ?? 0) + dt
    if (G.flags.stepAcc2 > 0.62) { G.flags.stepAcc2 = 0; sound.sfx('stepBehind', Math.max(0.15, 1 - behindDistance() / 14)) }
  }
}
const W_visibleBehind = () => world.figure.visible || behindDistance() < 14
function garble(text: string, signal: number) {
  const bucket = Math.floor(G.t * 5)
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === ' ') { out += ' '; continue }
    const h = Math.sin((i + 1) * 91.7 + bucket * 13.3) * 43758.5; const rnd = h - Math.floor(h)
    out += rnd < Math.pow(signal, 0.8) * 1.05 + 0.04 ? c : (rnd > 0.92 ? '#' : '·')
  }
  return out
}
function stamp() {
  const mon = copy.months, m = Math.floor(G.clockMin + G.drift), h = Math.floor(m / 60) % 24, day = m >= 24 * 60 ? 18 : 17
  return `${mon} ${day}  ${String(h).padStart(2, '0')}:${String(((m % 60) + 60) % 60).padStart(2, '0')}:${String(Math.floor((G.t * 7) % 60)).padStart(2, '0')}`
}
function counter() { const s = Math.floor(G.played); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }

export function resize() {
  const w = innerWidth, h = innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(3200000 / (w*h))))
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); post.resize(w, h)
}
export function render() { world.forest(camera.position.x,camera.position.z)
  if(G.mode==='car')world.myCar.reflect(renderer,scene,G.t)
  performanceRig.update(G)
  post.render(scene, camera, G.t, performanceRig) }
