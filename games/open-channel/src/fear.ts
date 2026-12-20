// The rules the night is played by. Three of them can kill you, and each one is a thing you do, not watch:
// 1. The cabin changes behind your back. Something in the room is not how it was: find it and mark it (R).
//    Every change left unmarked feeds the presence; when it is full, something is standing behind you.
// 2. Going out, someone follows. It only moves while nobody looks at it: keep it in the torch beam.
// 3. Coming back, it walks behind you. Do not turn round: if you look while it is close, it has you. Do not stop.
// The torch runs on batteries that do not last the whole walk.
import * as THREE from 'three'
import { tune } from './tuning.js'
import { ground } from './world'
import type { World } from './world'
import { pose, tickCreature, type Creature } from './creature'

type Ctx = { t: number; mode: string; state: any; flags: Record<string, any>; pos: THREE.Vector3; yaw: number; flicker: number; torchOn: boolean; battery: number; threat: number }
let W: World, cam: THREE.PerspectiveCamera
export function initFear(world: World, camera: THREE.PerspectiveCamera) { W = world; cam = camera }

const p = new THREE.Vector3()
export function inView(o: THREE.Object3D, maxDist: number, margin = 0.85) {
  o.getWorldPosition(p)
  if (p.distanceTo(cam.position) > maxDist) return false
  p.project(cam)
  return p.z < 1 && Math.abs(p.x) < margin && Math.abs(p.y) < margin
}

// ---------------- 1. the cabin changes ----------------
type Anomaly = { id: string; obj: () => THREE.Object3D; apply: (G: Ctx) => void; revert: (G: Ctx) => void; can: (G: Ctx) => boolean }
const WATCH_AT: [number, number] = [-2.2, 9] // fixed: where someone stands looking in at the window
export const ANOMALIES: Anomaly[] = [
  { id: 'chair', obj: () => W.chair2, apply: () => { W.chair2.rotation.y = -2.25 }, revert: () => { W.chair2.rotation.y = 0 }, can: () => W.chair2.rotation.y === 0 },
  { id: 'shed', obj: () => W.shedPivot, apply: () => { W.shedDoor.target = 0.55 }, revert: () => { W.shedDoor.target = 0 }, can: () => W.shedDoor.target < 0.05 && W.shedDoor.open < 0.05 },
  { id: 'light', obj: () => W.treeLight, apply: () => { W.treeLight.visible = true }, revert: () => { W.treeLight.visible = false }, can: () => !W.treeLight.visible },
  { id: 'coat', obj: () => W.coat, apply: () => { W.coat.visible = false }, revert: () => { W.coat.visible = true }, can: () => W.coat.visible },
  { id: 'print', obj: () => W.print, apply: () => { W.print.visible = true }, revert: () => { W.print.visible = false }, can: () => !W.print.visible },
  { id: 'boots', obj: () => W.boots, apply: () => { W.boots.visible = true }, revert: () => { W.boots.visible = false }, can: () => !W.boots.visible },
  { id: 'ajar', obj: () => W.doorPivot, apply: () => { W.cabinDoor.target = 0.22 }, revert: () => { W.cabinDoor.target = 0 }, can: (G) => W.cabinDoor.target < 0.05 && W.cabinDoor.open < 0.05 && !G.flags.doorLocked },
  { id: 'clock', obj: () => W.clock.group, apply: (G) => { G.flags.clockBack = true }, revert: (G) => { G.flags.clockBack = false }, can: (G) => !G.flags.clockBack },
  {
    id: 'watcher', obj: () => (W.figure as Creature).userData.head,
    apply: (G) => { const F = W.figure as Creature; pose(F); F.position.set(WATCH_AT[0], ground(WATCH_AT[0], WATCH_AT[1]), WATCH_AT[1]); F.rotation.y = Math.atan2(-1.3 - WATCH_AT[0], 2.6 - WATCH_AT[1]); F.visible = true; G.flags.figure = 'pinned' },
    revert: (G) => { figureOff(G) }, can: (G) => (G.flags.figure ?? 'off') === 'off',
  },
]
const A = { active: [] as { id: string; at: number; warned?: boolean }[], next: 0 }
// How hard each chapter pushes: how often the room changes and how fast an unmarked change feeds the presence.
const ESC = [0, 0, 1, 0, 1.4, 1.8, 2.2] // fixed: escalation by chapter (0: no presence)
export const activeAnomalies = () => A.active.map((a) => ({ ...a, obj: ANOMALIES.find((x) => x.id === a.id)!.obj() }))
export function clearAnomalies(G: Ctx) {
  for (const a of A.active) ANOMALIES.find((x) => x.id === a.id)!.revert(G)
  A.active = []; A.next = G.t + tune.anomalyEvery * 0.5
  G.flags.clockBack = false; G.state.anomaliesActive = 0
}
export function spawnSoon(G: Ctx, seconds: number) { A.next = G.t + seconds }
// Make a change now, somewhere you are not looking. Returns its id, or null if everything is in view.
export function spawnAnomaly(G: Ctx, only?: string) {
  const pool = ANOMALIES.filter((a) => (!only || a.id === only) && !A.active.some((x) => x.id === a.id) && a.can(G) && !inView(a.obj(), 80, 1.05))
  if (!pool.length) return null
  const a = pool[Math.floor(Math.random() * pool.length)]
  a.apply(G); A.active.push({ id: a.id, at: G.t }); G.state.anomalies.made++
  return a.id
}
// R: "that wasn't there". Right if a change is in the middle of the view; wrong otherwise.
export function report(G: Ctx): 'right' | 'wrong' {
  const hit = A.active.find((a) => inView(ANOMALIES.find((x) => x.id === a.id)!.obj(), 45, 0.5))
  if (!hit) { G.state.anomalies.wrong++; G.threat = Math.min(1, G.threat + tune.falseReport); return 'wrong' }
  ANOMALIES.find((x) => x.id === hit.id)!.revert(G)
  A.active.splice(A.active.indexOf(hit), 1)
  G.state.anomalies.reported++; G.threat = Math.max(0, G.threat - tune.reportRelief); G.flicker = Math.max(G.flicker, 0.18)
  return 'right'
}
export function updateAnomalies(G: Ctx, dt: number) {
  const S = G.state
  const live = G.flags.anomaliesOn && ['walk', 'seated', 'down'].includes(G.mode) && !G.flags.caught
  S.anomaliesActive = A.active.length
  if (!live) return
  const esc = ESC[S.chapter] ?? 1
  if (esc > 0 && G.t > A.next && A.active.length < 3) {
    const made = spawnAnomaly(G)
    A.next = G.t + (made ? tune.anomalyEvery * (0.75 + Math.random() * 0.6) / esc : 2)
  }
  // the presence: fed by every change left too long, it ebbs when the room is as it should be
  let feed = 0
  for (const a of A.active) if (G.t - a.at > tune.anomalyGrace) {
    feed += tune.threatRate * esc
    // the moment a change starts to count, the cabin tells you: a creak somewhere in the room, and you feel it
    if (!a.warned) { a.warned = true; G.flags.warnChange = true }
  }
  G.threat = THREE.MathUtils.clamp(G.threat + (feed > 0 ? feed : -tune.threatEbb) * dt, 0, 1)
  S.threat = Math.round(G.threat * 100) / 100
  if (G.threat >= 1) G.flags.caught = 'cabin'
}

// ---------------- 2 and 3. the figure in the forest ----------------
const fig = { seenNow: 0, unseenFor: 0, seenThis: false, d: 12 }
const fwd = new THREE.Vector3(), walkDir = new THREE.Vector3(0, 0, -1), lastPos = new THREE.Vector3()
let speed = 0
// Put it on the path behind you, `d` metres away.
export function spawnBehind(G: Ctx, d: number) {
  const F = W.figure as Creature
  // behind the way you are walking (not the way you are looking), so it never lands on the path ahead
  fwd.set(-Math.sin(G.yaw), 0, -Math.cos(G.yaw))
  const dir = speed > 0.5 && speed < 8 ? walkDir : fwd
  const x = G.pos.x - dir.x * d, z = G.pos.z - dir.z * d
  pose(F); F.position.set(x, ground(x, z), z); F.visible = true; fig.d = d; fig.seenNow = 0
}
// Seen means in the middle of the view, and either lit by a working torch or close enough to see the eyes.
function seen(G: Ctx, F: Creature, d: number) {
  const lit = G.torchOn && G.battery > 0.02 && d < tune.torchRange
  return inView(F.userData.head, 60, 0.8) && (lit || d < 6)
}
export function updateFigure(G: Ctx, dt: number) {
  const F = W.figure as Creature, mode = G.flags.figure ?? 'off'
  const mv = G.pos.clone().sub(lastPos).setY(0); lastPos.copy(G.pos)
  speed = THREE.MathUtils.lerp(speed, dt > 0 ? mv.length() / dt : 0, Math.min(1, dt * 4))
  if (mv.length() > 0.002 && mv.length() < 1) walkDir.lerp(mv.normalize(), 0.05).normalize()
  if (mode === 'off') { F.visible = false; G.state.figureVisible = false; G.state.figureDistance = 99; return }
  const d = Math.hypot(F.position.x - G.pos.x, F.position.z - G.pos.z)
  G.state.figureDistance = Math.round(d * 10) / 10
  const visible = F.visible && inView(F.userData.head, 60, 0.95)
  G.state.figureVisible = visible
  tickCreature(F, dt, d, visible)
  if (visible) { fig.seenNow += dt; if (fig.seenNow > 0.4 && !fig.seenThis) { fig.seenThis = true; G.state.figureSeen++ } } else { fig.seenNow = 0; fig.seenThis = false }
  if (mode === 'pinned' || G.flags.caught) return
  const face = () => { F.rotation.y = Math.atan2(G.pos.x - F.position.x, G.pos.z - F.position.z) }

  if (mode === 'stalk') {
    // it only moves while it is not looked at
    const looked = seen(G, F, d)
    // walking right up to it while you hold it in the light: it is gone in a flicker, and somewhere behind you again
    if (looked && d < 2.6) { G.flicker = 0.5; spawnBehind(G, 22); return }
    if (!looked) {
      const step = Math.min(d - 0.5, tune.stalkSpeed * dt), x = F.position.x + (G.pos.x - F.position.x) / d * step, z = F.position.z + (G.pos.z - F.position.z) / d * step
      F.position.set(x, ground(x, z), z)
      fig.unseenFor += dt
    } else fig.unseenFor = 0
    face()
    if (d > 34) spawnBehind(G, 24) // never lost: it is always somewhere behind you
    if (d < tune.reach) { G.flags.caught = 'forest'; G.flags.caughtWhy = 'stalk' }
    return
  }
  if (mode === 'behind') {
    // it keeps behind you; it gains when you slow down, falls back a little when you hurry
    fig.d += (speed > tune.runSpeed * 0.8 ? 0.35 : speed > tune.walkSpeed * 0.6 ? -tune.followCreep : -tune.followCreep - tune.followGain) * dt
    if (visible) {
      if (fig.d < tune.turnSafe) { G.flags.caught = 'forest'; G.flags.caughtWhy = 'turn'; return }
      // far enough: it is gone in a flicker, and comes back closer
      G.flicker = 0.45; G.state.figureBehind = true; G.state.turnedBack++; fig.d = Math.max(tune.reach + 1, fig.d - 4)
      F.visible = false; G.flags.behindHidden = G.t + 1.2
      return
    }
    if (G.flags.behindHidden && G.t < G.flags.behindHidden) return
    const x = G.pos.x - walkDir.x * fig.d, z = G.pos.z - walkDir.z * fig.d
    F.position.set(x, ground(x, z), z); F.visible = true; face()
    G.state.figureDistance = Math.round(fig.d * 10) / 10
    if (fig.d < tune.reach) { G.flags.caught = 'forest'; G.flags.caughtWhy = 'slow' }
  }
}
export function behindDistance() { return fig.d }
// A fresh start (also after the tape rewinds): you face the way you are about to walk.
function fresh(G: Ctx) { lastPos.copy(G.pos); speed = 0; walkDir.set(-Math.sin(G.yaw), 0, -Math.cos(G.yaw)) }
export function startBehind(G: Ctx, d = 12) { fresh(G); G.flags.figure = 'behind'; fig.d = d; G.flags.behindHidden = 0; spawnBehind(G, d) }
export function startStalk(G: Ctx, d = 22) { fresh(G); G.flags.figure = 'stalk'; spawnBehind(G, d) }
export function figureOff(G: Ctx) { G.flags.figure = 'off'; W.figure.visible = false; fig.seenThis = false; fig.unseenFor = 0 }
