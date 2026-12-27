// Pictures of the running game, for whoever is building it.   node tools/peek.mjs <out folder> <script.mjs>|<case> [WxH]
import { chromium } from '@playwright/test'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { mkdirSync } from 'node:fs'
const [out, size = '1280x720', js = ''] = process.argv.slice(2), [w, h] = size.split('x').map(Number); mkdirSync(out, { recursive: true })
const b = await quiet(chromium).launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] }), p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 2 : 1, hasTouch: w < 700 || h < 480, locale: process.env.LOCALE ?? 'ca-ES' })
// Without its socket the dev server cannot reload the page in the middle of somebody else's edit.
await p.addInitScript(() => { window.WebSocket = class { addEventListener() {} removeEventListener() {} send() {} close() {} } })
p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()) })
await p.goto(process.env.GAME_URL ?? 'http://localhost:5191/'); await p.waitForFunction(() => window.__game?.state.ready)
const shot = async (n) => { await p.screenshot({ path: `${out}/${n}.png` }); console.log(`${out}/${n}.png`) }, wait = (ms) => p.waitForTimeout(ms), look = () => p.waitForFunction(() => window.__game.state.mode === 'look', null, { timeout: 40000 }), g = (f, a) => p.evaluate(f, a)
await new (Object.getPrototypeOf(async () => {}).constructor)('p', 'shot', 'wait', 'look', 'g', js || 'await wait(1500); await shot("a")')(p, shot, wait, look, g); await b.close()
