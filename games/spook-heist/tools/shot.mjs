// Dev helper: open the game, optionally start a room and run some JavaScript, and save screenshots.
// node tools/shot.mjs name [room|title] [seconds] [js-to-eval]   (needs `npm run dev -- --port 5233`)
// SERIES=1,2.5 adds name-1.png, name-2.5.png; W, H, TOUCH=1, SPEED and GAME_URL change the browser.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
const [name = 'shot', room = '0', seconds = '1', js = ''] = process.argv.slice(2)
const out = process.env.OUT || 'shots'
mkdirSync(out, { recursive: true })
const b = await chromium.launch()
const p = await b.newPage({ locale: process.env.LOCALE || 'ca-ES', viewport: { width: Number(process.env.W || 1280), height: Number(process.env.H || 720) }, hasTouch: !!process.env.TOUCH, isMobile: !!process.env.TOUCH, deviceScaleFactor: Number(process.env.DPR || 1) })
const errors = []
p.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ' ' + m.text().slice(0, 600)) })
await p.goto(process.env.GAME_URL || 'http://localhost:5233/?panel=0')
await p.waitForFunction(() => window.__game)
await p.evaluate(() => document.fonts.ready)
if (room !== 'title') {
  await p.evaluate((r) => window.__game.start(Number(r)), room)
  if (!process.env.SCENES) await p.evaluate(() => window.__game.skip())
}
if (process.env.SPEED) await p.evaluate((s) => { window.__game.speed = s }, Number(process.env.SPEED))
if (js) await p.evaluate(js)
let waited = 0
for (const at of (process.env.SERIES || '').split(',').filter(Boolean).map(Number)) {
  await p.waitForTimeout((at - waited) * 1000); waited = at
  await p.screenshot({ path: `${out}/${name}-${at}.png` })
}
await p.waitForTimeout(Math.max(0, Number(seconds) - waited) * 1000)
await p.screenshot({ path: `${out}/${name}.png` })
console.log(await p.evaluate(() => JSON.stringify({ mode: window.__game.state.mode, room: window.__game.state.roomId, phase: window.__game.state.phase, monster: window.__game.state.monster, chain: window.__game.state.chain })))
console.log([...new Set(errors)].slice(0, 12).join('\n') || 'no errors')
await b.close()
