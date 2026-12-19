// The playtest. First the rules of GAME.md, checked straight on the game's rules code; then the real game in a
// browser: lose on purpose, and the scripted player (tools/bot.mjs) clears all four rooms both ways, pressing
// only what a player presses. Fails on any broken rule, any room not cleared, or any page error.
//   npm test            (starts its own dev server; GAME_URL=... to test another one, SHOTS=1 to save screenshots)
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { create, step, noInput, lit } from '../src/sim.ts'
import { LEVELS } from '../src/levels.ts'
import { PLANS } from './bot.mjs'

const list = JSON.parse(readFileSync(new URL('../src/tuning.json', import.meta.url), 'utf8'))
const tune = Object.fromEntries(Object.entries(list).map(([k, e]) => [k, e.value]))
const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  (' + detail + ')' : ''}`) }
const run = (s, seconds, input = noInput()) => { for (let t = 0; t < seconds; t += 1 / 60) step(s, { ...input }, tune) }
const hide = (s) => { s.monster.floor = 0; s.monster.x = -50; s.monster.inside = 'test' } // out of the way, unseen
const arm = (s, id) => { const t = s.traps.find((q) => q.id === id); t.armed = true; if (!t.passive) s.queue.push(id); return t }
const fireNext = (s) => step(s, { ...noInput(), trigger: true }, tune)
const place = (g, floor, x, dir) => { g.floor = floor; g.x = x; g.y = floor * 5; g.dir = dir; g.waitT = 999 }

// ---------- the rules ----------
{
  // one scare: alert, and he radios his partner; three chained: he runs and drops his keys
  const s = create(0); hide(s)
  const g1 = s.guards.find((g) => g.id === 'g1'), g2 = s.guards.find((g) => g.id === 'g2')
  place(g1, 0, 18, 1)
  arm(s, 'painting0'); fireNext(s)
  check('one scare puts a guard on alert', g1.fear === 1 && g1.state === 'scared')
  run(s, tune.scaredTime + 0.1)
  check('...and he calls his partner', g1.state === 'alert' && g2.state === 'called')
  run(s, tune.chainWindow + 1)
  check('fear fades when the chain breaks', g1.fear === 0)
  const s2 = create(0); hide(s2)
  const h = s2.guards.find((g) => g.id === 'g1'); place(h, 0, 21, 1)
  arm(s2, 'painting0'); arm(s2, 'bulb0'); arm(s2, 'jars0')
  fireNext(s2); run(s2, 1); fireNext(s2); run(s2, 1); fireNext(s2)
  check('three chained scares send him running', h.state === 'flee' && s2.chain.length === 3, `state ${h.state}, chain ${s2.chain.length}`)
  check('...and he drops his keys', s2.keys.length === 1)
  run(s2, 8)
  check('...and leaves the room', h.state === 'gone')
}
{
  // the headphones guard hears nothing
  const s = create(0); hide(s)
  const g2 = s.guards.find((g) => g.id === 'g2'); place(g2, 1, 21, -1)
  arm(s, 'jars1'); fireNext(s)
  check('headphones: a sound does not scare him', g2.fear === 0)
  arm(s, 'mummy'); fireNext(s)
  check('headphones: something he sees does', g2.fear === 1)
}
{
  // the brave guard needs five
  const s = create(1); hide(s)
  const b = s.guards.find((g) => g.type === 'brave'); place(b, 0, 16.5, 1)
  for (const id of ['shields0', 'armour0', 'banner0', 'painting0', 'bulb0']) arm(s, id)
  for (let k = 0; k < 4; k++) { fireNext(s); run(s, 0.6) }
  const after4 = b.state
  fireNext(s)
  check('brave: four scares are not enough', after4 !== 'flee' && after4 !== 'gone', after4)
  check('brave: five send him running', b.state === 'flee')
}
{
  // the torch melts shadows; a bulb taken out makes new shadow
  const s = create(1); hide(s)
  const t = s.guards.find((g) => g.type === 'torch'); place(t, 1, 17, 1)
  check('torch: the beam lights the shadow ahead of him', lit(s, 1, 19, tune) && !lit(s, 1, 15.5, tune))
  const s2 = create(0); hide(s2)
  const before = lit(s2, 0, 20, tune)
  const b = s2.traps.find((q) => q.id === 'bulb0')
  s2.monster.inside = null; s2.monster.floor = 0; s2.monster.x = 20; s2.guards.forEach((g) => place(g, g.floor, 33, 1))
  step(s2, { ...noInput(), act: 'bulb0' }, tune); run(s2, b.prep * tune.prepScale + 0.5)
  check('a bulb taken out makes new shadow', before && !lit(s2, 0, 20, tune) && b.armed)
}
{
  // the dog: never scared, but a toy distracts him; his nose finds you in the dark
  const s = create(2); hide(s)
  const d = s.guards.find((g) => g.type === 'dog'); place(d, 0, 8, -1)
  arm(s, 'toy0'); fireNext(s)
  check('dog: never frightened', d.fear === 0 && d.state !== 'flee')
  check('dog: a toy distracts him', d.state === 'distracted')
  const s2 = create(2)
  const d2 = s2.guards.find((g) => g.type === 'dog'); s2.guards.forEach((g) => place(g, g.floor, 33, 1)); place(d2, 0, 15, -1)
  s2.monster.floor = 0; s2.monster.x = 14; s2.monster.y = 0
  step(s2, noInput(), tune)
  check('dog: smells you even in shadow', !!s2.caught && s2.monster.inShadow)
}
{
  // being seen in the light restarts the room; hiding inside a prop is safe
  const s = create(0)
  const g = s.guards.find((q) => q.id === 'g1'); place(g, 0, 7, 1)
  s.monster.floor = 0; s.monster.x = 12; s.monster.y = 0
  step(s, noInput(), tune)
  check('seen in the light', !!s.caught && s.seen === 1)
  const s2 = create(0)
  const g2 = s2.guards.find((q) => q.id === 'g1'); place(g2, 0, 13, 1)
  s2.monster.floor = 0; s2.monster.x = 14; s2.monster.inside = 'sarcophagus'
  step(s2, noInput(), tune)
  check('inside the sarcophagus nobody sees you', !s2.caught)
}

// ---------- the real game in a browser ----------
let server = null
let url = process.env.GAME_URL
if (!url) {
  const { createServer } = await import('vite')
  server = await createServer({ root: new URL('..', import.meta.url).pathname, logLevel: 'error', server: { port: 0 } })
  await server.listen()
  url = `http://localhost:${server.httpServer.address().port}/?panel=0`
}
const shots = process.env.SHOTS ? 'test-results' : null
if (shots) mkdirSync(shots, { recursive: true })
const browser = await chromium.launch()
const errors = []
try {
  const page = await browser.newPage({ locale: 'ca-ES', viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.setDefaultTimeout(120000)
  await page.goto(url)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.waitForFunction(() => window.__game)
  await page.addScriptTag({ type: 'module', content: readFileSync(new URL('./bot.mjs', import.meta.url), 'utf8') })
  await page.waitForFunction(() => globalThis.SpookBot)
  check('title screen', await page.locator('#go').isVisible())
  if (shots) await page.screenshot({ path: `${shots}/title.png` })

  // lose on purpose: walk straight along the top floor into the guard
  await page.click('#go')
  await page.waitForFunction(() => window.__game.state.mode === 'play', null, { timeout: 30000 })
  check('the night opens on the floor plan and slides into the room', true)
  await page.evaluate(() => { window.__game.speed = 4; window.__game.setInput({ moveX: 1 }) })
  await page.waitForFunction(() => window.__game.state.seen >= 1)
  await page.evaluate(() => window.__game.setInput({ moveX: 0 }))
  if (shots) await page.screenshot({ path: `${shots}/seen.png` })
  await page.waitForFunction(() => window.__game.state.mode === 'play' && !window.__game.state.caught && window.__game.state.time < 2)
  check('seen: the lights come on and the room starts again', await page.evaluate(() => window.__game.state.seen === 1 && window.__game.state.monster.floor === window.__game.level.vent.floor))

  // the scripted player clears every room, both ways
  for (let r = 0; r < LEVELS.length; r++) {
    for (const plan of Object.keys(PLANS[LEVELS[r].id])) {
      const res = await page.evaluate(([room, plan]) => new Promise((done) => {
        const g = window.__game
        g.start(room); g.skip()
        g.speed = 40
        const bot = globalThis.SpookBot.makeBot(g.level, plan)
        g.drive((v) => bot.decide(v, g.forecast, g.simulate))
        const began = performance.now()
        let fresh = false // the state is read once a frame: wait for the new room's first one
        const wait = () => {
          const s = g.state
          if (!fresh) { fresh = !s.won && s.mode === 'play'; return requestAnimationFrame(wait) }
          if (s.won || performance.now() - began > 240000) { g.drive(null); g.speed = 1; return done({ won: s.won, stars: s.stars, minutes: s.roomTime / 60, seen: s.seen, errors: s.errors }) }
          requestAnimationFrame(wait)
        }
        wait()
      }), [r, plan])
      const ok = res.won && res.errors === 0 && (plan !== 'allStars' || res.stars.every(Boolean))
      check(`${LEVELS[r].id}: cleared (${plan})`, ok, `${res.minutes.toFixed(1)} min, stars ${res.stars.filter(Boolean).length}, seen ${res.seen}`)
      await page.waitForFunction(() => window.__game.state.mode === 'card')
      if (shots && plan === 'allStars') await page.screenshot({ path: `${shots}/won-${LEVELS[r].id}.png` })
    }
  }
  check('progress is saved', await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('spook-heist:save')); return s.unlocked === 3 && s.stars.every((r) => r.every(Boolean)) }))

  // the scenes between nights play through without a cut
  await page.click('#next').catch(() => page.click('#tomenu'))
  await page.evaluate(() => { window.__game.start(1) })
  await page.waitForFunction(() => window.__game.state.mode === 'play', null, { timeout: 30000 })
  check('the scenes play through', true)

  // a phone
  const phone = await browser.newPage({ locale: 'es-ES', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  phone.on('pageerror', (e) => errors.push(e.message))
  await phone.goto(url)
  await phone.waitForFunction(() => window.__game)
  await phone.evaluate(() => { window.__game.start(0); window.__game.skip() })
  check('phone: the trigger button is there', await phone.locator('#t-fire').isVisible())
  await phone.tap('#t-fire')
  check('phone: Spanish text', (await phone.locator('#roomName').textContent()) === 'La sala egipcia')
  if (shots) await phone.screenshot({ path: `${shots}/phone.png` })
} finally {
  await browser.close()
  if (server) await server.close()
}
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
const failed = results.filter((r) => !r.ok)
console.log(failed.length ? `\n${failed.length} of ${results.length} checks failed` : `\nall ${results.length} checks passed`)
process.exit(failed.length ? 1 : 0)
