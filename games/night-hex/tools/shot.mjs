// Screenshots of the same moments every time, for the art critic.   node tools/shot.mjs [name]
// Builds and serves dist/ unless GAME_URL is set. Writes shots/art-*.png.
import { chromium } from 'playwright'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { preview } from 'vite'
mkdirSync('shots', { recursive: true })
let url = process.env.GAME_URL, server
if (!url) { if (!process.env.NO_BUILD) execSync('npm run build', { stdio: 'inherit' }); server = await preview({ preview: { port: 0 }, logLevel: 'error' }); url = server.resolvedUrls.local[0] }
const b = await quiet(chromium).launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, locale: 'ca-ES' })
const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await p.goto(url); await p.waitForFunction(() => window.__game?.state.ready)
await p.waitForTimeout(2500)
// place the witch, aim, settle; every moment through window.__game
const at = async (name, setup, wait = 600) => {
  await p.evaluate(setup); await p.waitForTimeout(wait); await p.screenshot({ path: `shots/art-${name}.png` })
}
await p.evaluate(() => { window.__game.start(0, 3); window.__game.turbo(1) })
await p.waitForTimeout(200)
await at('intro', () => {}, 900)
await p.waitForTimeout(3500)
const place = (x, z, yaw, pitch = 0) => `(() => { const w = window.__game.world; w.player.x = ${x}; w.player.z = ${z}; window.__game.setInput({ yaw: ${yaw}, pitch: ${pitch} }) })()`
await at('gallery-a', place(5, 11, 0, -0.05))
await at('corridor', place(4, 15, -Math.PI / 2, 0))
await at('painting', `(() => { const w = window.__game.world, pc = w.pieces.find((x) => x.id === 'p3'); w.player.x = pc.wx + pc.nx * 2.6; w.player.z = pc.wz + pc.nz * 2.6; window.__game.setInput({ yaw: Math.atan2(-(pc.wx - w.player.x), -(pc.wz - w.player.z)), pitch: -0.1 }) })()`)
await at('statue', `(() => { const w = window.__game.world, pc = w.pieces.find((x) => x.id === 'p7'); w.player.x = pc.wx - 2.5; w.player.z = pc.wz + 2.5; window.__game.setInput({ yaw: Math.atan2(-(pc.wx - w.player.x), -(pc.wz - w.player.z)), pitch: 0.1 }) })()`)
await at('guard', `(() => { const w = window.__game.world, g = w.guards[w.guards.length - 1]; w.player.x = g.x + Math.sin(g.face) * 5; w.player.z = g.z + Math.cos(g.face) * 5; w.player.cloakT = 99; window.__game.setInput({ yaw: Math.atan2(-(g.x - w.player.x), -(g.z - w.player.z)), pitch: 0.05 }) })()`, 900)
await at('cat', `(() => { const w = window.__game.world; w.cat.x = w.player.x - Math.sin(w.player.yaw) * 1.6; w.cat.z = w.player.z - Math.cos(w.player.yaw) * 1.6; window.__game.setInput({ pitch: 0.45 }) })()`)
await at('finger', `(() => { window.__game.setInput({ finger: true, pitch: 0 }) })()`)
console.log(errors.length ? 'errors: ' + errors.join(' | ') : 'no errors')
await b.close(); await server?.close()
