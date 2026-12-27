// The browser playtest. Builds and serves dist/ (unless GAME_URL is set; NO_BUILD keeps the last build), then:
//  1. the title by its accessible names, settings and back, the class choice, moving and hitting with real keys and mouse, pause;
//  2. falls on purpose on the road and wakes in the same place, with no place jumped afterwards;
//     then in the first lair, wakes at its door, and only the soul opens the next map;
//     walks into the three places of one road, each with a rule of its own, and meets its great monster there;
//  3. lets the scripted player win a week, fast-forwarded, through inputs only, up to the end screen;
//  4. a phone on its side: touch buttons, sticks, and everything inside the screen.
// With a word, only the parts whose name has it: node tools/play.mjs road
// Screenshots go to shots/. Fails on any page error, and if a sound or a picture is missing for something that happened.
import { chromium } from '@playwright/test'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { preview } from 'vite'

const root = resolve(import.meta.dirname, '..'), shots = join(root, 'shots')
mkdirSync(shots, { recursive: true })
let url = process.env.GAME_URL, server
if (!url) {
  if (!process.env.NO_BUILD) execSync('npm run build', { cwd: root, stdio: 'inherit' })
  server = await preview({ root, preview: { port: 0 }, logLevel: 'error' })
  url = server.resolvedUrls.local[0]
}
const b = await quiet(chromium).launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
let failed = 0
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + extra}`); if (!ok) failed++ }
const state = (p) => p.evaluate(() => window.__game.state)
const until = (p, f, arg, timeout = 15000) => p.waitForFunction(f, arg, { timeout }).then(() => true, () => false)
const button = (p, name) => p.getByRole('button', { name })
const shot = (p, name) => p.screenshot({ path: join(shots, name + '.png') })
// Three parts at a time: more make each other's waits too short. Each has its own browser context and nothing is shared.
const queue = []; let running = 0
const next = () => { while (running < 3 && queue.length) { running++; queue.shift()().finally(() => { running--; next() }) } }
const part = (name, options, run) => { if (name.includes(process.argv[2] ?? '')) all.push(new Promise((ok) => { queue.push(() => one(name, options, run).then(ok)); next() })) }, all = []
async function one(name, options, run) {
  const ctx = await b.newContext({ locale: 'en-GB', ...options }), p = await ctx.newPage(), errors = []
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  p.setDefaultTimeout(10000)
  try { await p.goto(url); await p.waitForFunction(() => window.__game?.state.ready, null, { timeout: 30000 }); await run(p, ctx) } catch (e) { check(`${name} runs to its end`, false, e.message.split('\n').slice(0, 4).join(' ')); await shot(p, 'failed-' + name.replace(/\W+/g, '-')).catch(() => {}) }
  check(`no page errors: ${name}`, !errors.length, [...new Set(errors)].join(' | ')); await ctx.close()
}
// Reads what is open the way a person does: a key hurries the words, then the first answer that can be chosen.
async function talkThrough(p, done, tries = 60) {
  for (let i = 0; i < tries; i++) {
    if (await p.evaluate(done)) return true
    if (await p.evaluate(() => !document.activeElement?.matches('button'))) await p.keyboard.press('ArrowDown') // nothing is lit until somebody points at it
    await p.keyboard.press('Enter'); await p.waitForTimeout(450)
  }
  return false
}

part('a choice is a whole click', { viewport: { width: 1280, height: 720 } }, async (p) => {
  const offer = async () => { await p.evaluate(() => { const g = window.__game; g.world.choice = null; g.world.queue = []; g.go('wilds', 1) }); await p.waitForTimeout(400) }
  const cards = () => p.evaluate(() => { window.__game.world.choice = { kind: 'card', title: 'x', options: ['might', 'keen', 'swift'].map((i) => ({ id: i, label: 'card.' + i, icon: i })) } })
  const picked = () => p.evaluate(() => !!document.querySelector('.picked') || !window.__game.world.choice), lit = () => p.evaluate(() => !!document.activeElement?.matches('button'))
  await p.evaluate(() => window.__game.start('warrior', 7)); await offer(); await p.mouse.move(640, 380); await p.mouse.down(); await cards(); await p.waitForTimeout(700)
  check('no card is lit when they appear', !(await lit())); await p.mouse.up(); await p.waitForTimeout(400); check('letting go of the attack chooses nothing', !(await picked()))
  await p.keyboard.press('Enter'); await p.keyboard.press('Space'); await p.waitForTimeout(400); check('nor do Enter and Space with no card lit', !(await picked()))
  await p.mouse.move(640, 60); await p.mouse.down(); await p.mouse.move(640, 380); await p.mouse.up(); await p.waitForTimeout(400); check('nor a click that began elsewhere', !(await picked()))
  check('the mouse lights the card under it', await lit()); await p.mouse.move(640, 60); check('and it goes out when the mouse leaves', !(await lit()))
  await p.mouse.move(640, 380); await p.mouse.down(); await p.mouse.up(); check('pressing and letting go on a card chooses it', await until(p, () => !!document.querySelector('.picked') || !window.__game.world.choice, null, 2000))
  await until(p, () => !!document.querySelector('.over')); await p.keyboard.down('KeyD'); await p.evaluate(() => window.__game.go('wilds', 1)); const x = await p.evaluate(() => window.__game.world.hero.x); check('a key held while a choice closes goes on walking', await until(p, (x) => window.__game.world.hero.x > x + 12, x, 5000)); await p.keyboard.up('KeyD')
})

part('leaving and coming back', { viewport: { width: 1280, height: 720 } }, async (p) => {
  const spot = () => p.evaluate(() => { const w = window.__game.world; return JSON.stringify([w.day, w.step, w.choice, w.queue, Math.round(w.hero.x), Math.round(w.hero.y), w.hero.gold, w.foes.length, w.level.w, w.level.solid.join('').length, w.level.solid.reduce((a, n, i) => (a + n * i) % 99991, 0), w.level.ground.reduce((a, n, i) => (a + n * i) % 99991, 0)]) })
  const kept = () => p.evaluate(() => JSON.parse(localStorage.getItem('seven-days-owed.save.2') ?? '{}').hero?.gold)
  await p.evaluate(() => { const g = window.__game; g.start('mage', 7); g.go('wilds', 3); const w = g.world, h = w.hero; h.gold = 321; w.foes.forEach((f) => { f.root = 99 }) })
  check('the game saves by itself while you play', await until(p, () => JSON.parse(localStorage.getItem('seven-days-owed.save.2') ?? '{}').hero?.gold === 321, null, 9000))
  await p.evaluate(() => { const h = window.__game.world.hero; h.x += 40; h.gold = 654 }); await p.keyboard.press('Escape'); check('and when you pause', (await kept()) === 654)
  const was = await spot(); await p.reload(); await p.waitForFunction(() => window.__game?.state.ready); await button(p, 'Continue').click(); await until(p, () => window.__game.state.screen === 'play')
  check('Continue puts you back on the same spot, with the same monsters and ground', (await spot()) === was, was + ' ' + (await spot()))
  await p.evaluate(() => window.__game.start('mage', 8)); await until(p, () => window.__game.state.choice === 'talk'); check('Death is heard out', await talkThrough(p, () => window.__game.state.choice === 'place'))
  await p.reload(); await p.waitForFunction(() => window.__game?.state.ready); await button(p, 'Continue').click(); await p.waitForTimeout(500); check('and says nothing twice', (await state(p)).choice === 'place', String((await state(p)).choice))
  await p.evaluate(() => { window.__game.world.hero.gold = 987 }); await p.reload(); check('closing the page in the middle saves too', (await kept()) === 987)
})

part('Escape goes back and the menu has a button', { viewport: { width: 1280, height: 720 } }, async (p) => {
  await p.evaluate(() => localStorage.setItem('seven-days-owed.settings', JSON.stringify({ sensitivity: 2 }))); await p.reload(); await p.waitForFunction(() => window.__game?.state.ready)
  // The small headless browser refuses the mouse: this stands in for it. While it is held every event is the canvas's, and Escape arrives as the loss of it, without a key.
  await p.evaluate(() => { let held = null; const say = () => document.dispatchEvent(new Event('pointerlockchange')); Object.defineProperty(document, 'pointerLockElement', { get: () => held }); document.exitPointerLock = () => { if (held) { held = null; say() } }; HTMLCanvasElement.prototype.requestPointerLock = async function () { held = this; say() }; window.__escape = () => document.exitPointerLock() })
  const title = () => p.evaluate(() => window.__game.world.choice?.title ?? null), is = (t) => until(p, (t) => (window.__game.world.choice?.title ?? null) === t && !document.querySelector('.over.leave'), t, 3000), screen = async () => (await state(p)).screen
  const smith = async () => { await p.evaluate(() => { const g = window.__game; g.go('smith', 1); const w = g.world, s = w.level.things.find((t) => t.kind === 'smith'); w.foes = []; w.level.waves = []; w.hero.x = s.x; w.hero.y = s.y + 14; s.open = true }); await p.waitForTimeout(200); await p.keyboard.press('KeyE'); return is('smith.title') }
  const menu = p.locator('.menu-key')
  await p.evaluate(() => { window.__game.start('warrior', 7); document.exitPointerLock() }); if ((await screen()) === 'pause') await p.keyboard.press('Escape')
  check('the smith opens', await smith()); await p.waitForTimeout(500); await shot(p, 'smith'); await p.keyboard.press('Digit1'); check('and shows the forge', await is('smith.forge')); await p.waitForTimeout(300)
  await p.keyboard.press('Escape'); check('Escape goes a step back', await is('smith.title') && (await screen()) === 'play'); await p.waitForTimeout(300)
  await p.keyboard.press('Escape'); check('and then out of the smith, without a pause', await is(null) && (await screen()) === 'play'); await p.waitForTimeout(400); await shot(p, 'menu-key')
  await p.keyboard.press('Escape'); check('with nothing open it pauses', (await screen()) === 'pause'); await p.keyboard.press('Escape')
  await p.evaluate(() => document.exitPointerLock()); if ((await screen()) === 'pause') await p.keyboard.press('Escape'); await p.evaluate(() => document.exitPointerLock())
  for (const both of [false, true]) { // some browsers send the key as well
    const how = both ? ' (and the key comes too)' : ''; await smith(); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('canvas#game').requestPointerLock()); await p.waitForTimeout(500)
    await p.keyboard.press('Digit1'); await is('smith.forge'); await p.evaluate(() => window.__escape()); if (both) await p.keyboard.press('Escape'); await p.waitForTimeout(500)
    check('Escape with the mouse held goes one step back, and only one' + how, (await title()) === 'smith.title' && (await screen()) === 'play', `${await title()} ${await screen()}`); await p.keyboard.press('Escape'); await is(null)
  }
  await p.evaluate(() => { window.__game.world.choice = { kind: 'card', title: 'levelup', args: { n: 2 }, options: ['might', 'keen', 'swift'].map((i) => ({ id: i, label: 'card.' + i, icon: i })) } }); await p.waitForTimeout(600); await shot(p, 'cards')
  await p.keyboard.press('Escape'); check('the cards are not left with Escape: it pauses', (await screen()) === 'pause' && (await title()) === 'levelup'); await p.keyboard.press('Escape'); await p.waitForTimeout(600); check('and they are still there after it', (await title()) === 'levelup' && (await screen()) === 'play')
  await menu.click(); check('the menu button works over a choice', (await screen()) === 'pause' && (await title()) === 'levelup'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); await p.keyboard.press('Digit1'); await is(null)
  await p.evaluate(() => document.exitPointerLock()); if ((await screen()) === 'pause') await p.keyboard.press('Escape'); await p.evaluate(() => document.exitPointerLock()); if ((await screen()) === 'pause') await p.keyboard.press('Escape')
  await menu.click(); check('and in the middle of play', (await screen()) === 'pause' && !(await p.evaluate(() => window.__game.world.hero.attack))); await p.keyboard.press('Escape')
})

// With the mouse held, the aiming mark presses the menu button, on a page where nothing was pressed before. The view follows the mark, so the hand goes on until it is there.
// With a sensitivity of 2 the real mouse stays halfway, so only the mark is on the button.
part('the mark on the menu button', { viewport: { width: 1280, height: 720 } }, async (p) => {
  await p.evaluate(() => localStorage.setItem('seven-days-owed.settings', JSON.stringify({ sensitivity: 2 }))); await p.reload(); await p.waitForFunction(() => window.__game?.state.ready)
  await p.evaluate(() => { let held = null; const say = () => document.dispatchEvent(new Event('pointerlockchange')); Object.defineProperty(document, 'pointerLockElement', { get: () => held }); document.exitPointerLock = () => { if (held) { held = null; say() } }; HTMLCanvasElement.prototype.requestPointerLock = async function () { held = this; say() }; window.__escape = () => document.exitPointerLock() })
  await p.evaluate(() => { const g = window.__game; g.start('warrior', 7); g.world.choice = null; g.world.queue = []; g.go('wilds', 1); g.world.foes = []; g.world.level.waves = [] }); await p.waitForTimeout(2500)
  const r = await p.locator('.menu-key').boundingBox(), lit = () => p.evaluate(() => document.querySelector('.menu-key').classList.contains('lit')), to = [r.x + r.width / 2, r.y + r.height / 2]; let x = 640, y = 360
  await p.mouse.move(x, y); await p.evaluate(() => { if (!document.pointerLockElement) document.querySelector('canvas#game').requestPointerLock() })
  for (let i = 0; i < 150 && !(await lit()); i++) { const at = await p.evaluate(() => window.__game.markAt()), step = (n) => { const d = (to[n] - at[n]) / 2; return Math.sign(d) * Math.min(12, Math.abs(d)) }; x += step(0); y += step(1); await p.mouse.move(x, y); await p.waitForTimeout(20) }
  check('the aiming mark lights the button', await lit()); await p.mouse.down(); await p.mouse.up(); check('and a click there opens the menu', (await state(p)).screen === 'pause')
})

// Every menu fits with air round it, on the windows people have: the pause and the map were taller than a 1920 x 958 one.
part('the menus fit', { viewport: { width: 1920, height: 958 } }, async (p) => {
  await p.evaluate(() => window.__game.start('mage', 7)); await until(p, () => !!window.__game.world.choice); await talkThrough(p, () => window.__game.state.choice === 'place')
  const all = async (what) => { for (const [width, height] of [[1920, 958], [1920, 1080], [2560, 1300], [1440, 800], [1366, 650], [1280, 720]]) {
    await p.setViewportSize({ width, height }); await until(p, ([w, h]) => innerWidth === w && innerHeight === h && document.getElementById('game').getBoundingClientRect().height >= h - 1 && document.getElementById('game').getBoundingClientRect().height < h + 12, [width, height]) // the frame after the new size
    const [w, h, scrolls] = await p.evaluate(() => { const e = document.querySelector('.over:not(.leave), .screen:not(.leave)'), r = e.querySelector('.choice, .panel').getBoundingClientRect(); return [Math.round((100 * r.width) / innerWidth), Math.round((100 * r.height) / innerHeight), e.scrollHeight > e.clientHeight + 1] })
    check(`${what} fits in ${width} x ${height}`, !scrolls && h <= 88 && w <= 70, `${w}% x ${h}%${scrolls ? ', and it has to be scrolled' : ''}`)
  } }
  await all('the map'); await p.evaluate(() => { const w = window.__game.world; w.choice = null; w.queue = [] }); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(400); await all('the pause')
})

part('title and controls', { viewport: { width: 1280, height: 720 } }, async (p) => {
  await p.waitForTimeout(400); await shot(p, 'title')
  check('the title has Play, Settings and Credits', await button(p, 'Play').isVisible() && await button(p, 'Settings').isVisible() && await button(p, 'Credits').isVisible())
  await button(p, 'Settings').click(); const music = p.getByRole('slider', { name: 'Music' }); check('settings open', await music.isVisible()); await shot(p, 'settings')
  await music.fill('0.3'); check('and a change is kept', (await p.evaluate(() => JSON.parse(localStorage.getItem('seven-days-owed.settings')).music)) === 0.3)
  await button(p, 'Back').click(); check('Back returns to the title', (await state(p)).screen === 'title')
  await button(p, 'Play').click(); await p.waitForTimeout(300); await shot(p, 'class')
  for (const c of ['Warrior', 'Mage', 'Archer', 'Necromancer']) check(`the ${c} can be chosen`, await button(p, new RegExp('^' + c)).isVisible())
  await button(p, /^Warrior/).click(); check('and the week begins', await until(p, () => window.__game.state.screen === 'play' && window.__game.state.class === 'warrior'))
  await p.waitForTimeout(500); await shot(p, 'pact')
  check('Death can be answered with the keyboard, up to the map', await talkThrough(p, () => window.__game.state.choice === 'place')); await p.waitForTimeout(400); await shot(p, 'map')
  check('the map has one button, and it is not a choice of places', await p.locator('.choice button').count() === 1)
  await button(p, /Let’s go/).click(); check('and it leads to the first place', await until(p, () => window.__game.state.choice === null && window.__game.state.place === 'wilds'))
  const at = () => p.evaluate(() => ({ x: window.__game.world.hero.x, y: window.__game.world.hero.y })), from = await at()
  await p.keyboard.down('KeyD'); const walked = await until(p, (x) => window.__game.world.hero.x > x + 12, from.x); await p.keyboard.up('KeyD'); check('D walks to the right', walked, JSON.stringify([from, await at()]))
  await p.keyboard.down('KeyS'); await p.keyboard.press('Space'); await p.keyboard.up('KeyS'); check('Space dodges', await until(p, () => window.__game.feel.seen.roll > 0))
  await p.mouse.move(900, 360); await p.mouse.move(1000, 380, { steps: 5 })
  check('the mouse aims', await until(p, () => Math.abs(window.__game.world.hero.aim) < 1), String(await p.evaluate(() => window.__game.world.hero.aim)))
  await p.mouse.down(); const swung = await until(p, () => window.__game.feel.seen.swing > 0); await p.mouse.up(); check('the left button strikes', swung)
  await p.mouse.down({ button: 'right' }); const up = await until(p, () => window.__game.world.hero.guarding > 0); await p.mouse.up({ button: 'right' }); check('the right button raises the shield', up)
  await shot(p, 'play')
  await p.keyboard.press('Escape'); check('Escape pauses', await until(p, () => window.__game.state.screen === 'pause')); const t = (await state(p)).elapsed; await p.waitForTimeout(500); await shot(p, 'pause')
  check('and the world stands still', (await state(p)).elapsed === t); await button(p, 'Resume').click(); check('Resume goes on', await until(p, (e) => window.__game.state.screen === 'play' && window.__game.state.elapsed > e, t))
})

part('falling on the road', { viewport: { width: 960, height: 540 } }, async (p) => {
  const map = () => window.__game.state.choice === 'place', walking = () => !window.__game.state.choice && !document.querySelector('.over:not(.leave)')
  // Sixth map: field, rescue, shrine, lair. Each gift is taken, so that a road which jumps what was given goes straight to the lair.
  await p.evaluate(() => { const g = window.__game; g.start('warrior', 5); const w = g.world; w.day = 5; w.queue = []; w.hero.gold = 9999; w.choice = { kind: 'skill', title: 'soul.title', options: [{ id: 'keep', label: 'soul.keep', icon: 'might' }] } }); check('the sixth map opens', await talkThrough(p, () => window.__game.state.day === 6)); await talkThrough(p, map)
  const go = async () => { await p.waitForTimeout(1200); await button(p, /Let’s go/).click(); await until(p, walking) }
  const calm = () => p.evaluate(() => { const w = window.__game.world; w.foes = []; w.level.waves = []; w.shots = []; w.zones = []; w.pickups = []; w.hero.safe = 9 })
  const gift = async (kind) => { await calm(); await p.evaluate((kind) => { const w = window.__game.world, t = w.level.things.find((x) => x.kind === kind); t.open = true; w.hero.x = t.x; w.hero.y = t.y + 10 }, kind); await p.waitForTimeout(200); await p.keyboard.press('KeyE'); await until(p, () => !!window.__game.state.choice, null, 4000); if (kind === 'shrine') { await p.waitForTimeout(500); await p.keyboard.press('Digit2') } await talkThrough(p, () => !window.__game.state.choice) }
  const out = async () => { const n = (await state(p)).step; await calm(); await p.evaluate(() => { const w = window.__game.world, e = w.level.things.find((x) => x.kind === 'exit'); e.open = true; w.hero.x = e.x; w.hero.y = e.y + 8 }); await until(p, (n) => window.__game.state.step !== n, n, 5000); return (await state(p)).step }
  await go(); await out(); await gift('captive'); await out(); await gift('shrine')
  const fell = await state(p); check('the fall is in the third place', fell.step === 2 && fell.place === 'shrine', JSON.stringify(fell)); await shot(p, 'road-1-before-the-fall')
  await p.evaluate(() => { const w = window.__game.world; w.flags.sewn = w.day; w.hero.safe = 0; w.hero.hp = 0 }); await until(p, () => window.__game.state.deaths === 1); await talkThrough(p, map); await p.waitForTimeout(500); await shot(p, 'road-2-awake')
  const woke = await state(p); check('a fall on the road wakes you in the same place', woke.step === fell.step && woke.day === fell.day, `fell at ${fell.step + 1}/4, woke at ${woke.step + 1}/4`)
  await go(); const there = await state(p); check('and that is where you walk', there.place === fell.place, there.place); check('what the shrine gave stays given', await p.evaluate(() => !!window.__game.world.level.things.find((x) => x.kind === 'shrine')?.used)); await p.waitForTimeout(400); await shot(p, 'road-3-walking')
  const next = await out(); await p.waitForTimeout(700); await shot(p, 'road-4-next'); check('the next place is one step on: none is jumped', next === there.step + 1, `${there.step + 1}/4 then ${next + 1}/4`)
})

part('the roads are not alike', { viewport: { width: 960, height: 540 } }, async (p) => {
  const at = async (road, place, week = '') => { await p.goto(`${url}?road=${road}&place=${place}${week}`); await p.waitForFunction(() => window.__game?.state.ready); await p.evaluate(() => window.__game.jump('archer', 5)); for (let i = 0; i < 40 && (await state(p)).choice; i++) { await p.evaluate(() => { const g = window.__game, c = g.world.choice; if (c) g.setInput({ choose: c.options.findIndex((o) => !o.off) }) }); await p.waitForTimeout(100) } return p.evaluate(() => window.__game.world.level.aim?.kind ?? '') }
  await p.addInitScript(() => { window.__held = 0; let last = -1, stood = 0, before = 0; const look = (now) => { const w = window.__game?.world, frame = Math.min(100, now - before); before = now; if (w && !w.choice && window.__game.state.screen === 'play' && w.time === last) window.__held = Math.max(window.__held, stood += frame); else { last = w?.time ?? -1; stood = 0 } requestAnimationFrame(look) }; requestAnimationFrame(look) }) // the longest the world stood still with nothing open, on the game's clock: it counts 100 ms a frame at most, so a busy computer makes it no longer
  const kinds = [], held = []; for (const place of [1, 2, 3]) { kinds.push(await at(3, place)); await until(p, (t) => window.__game.world.time > t, await p.evaluate(() => window.__game.world.time)); await p.waitForTimeout(2200); held.push(await p.evaluate(() => window.__held)); await p.waitForTimeout(400); await shot(p, 'road-3-' + place) }
  check('the world waits while the goal is shown, and no longer; not where it is beside you', held[0] < 900 && held.slice(1).every((ms) => ms > 900 && ms < 3500), held.map(Math.round).join())
  check('the three places of a road ask for three things', new Set(kinds).size === 3 && kinds.every(Boolean), kinds.join())
  const says = async (road, place) => { await at(road, place); return p.evaluate(() => document.querySelector('.banner.on')?.textContent + '|' + document.querySelector('.aim.on')?.textContent) }
  const said = [await says(1, 1), await says(1, 3), await says(4, 3)]; check('a plain fight and a rest say what they are too', said.join() === ['Fell them all|Fell them all', 'Fell them all|Fell them all', 'Rest by the fire|Rest by the fire'].join(), said.join()); await shot(p, 'road-4-rest')
  await at(3, 2); await p.waitForTimeout(2200)
  await p.evaluate(() => { const w = window.__game.world; w.foes = []; w.level.aim.done = true; w.level.things.find((t) => t.kind === 'exit').open = true; w.cleared = true; w.flags.visited = 0; w.flags.visitT = 0.2 })
  check('the great monster comes to look at you, and the screen says so', await until(p, () => window.__game.world.foes.some((f) => f.data.visitor) && /come to look/.test(document.querySelector('.banner.on')?.textContent ?? ''), null, 6000)); await p.waitForTimeout(500); await shot(p, 'road-3-visit')
  await p.evaluate(() => { const w = window.__game.world, f = w.foes.find((f) => f.data.visitor); w.hero.safe = 9; f.hp = f.maxHp * 0.8 }); check('its wound stays, and the screen says that too', await until(p, () => /wound stays/.test(document.querySelector('.banner.on')?.textContent ?? ''), null, 4000))
  await p.waitForTimeout(3000); await p.evaluate(() => { const w = window.__game.world, e = w.level.things.find((x) => x.kind === 'exit'); w.foes = []; w.choice = null; w.queue = []; w.pickups = []; w.hero.x = e.x; w.hero.y = e.y + 8 }); await p.keyboard.press('KeyE'); check('and in the next place the screen says what that one asks for', await until(p, () => window.__game.world.step === 2 && /tide/.test(document.querySelector('.banner.on')?.textContent ?? ''), null, 5000))
  check('?roads=today is the week as it was', (await at(3, 1, '&roads=today')) === '' && !(await p.evaluate(() => window.__game.world.flags.varied)))
})

part('falling on purpose', { viewport: { width: 960, height: 540 } }, async (p) => {
  const map = () => window.__game.state.choice === 'place', lair = () => window.__game.state.mode === 'lair' && !window.__game.state.choice
  const toLair = () => p.evaluate(() => { const w = window.__game.world; w.step = w.places.length - 1 }) // the road there is walked in the next part
  await p.evaluate(() => window.__game.start('mage', 5)); await talkThrough(p, map); await toLair(); await p.waitForTimeout(1200); await button(p, /Let’s go/).click(); check('the road ends in the lair', await until(p, lair), JSON.stringify(await state(p)))
  await p.evaluate(() => { window.__game.world.hero.maxHp = window.__game.world.hero.hp = 1; window.__game.turbo(4) }); await p.waitForTimeout(600); await shot(p, 'lair')
  check('standing still before a great monster kills you', await until(p, () => window.__game.state.deaths > 0, null, 90000)); await p.evaluate(() => window.__game.turbo(1))
  await talkThrough(p, map); const s = await state(p); await p.waitForTimeout(400); await shot(p, 'fallen'); check('and you wake at the door of the lair', s.day === 1 && s.step === 3 && s.souls === 0 && !s.over, JSON.stringify(s))
  check('with nowhere to skip to', await p.locator('.choice button').count() === 1)
  await button(p, /Let’s go/).click(); await until(p, lair)
  await p.evaluate(() => { const w = window.__game.world; w.hero.hp = w.hero.maxHp; w.foes.find((f) => f.boss).hp = 0 })
  for (let i = 0; i < 40 && (await state(p)).choice !== 'skill'; i++) { if ((await state(p)).choice === 'card') await p.keyboard.press('Digit1'); await p.evaluate(() => { const w = window.__game.world, r = w.pickups.find((o) => o.kind === 'relic'); w.hero.hp = w.hero.maxHp; if (r) { w.hero.x = r.x; w.hero.y = r.y } }); await p.waitForTimeout(200) }
  check('the first soul still waits for your answer on the first day', (await state(p)).day === 1 && (await state(p)).souls === 1); await talkThrough(p, () => window.__game.state.choice === 'place')
  check('and then the second map opens', (await state(p)).day === 2 && (await state(p)).step === 0, JSON.stringify(await state(p))); await shot(p, 'map2')
})

part('a week won', { viewport: { width: 640, height: 360 } }, async (p) => {
  const began = Date.now(), days = new Set(); let boss = false
  await p.evaluate(() => { window.__game.start('necromancer', 3); window.__game.autopilot(true); window.__game.turbo(30) })
  for (;;) {
    await p.waitForTimeout(300); const s = await state(p)
    if (!days.has(s.day)) { days.add(s.day); await shot(p, 'day' + s.day) }
    if (!boss && s.boss > 0 && s.boss < 0.6) { boss = true; await shot(p, 'boss') }
    if (s.screen === 'end' || Date.now() - began > 600000) break
  }
  const s = await state(p); await p.waitForTimeout(500); await shot(p, 'won')
  check('the scripted player wins the week', s.won && s.souls === 7, JSON.stringify(s)); check('the end screen shows it', await button(p, 'Another week').isVisible() && (await p.locator('.screen.end').innerText()).includes('7/7'))
  check('never 60 s without a decision', s.maxIdle < 60, String(s.maxIdle))
  const feel = await p.evaluate(() => { const f = window.__game.feel; return { missing: f.missing(), unseen: Object.keys(f.seen).length } })
  check('everything that happened was seen and heard', !feel.missing.length && feel.unseen > 20, JSON.stringify(feel))
  console.log(JSON.stringify({ minutes: +(s.elapsed / 60).toFixed(1), level: s.level, deaths: s.deaths, realSeconds: Math.round((Date.now() - began) / 1000) }))
  await p.evaluate(() => { window.__game.autopilot(false); window.__game.turbo(1) }); await button(p, 'Quit to title').click(); check('and leads back to the title', await until(p, () => window.__game.state.screen === 'title'))
})

// A real blow with the sword kills one monster. While the hit-stop holds the world, it must still be there and in its own colours: who dies is never a white shape.
// The frames come from a clock of our own, 60 a second: on a slow computer the blow and the fall share one frame, and nothing is tested.
part('the blow that kills', { viewport: { width: 960, height: 540 } }, async (p) => {
  for (const now of [true, false]) { // and as it was before, ?hit=today: there it is white
  const seen = await p.evaluate(async (now_) => {
    let now = performance.now(), todo = []; const real = window.requestAnimationFrame
    window.requestAnimationFrame = (f) => todo.push(f); await new Promise((ok) => real(() => real(ok))); performance.now = () => now
    const tick = () => { now += 1000 / 60; const l = todo; todo = []; for (const f of l) f(now) }
    const g = window.__game; g.hit.weight.on = now_; g.start('warrior', 7); g.go('wilds', 1); for (let i = 0; i < 120; i++) tick() // the light of dawn has gone
    const w = g.world, h = w.hero, c = document.getElementById('game').getContext('2d'), f = w.foes.find((o) => o.kind === 'ghoul'), frames = []
    w.foes = [f]; w.level.waves = []; Object.assign(f, { x: h.x + 26, y: h.y, hp: 1, awake: true, stun: 9 }); g.setInput({ attack: true, aim: 0 })
    for (let i = 0; i < 120 && w.foes.includes(f); i++) {
      tick(); if (f.hp > 0 || !w.foes.includes(f)) continue // from the blow until it is buried
      const [x, y] = g.screenAt(), d = c.getImageData(Math.round(x + f.x - h.x) - 14, y - 20, 28, 18).data; let white = 0, dark = 0 // its legs, below the smear of the blade; dark: the blue of its trousers and its outline, which no floor has
      for (let k = 0; k < d.length; k += 4) { if (d[k] > 240 && d[k + 1] > 235 && d[k + 2] > 205) white++; if (d[k] < 70 && d[k + 2] > d[k + 1] + 6) dark++ }
      frames.push([Math.round((400 * white) / d.length), Math.round((400 * dark) / d.length)])
    }
    window.requestAnimationFrame = real; for (const f of todo) real(f); delete performance.now; return frames
  }, now)
  if (now) check('who dies of a blow is there in its own colours in every frame of the stop', seen.length > 3 && seen.every(([white, dark]) => white < 25 && dark > 12), `[white, its own dark] part of its legs in each frame, %: ${JSON.stringify(seen)}`)
  else check('as it was before, it is still there while the world stands still', seen.length > 0 && seen.every(([white]) => white > 25), JSON.stringify(seen))
  console.log('     ' + JSON.stringify(seen))
  }
})

// The same for every weapon of every class: from the blow until the end of the stop its victim is there, and it is not a white shape.
part('the kill of each weapon', { viewport: { width: 960, height: 540 } }, async (p) => {
  const seen = await p.evaluate(async () => {
    let now = performance.now(), todo = []; const real = window.requestAnimationFrame
    window.requestAnimationFrame = (f) => todo.push(f); await new Promise((ok) => real(() => real(ok))); performance.now = () => now
    const tick = () => { now += 1000 / 60; const l = todo; todo = []; for (const f of l) f(now) }, g = window.__game, out = {}
    for (const id of 'sword greatsword axes hammer firestaff frostwand stormorb tome longbow crossbow daggers traplauncher scythe lantern bell blooddagger'.split(' ')) {
      g.hit.scene('kill@' + id); const w = g.world, h = w.hero, c = document.getElementById('game').getContext('2d'), f = w.foes.find((o) => o.hp === 1), whites = []
      for (const o of w.foes) o.stun = 99
      for (let i = 0; i < 70; i++) tick() // the light of dawn has gone
      g.setInput({ attack: true, aim: 0 }); for (let i = 0; i < 240 && w.foes.includes(f); i++) {
        tick(); if (f.hp > 0 || !w.foes.includes(f)) continue
        const [x, y] = g.screenAt(), d = c.getImageData(Math.round(x + f.x - h.x) - 14, Math.round(y + f.y - h.y) - 40, 28, 40).data; let white = 0
        for (let k = 0; k < d.length; k += 4) if (d[k] > 225 && d[k + 1] > 225 && d[k + 2] > 200) white++
        whites.push(Math.round((400 * white) / d.length))
      }
      g.setInput({ attack: false }); out[id] = whites
    }
    window.requestAnimationFrame = real; for (const f of todo) real(f); delete performance.now; return out
  })
  for (const [id, w] of Object.entries(seen)) check(`${id}: who dies is seen while the world stands still`, w.length > 3 && w.every((n) => n < 45), `white part of its box in each frame, %: ${JSON.stringify(w)}`)
  console.log('     ' + JSON.stringify(Object.fromEntries(Object.entries(seen).map(([id, w]) => [id, [w.length, Math.max(...w)]]))))
})

// The map stays still and keeps its light when a blow lands: only the monster shakes. Looked at in the four corners of the picture, far from the blow, frame by frame.
// In four parts: each reads the picture back in every frame, which is slow without a graphics card.
const STILL = ['sword', 'hammer lives', 'firestaff', 'firestaff lives', 'firestaff misses', 'frostwand', 'stormorb', 'longbow', 'crossbow lives', 'scythe', 'bell', 'meteor lives', 'lightning lives', 'whirl lives', 'warcry lives', 'groundsplit lives']
for (const lane of [0, 1, 2, 3]) part(`the map stays still ${lane + 1}`, { viewport: { width: 960, height: 540 } }, async (p) => {
  await p.waitForLoadState('networkidle'); await p.waitForTimeout(800) // a picture that arrives late changes the map by itself
  const seen = await p.evaluate(async (jobs) => {
    let now = performance.now(), todo = []; const real = window.requestAnimationFrame
    window.requestAnimationFrame = (f) => todo.push(f); await new Promise((ok) => real(() => real(ok))); performance.now = () => now
    const tick = () => { now += 1000 / 60; const l = todo; todo = []; for (const f of l) f(now) }, g = window.__game, out = {}, S = 40, canvas = document.getElementById('game')
    const small = document.createElement('canvas'); small.width = S * 4; small.height = S; const c = small.getContext('2d', { willReadFrequently: true })
    for (const job of jobs) {
      const [tool, how] = job.split(' '); g.hit.scene('kill@' + tool); const w = g.world, h = w.hero, f = w.foes.find((o) => o.hp === 1), { x, y } = h, W = canvas.width - S, H = canvas.height - S, skill = h.skills.includes(tool)
      if (how === 'lives') f.hp = f.maxHp = 1e6
      if (how === 'misses') w.foes = w.foes.filter((o) => o !== f)
      for (const o of w.foes) o.stun = 99
      const look = () => { [[0, 0], [W, 0], [0, H], [W, H]].forEach(([a, b], i) => c.drawImage(canvas, a, b, S, S, i * S, 0, S, S)); return c.getImageData(0, 0, S * 4, S).data }
      const step = () => { Object.assign(h, { x, y, vx: 0, vy: 0, fuel: h.maxFuel, hp: h.maxHp }); tick() }
      const light = (d) => { let n = 0; for (let k = 0; k < d.length; k += 4) n += d[k] + d[k + 1] + d[k + 2]; return n }
      const count = () => ['hit', 'heavy', 'crit', 'explode', 'kill'].reduce((n, e) => n + (g.feel.seen[e] ?? 0), 0)
      for (let i = 0; i < 110; i++) step() // the light of dawn has gone, and the camera has arrived
      let last = look(), moved = 0, lit = 0, left = 25; const first = light(last), from = count()
      if (skill) g.setInput({ skill: 0, aim: 0 })
      for (let i = 0; i < 110 && left > 0; i++) { // until 25 frames after the first blow
        if (!skill) g.setInput({ attack: true, aim: 0 }); step(); if (count() > from) left--
        const next = look(); let far = 0; for (let k = 0; k < next.length; k += 4) if (Math.abs(next[k] - last[k]) + Math.abs(next[k + 1] - last[k + 1]) + Math.abs(next[k + 2] - last[k + 2]) > 30) far++
        moved = Math.max(moved, Math.round((400 * far) / next.length)); lit = Math.max(lit, Math.round(100 * Math.abs(light(next) / first - 1))); last = next
      }
      g.setInput({ attack: false }); out[job] = [moved, lit, count() - from]
    }
    window.requestAnimationFrame = real; for (const f of todo) real(f); delete performance.now; return out
  }, STILL.filter((_, i) => i % 4 === lane))
  for (const [id, [moved, lit, blows]] of Object.entries(seen)) check(`${id}: the map stays still and keeps its light`, blows > 0 && moved < 8 && lit < 5, `${moved}% of the corners changed in one frame, their light by ${lit}%, ${blows} blows`)
  console.log('     ' + JSON.stringify(seen))
})

part('a phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, locale: 'es-ES' }, async (p, ctx) => {
  await p.waitForTimeout(400); await shot(p, 'phone-title'); check('Spanish on a Spanish phone', await button(p, 'Jugar').isVisible())
  const inside = async (what, sel) => { const out = await p.$$eval(sel, (l) => l.filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') ?? e.textContent).slice(0, 24), x: r.left, y: r.top, r: r.right, b: r.bottom } }).filter((r) => r.x < -1 || r.y < -1 || r.r > innerWidth + 1 || r.b > innerHeight + 1)); check(`${what} fits on the screen`, !out.length, JSON.stringify(out)) }
  await inside('the title', '.screen button'); await button(p, 'Jugar').tap(); await p.waitForTimeout(400); await shot(p, 'phone-class'); await button(p, /^Arquero/).tap(); await until(p, () => window.__game.state.screen === 'play')
  for (let i = 0; i < 40 && (await state(p)).choice !== 'place'; i++) { const o = p.locator('.choice .answers button').first(); if (await o.isVisible().catch(() => false)) await o.tap({ timeout: 1500 }).catch(() => {}); else await p.locator('.choice').first().tap({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(350) }
  check('Death can be answered with a thumb', (await state(p)).choice === 'place'); await p.waitForTimeout(500); await shot(p, 'phone-map'); await inside('the map', '.choice button')
  const nameless = await p.$$eval('.choice .spot', (l) => l.filter((e) => ![...e.querySelectorAll('.tag b')].some((b) => getComputedStyle(b).visibility !== 'hidden' && getComputedStyle(b).display !== 'none') && !e.getAttribute('aria-label')).length); check('every place on the map has a name to be read', !nameless, `${nameless} have none until they are pointed at`)
  await p.locator('.choice button').first().tap(); check('a place opens', await until(p, () => !window.__game.state.choice && window.__game.state.place === 'wilds')); await p.waitForTimeout(500)
  const pads = p.locator('[data-in]'); check('the touch buttons show', await pads.count() >= 5 && await p.locator('[data-in="roll"]').isVisible()); await inside('every touch button', '[data-in]')
  const cdp = await ctx.newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] }), x0 = await p.evaluate(() => window.__game.world.hero.x)
  await touch('touchStart', 150, 260); await touch('touchMove', 175, 260); await touch('touchMove', 200, 260); const went = await until(p, (x) => window.__game.world.hero.x > x + 12, x0); await shot(p, 'phone-play'); await touch('touchEnd'); check('the left thumb walks', went)
  await p.locator('[data-in="roll"]').tap(); check('the dodge button dodges', await until(p, () => window.__game.feel.seen.roll > 0))
  const sword = await p.locator('[data-in="attack"]').boundingBox(), shots = await p.evaluate(() => window.__game.feel.seen.shoot ?? 0); await touch('touchStart', sword.x + 30, sword.y + 30); await p.waitForTimeout(700); await touch('touchEnd')
  check('the attack button strikes', await until(p, (n) => (window.__game.feel.seen.shoot ?? 0) > n, shots, 4000))
  await p.evaluate(() => { const h = window.__game.world.hero; h.skills = ['volley', 'mark', 'volley', 'mark']; if (h.weapons.length < 2) h.weapons.push({ ...h.weapons[0], id: 'crossbow' }) }) // everything a thumb can have
  for (const [width, height] of [[360, 640], [667, 375], [844, 390]]) {
    await p.setViewportSize({ width, height }); await p.waitForTimeout(400); await shot(p, `phone-full-${width}`)
    const near = await p.$$eval('.stick, [data-in]', (l) => { const c = l.filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return { n: e.dataset.in ?? e.className, x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2 } }); return c.flatMap((a, i) => c.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 8).map((b) => a.n + '+' + b.n)) })
    check(`no two buttons touch at ${width} px`, !near.length, near.join(' '))
  }
  for (const id of [-1258183405, -1]) { // some phones number their fingers below zero
    const from = await p.evaluate(() => { const w = window.__game.world; w.foes = []; w.choice = null; w.queue = []; w.hero.x = w.level.start.x; return w.hero.x })
    const finger = (type, x) => p.evaluate(([type, x, id]) => document.elementFromPoint(x, 308).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: 308 })), [type, x, id])
    await finger('pointerdown', 78); await finger('pointermove', 120); check(`finger number ${id} walks`, await until(p, (x) => window.__game.world.hero.x > x + 12, from, 4000)); await finger('pointerup', 120)
  }
  for (const [width, height] of [[360, 640], [667, 375], [844, 390]]) { // the menu button never lies on a panel
    await p.setViewportSize({ width, height }); await p.evaluate(() => { const w = window.__game.world; w.choice = { kind: 'smith', title: 'smith.title', speaker: 'smith', text: ['smith.hello'], options: ['forge', 'trait', 'great', 'stash', 'leave'].map((id) => ({ id, label: 'talk.leave', back: id === 'leave' })) } })
    await until(p, () => { const e = document.querySelector('.over:not(.leave) .choice'); return !!e && [e, e.parentElement].every((x) => x.getAnimations().every((a) => a.playState === 'finished')) }) // open and still: the panel comes with the next frame, and a busy computer can take a second to draw it
    const over = await p.evaluate(() => { const a = document.querySelector('.menu-key').getBoundingClientRect(), b = document.querySelector('.over:not(.leave) .choice').getBoundingClientRect(); return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top }); check(`the menu button is clear of the smith at ${width} px`, !over)
    await p.evaluate(() => { window.__game.world.choice = null }); await until(p, () => !document.querySelector('.over'))
  }
  check('there are two sticks', await p.locator('.stick').count() === 2)
  // The right thumb looks while the left one walks, whatever numbers the phone gives them, and the view goes with it, at the edge of the map too.
  const calm = () => p.evaluate(() => { const w = window.__game.world; w.foes = []; w.choice = null; w.queue = []; w.hero.x = 90 })
  const thumb = (id, type, x, y) => p.evaluate(([id, type, x, y]) => document.elementFromPoint(x, y).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y })), [id, type, x, y])
  const looksAt = (a) => until(p, (a) => Math.cos(window.__game.world.hero.aim - a) > 0.98, a, 4000), knob = await p.locator('.stick.r').boundingBox(), kx = knob.x + 44, ky = knob.y + 44, blade = await p.locator('[data-in="attack"]').boundingBox()
  for (const [walk, look] of [[1, 0], [0, 1], [-1, -2], [-1258183405, -1]]) {
    const seen = []
    for (const dx of [-40, 40]) {
      await calm(); await thumb(look, 'pointerdown', kx, ky); await thumb(look, 'pointermove', kx + dx, ky); const aims = await looksAt(dx < 0 ? Math.PI : 0); await p.waitForTimeout(900)
      let still = -999; for (let i = 0; i < 40; i++) { const now = await p.evaluate(() => window.__game.screenAt()[0]); if (Math.abs(now - still) < 1) break; still = now; await p.waitForTimeout(250) } // until the view has finished turning
      seen.push(await p.evaluate(() => window.__game.screenAt()[0])); check(`finger ${look} looks ${dx < 0 ? 'left' : 'right'}`, aims)
      if (dx > 0) { // and now the other thumb walks down, while this one goes on looking to the right
        const y = await p.evaluate(() => window.__game.world.hero.y); await thumb(walk, 'pointerdown', 78, 308); await thumb(walk, 'pointermove', 78, 350); const moves = await until(p, (y) => Math.abs(window.__game.world.hero.y - y) > 8, y, 4000)
        check(`finger ${walk} walks while finger ${look} looks elsewhere`, moves && await looksAt(0)); await thumb(look, 'pointerup', kx + dx, ky); check('and goes on walking when the other leaves', await p.evaluate(() => window.__game.world.hero && document.querySelector('.stick.l').classList.contains('held') && !document.querySelector('.stick.r').classList.contains('held'))); await thumb(walk, 'pointerup', 78, 350)
      } else await thumb(look, 'pointerup', kx + dx, ky)
    }
    check(`the view turns with finger ${look} (${seen})`, seen[0] - seen[1] > 55)
  }
  await p.waitForTimeout(1300); await calm(); await thumb(-7, 'pointerdown', blade.x + 48, blade.y + 48); await thumb(-7, 'pointermove', blade.x + 4, blade.y + 48); check('sliding from the attack button aims while it strikes', await looksAt(Math.PI) && await p.evaluate(() => window.__game.world.hero.attack !== undefined)); await shot(p, 'phone-aim'); await thumb(-7, 'pointerup', blade.x + 4, blade.y + 48)
  await p.waitForTimeout(1300) // the aim stays a moment after the thumb leaves
  for (const [way, dx, dy] of [['right', 44, 0], ['down', 0, 44], ['left', -44, 0], ['up', 0, -44]]) { // the hero looks where it walks, and goes on looking there
    await p.evaluate(() => { const w = window.__game.world; w.foes = []; w.choice = null; w.queue = [] }); await touch('touchStart', 78, 308); await touch('touchMove', 78 + dx, 308 + dy)
    const looks = () => until(p, (a) => Math.abs(Math.sin(window.__game.world.hero.aim - a)) < 0.1 && Math.cos(window.__game.world.hero.aim - a) > 0, Math.atan2(dy, dx), 4000), walking = await looks()
    await touch('touchEnd'); await p.waitForTimeout(200); check(`walking ${way} looks ${way}, and so does stopping there`, walking && await looks())
  }
})

await Promise.all(all); await b.close(); await server?.close()
console.log(failed ? `\n${failed} check(s) failed, see shots/` : '\nplaytest passed')
process.exit(failed ? 1 : 0)
