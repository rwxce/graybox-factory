import './style.css'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { isMuted, pauseAudio, setMuted, sfx, startAudio, updateAudio } from './audio'
import { buildFauna, SPECIES, type Species } from './fauna'
import { buildFlora } from './flora'
import * as hud from './hud'
import { controls, held, lockPointer, on, readInput, setupInput, touch, unlockPointer } from './input'
import { BEACON_COST, buildItems } from './items'
import { clamp } from './noise'
import { buildOcean } from './ocean'
import { copy } from './strings'
import { buildSub } from './sub'
import { buildTerrain, centre, heightAt, metres, zoneAt, LIMITS, ZONE_Z } from './terrain'
import { paint } from './textures'

// ---------- renderer
const canvas = document.getElementById('world') as HTMLCanvasElement
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05
renderer.shadowMap.enabled = true
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 520)
const pmrem = new THREE.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.3

const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.62, 0.7, 0.92)
composer.addPass(bloom)
// The porthole: soft vignette, a little colour fringing at the edges, grain, and red when in danger.
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uDanger: { value: 0 }, uHurt: { value: 0 }, uSpeed: { value: 0 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uDanger; uniform float uHurt; uniform float uSpeed; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r = dot(c, c);
      vec2 wob = vec2(sin(vUv.y * 9.0 + uTime * 0.9), cos(vUv.x * 8.0 + uTime * 0.7)) * 0.0009;
      float fringe = (0.0012 + uSpeed * 0.004 + uHurt * 0.02) * r * 4.0;
      vec3 col = vec3(texture2D(tDiffuse, vUv + wob + c * fringe).r, texture2D(tDiffuse, vUv + wob).g, texture2D(tDiffuse, vUv + wob - c * fringe).b);
      col *= 1.0 - smoothstep(0.12, 0.62, r) * 0.62;
      col = mix(col, vec3(0.9, 0.08, 0.05), smoothstep(0.2, 0.62, r) * (uDanger * (0.17 + 0.07 * sin(uTime * 7.0)) + uHurt * 0.5));
      col += (hash(vUv * 900.0 + uTime) - 0.5) * 0.03;
      gl_FragColor = vec4(col, 1.0);
    }`,
})
composer.addPass(lens)
composer.addPass(new OutputPass())

// ---------- world
const tex = paint()
scene.add(buildTerrain(tex))
const ocean = buildOcean(scene, tex.dot)
const flora = buildFlora(scene, tex)
const fauna = buildFauna(scene, tex)
const items = buildItems(scene, tex, flora)
const sub = buildSub(tex)
scene.add(sub.group)

// ---------- state
type Save = { beacons: number; pearls: number; found: number; taken: number[]; caps: number[]; species: Species[]; time: number; done: boolean }
const fresh = (): Save => ({ beacons: 0, pearls: 0, found: 0, taken: [], caps: [], species: [], time: 0, done: false })
let save = fresh()
try { const raw = localStorage.getItem('fosca:save'); if (raw) save = { ...fresh(), ...JSON.parse(raw) } } catch {}
const store = () => { try { localStorage.setItem('fosca:save', JSON.stringify(save)) } catch {} }
const START = new THREE.Vector3(centre(30), -9, 30)
const run = {
  mode: 'title' as 'title' | 'play' | 'pause' | 'end', hull: 100, power: 100, flares: 3, combo: 0, lastPearl: -9, hold: 0, scan: null as null | { id: Species; pos: THREE.Vector3; progress: number },
  sonar: -9, hurt: 0, shake: 0, stingAt: -9, zone: -1, said: new Set<string>(), finale: 0, finaleAt: 0, healing: false, hunted: 0, ended: false, time: 0, sonarMarks: [] as hud.Marker[],
}
const say = (key: Parameters<typeof hud.radio>[0], once = true) => { if (once && run.said.has(key)) return; run.said.add(key); hud.radio(key) }

function place() {
  const b = save.beacons ? items.beacons[Math.min(save.beacons, 4) - 1] : null
  if (b) sub.reset(b.pos.x, b.pos.y + 5, b.pos.z - 13, 0)
  else sub.reset(START.x, START.y, START.z, 0)
  run.hull = run.power = 100; run.flares = 3; run.hold = 0; run.scan = null
  camera.position.copy(sub.pos).add(new THREE.Vector3(0, 4, -13))
}
items.restore(save.taken, save.caps, save.beacons)
place()

const actions = () => ({ start: begin, resume, restart: begin, canContinue: save.beacons > 0 || save.found > 0, scanned: save.species })
// Starting over rebuilds the world, so reload and skip the title on the way back in.
function begin() {
  if (!save.beacons && !save.found && run.mode === 'title') return resume()
  const keepSpecies = save.species
  save = fresh(); save.species = keepSpecies
  store()
  try { sessionStorage.setItem('fosca:go', '1') } catch {}
  location.reload()
}
function resume() {
  hud.closePanel()
  startAudio(); pauseAudio(false)
  if (run.mode === 'title') {
    hud.showHUD(true)
    if (!save.beacons && !save.found) say('start')
    run.zone = -1
  }
  run.mode = 'play'
  canvas.focus()
  lockPointer()
}
function pause() {
  if (run.mode !== 'play') return
  run.mode = 'pause'
  unlockPointer()
  pauseAudio(true)
  hud.pauseScreen({ ...actions(), start: begin }, touch)
}

// ---------- input wiring
setupInput()
hud.setupHUD()
on('lamp', () => { if (run.mode !== 'play') return; sub.state.lamp = !sub.state.lamp; sfx.lamp(sub.state.lamp) })
on('flare', () => {
  if (run.mode !== 'play') return
  if (save.beacons < 2 || run.flares <= 0) return sfx.deny()
  run.flares--
  items.dropFlare(sub.pos, sub.forward)
  sfx.flare()
})
on('sonar', () => {
  if (run.mode !== 'play' || run.time - run.sonar < 3) return
  run.sonar = run.time
  run.power = Math.max(0, run.power - 2)
  items.pulse(sub.pos, 150, 2.4, [0.4, 1.6, 1.5])
  sfx.ping()
  const marks: hud.Marker[] = []
  items.capsules.forEach((c) => { if (!c.taken && c.p.distanceTo(sub.pos) < 190) marks.push({ pos: c.p, kind: 'capsule', alpha: 1 }) })
  items.pearls.filter((p) => !p.taken && p.p.distanceTo(sub.pos) < 150).forEach((p) => marks.push({ pos: p.p, kind: 'pearl', alpha: 1 }))
  for (const e of fauna.eels) if (e.pos.distanceTo(sub.pos) < 170) marks.push({ pos: e.pos, kind: 'danger', alpha: 1 })
  run.sonarMarks = marks
  if (marks.some((m) => m.kind !== 'pearl')) setTimeout(() => sfx.echo(), 700)
})
on('any', startAudio)
on('unlock', pause) // Escape frees the pointer before the page sees the key
on('pause', () => (run.mode === 'play' ? pause() : run.mode === 'pause' ? resume() : undefined))
document.getElementById('pause')!.addEventListener('click', pause)
document.getElementById('sound')!.addEventListener('click', () => { startAudio(); setMuted(!isMuted()); hud.soundIcon() })
document.getElementById('panel')!.addEventListener('cancel', (e) => e.preventDefault())
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })

// ---------- sizing, with a pixel ratio that backs off if the frame rate suffers
let ratio = Math.min(devicePixelRatio, 1.6), slow = 0
function resize() {
  const w = innerWidth, h = innerHeight
  renderer.setPixelRatio(ratio)
  renderer.setSize(w, h, false)
  composer.setPixelRatio(ratio)
  composer.setSize(w, h)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  hud.resizeOverlay()
}
addEventListener('resize', resize)
resize()

// ---------- the game
const camGoal = new THREE.Vector3(), look = new THREE.Vector3(), lookGoal = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3()
look.copy(sub.pos)

function tow(reason: 'hull' | 'power') {
  hud.veil(1, '#020a12', 0.5)
  sfx.hit(12)
  run.mode = 'pause'
  setTimeout(() => {
    place()
    look.copy(sub.pos)
    hud.card(copy.radioName, copy.towed, reason === 'hull' ? copy.radio.hull : copy.radio.low)
    hud.veil(0, '#020a12', 1.2)
    run.mode = 'play'
  }, 900)
}

function finish() {
  if (run.ended) return
  run.ended = true
  save.done = true; store()
  sfx.surface()
  hud.veil(1, '#eafcff', 2.2)
  say('end')
  setTimeout(() => {
    run.mode = 'end'
    unlockPointer()
    hud.veil(0.25, '#eafcff', 2)
    const t = Math.floor(save.time), score = save.species.length * 2 + save.caps.length + (save.found > 200 ? 4 : save.found > 140 ? 2 : 0) + (t < 900 ? 3 : 0)
    const rank = copy.ranks[score >= 26 ? 3 : score >= 18 ? 2 : score >= 10 ? 1 : 0]
    hud.endScreen({ ...actions(), resume: () => { hud.veil(0); run.finale = 3; resume() } }, [
      [copy.stats.time, `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`], [copy.stats.pearls, `${save.found} / ${items.pearls.length}`],
      [copy.stats.species, `${save.species.length} / ${SPECIES.length}`], [copy.stats.capsules, `${save.caps.length} / ${items.capsules.length}`],
    ], rank)
  }, 3800)
}

function play(dt: number, time: number) {
  readInput()
  save.time += dt
  const p = sub.pos, limit = LIMITS[Math.min(save.beacons, 3)]

  // currents: the hull refuses to go past its limit; vents and the final column lift
  sub.state.push.set(0, 0, 0)
  const over = limit - p.y
  if (over > 0) sub.state.push.y = Math.min(40, over * 5)
  for (const v of flora.vents) {
    const d = Math.hypot(v.x - p.x, v.z - p.z)
    if (d < 9 && p.y > v.y - 4 && p.y < v.y + 34) {
      sub.state.push.y += 7
      run.power = Math.min(100, run.power + 22 * dt)
      say('vent')
      if (Math.random() < dt * 14) items.spark(p, 'gold', 4, 2, 0.4, 0.8, 4)
    }
  }
  if (run.finale === 2) {
    const b = items.beacons[3].pos
    if (Math.hypot(b.x - p.x, b.z - 10 - p.z) < 46 && controls.lift > 0) sub.state.push.y += 12
  }
  const c = { ...controls }
  if (run.power <= 0 || save.beacons < 1) c.boost = false
  const impact = sub.update(dt, time, c)
  if (impact > 7) {
    run.hull -= (impact - 6) * 2.2; run.shake = Math.min(1, impact * 0.06); run.hurt = 0.5
    sfx.hit(impact)
    items.burst(p, 'bubble', 16, 2.5, 7, 0.5, 1.2, 6)
  }
  if (over > 1.5) { run.hull -= dt * (4 + over * 0.8); if (Math.floor(time * 1.6) !== Math.floor((time - dt) * 1.6)) sfx.warn() }

  // battery
  run.power -= dt * (0.36 + (sub.state.lamp ? 0.16 : 0) + (c.boost ? 2.1 * Math.abs(c.thrust) : 0))
  if (run.power < 22) say('low')
  if (run.hull < 35) say('hull')

  // bubbles off the thrusters
  if (Math.abs(c.thrust) > 0.1 && Math.random() < dt * (c.boost ? 60 : 22)) {
    tmp.copy(p).addScaledVector(sub.forward, -2.2).addScaledVector(tmp2.set(sub.forward.z, 0, -sub.forward.x), Math.random() < 0.5 ? 2.5 : -2.5)
    items.spark(tmp, 'bubble', 0.5, 1.6, c.boost ? 0.5 : 0.32, 1.5, 5)
  }

  // pearls
  for (let i = 0; i < items.pearls.length; i++) {
    const pearl = items.pearls[i]
    if (pearl.taken || Math.abs(pearl.p.z - p.z) > 12) continue
    const d2 = pearl.p.distanceToSquared(p)
    if (d2 > 130) continue
    if (d2 > 16) { items.pullPearl(i, p, Math.min(1, dt * 5.5)); continue }
    items.takePearl(i)
    save.taken.push(i); save.pearls++; save.found++
    run.combo = time - run.lastPearl < 1.7 ? run.combo + 1 : 0
    run.lastPearl = time
    run.power = Math.min(100, run.power + 1.4)
    sfx.pearl(run.combo)
    say('pearl')
  }
  items.capsules.forEach((cap, i) => {
    if (cap.taken || cap.p.distanceToSquared(p) > 34) return
    cap.taken = true; cap.g.visible = false
    save.caps.push(i); save.pearls += 6; run.flares = 3; run.hull = Math.min(100, run.hull + 25)
    items.burst(cap.p, 'pink', 40, 1.5, 10, 0.6, 1.4)
    sfx.capsule()
    hud.card(`${save.caps.length} / ${items.capsules.length}`, copy.capsule, `+6 ${copy.pearls} · ${copy.hull} +25`)
    store()
  })

  // beacons: lit ones heal and recharge, the next one wants pearls
  let healing = false
  items.beacons.forEach((b, i) => {
    const d = b.pos.distanceTo(p)
    if (b.lit && d < 24) {
      healing = true
      run.hull = Math.min(100, run.hull + 14 * dt); run.power = Math.min(100, run.power + 26 * dt); run.flares = 3
    }
    if (i !== save.beacons) return
    if (d > 17) { if (run.hold) run.hold = 0; return }
    const cost = BEACON_COST[i]
    if (save.pearls < cost) {
      if (!touch) hud.prompt(copy.need.replace('{n}', String(cost - save.pearls))) // on a phone the goal already counts them
      say('need')
      run.hold = -1
      return
    }
    // under a thumb there is no button for it: being close with enough pearls is enough
    const lighting = touch || held.act
    run.hold = Math.max(0, run.hold) + (lighting ? dt / 1.3 : -run.hold * Math.min(1, dt * 4))
    if (!touch) hud.prompt(copy.hold.replace('{k}', '<kbd>E</kbd>'), clamp(run.hold))
    if (lighting && Math.floor(run.hold * 12) !== Math.floor((run.hold - dt / 1.3) * 12)) sfx.scanTick(run.hold)
    if (run.hold < 1) return
    b.lit = true
    save.pearls -= cost; save.beacons++
    run.hold = 0; run.shake = 0.7
    items.pulse(b.pos, 190, 3.4, [1.8, 1.3, 0.6])
    items.burst(b.pos, 'gold', 90, 3, 26, 0.9, 2.4)
    sfx.beacon()
    say((['lit1', 'lit2', 'lit3', 'lit4'] as const)[i])
    store()
    if (i < 3) hud.titleCard(`${copy.limit} ${metres(LIMITS[i + 1])} m`, copy.goalBeacon.replace('{n}', String(i + 1)) + ' ✓')
    if (i === 0) hud.card(copy.radioName, copy.unlockBoost, touch ? copy.boost : `${copy.keys[3][0]} · ${copy.keys[3][1]}`)
    if (i === 1) hud.card(copy.radioName, copy.unlockFlares, touch ? copy.flare : `${copy.keys[5][0]} · ${copy.keys[5][1]}`)
    if (i === 3) { run.finale = 1; run.finaleAt = time }
  })
  if (run.hold === 0 || items.beacons[Math.min(save.beacons, 3)].pos.distanceTo(p) > 17 || save.beacons > 3) hud.prompt(null)
  hud.goalProgress(touch ? clamp(run.hold) : 0)
  if (healing && !run.healing) hud.card(copy.radioName, copy.saved, `${copy.hull} · ${copy.power} · ${copy.flares}`)
  run.healing = healing

  // the finale: it wakes, circles, and climbs; rings mark the way up
  if (run.finale === 1 && time - run.finaleAt > 4) {
    run.finale = 2
    fauna.wake('rise', items.beacons[3].pos)
    items.showRings()
    sfx.song()
    run.shake = 1
    setTimeout(() => say('rise'), 9000)
    setTimeout(() => sfx.song(true), 11000)
  }
  if (run.finale === 2) {
    items.rings.forEach((r, i) => {
      if (r.taken || Math.abs(r.mesh.position.y - p.y) > 3.5 || Math.hypot(r.mesh.position.x - p.x, r.mesh.position.z - p.z) > 9.5) return
      r.taken = true
      sub.vel.y += 20
      run.power = 100
      items.burst(r.mesh.position, 'cyan', 40, 8, 12, 0.7, 1.4)
      sfx.ring(i)
    })
    if (p.y > -7) finish()
  }
  if (save.beacons === 3 && p.z > 1084 && !run.said.has('zone4')) {
    say('zone4')
    fauna.wake('pass', p)
    sfx.song(true)
    run.shake = 0.5
  }
  if (p.z > 1250 && save.beacons === 3) say('bones')

  // creatures
  const ev = fauna.update(dt, time, { pos: p, vel: sub.vel, lamp: sub.state.lamp && sub.state.lampPower > 0.5, lampPos: sub.lampPos, lampDir: sub.lampDir }, items.flares)
  if (ev.sting && time - run.stingAt > 1.1) {
    run.stingAt = time
    run.hull -= 9; run.hurt = 0.7; run.shake = 0.4
    sub.vel.addScaledVector(ev.sting, 13)
    items.burst(p, 'cyan', 22, 2, 9, 0.5, 0.8)
    sfx.sting()
    say('zone2')
  }
  if (ev.bite) {
    run.hull -= 32; run.hurt = 1; run.shake = 1
    sub.vel.addScaledVector(ev.bite, 26)
    items.burst(p, 'red', 40, 2, 12, 0.7, 1)
    sfx.bite()
  }
  if (ev.hunted > 0 && run.hunted === 0) { sfx.growl(); say('hunt') }
  run.hunted = ev.hunted
  if (ev.startle) items.burst(p, 'bubble', 10, 5, 5, 0.3, 1, 4)
  hud.alert(over > 1.5 ? copy.pressure : ev.hunted > 0 ? copy.hunted : null)

  // scanning: hold the lamp on something new
  let best: (typeof fauna.targets)[number] | null = null, bestD = 1e9
  for (const t of fauna.targets) {
    if (save.species.includes(t.id)) continue
    const giant = t.id === 'leviatan'
    if (giant && !fauna.lev.active) continue
    if (!giant && !sub.state.lamp) continue
    tmp.copy(t.pos).sub(sub.lampPos)
    const d = tmp.length()
    if (d > (giant ? 260 : 62) + t.r || tmp.normalize().dot(sub.lampDir) < (giant ? 0.3 : 0.88 - t.r / Math.max(d, 1) * 0.5)) continue
    if (d < bestD) { best = t; bestD = d }
  }
  if (best) {
    if (run.scan?.id !== best.id) run.scan = { id: best.id, pos: best.pos, progress: 0 }
    run.scan.pos = best.pos
    const before = run.scan.progress
    run.scan.progress += dt / 2.2
    if (Math.floor(before * 9) !== Math.floor(run.scan.progress * 9)) sfx.scanTick(run.scan.progress)
    if (run.scan.progress >= 1) {
      save.species.push(best.id)
      hud.card(`${copy.newSpecies} · ${save.species.length} / ${SPECIES.length}`, copy.species[best.id][0], copy.species[best.id][1])
      sfx.scanned()
      run.scan = null
      store()
    }
  } else if (run.scan) { run.scan.progress -= dt * 0.8; if (run.scan.progress <= 0) run.scan = null }

  // zones
  const zone = zoneAt(p.z)
  if (zone !== run.zone) {
    if (run.zone !== -1 || zone === 0) hud.titleCard(`${metres(heightAt(centre(ZONE_Z[zone] + 60), ZONE_Z[zone] + 60))} m`, copy.zones[zone])
    if (zone === 1) say('zone2')
    if (zone === 2) say('zone3')
    run.zone = zone
  }

  if (run.hull <= 0) tow('hull')
  else if (run.power <= 0 && !healing) tow('power')
  run.hull = Math.min(100, run.hull); run.power = clamp(run.power, 0, 100)

  // HUD
  const next = items.beacons[Math.min(save.beacons, 3)]
  if (save.beacons < 4) hud.setGoal(copy.goalBeacon.replace('{n}', String(save.beacons + 1)), `${Math.min(save.pearls, 999)} / ${BEACON_COST[save.beacons]} ${copy.pearls} · ${Math.round(next.pos.distanceTo(p) * 2.5)} m`)
  else hud.setGoal(run.finale >= 2 && !run.ended ? copy.goalRise : copy.goalDone, `${metres(p.y)} m`)
  hud.setGauges(p.y, limit, run.hull, run.power, save.pearls, time - run.lastPearl < 1.7 ? run.combo + 1 : 0, save.beacons < 2 ? -1 : run.flares, zone, save.beacons)
  if (Math.floor(time / 8) !== Math.floor((time - dt) / 8)) store()
}

function frame(dt: number, time: number) {
  if (run.mode === 'play') { run.time += dt; play(dt, run.time) }
  else if (run.mode !== 'pause') {
    // menus: the sub idles while the world carries on around it
    sub.update(dt, time, { thrust: 0, turn: 0, lift: 0, yaw: 0, pitch: 0, boost: false })
    fauna.update(dt, time, { pos: sub.pos, vel: sub.vel, lamp: false, lampPos: sub.lampPos, lampDir: sub.lampDir }, [])
  }
  if (run.mode === 'pause') return
  const t = run.mode === 'play' ? run.time : time
  items.update(dt, t, renderer.domElement.height)

  // camera: behind and above the sub, tilted with its nose, so it looks where the mouse aims
  const speed = sub.vel.length()
  if (run.mode === 'title' || run.mode === 'end') {
    const a = time * 0.12 + 2.4
    camGoal.set(sub.pos.x + Math.sin(a) * 12, sub.pos.y + 2.2 + Math.sin(time * 0.2) * 1.2, sub.pos.z + Math.cos(a) * 12)
    lookGoal.copy(sub.pos)
  } else {
    const p = sub.state.pitch
    // "up" for the camera, square to the aim: overhead when level, behind the tail when diving straight down
    tmp2.set(-sub.forward.x * Math.sin(p), Math.cos(p), -sub.forward.z * Math.sin(p))
    camGoal.copy(sub.pos).addScaledVector(sub.aim, -12.5 - speed * 0.12).addScaledVector(tmp2, 4.4)
    lookGoal.copy(sub.pos).addScaledVector(sub.aim, 8).addScaledVector(tmp2, 0.8)
    // the arrival: for a few seconds, look at what is coming
    if (run.finale === 2 && fauna.lev.active) {
      const since = run.time - run.finaleAt - 4, near = clamp(1.6 - fauna.lev.pos.distanceTo(sub.pos) / 110)
      const gaze = clamp(since / 2) * clamp((17 - since) / 3) * near
      lookGoal.lerp(fauna.lev.pos, gaze * 0.9)
      camGoal.addScaledVector(tmp.copy(sub.pos).sub(fauna.lev.pos).setY(0).normalize(), gaze * 9).setY(camGoal.y + gaze * 2)
    }
  }
  camera.position.lerp(camGoal, 1 - Math.exp(-4.2 * dt))
  look.lerp(lookGoal, 1 - Math.exp(-6 * dt))
  const floor = heightAt(camera.position.x, camera.position.z) + 1.8
  if (camera.position.y < floor) camera.position.y = floor
  if (camera.position.y > -1.2) camera.position.y = -1.2
  run.shake = Math.max(0, run.shake - dt * 1.4); run.hurt = Math.max(0, run.hurt - dt * 1.6)
  camera.lookAt(look)
  if (run.shake > 0) { camera.position.x += (Math.random() - 0.5) * run.shake * 0.6; camera.position.y += (Math.random() - 0.5) * run.shake * 0.6; camera.rotateZ((Math.random() - 0.5) * run.shake * 0.03) }
  const fov = 62 + clamp(speed - 14, 0, 14) * 0.9
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix() }

  ocean.update(camera, t, renderer.domElement.height, run.hunted * 0.4 - (run.finale >= 2 ? 0.5 : 0))
  ocean.snowMat.uniforms.uLampPos.value.copy(sub.lampPos)
  ocean.snowMat.uniforms.uLampDir.value.copy(sub.lampDir)
  ocean.snowMat.uniforms.uLamp.value = sub.state.lampPower
  flora.update(renderer.domElement.height)
  lens.uniforms.uTime.value = t; lens.uniforms.uDanger.value += (run.hunted - lens.uniforms.uDanger.value) * Math.min(1, dt * 3)
  lens.uniforms.uHurt.value = run.hurt; lens.uniforms.uSpeed.value = clamp((speed - 15) / 12)
  bloom.strength = 0.36 + 0.2 * clamp(-camera.position.y / 200)
  composer.render()

  if (run.mode === 'play') {
    hud.updateRadio(run.time, dt, () => sfx.scanTick(0.2))
    const marks: hud.Marker[] = []
    if (save.beacons < 4) { const b = items.beacons[save.beacons]; marks.push({ pos: b.pos, kind: 'beacon', alpha: 0.95, label: Math.round(b.pos.distanceTo(sub.pos) * 2.5) + ' m' }) }
    else if (run.finale === 2 && !run.ended) { const r = items.rings.find((x) => !x.taken); if (r) marks.push({ pos: r.mesh.position, kind: 'beacon', alpha: 0.95 }) }
    const age = run.time - run.sonar
    if (age < 7) for (const m of run.sonarMarks) { m.alpha = clamp(Math.min(age * 2, 7 - age)) * (m.kind === 'pearl' ? 0.8 : 1); marks.push(m) }
    hud.drawOverlay(camera, marks, run.scan ? { pos: run.scan.pos, progress: clamp(run.scan.progress), label: copy.scanning } : null, run.time)
    updateAudio(clamp(-sub.pos.y / 400), Math.max(0, run.zone), controls.thrust, controls.boost, run.hunted, run.time)
  } else hud.drawOverlay(camera, [], null, time)
}

let last = performance.now(), clock = 0, fps = 60
function loop(now: number) {
  requestAnimationFrame(loop)
  const raw = (now - last) / 1000
  last = now
  const dt = Math.min(raw, 0.05)
  clock += dt
  // back the resolution off on slow machines, once it is clearly not a hiccup
  if (run.mode === 'play') {
    slow = raw > 0.03 ? slow + 1 : Math.max(0, slow - 2)
    if (slow > 50 && ratio > 0.8) { ratio = Math.max(0.8, ratio - 0.2); slow = 0; resize() }
  }
  frame(dt, clock)
  fps += ((raw > 0 ? 1 / raw : 60) - fps) * 0.05
}

let go = false
try { go = sessionStorage.getItem('fosca:go') === '1'; sessionStorage.removeItem('fosca:go') } catch {}
if (go) resume()
else hud.titleScreen(actions(), touch)
renderer.compile(scene, camera)
requestAnimationFrame((now) => { last = now; loop(now); const boot = document.getElementById('boot')!; boot.style.opacity = '0'; setTimeout(() => boot.remove(), 900) })

// For the automated playtest: read state, jump around.
Object.assign(window, { fosca: { sub, run, items, fauna, look, heightAt,
  // park the sub `back` units short of a point, facing it
  face(t: THREE.Vector3, back = 16) { const y = Math.max(t.y + 1, heightAt(t.x, t.z - back) + 7); sub.reset(t.x, y, t.z - back, 0); camera.position.set(t.x, y + 4, t.z - back - 12); look.copy(t) }, flora, camera, get save() { return save }, get fps() { return Math.round(fps) }, warp(z: number, lift = 12) { sub.reset(centre(z), heightAt(centre(z), z) + lift, z); camera.position.copy(sub.pos).add(tmp.set(0, 4, -13)); look.copy(sub.pos) } } })
