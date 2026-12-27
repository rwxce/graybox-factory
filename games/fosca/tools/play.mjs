// Plays FOSCA from the first dive to the surface with a simple pilot, to prove the game can be finished.
// The pilot only presses keys, like a player: it steers at pearls until a beacon can be lit, then at the beacon.
import { chromium } from 'playwright'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
// Without GAME_URL it builds the game and serves it itself.
let url = process.env.GAME_URL
if (!url) {
  const { execSync } = await import('node:child_process'), { preview } = await import('vite'), root = new URL('..', import.meta.url).pathname
  if (!process.env.NO_BUILD) execSync('npm run build', { cwd: root, stdio: 'inherit' })
  const server = await preview({ root, preview: { port: 0 }, logLevel: 'error' }); server.httpServer.unref(); url = server.resolvedUrls.local[0]
}
const b = await quiet(chromium).launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ locale: 'ca-ES', viewport: { width: 1100, height: 650 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
p.setDefaultTimeout(60000)
await p.goto(url)
await p.waitForFunction(() => window.fosca)
await p.evaluate(() => localStorage.clear())
await p.reload()
await p.waitForFunction(() => window.fosca)
await p.click('#start')
const shots = process.env.SHOTS
const result = await p.evaluate((limitSeconds) => new Promise((resolve) => {
  const f = window.fosca, held = new Set(), began = performance.now(), log = []
  const key = (code, down) => { if (down === held.has(code)) return; down ? held.add(code) : held.delete(code); window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code })) }
  const tap = (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code })); window.dispatchEvent(new KeyboardEvent('keyup', { code })) }
  const COST = [16, 26, 36, 46]
  let stuck = 0, lastPos = f.sub.pos.clone(), lastBeacons = 0, flareAt = 0
  function tick() {
    const s = f.save, sub = f.sub, pos = sub.pos, t = (performance.now() - began) / 1000
    if (s.done || f.run.ended) return resolve({ ok: true, seconds: Math.round(t), log, save: s })
    if (t > limitSeconds) return resolve({ ok: false, seconds: Math.round(t), log, save: s, pos: pos.toArray(), hull: f.run.hull })
    if (s.beacons !== lastBeacons) { lastBeacons = s.beacons; log.push(`beacon ${s.beacons} at ${Math.round(t)}s, hull ${Math.round(f.run.hull)}, pearls found ${s.found}`) }
    let goal, act = false
    if (s.beacons >= 4) {
      const ring = f.items.rings.find((r) => !r.taken && r.mesh.position.y > pos.y - 2)
      goal = ring ? ring.mesh.position.clone() : pos.clone().setY(0)
      if (!ring) goal.y = 0
    } else if (s.pearls >= COST[s.beacons]) {
      goal = f.items.beacons[s.beacons].pos.clone(); goal.y += 3; goal.z -= 9
      act = goal.distanceTo(pos) < 12
    } else {
      // nearest pearl that is not behind us by much and not below the pressure limit
      let best = null, bd = 1e9
      for (const q of f.items.pearls) { if (q.taken) continue; const d = q.p.distanceTo(pos) + (q.p.z < pos.z - 20 ? 60 : 0); if (d < bd) { bd = d; best = q.p } }
      goal = best ? best.clone() : f.items.beacons[s.beacons].pos.clone()
    }
    const dx = goal.x - pos.x, dz = goal.z - pos.z, dy = goal.y - pos.y, flat = Math.hypot(dx, dz)
    let turn = Math.atan2(dx, dz) - sub.state.yaw
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    key('KeyA', turn > 0.12 && flat > 2.5); key('KeyD', turn < -0.12 && flat > 2.5)
    key('KeyW', Math.abs(turn) < 0.9 && flat > (act ? 5 : 1.5)); key('KeyS', false)
    key('Space', dy > 1.2); key('KeyC', dy < -1.2)
    key('KeyE', act)
    key('ShiftLeft', s.beacons >= 4)
    // hunted: lamp off and a flare, like the radio says
    if (f.run.hunted > 0 && t - flareAt > 6) { flareAt = t; tap('KeyF') }
    // unstick: if we have barely moved in a while, back off and rise
    if (Math.floor(t * 2) !== Math.floor(t * 2 - 0.04)) { if (lastPos.distanceTo(pos) < 0.4 && !act) stuck++; else stuck = 0; lastPos.copy(pos) }
    if (stuck > 6) { key('KeyW', false); key('KeyS', true); key('Space', true); if (stuck > 12) stuck = 0 }
    requestAnimationFrame(tick)
  }
  tick()
}), Number(process.env.LIMIT || 900))
if (shots) await p.screenshot({ path: 'shots/play-end.png' })
console.log(JSON.stringify({ ...result, save: { ...result.save, taken: result.save.taken.length } }, null, 1))
console.log(errors.length ? 'ERRORS\n' + [...new Set(errors)].join('\n') : 'no errors')
await b.close()
if (!result.ok || errors.length) process.exit(1)
