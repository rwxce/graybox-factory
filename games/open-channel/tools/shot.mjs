// Dev helper: open the game, start a chapter, run some JavaScript, and save screenshots.
// node tools/shot.mjs name [chapter] [seconds] [js-to-eval]      (dev server on :5205, or GAME_URL)
// SERIES=1,3,5 also saves name-1.png, name-3.png ... at those seconds. TURBO=n fast-forwards the game.
import { chromium } from 'playwright'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
const [name = 'shot', chapter = '', seconds = '2', js = ''] = process.argv.slice(2)
const b = await quiet(chromium).launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ locale: process.env.LOCALE || 'en-GB', viewport: { width: Number(process.env.W || 1280), height: Number(process.env.H || 720) }, hasTouch: !!process.env.TOUCH, isMobile: !!process.env.TOUCH })
const errors = []
p.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ' ' + m.text().slice(0, 600)) })
await p.goto(process.env.GAME_URL || 'http://localhost:5205/?panel=0')
await p.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60000 })
await p.evaluate(() => localStorage.clear())
await p.waitForTimeout(800)
if (name === 'title') await p.screenshot({ path: `shots/${name}.png` })
else {
  if (chapter !== '') await p.evaluate((c) => window.__game.start(Number(c)), chapter)
  if (js) await p.evaluate(js)
  if (process.env.TURBO) await p.evaluate((n) => window.__game.turbo(n), Number(process.env.TURBO))
  let waited = 0
  for (const at of (process.env.SERIES || '').split(',').filter(Boolean).map(Number)) {
    await p.waitForTimeout((at - waited) * 1000); waited = at
    await p.screenshot({ path: `shots/${name}-${at}.png` })
  }
  await p.waitForTimeout(Math.max(0, Number(seconds) - waited) * 1000)
  await p.evaluate(() => window.__game.turbo(1))
  await p.waitForTimeout(300)
  await p.screenshot({ path: `shots/${name}.png` })
  console.log(await p.evaluate(() => { const s = window.__game.state, G = window.__game.G; return JSON.stringify({ ch: s.chapter, clock: s.clock, mode: s.mode, goal: G.goal, obj: s.objective, pos: [G.pos.x, G.pos.z].map((n) => +n.toFixed(1)), played: s.played, rooms: s.roomChanges, rules: s.rulesBroken, page: s.logbookPage, fig: s.figureSeen, errors: s.errors }) }))
}
console.log([...new Set(errors)].slice(0, 12).join('\n') || 'no errors')
await b.close()
