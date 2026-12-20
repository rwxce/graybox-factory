// A scripted player for the playtest and the clips. It reads only what the story asks for (G.goal) and what a
// player can see, and it presses the same inputs as the keyboard: walk, look, use, tune, talk, turn the volume.
// It plays by the wall sheet: it marks what changed in the cabin, asks callers the time, keeps the torch on whatever
// follows it on the way out, and does not turn round on the way back (unless the plan says to test that).
import * as THREE from 'three'
import { G, state, camera, world, T } from './game'
import { input, setInput } from './input'
import { nodes, route, things } from './world'
import { activeAnomalies, report } from './fear'
import { tune } from './tuning.js'

export type Plan = { choices?: Record<string, number>; caughtOnce?: boolean; offOnce?: boolean; judge?: 'right' | 'wrong'; turnBack?: boolean; ignore?: boolean }
let plan: Plan | null = null
export function setPlan(p: Plan | null) { plan = p }
export const active = () => !!plan

const READ = 13 // fixed: characters a person reads per second, handwriting and subtitles
let lastObj = '', hesitate = 0, lastPlace = '', lookRound = 0
let markT = 0, checkT = 0, cool = 0, sweepT = 0, sweepOff = 0, turned = false, stuckT = 0, lastPos = new THREE.Vector3(), side = 0, sideT = 0, offDone = false
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
function aim(x: number, y: number, z: number, dt: number) {
  const dx = x - camera.position.x, dy = y - camera.position.y, dz = z - camera.position.z
  const yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(dy, Math.hypot(dx, dz))
  const k = Math.min(1, dt * 7)
  input.lookX = wrap(G.yaw - yaw) * k; input.lookY = (G.pitch - pitch) * k
  return Math.abs(wrap(G.yaw - yaw)) + Math.abs(G.pitch - pitch)
}
function walkTo(x: number, z: number, dt: number, stopAt = 0.5) {
  const d = Math.hypot(x - G.pos.x, z - G.pos.z)
  if (d < stopAt) { input.mz = 0; input.mx = 0; return true }
  const outside = !['cabin', 'shed', 'desk'].includes(state.place) && Math.abs(G.pos.x) + Math.abs(G.pos.z) > 8
  const yaw = Math.atan2(-(x - G.pos.x), -(z - G.pos.z)) + (outside ? sweepOff : 0)
  const err = wrap(G.yaw - yaw), k = Math.min(1, dt * 6)
  input.lookX = err * k; input.lookY = (G.pitch + 0.12) * k
  const walkErr = Math.abs(wrap(G.yaw - sweepOff * (outside ? 1 : 0) - (yaw - (outside ? sweepOff : 0))))
  input.mz = walkErr < 0.5 || Math.abs(sweepOff) > 0.1 ? 1 : 0.2
  if (Math.abs(sweepOff) > 0.1) { // looking aside while walking: walk along the path with strafing
    const want = Math.atan2(-(x - G.pos.x), -(z - G.pos.z)), rel = wrap(want - G.yaw)
    input.mz = Math.cos(rel); input.mx = -Math.sin(rel)
  } else input.mx = side
  return false
}
let memo = { target: '', path: [] as string[], i: 0, at: 0 }
function follow(target: string, dt: number, stopAt = 0.6) {
  // keep walking the same route until it is done; plan again when the target changes or we get lost
  if (memo.target !== target || G.t - memo.at > 40) {
    const path = route([G.pos.x, G.pos.z], target)
    let i = 0
    if (path.length > 1) {
      const a = nodes[path[0]], b = nodes[path[1]], dx = b[0] - a[0], dz = b[1] - a[1]
      if (((G.pos.x - a[0]) * dx + (G.pos.z - a[1]) * dz) / (dx * dx + dz * dz) > 0.5) i = 1
    }
    memo = { target, path, i, at: G.t }
    G.flags.apPath = path.join(' ')
  }
  const path = memo.path
  while (memo.i < path.length - 1 && Math.hypot(nodes[path[memo.i]][0] - G.pos.x, nodes[path[memo.i]][1] - G.pos.z) < 0.9) memo.i++
  const i = memo.i
  G.flags.apNext = path[i]
  const next = path[i]
  // doors in the way
  const crossing = (p: string, q: string) => (p === 'door_out' && q === 'door_in') || (p === 'door_in' && q === 'door_out') || (p === 'shed_out' && q === 'shed_in') || (p === 'shed_in' && q === 'shed_out')
  const prev = i > 0 ? path[i - 1] : null
  for (const [p, q] of [[prev, next], [next, path[i + 1]]] as [string | null, string | undefined][]) {
    if (!p || !q || !crossing(p, q)) continue
    const isCabin = p.startsWith('door'), door = isCabin ? world.cabinDoor : world.shedDoor, id = isCabin ? 'door' : 'shedDoor'
    const dp = things[id].pos, mine = q === next ? p : next // the node on our side of the door
    if (door.target < 0.5 && Math.hypot(dp.x - G.pos.x, dp.z - G.pos.z) < 2.6) {
      if (!walkTo(nodes[mine][0], nodes[mine][1], dt, 0.35)) return false
      input.mz = 0; input.mx = 0
      if (aim(dp.x, dp.y, dp.z, dt) < 0.2 && G.target === id && cool <= 0) { input.use = true; cool = 0.6 }
      return false
    }
  }
  const [x, z] = nodes[next]
  return walkTo(x, z, dt, next === target ? stopAt : 0.5) && next === target
}

export function drive(dt: number) {
  if (!plan) return
  cool -= dt; sweepT += dt; sideT -= dt
  input.mx = 0; input.mz = 0; input.lookX = 0; input.lookY = 0; input.run = false
  if (sideT <= 0) side = 0
  const g = G.goal
  // nervous glances in the forest
  const forest = G.mode === 'walk' && !['cabin', 'shed'].includes(state.place) && Math.hypot(G.pos.x, G.pos.z) > 14
  if (forest && sweepT > 6) { const ph = sweepT - 6; sweepOff = ph < 2.2 ? Math.sin(ph / 2.2 * Math.PI) * (Math.floor(G.t / 6) % 2 ? 1.25 : -1.25) : 0; if (ph > 2.2) sweepT = 0 } else if (!forest) sweepOff = 0
  if (G.flags.figure === 'behind') sweepOff = 0
  if (G.flags.figure === 'behind' && plan.turnBack && !turned && forest && state.figureDistance < 9) { sweepOff = Math.PI; if (state.figureBehind || state.deaths) { turned = true; sweepOff = 0 } }
  // on the way out: stop and put the torch on whatever follows, when it has been out of sight a while
  if (G.flags.figure === 'stalk' && forest && !G.choiceOpts && !G.action) {
    checkT += dt
    if (checkT > 5 || (state.figureDistance < 4 && !state.figureVisible)) {
      const h = (world.figure as any).userData.head.getWorldPosition(new THREE.Vector3())
      G.torchOn = true
      aim(h.x, h.y, h.z, dt)
      if (state.figureVisible) { G.flags.apSeen = (G.flags.apSeen ?? 0) + dt; if (G.flags.apSeen > 1.2) { checkT = 0; G.flags.apSeen = 0 } }
      if (checkT > 12) checkT = 0
      return
    }
  }
  // a person reads: pages, messages and the options before answering take reading time
  if (G.pageOpen) { if (cool <= 0 && G.t - G.pageAt > Math.max(2.5, (G.flags.pageChars ?? 0) / READ)) { input.use = true; cool = 0.5 } return }
  if (state.objective !== lastObj) { lastObj = state.objective; hesitate = 1.2 }
  if (hesitate > 0) { hesitate -= dt; return }
  // somewhere new: stop and look round before going on
  if (state.place !== lastPlace) { lastPlace = state.place; if (G.mode === 'walk' && G.flags.figure !== 'behind') lookRound = 3.5 }
  if (lookRound > 0 && G.mode === 'walk' && !G.choiceOpts) { lookRound -= dt; input.lookX = Math.sin(lookRound * 1.8) * dt * 1.2; return }
  // the cabin changed: find it and mark it (a careful player, a few seconds late)
  const ch = plan.ignore ? [] : activeAnomalies().filter((a) => G.t - a.at > 4)
  if (ch.length && (G.mode === 'walk' || G.mode === 'seated') && !G.choiceOpts && !G.action && !G.phoneOpen && g.kind !== 'reach') {
    const o = ch[0].obj.getWorldPosition(new THREE.Vector3())
    markT += dt
    if (aim(o.x, o.y, o.z, dt) < 0.06 && cool <= 0) { input.mark = true; cool = 2.5 }
    else if (G.mode === 'seated' && markT > 3) input.mz = 1 // stand up to see it
    if (markT > 12) { report(G as any); markT = 0 } // could not get it in view: count it as found
    return
  } else markT = 0
  if (g.kind === 'phone') {
    if (cool > 0) return
    if (!G.phoneOpen) { input.phone = true; cool = 2 + 90 / READ } else input.use = true
    cool = Math.max(cool, 0.8); return
  }
  if (g.kind === 'choose' && G.choiceOpts) {
    const shown: string[] = G.flags.chooseTexts ?? G.choiceOpts.map((o) => T(o))
    const reading = 1 + shown.reduce((n, o) => n + o.length, 0) / (READ * 1.4)
    const key: string = G.flags.chooseKey, right = plan.judge !== 'wrong', fake = !!G.flags.callFake
    const want = key.startsWith('callA') ? 0 : key.startsWith('callB') ? (fake === right ? 1 : 0) : plan.choices?.[key] ?? 0
    if (cool <= 0 && G.flags.chooseAt && G.t - G.flags.chooseAt > reading) { input.choice = Math.min(G.choiceOpts.length - 1, want); cool = 0.5 }
    if (g.kind === 'choose' && G.mode !== 'hide') { keepTuned(); return }
  }
  // a whisper you can turn down while hiding
  if (G.mode === 'hide') {
    if (G.choiceOpts && cool <= 0 && G.t - (G.flags.chooseAt ?? 0) > 0.9) { input.choice = 0; cool = 0.5 }
    const v = state.volume
    if (plan.caughtOnce && state.caught === 0) { input.mz = 1; return }
    input.mz = v > 0.24 ? -1 : v < 0.12 ? 1 : 0
    return
  }
  if (G.mode === 'down') {
    // the switch-off rule: one plan tries it
    if (plan.offOnce && !offDone && things.off.on && state.ownVoiceHeard && cool <= 0) { offDone = true; input.use = true; cool = 1; return }
    if (g.kind === 'tune' || (G.radio.station && g.kind !== 'use' && g.kind !== 'lookup' && g.kind !== 'reach')) { keepTuned(); return }
    if (!plan.ignore && activeAnomalies().some((a) => G.t - a.at > 10) && cool <= 0) { input.back = true; cool = 0.8; return }
    if (g.kind === 'use' || g.kind === 'lookup' || g.kind === 'reach' || g.kind === 'stay') { if (cool <= 0) { input.back = true; cool = 0.8 } return }
    return
  }
  if (g.kind === 'tune' || g.kind === 'sit') {
    if (G.mode === 'seated') { if (cool <= 0) { input.use = true; cool = 0.8 } return }
    return goUse('radio', dt)
  }
  if (g.kind === 'use') return goUse(g.id, dt)
  if (g.kind === 'reach') { follow(g.node, dt, g.r ?? 0.5); return }
  if (g.kind === 'lookup' || g.kind === 'idle' || g.kind === 'stay') {
    if (G.mode === 'seated' && G.flags.unseen?.length) { // a player who looks round the room after looking up
      const k = Math.sin(G.t * 0.5) * 0.7; input.lookX = wrap(G.yaw - (Math.PI + 0.35 + k)) * Math.min(1, dt * 3)
    }
    return
  }
}
function keepTuned() {
  const r = G.radio
  if (!r.station) return
  const st = G.flags.lock7 ? r.station : r.station + tune.drift * Math.sin(G.t * 0.21 + r.station) + tune.drift * 0.45 * Math.sin(G.t * 0.53 + 1)
  input.mx = THREE.MathUtils.clamp((st - r.freq) * 4, -1, 1)
}
function goUse(id: string, dt: number) {
  const t = things[id]
  if (G.mode === 'seated') {
    const d = t.pos.distanceTo(camera.position)
    if (id === 'radio' || id === 'desk' || id === 'off') { if (cool <= 0) { input.use = true; cool = 0.8 } return }
    if (d < (t.reach ?? 1.9) - 0.1) {
      if (aim(t.pos.x, t.pos.y, t.pos.z, dt) < 0.15 && G.target === id && cool <= 0) { input.use = true; cool = 0.6 }
      return
    }
    input.mz = 1; return // stand up
  }
  if (G.mode !== 'walk') return
  const stand = nodes[t.stand], dStand = Math.hypot(stand[0] - G.pos.x, stand[1] - G.pos.z), dThing = Math.hypot(t.pos.x - G.pos.x, t.pos.z - G.pos.z)
  const close = dThing < (t.reach ?? 1.9) - 0.35
  if (!close && dStand > 0.7) { follow(t.stand, dt, 0.5); return }
  if (!close) { walkTo(t.pos.x, t.pos.z, dt, 0.8); return }
  const err = aim(t.pos.x, t.pos.y, t.pos.z, dt)
  if (G.target === id && err < 0.3 && !G.action && cool <= 0) { input.use = true; cool = 0.5 }
  else if (G.target !== id && err < 0.1) { input.mz = 0.4 }
}
export function unstick(dt: number) {
  if (!plan || G.mode !== 'walk') return
  if (input.mz > 0.5 && lastPos.distanceTo(G.pos) < 0.004 * dt * 30 && !G.action) stuckT += dt; else stuckT = 0
  lastPos.copy(G.pos)
  if (stuckT > 1.5) { side = Math.random() < 0.5 ? -1 : 1; sideT = 0.9; stuckT = 0 }
}
export { setInput }
