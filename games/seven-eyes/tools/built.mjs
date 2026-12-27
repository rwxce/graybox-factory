// The one-file build, opened from disk in Chromium and in Safari's engine: does it draw, answer a finger and play a case?   node tools/built.mjs [out folder]
import { chromium, webkit } from '@playwright/test'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const file = resolve(import.meta.dirname, '../dist/SevenEyes.html'), out = process.argv[2] ?? '/tmp/seven-eyes-built'; mkdirSync(out, { recursive: true }); let bad = 0
if (!existsSync(file)) { console.log('no build yet: npm run build'); process.exit(1) }
const check = (ok, what) => { if (!ok) { bad++; console.log('  FAILS:', what) } }
await Promise.all([['chromium', chromium, { channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] }], ['webkit', webkit, {}]].map(async ([name, engine, o]) => {
  let b; try { b = await quiet(engine).launch(o) } catch (e) { console.log(`${name}: not on this computer (${String(e.message).split('\n')[0]})`); if (name === 'chromium') bad++; return }
  const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await c.newPage(), errors = [], asked = []; p.setDefaultTimeout(30000)
  p.on('pageerror', (e) => errors.push(e.message)); p.on('request', (r) => { if (/^https?:/.test(r.url())) asked.push(r.url()) })
  await p.goto(pathToFileURL(file).href + '?lang=ca'); await p.waitForFunction(() => window.__game?.state.ready); await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/${name}-title.png` })
  await p.evaluate(() => { __game.table.speed = 20 }); await p.locator('.choices .main').tap(); await p.waitForFunction(() => __game.state.screen === 'orders', null, { timeout: 60000 }).catch(() => check(false, `${name}: the orders never come`)); await p.waitForTimeout(400); await p.locator('.orders .main').tap(); await p.waitForFunction(() => __game.state.mode === 'look')
  await p.evaluate(() => { const r = __game.table.def.rungs[0].proofs[0]; __game.table.seek((r.from + r.to) / 2) }); await p.waitForTimeout(700)
  const at = await p.evaluate(() => { const r = __game.table.def.rungs[0].proofs[0], e = document.querySelector('#stage').getBoundingClientRect(), k = __game.table.stage.boxes().find((x) => x.id === r.thing); return k && { x: e.left + (k.x + k.w / 2) * e.width, y: e.top + (k.y + k.h / 2) * e.height } })
  check(!!at, `${name}: the proof is on the stage`); if (at) await p.touchscreen.tap(at.x, at.y); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}-case.png` }); check(await p.evaluate(() => !!__game.state.pointed), `${name}: a finger points`)
  await p.locator('#show').tap(); await p.waitForFunction(() => __game.state.rung === 1).catch(() => check(false, `${name}: the excuse falls`)); check(!(await p.locator('#control-panel').count()), `${name}: no developer panel`)
  const d = await p.evaluate(() => { const s = document.querySelector('#stage'), q = document.createElement('canvas'); q.width = q.height = 32; __game.table.stage.draw(); const g = q.getContext('2d'); g.drawImage(s, 0, 0, 32, 32); const v = g.getImageData(0, 0, 32, 32).data; let lo = 255, hi = 0; for (let i = 0; i < v.length; i += 4) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]) } return hi - lo }); check(d > 60, `${name}: the stage is drawn (${d})`)
  check(!errors.length, `${name}: ${errors.join('; ')}`); check(!asked.length, `${name}: asks the network for ${asked[0]}`); await b.close(); console.log(`${name}: played from one file`)
}))
console.log(`${(statSync(file).size / 1e6).toFixed(1)} MB`); process.exit(bad ? 1 : 0)
