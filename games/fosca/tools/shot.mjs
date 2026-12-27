// Dev helper: open the game, optionally warp somewhere, and save screenshots.
// node tools/shot.mjs name [z] [lift] [seconds] [js-to-eval]
import { chromium } from 'playwright'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
const [name = 'shot', z = '', lift = '12', seconds = '2', js = ''] = process.argv.slice(2)
const b = await quiet(chromium).launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ locale: 'ca-ES', viewport: { width: Number(process.env.W || 1280), height: Number(process.env.H || 720) }, hasTouch: !!process.env.TOUCH, isMobile: !!process.env.TOUCH })
const errors = []
p.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ' ' + m.text().slice(0, 600)) })
await p.goto(process.env.GAME_URL || 'http://localhost:5199/' + (process.env.QUERY || ''))
await p.waitForFunction(() => window.fosca, null, { timeout: 60000 })
await p.waitForTimeout(1500)
if (name === 'title') await p.screenshot({ path: `shots/${name}.png` })
else {
  await p.click('#start, #resume')
  if (z) await p.evaluate(([z, lift]) => window.fosca.warp(Number(z), Number(lift)), [z, lift])
  if (js) await p.evaluate(js)
  let waited = 0
  for (const at of (process.env.SERIES || '').split(',').filter(Boolean).map(Number)) {
    await p.waitForTimeout((at - waited) * 1000); waited = at
    await p.screenshot({ path: `shots/${name}-${at}.png` })
  }
  await p.waitForTimeout(Math.max(0, Number(seconds) - waited) * 1000)
  await p.screenshot({ path: `shots/${name}.png` })
  console.log(await p.evaluate(() => JSON.stringify({ pearls: window.fosca.items.pearls.length, lev: Math.round(window.fosca.fauna.lev.pos.distanceTo(window.fosca.sub.pos)), pos: window.fosca.sub.pos.toArray().map((n) => Math.round(n)), hull: Math.round(window.fosca.run.hull), power: Math.round(window.fosca.run.power), fps: window.fosca.fps })))
}
console.log([...new Set(errors)].slice(0, 12).join('\n') || 'no errors')
await b.close()
