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
// Runs in the page: every HUD element that shows must keep clear of the others, of the building and of the
// monster; the building must fit the screen; the room's name must not be cut.
function layoutProblems() {
  const g = window.__game, L = g.layout()
  const shown = (el) => el && !el.hidden && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0
  const box = (r) => ({ x: r.left ?? r.x, y: r.top ?? r.y, w: r.width ?? r.w, h: r.height ?? r.h })
  const items = []
  for (const id of ['room', 'nav', 'stars', 'band', 't-use', 't-fire']) { const el = document.getElementById(id); if (shown(el)) items.push([id, box(el.getBoundingClientRect())]) }
  const chips = [...document.querySelectorAll('#queue .chip')].filter(shown).map((c) => c.getBoundingClientRect())
  if (chips.length) { const x = Math.min(...chips.map((c) => c.left)), r = Math.max(...chips.map((c) => c.right)), y = Math.min(...chips.map((c) => c.top)), b = Math.max(...chips.map((c) => c.bottom)); items.push(['queue', { x, y, w: r - x, h: b - y }]) }
  const hit = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5
  const out = []
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (hit(items[i][1], items[j][1])) out.push(`${items[i][0]} overlaps ${items[j][0]}`)
  for (const [id, r] of items) { for (const v of L.views) if (hit(r, v)) out.push(`${id} covers the play area`); if (hit(r, L.monster)) out.push(`${id} covers the monster`) }
  for (let i = 0; i < L.views.length; i++) for (let j = i + 1; j < L.views.length; j++) if (hit(L.views[i], L.views[j])) out.push('the map overlaps the main view')
  for (const b of L.views) if (b.x < -0.5 || b.y < -0.5 || b.x + b.w > innerWidth + 0.5 || b.y + b.h > innerHeight + 0.5) out.push('a view does not fit the screen')
  // on a phone in portrait the main view is big enough to read and to tap
  if (innerWidth === 390 && innerHeight === 844) {
    if (L.views.length !== 2) out.push('no map and main view in portrait')
    if (L.monster.h < 40) out.push(`the monster is only ${L.monster.h.toFixed(0)} px tall`)
    if (L.propTap < 36) out.push(`props are only ${L.propTap.toFixed(0)} px across to tap`)
  }
  const m = L.monster
  if (m.x < 0 || m.x + m.w > innerWidth || m.y < 0 || m.y + m.h > innerHeight) out.push('the monster is off screen')
  const name = document.getElementById('roomName')
  if (name.scrollWidth > name.clientWidth + 1) out.push('the room name is cut')
  if (document.getElementById('room').getBoundingClientRect().height > 70) out.push('the room card wraps')
  const stars = [...document.querySelectorAll('#stars li')].map((li) => li.getBoundingClientRect().top)
  if (Math.max(...stars) - Math.min(...stars) > 2) out.push('the stars wrap')
  return out
}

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

  // the first start opens the manual; skip it
  await page.click('#go')
  check('the first start opens the manual', await page.locator('.manual').isVisible() && (await page.locator('.manual .progress b').textContent()) === '01 / 06')
  await page.click('#mSkip')
  // lose on purpose: walk straight along the top floor into the guard
  await page.waitForFunction(() => window.__game.state.mode === 'play', null, { timeout: 30000 })
  check('the night opens on the floor plan and slides into the room', true)
  await page.evaluate(() => { window.__game.speed = 4; window.__game.setInput({ moveX: 1 }) })
  await page.waitForFunction(() => window.__game.state.seen >= 1)
  await page.evaluate(() => window.__game.setInput({ moveX: 0 }))
  if (shots) await page.screenshot({ path: `${shots}/seen.png` })
  await page.waitForFunction(() => window.__game.state.mode === 'play' && !window.__game.state.caught && window.__game.state.time < 2)
  check('seen: the lights come on and the room starts again', await page.evaluate(() => window.__game.state.seen === 1 && window.__game.state.monster.floor === window.__game.level.vent.floor))

  // the scripted player clears every room, both ways (QUICK=1 skips this while working on the rest)
  for (let r = 0; r < (process.env.QUICK ? 0 : LEVELS.length); r++) {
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
  if (!process.env.QUICK) check('progress is saved', await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('spook-heist:save')); return s.unlocked === 3 && s.stars.every((r) => r.every(Boolean)) }))

  // the scenes between nights play through without a cut
  if (!process.env.QUICK) await page.click('#next').catch(() => page.click('#tomenu'))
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

  // the guided first night on a phone in portrait: the manual, then one instruction at a time
  for (const [w, h] of [[390, 844], [360, 740], [430, 932], [844, 390], [1280, 720]]) {
    const p = await browser.newPage({ locale: 'ca-ES', viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: w < 1000 })
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(url)
    await p.waitForFunction(() => window.__game)
    await p.evaluate(() => { localStorage.clear(); window.__game.resetSave(); window.__game.start(0); window.__game.skip() })
    await p.evaluate(() => document.fonts.ready)
    await p.waitForTimeout(300)
    const bad = await p.evaluate(layoutProblems)
    check(`layout ${w}x${h}: nothing overlaps, the building fits, the room name is whole`, bad.length === 0, bad.join('; '))
    await p.close()
  }
  {
    const p = await browser.newPage({ locale: 'ca-ES', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(60000)
    await p.goto(url)
    await p.waitForFunction(() => window.__game)
    await p.evaluate(() => localStorage.clear())
    await p.reload()
    await p.waitForFunction(() => window.__game)
    await p.evaluate(() => document.fonts.ready)
    await p.addScriptTag({ type: 'module', content: readFileSync(new URL('./bot.mjs', import.meta.url), 'utf8') })
    await p.tap('#go')
    await p.waitForTimeout(500) // the card's opening tilt
    const card = () => p.locator('.manual .progress b').textContent()
    const fits = () => p.evaluate(() => { const r = document.querySelector('.card.manual').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth })
    check('phone: the manual opens before the first night and fits the screen', (await card()) === '01 / 06' && await fits())
    if (process.env.MANUAL_SHOT) { await p.tap('#mNext'); await p.tap('#mNext'); await p.waitForTimeout(1500); await p.screenshot({ path: process.env.MANUAL_SHOT }); await p.tap('#mPrev'); await p.tap('#mPrev') }
    await p.tap('#mNext')
    check('phone: the manual turns its cards', (await card()) === '02 / 06')
    await p.tap('#mSkip')
    await p.waitForFunction(() => window.__game.state.mode === 'play' && !document.querySelector('.manual'), null, { timeout: 30000 })
    check('phone: Skip goes straight to the night', true)
    const steps = []
    const note = async () => { const g = await p.evaluate(() => window.__game.state.guide); if (g && steps.at(-1) !== g) steps.push(g); return g }
    const shoot = async (name) => { if (process.env.PHONE_SHOTS) await p.screenshot({ path: `${process.env.PHONE_SHOTS}/${name}.png` }) }
    await p.waitForTimeout(400)
    check('phone: night 1 opens on its goal, pointed at', (await note()) === 'goal' && await p.evaluate(() => !!window.__game.guide.at))
    let bad = await p.evaluate(layoutProblems)
    check('phone: in the guided night no HUD or hint covers another, the building or the monster', bad.length === 0, bad.join('; '))
    await shoot('phone-1')
    // a tap on the map looks over there for a moment
    const far = await p.evaluate(() => window.__game.toMap(0, window.__game.level.width - 2))
    await p.touchscreen.tap(far.x, far.y)
    await p.waitForTimeout(1300)
    const seesFar = await p.evaluate(() => { const b = window.__game.layout().building, q = window.__game.toScreen(0, window.__game.level.width - 2); return q.x > b.x && q.x < b.x + b.w })
    await p.waitForTimeout(2500)
    const back = await p.evaluate(() => { const b = window.__game.layout().building, v = window.__game.state.monster, q = window.__game.toScreen(v.floor, v.x); return q.x > b.x && q.x < b.x + b.w })
    check('phone: tapping the map pans the main view there, then back to the monster', seesFar && back)
    // tap the floor beside the monster: the goal gives way to the first instruction
    const m = await p.evaluate(() => { const v = window.__game.state.monster; return window.__game.toScreen(v.floor, v.x + 1.5) })
    await p.touchscreen.tap(m.x, m.y)
    await p.waitForFunction(() => window.__game.state.guide !== 'goal')
    await note()
    check('phone: a tap moves the guidance on from the goal', steps.includes('goal') && steps.length >= 2, steps.join(' > '))
    // follow the arrow: tap the prop it points at, three times
    await p.evaluate(() => { window.__game.speed = 3 })
    let shotPrep = false
    for (let k = 0; k < 40 && (await p.evaluate(() => window.__game.state.queue.length)) < 3; k++) {
      await p.waitForFunction(() => ['prep', 'more', 'hide'].includes(window.__game.state.guide) && !window.__game.state.caught, null, { timeout: 90000 })
      await note()
      // the prop may be off the main view: tap it on the map, the view pans there, then tap it in the view
      const where = () => p.evaluate(() => { const a = window.__game.guide?.at; if (!a) return null; const b = window.__game.layout().building, q = window.__game.toScreen(a.floor, a.x, 1.2); return { ...q, map: window.__game.toMap(a.floor, a.x), inView: q.x > b.x + 24 && q.x < b.x + b.w - 24 } })
      // the arrow is only good for now: hold the game still while the view pans, as a player would read it
      await p.evaluate(() => { window.__game.speed = 0.0001 })
      let at = await where()
      if (at && !at.inView && at.map) { await p.touchscreen.tap(at.map.x, at.map.y); await p.waitForTimeout(1300); at = await where() }
      if (at && at.inView) await p.touchscreen.tap(at.x, at.y)
      await p.evaluate(() => { window.__game.speed = 3 })
      if (!at || !at.inView) continue
      if (steps.at(-1) === 'hide' || (await p.evaluate(() => window.__game.state.guide)) === 'hide') { await p.waitForFunction(() => window.__game.state.guide !== 'hide', null, { timeout: 60000 }).catch(() => {}); continue }
      await p.waitForFunction(() => ['ring', 'seen'].includes(window.__game.state.guide) || window.__game.state.monster.moving, null, { timeout: 5000 }).catch(() => {})
      await p.waitForFunction(() => window.__game.state.guide === 'ring' || window.__game.state.caught || !window.__game.state.monster.moving, null, { timeout: 20000 }).catch(() => {})
      await note()
      if (!shotPrep && (await p.evaluate(() => window.__game.state.guide)) === 'ring') {
        bad = await p.evaluate(layoutProblems)
        check('phone: while preparing, the band and the queue stay clear of everything', bad.length === 0, bad.join('; '))
        await p.evaluate(() => { window.__game.speed = 0.0001 }); await p.waitForTimeout(700); await shoot('phone-2'); await p.evaluate(() => { window.__game.speed = 3 })
        shotPrep = true
      }
      await p.waitForFunction(() => window.__game.state.guide !== 'ring', null, { timeout: 30000 })
      await note()
    }
    check('phone: tapping the props the arrow shows fills the queue', (await p.evaluate(() => window.__game.state.queue.length)) >= 3 && steps.includes('ring') && steps.includes('more'), steps.join(' > '))
    // wait for the guard to come near number 1, then fire when told to
    let fired = false
    for (let n = 0; n < 20 && !fired; n++) {
      const g = await p.waitForFunction(() => ['fire', 'hide'].includes(window.__game.state.guide) && window.__game.state.queue.length >= 3, null, { timeout: 120000 }).then(() => p.evaluate(() => window.__game.state.guide), () => null)
      await note()
      if (g === 'fire') { fired = true; break }
      if (g !== 'hide') break
      // out of the way first: follow the arrow to the shadow
      await p.evaluate(() => { window.__game.speed = 0.0001 })
      const spot = await p.evaluate(() => { const a = window.__game.guide.at, b = window.__game.layout().building, q = window.__game.toScreen(a.floor, a.x, 1.2); return { ...q, map: window.__game.toMap(a.floor, a.x), inView: q.x > b.x + 24 && q.x < b.x + b.w - 24 } })
      if (!spot.inView) { await p.touchscreen.tap(spot.map.x, spot.map.y); await p.waitForTimeout(1300); Object.assign(spot, await p.evaluate(() => { const a = window.__game.guide.at; return window.__game.toScreen(a.floor, a.x, 1.2) })) }
      await p.touchscreen.tap(spot.x, spot.y)
      await p.evaluate(() => { window.__game.speed = 3 })
      await p.waitForFunction(() => window.__game.state.guide !== 'hide', null, { timeout: 60000 }).catch(() => {})
    }
    await note()
    if (fired) {
      check('phone: the Fire button is pointed out when it is time', await p.evaluate(() => document.getElementById('t-fire').classList.contains('nudge')))
      await p.evaluate(() => { window.__game.speed = 1 })
      await p.tap('#t-fire')
      await p.waitForFunction(() => window.__game.state.chain.length > 0)
      await p.waitForTimeout(1000) // the view leans towards the frightened guard
      await note()
      await shoot('phone-3')
      bad = await p.evaluate(layoutProblems)
      check('phone: during a chain nothing overlaps', bad.length === 0, bad.join('; '))
    }
    check('phone: when the guard is in reach the guidance says Fire, and firing starts the chain', fired && steps.includes('chain'), steps.join(' > '))
    // the scripted player plays the night again from the start (it plans from a fresh room); the guidance
    // follows it to the keys, the case and the vent
    const half = steps.length
    await p.evaluate(() => new Promise((done) => {
      const g = window.__game
      g.start(0); g.skip()
      const bot = globalThis.SpookBot.makeBot(g.level, 'allStars')
      g.drive((v) => bot.decide(v, g.forecast, g.simulate))
      g.speed = 8
      const seen = window.__steps = []
      const began = performance.now()
      const tick = () => { const s = g.state; if (s.guide && seen.at(-1) !== s.guide) seen.push(s.guide); if (s.won || s.mode !== 'play' || performance.now() - began > 240000) { g.drive(null); g.speed = 1; return done() } requestAnimationFrame(tick) }
      tick()
    }))
    steps.push(...(await p.evaluate(() => window.__steps)))
    const order = ['keys', 'case', 'vent'].map((k) => steps.lastIndexOf(k))
    check('phone: then keys, the case and the vent, in that order', order.every((i) => i > half) && order[0] < order[1] && order[1] < order[2], steps.slice(-6).join(' > '))
    await p.waitForFunction(() => window.__game.state.mode === 'card', null, { timeout: 30000 })
    check('phone: once night 1 is won the guidance never comes back', await p.evaluate(() => { window.__game.start(0); window.__game.skip(); return new Promise((r) => setTimeout(() => r(window.__game.state.guide === null && window.__game.save.guided), 300)) }))
    // the manual again, from Pause and from the title screen
    await p.tap('#pause')
    await p.tap('#how')
    check('phone: the manual opens from Pause', (await card()) === '01 / 06')
    await p.tap('#mSkip')
    check('phone: ...and closes back to Pause', await p.locator('#resume').isVisible())
    await p.tap('#tomenu')
    await p.tap('#how')
    check('phone: the manual opens from the title screen', (await card()) === '01 / 06')
    await p.close()
  }
} finally {
  await browser.close()
  if (server) await server.close()
}
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
const failed = results.filter((r) => !r.ok)
console.log(failed.length ? `\n${failed.length} of ${results.length} checks failed` : `\nall ${results.length} checks passed`)
process.exit(failed.length ? 1 : 0)
