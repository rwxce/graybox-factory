// Films the manual's cards from the real game, frame by frame on a made-up clock, so a slow computer gives
// the same films. Each film stages a moment straight on the game's state, then plays it with the real rules.
// node tools/manual-clips.mjs [shadow prep queue chain heist stars]  ->  src/manual/<name>.mp4 and .jpg
// Needs ffmpeg and `npm run dev -- --port 5233` (or GAME_URL).
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const url = process.env.GAME_URL || 'http://localhost:5233/?panel=0'
const home = new URL('../src/manual/', import.meta.url).pathname
// written aside and copied in at the end: a new file in src/ reloads the dev server's pages mid-film
const out = mkdtempSync(join(tmpdir(), 'spook-films-')) + '/'
// Every film: the room, the close-up ({x, y, span} in metres), the speed, how long, a staging function run on
// the fresh room, and inputs at given seconds. Floor 2 of the Egyptian room runs from y 10 to 15.
const films = {
  // walk in the shadow, step into the lamp's light in front of a guard: spotted
  shadow: { room: 0, cam: { x: 14.5, y: 12.3, span: 13 }, seconds: 4, stage: `
    const g3 = sim.guards.find((g) => g.id === 'g3'); put(g3, 2, 20.5, -1)
    for (const g of sim.guards) if (g !== g3) put(g, g.floor, 33, 1)
    me(2, 8.5)`, inputs: [[0.2, { moveX: 1 }]] },
  // tap the painting, wait while the ring fills: it is ready and gets its number
  prep: { room: 0, cam: { x: 13, y: 12.3, span: 10 }, speed: 4, seconds: 4.6, stage: `
    for (const g of sim.guards) put(g, g.floor, 33, 1)
    me(2, 10.6)`, inputs: [[0.3, { act: 'painting2' }]] },
  // three props in the queue; Fire sets off number 1 and the guard jumps
  queue: { room: 0, cam: { x: 15.5, y: 12.3, span: 13 }, seconds: 4, stage: `
    const g3 = sim.guards.find((g) => g.id === 'g3'); put(g3, 2, 14.2, 1, 0)
    for (const g of sim.guards) if (g !== g3) put(g, g.floor, 33, 1)
    hideMe(); arm('painting2'); arm('bulb2'); arm('jars2')`, inputs: [[1.0, { trigger: true }]] },
  // three scares inside the bar: he runs and drops his keys
  chain: { room: 0, cam: { x: 15.5, y: 12.3, span: 13 }, seconds: 4.4, stage: `
    const g3 = sim.guards.find((g) => g.id === 'g3'); put(g3, 2, 15.6, 1)
    for (const g of sim.guards) if (g !== g3) put(g, g.floor, 33, 1)
    hideMe(); arm('painting2'); arm('bulb2'); arm('jars2')`, inputs: [[0.4, { trigger: true }], [1.3, { trigger: true }], [2.2, { trigger: true }]] },
  // pick up the keys, open the case, off with the piece
  heist: { room: 0, cam: { x: 28, y: 2.3, span: 11 }, speed: 1.5, seconds: 5, stage: `
    for (const g of sim.guards) { put(g, g.floor, 33, 1); if (g.id === 'g1') g.state = 'gone' }
    me(0, 24.2); sim.keys.push({ floor: 0, x: 26.4 })`, inputs: [[0.2, { act: 'case' }], [3.4, { target: { floor: 0, x: 33 } }]] },
  // the whole building while a chain goes off, played by the scripted player
  stars: { room: 0, cam: { x: 17, y: 7.6, span: 37 }, speed: 1.4, seconds: 6, bot: 'allStars' },
}

const wanted = process.argv.slice(2)
// a fresh browser for every film: a frozen clock left in one page can stall the next page's screenshots
for (const [name, f] of Object.entries(films)) {
  if (wanted.length && !wanted.includes(name)) continue
  const browser = await chromium.launch({ args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'] })
  try {
    // The game is deterministic on the made-up clock, so a film of the scripted player goes twice: once to
    // count the frames until its chain starts, then again stopping a second and a half before.
    let lead = null, page
    for (let pass = 0; pass < (f.bot ? 2 : 1); pass++) {
      if (page) await page.close()
      page = await browser.newPage({ locale: 'ca-ES', viewport: { width: 512, height: 320 } })
      page.on('pageerror', (e) => { throw e })
      await page.addInitScript(() => {
        let clock = 1000, queue = []
        performance.now = () => clock
        window.requestAnimationFrame = (fn) => queue.push(fn)
        window.advance = (ms) => { for (let t = 0; t < ms; t += 1000 / 60) { clock += 1000 / 60; const now = queue; queue = []; now.forEach((fn) => fn(clock)) } }
      })
      await page.goto(url)
      await page.waitForFunction(() => window.__game)
      await page.evaluate(() => document.fonts.ready)
      await page.addStyleTag({ content: '#hud, #hud *, #screen { visibility: hidden !important }' })
      if (f.bot) await page.addScriptTag({ type: 'module', content: readFileSync(new URL('./bot.mjs', import.meta.url), 'utf8') })
      await page.evaluate(([f]) => {
        const g = window.__game
        g.resetSave(); g.save.guided = true
        g.start(f.room); g.skip()
        g.film(f.cam)
        const sim = g.sim
        // helpers for the staging scripts
        const put = (q, floor, x, dir, wait = 999) => { q.floor = floor; q.x = x; q.y = floor * 5; q.dir = dir; q.waitT = wait; q.route = []; q.transit = null }
        const me = (floor, x) => { const m = sim.monster; m.floor = floor; m.x = x; m.y = floor * 5; m.inside = null; m.hidden = false; m.route = []; m.transit = null; m.dir = 1 }
        const hideMe = () => { const m = sim.monster; m.floor = 0; m.x = 14; m.y = 0; m.inside = 'sarcophagus'; m.hidden = true }
        const arm = (id) => { const t = sim.traps.find((q) => q.id === id); t.armed = true; sim.queue.push(id); if (t.lampId) sim.lampsOn[t.lampId] = false }
        if (f.stage) new Function('sim', 'put', 'me', 'hideMe', 'arm', f.stage)(sim, put, me, hideMe, arm)
      }, [f])
      if (f.bot) {
        // let the scripted player work fast until it is about to set off its chain
        await page.waitForFunction(() => globalThis.SpookBot)
        await page.evaluate(([plan]) => {
          const g = window.__game
          const bot = globalThis.SpookBot.makeBot(g.level, plan)
          g.drive((v) => bot.decide(v, g.forecast, g.simulate))
          g.speed = 40
          window.__bot = bot
        }, [f.bot])
        for (let i = 0; i < 20000; i++) {
          await page.evaluate(() => advance(50))
          if (await page.evaluate(() => window.__bot.log.some((l) => l.startsWith('chain at')))) break
        }
        await page.evaluate(() => { window.__game.speed = 1 })
        let n = 0
        while (n < 2000 && (lead === null ? !(await page.evaluate(() => window.__game.state.chain.length > 0)) : n < lead)) { await page.evaluate(() => advance(50)); n++ }
        if (lead === null) lead = Math.max(0, n - 30)
      }
    }
    if (f.speed) await page.evaluate((v) => { window.__game.speed = v }, f.speed)
    await page.evaluate(() => advance(50))
    const fps = 12, folder = mkdtempSync(join(tmpdir(), 'spook-manual-'))
    const todo = [...(f.inputs ?? [])]
    for (let i = 0; i < f.seconds * fps; i++) {
      while (todo.length && todo[0][0] <= i / fps) { const [, input] = todo.shift(); await page.evaluate((p) => window.__game.setInput(p), input) }
      await page.evaluate((ms) => advance(ms), 1000 / fps)
      writeFileSync(join(folder, String(i).padStart(3, '0') + '.png'), await page.screenshot())
    }
    const state = await page.evaluate(() => { const s = window.__game.state; return { caught: s.caught, queue: s.queue, chain: s.chain.best, keys: s.keys, piece: s.hasPiece, guards: s.guards.map((g) => g.id + ':' + g.state) } })
    await page.close()
    const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args])
    ffmpeg('-framerate', String(fps), '-i', join(folder, '%03d.png'), '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '29', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', out + name + '.mp4')
    // the poster stands in for the film when motion is reduced, so it shows the end of the action
    ffmpeg('-i', join(folder, String(Math.floor(f.seconds * fps * 0.85)).padStart(3, '0') + '.png'), '-q:v', '5', out + name + '.jpg')
    rmSync(folder, { recursive: true })
    console.log(name, Math.round(statSync(out + name + '.mp4').size / 1024) + ' KB', JSON.stringify(state))
  } finally { await browser.close() }
}
for (const name of Object.keys(films)) for (const ext of ['.mp4', '.jpg']) { try { copyFileSync(out + name + ext, home + name + ext) } catch {} }
rmSync(out, { recursive: true })
