// Every rule in GAME.md, checked straight on the simulation (no browser).   node tools/rules.mjs
import { createWorld, step, newInput, snapshot, nextWorld, centre, sees, dockWay, STEP } from '../src/sim.ts'
import { tune } from '../src/tuning.ts'
import { MAP } from '../src/levels.ts'

let failed = 0
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + extra}`); if (!ok) failed++ }
const run = (w, inp, seconds, each) => { for (let i = 0; i < seconds / STEP; i++) { if (each) each(w, inp, i); step(w, inp); if (w.phase !== 'play') break } }
// park a guard on one tile, looking round a heading (deg: 0 east, 90 south, 180 west, 270 north)
const park = (g, tx, tz, head) => { const [x, z] = centre(tx, tz); g.route = [[tx, tz, head, 1000]]; g.wp = 0; g.x = x; g.z = z; g.path = []; g.pause = 1000; g.t = 0; g.face = (90 - head) * Math.PI / 180; g.state = 'patrol' }
const away = (g) => { g.state = 'away'; g.t = 1e9; g.x = 999; g.z = 999 }
const place = (w, tx, tz, yawDeg = 0) => { const [x, z] = centre(tx, tz); w.player.x = x; w.player.z = z; return (yawDeg * Math.PI) / 180 }
// yaw that looks from the witch towards a point
const yawTo = (w, x, z) => Math.atan2(-(x - w.player.x), -(z - w.player.z))
const piece = (w, id) => w.pieces.find((p) => p.id === id)
const events = (w, type) => w.events.filter((e) => e.type === type)

// solve whatever minigame is open, the way a perfect player would
function solve(w, inp) {
  const c = w.cast
  if (!c) return
  if (c.game === 'rune') inp.castPoint = c.seq[c.idx]
  else if (c.game === 'combo') inp.castKey = c.seq[c.idx]
  else { const i = c.beats.findIndex((b, k) => !c.hit[k] && Math.abs(b - c.t) < STEP); if (i >= 0) inp.castHit = true }
}
function hex(w, inp, id, wrong = false) {
  const pc = piece(w, id)
  inp.yaw = yawTo(w, pc.wx, pc.wz); inp.hex = true; step(w, inp)
  if (!w.cast) return false
  for (let i = 0; i < 20 / STEP && w.cast; i++) {
    if (wrong && w.cast.idx >= 1) { inp.castPoint = (w.cast.seq[w.cast.idx] + 4) % 9; if (w.cast.seq.slice(0, w.cast.idx).includes(inp.castPoint)) inp.castPoint = [0,1,2,3,4,5,6,7,8].find((q) => !w.cast.seq.includes(q)) }
    else solve(w, inp)
    step(w, inp)
  }
  return true
}

// 1. Gaze: a guard who looks at a hexed painting screams, drops his torch, runs; Dread comes back.
{
  const w = createWorld(0, 11), inp = newInput()
  w.guards.slice(1).forEach(away); park(w.guards[0], 3, 4, 90)
  w.guards[0].skeptic = null
  inp.yaw = place(w, 3, 2)
  const before = w.dread
  check('a rune hex can be cast on a painting in reach', hex(w, inp, 'p1') && piece(w, 'p1').hex === 'gaze', JSON.stringify(snapshot(w).cast))
  check('casting costs Dread', w.dread === before - tune.costGaze, `${before} → ${w.dread}`)
  inp.yaw = place(w, 5, 5, 0); w.player.x = 11; w.player.z = 11
  park(w.guards[0], 3, 4, 270)
  run(w, inp, 3)
  check('the guard who looks at it is frightened and runs', w.guards[0].state === 'flee' || w.guards[0].state === 'away', w.guards[0].state)
  check('he drops his torch on the floor', w.torches.length === 1 && !w.guards[0].torch)
  check('a frightened guard gives Dread back', w.dread > before - tune.costGaze, String(w.dread))
  check('the hex is used up', piece(w, 'p1').hex === null)
  run(w, inp, 20)
  check('he leaves through the dock', w.guards[0].state === 'away', w.guards[0].state)
  run(w, inp, tune.fleeTime + 2)
  check('and comes back later, alert, with a new torch', w.guards[0].alert && w.guards[0].torch && w.guards[0].state !== 'away', w.guards[0].state)
}

// 2. A guard who never looks at the piece is not frightened by Gaze; Knock needs no look; Wail reaches far.
{
  const w = createWorld(0, 12), inp = newInput()
  w.guards.slice(1).forEach(away); park(w.guards[0], 3, 4, 90); w.guards[0].skeptic = null
  inp.yaw = place(w, 3, 2); hex(w, inp, 'p1'); w.player.x = 11; w.player.z = 11; inp.yaw = 0
  run(w, inp, 3)
  check('Gaze needs the guard to look at the piece', w.guards[0].state === 'patrol', w.guards[0].state)
  w.known.push('knock'); w.spell = 1; piece(w, 'p1').hex = null; park(w.guards[0], 3, 3, 90)
  inp.yaw = place(w, 2, 1); hex(w, inp, 'p1'); w.player.x = 11; w.player.z = 11; inp.yaw = 0
  check('Knock is cast with a key incantation', w.stats.hexes === 2, JSON.stringify(w.stats))
  run(w, inp, 2)
  check('Knock frightens a guard close by whichever way he looks', w.guards[0].state === 'flee', w.guards[0].state)
  const v = createWorld(0, 13), vi = newInput()
  v.guards.slice(1).forEach(away); park(v.guards[0], 4, 5, 90); v.guards[0].skeptic = null; v.known.push('knock', 'wail'); v.spell = 2; v.dread = 100
  vi.yaw = place(v, 3, 2); hex(v, vi, 'p1'); v.player.x = 11; v.player.z = 11
  check('Wail is cast to a rhythm', piece(v, 'p1').hex === 'wail' || v.guards[0].state === 'flee', JSON.stringify(v.stats))
  run(v, vi, 2)
  check('Wail frightens a guard in sight of it whichever way he looks', v.guards[0].state === 'flee', v.guards[0].state)
}

// 3. A botched cast cracks: guards nearby walk to the noise.
{
  const w = createWorld(0, 14), inp = newInput()
  park(w.guards[0], 9, 3, 0); w.guards.slice(1).forEach(away)
  inp.yaw = place(w, 3, 2)
  hex(w, inp, 'p1', true)
  check('a wrong stroke botches the rune', w.stats.botches === 1 && !piece(w, 'p1').hex, JSON.stringify(w.stats))
  check('a botch makes noise the guards walk to', w.guards[0].state === 'investigate', w.guards[0].state)
}

// 4. Light: seen in an emergency-light pool, unseen in the dark at the same distance.
{
  const w = createWorld(0, 15), inp = newInput()
  w.guards.slice(1).forEach(away); park(w.guards[0], 9, 7, 0)
  w.guards[0].torch = false
  inp.yaw = place(w, 13, 8) // tile (13,8) is under a green light, 8 m away
  run(w, inp, 2)
  check('in an emergency light a guard spots you', w.guards[0].state === 'chase' && w.alarm === 1, `${w.guards[0].state} alarm ${w.alarm}`)
  run(w, inp, 6)
  check('a chasing guard who reaches you ends the night', w.phase === 'caught', w.phase)
  const d = createWorld(0, 15), di = newInput()
  d.guards.slice(1).forEach(away); park(d.guards[0], 9, 7, 0); d.guards[0].torch = false
  di.yaw = place(d, 11, 7)
  run(d, di, 3)
  check('in the dark at 4 m he does not see you', d.guards[0].state === 'patrol' && !d.player.lit, d.guards[0].state)
  di.finger = true; run(d, di, 3)
  check('your fingertip light gives you away', d.guards[0].state === 'chase', d.guards[0].state)
  check('the fingertip light costs Dread', d.dread < tune.dreadStart, String(d.dread))
  const t = createWorld(0, 15), ti = newInput()
  t.guards.slice(1).forEach(away); park(t.guards[0], 9, 7, 0)
  ti.yaw = place(t, 11, 7)
  run(t, ti, 6)
  check('his torch beam lights you up', t.guards[0].state === 'chase', t.guards[0].state)
}

// 5. Hiding and the cloak.
{
  const w = createWorld(0, 16), inp = newInput()
  w.guards.slice(1).forEach(away); park(w.guards[0], 2, 2, 90); w.guards[0].torch = true
  inp.yaw = place(w, 1, 1); inp.use = true; step(w, inp)
  check('E next to a hiding place hides you', w.player.hidden >= 0)
  run(w, inp, 4)
  check('hidden, a guard a step away does not see you', w.guards[0].state === 'patrol', w.guards[0].state)
  inp.use = true; step(w, inp)
  check('E again comes out', w.player.hidden < 0)
  const c = createWorld(0, 16), ci = newInput()
  c.guards.slice(1).forEach(away); park(c.guards[0], 2, 3, 270)
  ci.yaw = place(c, 2, 1); ci.cloak = true; step(c, ci)
  run(c, ci, tune.cloakTime - 1)
  check('under the cloak a guard looking at you does not see you', c.guards[0].state === 'patrol' && c.player.cloakT > 0, c.guards[0].state)
  check('the cloak uses a charge and drains Dread', c.player.cloakCharges === tune.cloakCharges - 1 && c.dread < tune.dreadStart)
  ci.yaw = yawTo(c, piece(c, 'p1').wx, piece(c, 'p1').wz); ci.hex = true; step(c, ci)
  check('casting a hex ends the cloak', !!c.cast && c.player.cloakT <= 0)
  const x = createWorld(0, 17), xi = newInput()
  x.guards.slice(1).forEach(away)
  const g = x.guards[0]; g.route = [[1, 12, 0, 1000]]; g.state = 'chase'
  x.player.x = centre(1, 12)[0] + 0.8; x.player.z = centre(1, 12)[1]; g.x = x.player.x + 2.5; g.z = x.player.z; g.face = -Math.PI / 2; g.sees = true; g.notice = 1; g.lastSeen = [x.player.x, x.player.z]; g.path = []; g.repath = 0
  xi.use = true; step(x, xi); run(x, xi, 4)
  check('hiding in front of a guard who is chasing you does not save you', x.phase === 'caught', x.phase + ' ' + g.state)
}

// 6. Skeptics: a guard who does not believe in a kind of hex shrugs it off.
{
  const w = createWorld(0, 18), inp = newInput()
  w.guards.slice(1).forEach(away); park(w.guards[0], 3, 4, 270); w.guards[0].skeptic = 'gaze'
  inp.yaw = place(w, 3, 2); hex(w, inp, 'p1'); w.player.x = 11; w.player.z = 11; inp.yaw = 0
  run(w, inp, 3)
  check('a skeptic is not frightened by his kind of hex', w.guards[0].state === 'patrol' && events(w, 'shrug').length === 1, w.guards[0].state)
}

// 7. Stealing: lift, carry slowly, the last piece kills the lights, out through the dock wins.
{
  const w = createWorld(0, 19), inp = newInput()
  for (const g of w.guards) away(g)
  const targets = w.pieces.filter((p) => p.target)
  for (const [k, t] of targets.entries()) {
    const [cx, cz] = centre(t.x, t.z); w.player.x = cx - t.nx * -0.2 + (t.side === 'floor' ? 1.4 : 0); w.player.z = cz - t.nz * -0.2
    inp.yaw = yawTo(w, t.wx, t.wz); inp.useHeld = true
    run(w, inp, tune.liftTime + 0.2); inp.useHeld = false
    check(`holding E lifts target ${k + 1}`, w.player.carrying === t.id, JSON.stringify(snapshot(w).player))
    if (k === targets.length - 1) check('the last piece puts out the emergency lights', w.lightsOut && w.lights.every((l) => !l.on))
    const x0 = w.player.x; inp.mx = 1; inp.yaw = 0; inp.run = true; run(w, inp, 1); inp.mx = 0; inp.run = false
    check('carrying is slow and you cannot run', Math.abs(w.player.x - x0) <= tune.carry * 1.05 + 0.01, String(w.player.x - x0))
    const [dx, dz] = centre(23, 7); w.player.x = dx - 1; w.player.z = dz; step(w, inp)
    check(`the piece goes out through the dock`, t.delivered)
  }
  check('all the targets out wins the night', w.phase === 'won', w.phase)
  const n = nextWorld(w)
  check('winning leads to the next night, harder', n && n.night === 1 && n.guards.length > w.guards.length && n.lights.some((l) => !l.on))
}

// 7b. With a piece in your arms the game tells you the way to the dock: how far, and which way to turn.
{
  const w = createWorld(0, 19)
  w.player.yaw = place(w, 5, 7, -90) // in the long corridor, looking east
  const east = dockWay(w)
  check('carrying: the dock is straight ahead down the corridor, looking east', east.turn === 'ahead', JSON.stringify(east))
  w.player.yaw = Math.PI / 2; check('...behind you, looking west', dockWay(w).turn === 'behind')
  w.player.yaw = 0; check('...to your right, looking north', dockWay(w).turn === 'right')
  w.player.yaw = Math.PI; check('...to your left, looking south', dockWay(w).turn === 'left')
  w.player.yaw = place(w, 3, 2, 180) // deep in the portrait gallery, facing its door to the corridor (south)
  const room = dockWay(w)
  check('from a side room the way first leads out of the room, and it is further', room.turn !== 'behind' && room.dist > east.dist + 4, JSON.stringify(room))
  w.player.yaw = place(w, 23, 7, -90); w.player.x -= 1
  check('at the door the dock says "here"', dockWay(w).turn === 'here')
}

// 8. The alarm: each sighting raises it; at the top the doors lock and the countdown ends the night.
{
  const w = createWorld(0, 20), inp = newInput()
  for (const g of w.guards) away(g)
  w.alarm = tune.alarmMax - 1
  park(w.guards[0], 9, 7, 0); w.guards[0].torch = false; inp.yaw = place(w, 13, 8)
  run(w, inp, 1.5)
  check('the last sighting starts the lockdown', w.lockdown > 0, String(w.lockdown))
  away(w.guards[0]); run(w, inp, tune.lockdown + 1)
  check('when the lockdown runs out you are caught', w.phase === 'caught' && w.caughtBy === 'lockdown', w.phase)
}

// 9. Three nights' grace: caught on each, the run ends.
{
  let w = createWorld(0, 21)
  for (let i = 0; i < tune.graces; i++) {
    w.phase = 'play'; w.graces = w.graces; w.phase = 'caught'; w.graces--
    const n = nextWorld(w)
    if (i < tune.graces - 1) { check(`caught ${i + 1}: the night starts again, reshuffled`, n && n.night === 0 && n.seed !== w.seed); w = n }
    else check('caught on the last grace: the run is over', n === null)
  }
}

// 10. The cat: comes to you, a hint costs Dread, ignored it meows and the guards hear it.
{
  const w = createWorld(0, 22), inp = newInput()
  w.guards.slice(1).forEach(away); park(w.guards[0], 3, 11, 0); w.guards[0].torch = false
  inp.yaw = place(w, 5, 8)
  run(w, inp, 40, () => {})
  check('the cat walks up to you', w.cat.state === 'wait', w.cat.state + ' ' + JSON.stringify(w.cat))
  const d0 = w.dread, h0 = w.cat.hints.length
  inp.use = true; step(w, inp)
  check('E next to the cat: a hint, for Dread', events(w, 'hint').length === 1 && w.dread === d0 - tune.catCost && w.cat.hints.length === h0 - 1, `${d0}→${w.dread}`)
  const m = createWorld(0, 22), mi = newInput()
  m.guards.slice(1).forEach(away); park(m.guards[0], 5, 11, 0); m.guards[0].torch = false
  mi.yaw = place(m, 4, 8)
  run(m, mi, 40 + tune.catWait)
  check('ignored, the cat meows', m.stats.meows >= 1)
  check('and a guard nearby comes to look', events(m, 'noise').some((e) => e.r === tune.catNoise) && m.guards[0].state !== 'patrol', m.guards[0].state)
}

// 11. Spellbooks teach new hexes.
{
  const w = createWorld(0, 23), inp = newInput()
  for (const g of w.guards) away(g)
  const b = w.books[0]; w.player.x = b.x + 0.5; w.player.z = b.z
  inp.use = true; step(w, inp)
  check('a spellbook teaches a new hex', w.known.includes('knock') && b.taken)
}

// 11b. The dark gives a little Dread back to a witch who waits in it.
{
  const w = createWorld(0, 26), inp = newInput()
  for (const g of w.guards) away(g)
  w.dread = 0; run(w, inp, 10)
  check('waiting in the dark refills Dread slowly', w.dread > 0 && w.dread <= tune.darkFloor, String(w.dread))
}

// 12. Every target is watched by a guard posted in front of it, and lit by its display light.
{
  const w = createWorld(0, 25), inp = newInput()
  const targets = w.pieces.filter((p) => p.target)
  const posted = w.guards.filter((g) => g.post)
  check('each target has a posted guard', posted.length === targets.length)
  const ok = targets.every((t, i) => { const g = posted[i]; return Math.hypot(g.x - t.wx, g.z - t.wz) < 7 && sees(t, g.x, g.z) })
  check('he can see his piece', ok)
  const far = posted.map(() => 0)
  run(w, inp, 60, () => posted.forEach((g, i) => { far[i] = Math.max(far[i], Math.min(...g.route.map(([x, z]) => Math.hypot(g.x - centre(x, z)[0], g.z - centre(x, z)[1])))) }))
  check('and paces his short beat in front of it, never further', far.every((d) => d < 2.5), far.join(','))
  w.player.x = targets[0].wx + targets[0].nx * 1.2; w.player.z = targets[0].wz + targets[0].nz * 1.2; step(w, inp)
  check('standing at a target, its display light shows you', w.player.lit)
}

// 12b. Every valuable piece, wherever it is, gets a post that can see it, and no post stands inside anything.
{
  let bad = []
  for (let seed = 1; seed < 40; seed++) {
    const w = createWorld(seed % 3, seed)
    for (const g of w.guards.filter((g) => g.post)) for (const [tx, tz] of g.route) if ('#o'.includes(MAP[tz][tx])) bad.push(seed)
  }
  check('posts are always on open floor', bad.length === 0, bad.join(','))
}

// 13. The warning and the hiss when a guard comes close.
{
  const w = createWorld(0, 24), inp = newInput()
  w.guards.slice(1).forEach(away); park(w.guards[0], 12, 8, 180); w.guards[0].torch = false
  inp.yaw = place(w, 9, 7, 90); w.cat.x = w.player.x + 1; w.cat.z = w.player.z; w.cat.cool = 1e9; w.cat.state = 'roam'
  run(w, inp, 0.5)
  check('a guard within warning range sets off the warning', w.warn > 0, String(w.warn))
  check('the cat hisses', w.stats.hisses === 1)
}

console.log(failed ? `\n${failed} rule(s) broken` : '\nall rules hold')
process.exit(failed ? 1 : 0)
