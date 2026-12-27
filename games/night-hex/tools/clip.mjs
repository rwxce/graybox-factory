// Records the short film for the home page: the witch traces a hex, a guard looks at the piece and runs.
// node tools/clip.mjs  ->  art/night-hex.mp4 and art/night-hex.jpg (needs ffmpeg; builds and serves dist/ unless GAME_URL is set)
import { execFileSync, execSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { preview } from 'vite'
import { scratch } from '../../../skills/make-game/template/dev/scratch.mjs'
const dir = scratch('night-hex-clip'), out = new URL('../art/', import.meta.url).pathname
const seconds = Number(process.env.SECONDS || 10)
let url = process.env.GAME_URL, server
if (!url) { if (!process.env.NO_BUILD) execSync('npm run build', { stdio: 'inherit' }); server = await preview({ preview: { port: 0 }, logLevel: 'error' }); url = server.resolvedUrls.local[0] }
const b = await quiet(chromium).launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] })
const context = await b.newContext({ locale: 'en-GB', viewport: { width: 1080, height: 720 }, recordVideo: { dir, size: { width: 1080, height: 720 } } })
const p = await context.newPage()
const began = Date.now()
await p.goto(url + '?panel=0')
await p.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60000 })
// Seed 7: the scripted witch waits in the dark by a painting she hexed, and at 27 s the guard posted there looks at it and screams (the sim is
// deterministic, so it is the same every time). Three seconds before, she stops and turns to watch him.
await p.evaluate(() => {
  localStorage.clear(); const g = window.__game; g.autopilot(true); g.start(0, 7); g.turbo(1)
  let watching = false
  const tick = () => {
    const w = g.world
    if (!watching && w.time >= 23.7) { watching = true; g.autopilot(false); g.setInput({ mx: 0, mz: 0, run: false, finger: false, use: false, hex: false }) }
    if (watching) {
      const guard = w.guards[0], yaw = Math.atan2(-(guard.x - w.player.x), -(guard.z - w.player.z))
      let d = yaw - w.player.yaw; d = Math.atan2(Math.sin(d), Math.cos(d))
      g.setInput({ yaw: w.player.yaw + d * 0.12, pitch: w.player.pitch * 0.9 })
    }
    if (w.phase === 'play') requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})
await p.waitForFunction(() => window.__game.state.stats.scares > 0, null, { timeout: 300000, polling: 50 })
const scare = (Date.now() - began) / 1000
await p.waitForTimeout(2200)
await context.close(); await b.close(); await server?.close()
const start = Math.max(0, scare - (seconds - 2))
const webm = join(dir, readdirSync(dir).find((f) => f.endsWith('.webm')))
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(start), '-t', String(seconds), '-i', webm, '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '30', '-preset', 'slow', '-r', '24', '-movflags', '+faststart', out + 'night-hex.mp4'])
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(seconds - 3.4), '-i', out + 'night-hex.mp4', '-frames:v', '1', '-q:v', '4', out + 'night-hex.jpg'])
console.log(`wrote art/night-hex.mp4 and art/night-hex.jpg (scare at ${scare.toFixed(1)} s)`)
