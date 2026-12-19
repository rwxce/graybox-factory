// Two of the five fears live here.
// Look or listen: while you look down at the dial, something in the room or outside the window changes. Nothing
// ever points it out; the game only counts whether it was made and whether it came into view afterwards.
// The still figure: at the edge of the torch beam someone stands. It never moves while it is in view.
import * as THREE from 'three'
import { tune } from './tuning.js'
import { ground } from './world'
import type { World } from './world'

type Ctx = { t: number; mode: string; state: any; flags: Record<string, any>; pos: THREE.Vector3; yaw: number; flicker: number }
let W: World, cam: THREE.PerspectiveCamera
export function initFear(world: World, camera: THREE.PerspectiveCamera) { W = world; cam = camera }

type Change = { id: string; ch: number; apply: () => void; obj: () => THREE.Object3D; when?: (G: Ctx) => boolean }
export const CHANGES: Change[] = [
  { id: 'chair', ch: 1, apply: () => { W.chair2.rotation.y = -2.25 }, obj: () => W.chair2 },
  { id: 'shed', ch: 2, apply: () => { W.shedDoor.target = 0.55 }, obj: () => W.shedPivot },
  { id: 'light', ch: 2, apply: () => { W.treeLight.visible = true }, obj: () => W.treeLight },
  { id: 'coat', ch: 2, apply: () => { W.coat.visible = false }, obj: () => W.coat },
  { id: 'print', ch: 4, apply: () => { W.print.visible = true }, obj: () => W.print },
  { id: 'boots', ch: 4, apply: () => { W.boots.visible = true }, obj: () => W.boots },
  { id: 'closer', ch: 5, apply: () => { W.treeLight.visible = true; W.treeLight.position.set(-2.5, ground(-2.5, 21) + 1.4, 21) }, obj: () => W.treeLight, when: (G) => !G.flags.wentOut },
  { id: 'ajar', ch: 5, apply: () => { W.cabinDoor.target = 0.22 }, obj: () => W.doorPivot, when: (G) => !G.flags.wentOut },
]
// Put the room back the way a saved chapter left it.
export function restoreChanges(ids: string[]) { for (const c of CHANGES) if (ids.includes(c.id)) c.apply() }

const p = new THREE.Vector3()
function inView(o: THREE.Object3D, maxDist: number, margin = 0.85) {
  o.getWorldPosition(p)
  if (p.distanceTo(cam.position) > maxDist) return false
  p.project(cam)
  return p.z < 1 && Math.abs(p.x) < margin && Math.abs(p.y) < margin
}

export function updateRoom(G: Ctx, dt: number) {
  const f = G.flags
  f.changes ??= []; f.unseen ??= []
  if (G.mode === 'down') {
    f.downTime = (f.downTime ?? 0) + dt
    if (!f.changedThisLook && f.downTime > tune.changeAfter) {
      const next = CHANGES.find((c) => c.ch === G.state.chapter && !f.changes.includes(c.id) && (!c.when || c.when(G)))
      if (next) { next.apply(); f.changes.push(next.id); f.unseen.push(next.id); G.state.roomChanges.made++; f.changedThisLook = true }
    }
  } else { f.downTime = 0; f.changedThisLook = false }
  if (G.mode !== 'down' && f.unseen.length) {
    for (const id of [...f.unseen]) {
      const c = CHANGES.find((x) => x.id === id)!
      if (inView(c.obj(), 40)) {
        f.seenFor = (f.seenFor ?? 0) + dt
        if (f.seenFor > 0.5) { f.unseen.splice(f.unseen.indexOf(id), 1); G.state.roomChanges.seen++; f.seenFor = 0 }
        break
      }
    }
  }
}

const fig = { seenNow: 0, unseenFor: 0, seenThis: false, behindSeen: 0 }
const fwd = new THREE.Vector3(), walkDir = new THREE.Vector3(0, 0, -1), lastPos = new THREE.Vector3()
export function updateFigure(G: Ctx, dt: number) {
  const F = W.figure, mode = G.flags.figure ?? 'off'
  const mv = G.pos.clone().sub(lastPos).setY(0); lastPos.copy(G.pos)
  if (mv.length() > 0.002 && mv.length() < 1) walkDir.lerp(mv.normalize(), 0.05).normalize()
  if (mode === 'off') { F.visible = false; G.state.figureVisible = false; return }
  const visible = F.visible && inView(F.children[0], tune.figureDistance + 12, 0.95)
  G.state.figureVisible = visible
  cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize()
  if (visible) {
    fig.seenNow += dt; fig.unseenFor = 0
    if (fig.seenNow > 0.4 && !fig.seenThis) { fig.seenThis = true; G.state.figureSeen++ }
    if (mode === 'behind' && fig.seenNow > 1.1) { G.flicker = 0.45; F.visible = false; G.flags.figure = 'edge'; G.state.figureBehind = true }
    return
  }
  fig.seenNow = 0; fig.unseenFor += dt
  const face = () => { F.rotation.y = Math.atan2(G.pos.x - F.position.x, G.pos.z - F.position.z) }
  if (mode === 'behind') {
    const x = G.pos.x - walkDir.x * 3.6, z = G.pos.z - walkDir.z * 3.6
    F.position.set(x, ground(x, z), z); F.visible = true; face(); return
  }
  if (fig.unseenFor > 2.5 && (fig.seenThis || !F.visible)) {
    // somewhere just outside the view, at the edge of the beam, so that a turn of the head finds it
    const side = Math.random() < 0.5 ? -1 : 1, a = Math.atan2(fwd.x, fwd.z) + side * (0.95 + Math.random() * 0.4)
    const d = tune.figureDistance * (0.8 + Math.random() * 0.3), x = G.pos.x + Math.sin(a) * d, z = G.pos.z + Math.cos(a) * d
    F.position.set(x, ground(x, z), z); F.visible = true; face()
    if (inView(F.children[0], 100, 1.05)) { F.visible = false; return }
    fig.seenThis = false; fig.unseenFor = 0
  }
}
export function figureOff(G: Ctx) { G.flags.figure = 'off'; W.figure.visible = false; fig.seenThis = false; fig.unseenFor = 99 }
