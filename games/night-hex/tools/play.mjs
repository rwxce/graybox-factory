// The browser playtest. Builds and serves dist/ (unless GAME_URL is set), then:
//  1. opens the title, starts a night with the keyboard and checks the controls answer;
//  2. loses on purpose: walks into a guard's torch and waits to be caught;
//  3. lets the scripted player win night 1, fast-forwarded, using only inputs;
//  4. checks a phone in portrait: the touch buttons show and nothing covers the minigame;
//  5. turns the screen shake down from the pause menu: how far the camera turns, and that the choice is remembered.
// Screenshots go to shots/. Fails on any page error.
import { chromium } from 'playwright'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { preview } from 'vite'

mkdirSync('shots', { recursive: true })
let url = process.env.GAME_URL, server
if (!url) {
  if (!process.env.NO_BUILD) execSync('npm run build', { stdio: 'inherit' })
  server = await preview({ preview: { port: 0 }, logLevel: 'error' })
  url = server.resolvedUrls.local[0]
}
const b = await quiet(chromium).launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
let failed = 0
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + extra}`); if (!ok) failed++ }
async function open(viewport, locale = 'ca-ES', touch = false, query = '') {
  const ctx = await b.newContext({ viewport, locale, hasTouch: touch, isMobile: touch })
  const p = await ctx.newPage(), errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await p.goto(url + query)
  await p.waitForFunction(() => window.__game?.state.ready)
  await p.evaluate(() => localStorage.clear())
  return { p, errors, ctx }
}
const state = (p) => p.evaluate(() => window.__game.state)

// 1. title and controls
{
  const { p, errors, ctx } = await open({ width: 1280, height: 720 })
  check('the title is in the visitor’s language', (await p.textContent('#start')) === 'Entra al museu')
  await p.screenshot({ path: 'shots/title.png' })
  await p.click('#start')
  await p.waitForFunction(() => window.__game.state.screen === 'play')
  const s0 = await state(p)
  await p.evaluate(() => window.__game.setInput({ yaw: -Math.PI / 2 }))
  // hold W until she has moved: the first frames can stall while the skinned guards' shaders compile
  await p.keyboard.down('KeyW')
  await p.waitForFunction((x0) => window.__game.state.player.x > x0 + 0.8, s0.player.x, { timeout: 5000 }).catch(() => {})
  await p.keyboard.up('KeyW')
  const s1 = await state(p)
  check('W walks forward', s1.player.x > s0.player.x + 0.8, `${s0.player.x} → ${s1.player.x}`)
  // the first frames can stall while shaders compile: wait for the light, not a fixed time
  await p.keyboard.press('KeyF')
  await p.waitForFunction(() => window.__game.state.player.finger, null, { timeout: 5000 }).catch(() => {})
  const sf = await state(p)
  check('F lights the fingertip', sf.player.finger, `${sf.phase} at ${sf.time}s, dread ${sf.dread}, screen ${sf.screen}`)
  await p.keyboard.press('KeyF')
  await p.screenshot({ path: 'shots/start.png' })
  // walk to a painting and cast: the rune overlay must open
  const pos = await p.evaluate(() => { const w = window.__game.world, pc = w.pieces.find((x) => x.id === 'p16'); w.player.x = pc.wx + pc.nx * 1.5; w.player.z = pc.wz + pc.nz * 1.5; window.__game.setInput({ yaw: Math.atan2(-(pc.wx - w.player.x), -(pc.wz - w.player.z)), pitch: 0 }); return [pc.wx, pc.wz] })
  // a slow frame on a loaded machine can land after the key: wait until she is aiming at it
  await p.waitForFunction(() => window.__game.state.aim === 'p16', null, { timeout: 5000 }).catch(() => {})
  await p.keyboard.press('KeyR')
  await p.waitForFunction(() => window.__game.state.cast, null, { timeout: 3000 }).catch(() => {})
  const sc = await state(p)
  check('R in front of a painting opens the rune', sc.cast?.kind === 'rune' && await p.isVisible('#cast'), JSON.stringify(sc.cast))
  await p.screenshot({ path: 'shots/rune.png' })
  // trace it with the real overlay: move the pointer over the points in order
  const box = await p.locator('#castbody').boundingBox()
  const seq = await p.evaluate(() => window.__game.world.cast.seq)
  await p.mouse.move(box.x + box.width / 2, box.y + box.height - 2)
  for (const q of seq) { await p.mouse.move(box.x + (50 + (q % 3) * 100) / 300 * box.width, box.y + (50 + Math.floor(q / 3) * 100) / 300 * box.height, { steps: 6 }); await p.waitForTimeout(60) }
  await p.waitForTimeout(200)
  const sh = await state(p)
  check('tracing the rune with the pointer hexes the painting', sh.pieces.find((x) => x.id === 'p16').hexed === 'gaze', JSON.stringify(sh.cast))
  // with a piece in her arms the game says where it goes: the loading dock, which way and how far
  await p.evaluate(() => { const w = window.__game.world, pc = w.pieces.find((x) => x.target); pc.stolen = true; w.player.carrying = pc.id; const [x, z] = [4 * 2 + 1, 7 * 2 + 1]; w.player.x = x; w.player.z = z; window.__game.setInput({ yaw: -Math.PI / 2, pitch: 0 }) })
  await p.waitForTimeout(600)
  check('carrying shows the way out in Catalan', await p.isVisible('#goal') && (await p.textContent('#goal')).includes('moll de càrrega') && /just al davant · \d+ m/.test(await p.textContent('#goalway')), await p.textContent('#goal'))
  await p.screenshot({ path: 'shots/carry.png' })
  check('no errors on the way', errors.length === 0, errors.join(' | '))
  await ctx.close()
}

// 2. lose on purpose
{
  const { p, errors, ctx } = await open({ width: 960, height: 540 })
  await p.evaluate(() => { window.__game.autopilot(false); window.__game.start(0, 5) })
  await p.evaluate(() => { const w = window.__game.world, g = w.guards[0]; w.player.x = g.x + Math.sin(g.face) * 3; w.player.z = g.z + Math.cos(g.face) * 3; window.__game.setInput({ finger: true }) })
  await p.waitForFunction(() => window.__game.state.screen === 'card', null, { timeout: 20000 })
  check('walking into a guard with a light on gets you caught', (await state(p)).caught)
  await p.screenshot({ path: 'shots/caught.png' })
  await p.click('#cgo')
  const s = await state(p)
  check('the night starts again with one grace less', s.screen === 'play' && s.graces === 2 && s.night === 0, JSON.stringify({ screen: s.screen, graces: s.graces }))
  check('no errors on the way', errors.length === 0, errors.join(' | '))
  await ctx.close()
}

// 3. the scripted player wins night 1
{
  const { p, errors, ctx } = await open({ width: 640, height: 360 })
  const began = Date.now()
  await p.evaluate(() => { window.__game.autopilot(true); window.__game.turbo(Number(30)); window.__game.start(0, 3) })
  let shot = false
  for (;;) {
    await p.waitForTimeout(500)
    const s = await state(p)
    if (!shot && s.stats.scares > 0) { await p.screenshot({ path: 'shots/scare.png' }); shot = true }
    if (s.screen === 'card' || s.time > 1200 || Date.now() - began > 600000) break
  }
  const s = await state(p)
  await p.screenshot({ path: 'shots/won.png' })
  check('the scripted player wins night 1', s.won, JSON.stringify({ time: s.time, phase: s.phase, stats: s.stats }))
  check('longest stretch with no decision is under 45 s', s.stats.maxIdle < 45, String(s.stats.maxIdle))
  console.log(JSON.stringify({ night: 1, minutes: +(s.time / 60).toFixed(1), scares: s.stats.scares, hexes: s.stats.hexes, seen: s.stats.seen, botches: s.stats.botches, realSeconds: Math.round((Date.now() - began) / 1000) }))
  check('no errors on the way', errors.length === 0, errors.join(' | '))
  await ctx.close()
}

// 4. a phone in portrait
{
  const { p, errors, ctx } = await open({ width: 390, height: 844 }, 'es-ES', true)
  check('Spanish on a Spanish phone', (await p.textContent('#start')) === 'Entra en el museo')
  await p.screenshot({ path: 'shots/phone-title.png' })
  await p.tap('#start')
  await p.waitForFunction(() => window.__game.state.screen === 'play')
  check('touch buttons show', await p.isVisible('#b-hex') && await p.isVisible('#b-use'))
  await p.evaluate(() => { const w = window.__game.world; w.known.push('knock'); w.spell = 1; const pc = w.pieces.find((x) => x.id === 'p16'); w.player.x = pc.wx + pc.nx * 1.5; w.player.z = pc.wz + pc.nz * 1.5; window.__game.setInput({ yaw: Math.atan2(-(pc.wx - w.player.x), -(pc.wz - w.player.z)) }) })
  await p.waitForTimeout(100)
  await p.tap('#b-hex'); await p.waitForTimeout(300)
  const card = await p.locator('#cast .card').boundingBox(), btn = await p.locator('#tbuttons').boundingBox()
  check('the incantation shows its touch pads', await p.isVisible('#castbody .pads button'))
  check('the minigame fits on the screen', card.y >= 0 && card.y + card.height <= 844 && card.x >= 0 && card.x + card.width <= 390, JSON.stringify(card))
  const seq = await p.evaluate(() => window.__game.world.cast.seq)
  for (const k of seq) { await p.tap(`#castbody .pads button[data-k="${k}"]`); await p.waitForTimeout(80) }
  await p.waitForTimeout(150)
  check('tapping the incantation hexes the painting', (await state(p)).pieces.find((x) => x.id === 'p16').hexed === 'knock')
  await p.screenshot({ path: 'shots/phone-play.png' })
  check('no errors on the way', errors.length === 0, errors.join(' | '))
  await ctx.close()
}

// 5. the screen shake: full, less, none. In grey boxes: the camera is the same and the frames are quick
{
  const { p, errors, ctx } = await open({ width: 667, height: 375 }, 'ca-ES', true, '?grey')
  // the night's first flight down is skipped: it is not what is measured
  const begin = async () => {
    await p.evaluate(() => { window.__game.view.intro = 0; window.__game.start(0, 3) })
    await p.waitForFunction(() => window.__game.view.intro > 0, null, { timeout: 30000 })
    await p.evaluate(() => { window.__game.view.intro = 0 })
    await p.waitForFunction(() => window.__game.view.camera.position.y < 1.8, null, { timeout: 30000 })
  }
  // the furthest the camera turns away from where she looks after each event, in degrees: nobody touches the controls meanwhile
  const turns = () => p.evaluate(async () => {
    const g = window.__game, out = {}
    for (const type of ['scare', 'botch', 'spotted']) {
      let most = 0
      g.world.player.cloakT = 99 // no guard interrupts
      g.world.events.push({ type, guard: 0 })
      for (const until = performance.now() + 900; performance.now() < until;) {
        await new Promise(requestAnimationFrame)
        const c = g.view.camera.rotation, w = g.world.player
        most = Math.max(most, Math.hypot(c.y - w.yaw, c.x + w.pitch) * 180 / Math.PI)
      }
      out[type] = +most.toFixed(3)
    }
    return out
  })
  const all = (o, ok) => Object.values(o).every(ok)
  const choose = async (want) => {
    await p.tap('#b-pause')
    for (let i = 0; i < 3 && !(await p.textContent('#shake').catch(() => '')).endsWith(want); i++) await p.tap('#shake')
    const label = await p.textContent('#shake')
    await p.tap('#unpause')
    return label
  }
  p.setDefaultTimeout(5000)
  await begin()
  const full = await turns()
  check('at full, as it comes, the camera shakes on a scare, a botch and being seen', all(full, (d) => d > 0.2), JSON.stringify(full))
  await p.tap('#b-pause')
  check('the pause menu opens with nothing chosen', await p.evaluate(() => !document.activeElement?.closest('button')))
  const menu = () => p.locator('#pause-menu .card, #pause-menu button').evaluateAll((l) => l.map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round) }))
  const boxes = await menu()
  check('the pause menu fits a phone on its side', boxes.length === 5 && boxes.every(([l, t, r, bottom]) => l >= 0 && t >= 0 && r <= 667 && bottom <= 375 && bottom - t >= 44), JSON.stringify(boxes))
  const still = []
  for (let i = 0; i < 3; i++) { await p.tap('#shake').catch(() => {}); still.push(JSON.stringify(await menu())) }
  check('no button moves when the shake changes its word', still.every((x) => x === JSON.stringify(boxes)), still.join(' '))
  await p.screenshot({ path: 'shots/phone-pause.png' })
  await p.tap('#unpause')
  // the choice is asked of the browser's memory first, so that a game without the button fails for the shake and not for the button
  await p.evaluate(() => localStorage.setItem('nighthex.shake', 'none'))
  await p.reload(); await p.waitForFunction(() => window.__game?.state.ready)
  await begin()
  const none = await turns()
  check('at none, remembered from the last visit, the camera does not move at all', all(none, (d) => d === 0), JSON.stringify(none))
  await p.evaluate(() => window.__game.world.events.push({ type: 'spotted', guard: 0 }))
  await p.waitForFunction(() => document.querySelector('#toast.on.bad'), null, { timeout: 3000 }).catch(() => {})
  check('at none being seen still says so', (await p.textContent('#toast')) === 'T’han vist!')
  check('the button goes round to full', (await choose('complet').catch((e) => e.message)) === 'Sacseig: complet')
  check('and to less', (await choose('suau').catch((e) => e.message)) === 'Sacseig: suau')
  const less = await turns()
  check('at less it shakes, and less', all(less, (d) => d > 0 && d < 0.6), JSON.stringify(less))
  console.log(JSON.stringify({ shakeDegrees: { full, less, none } }))
  check('no errors on the way', errors.length === 0, errors.join(' | '))
  await ctx.close()
}

await b.close(); await server?.close()
console.log(failed ? `\n${failed} check(s) failed` : '\nplaytest passed')
process.exit(failed ? 1 : 0)
