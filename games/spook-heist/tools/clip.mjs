// Records the short clip the home page shows: a chain of scares going off across the three floors of the
// Egyptian room, guards running, played by the scripted player (tools/bot.mjs). No menus.
// node tools/clip.mjs  ->  art/clip.mp4 and art/clip.jpg   (needs ffmpeg and `npm run dev -- --port 5233`)
// ROOM=0..3 PLAN=allStars SECONDS=10 W=1080 H=720 GAME_URL=... change what it films.
// STILLS=0.5:shot-egypt,3:after saves art/<name>.png that many seconds after the first scare; NOCLIP=1 skips the video.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const room = Number(process.env.ROOM ?? 0), plan = process.env.PLAN || 'allStars', seconds = Number(process.env.SECONDS || 10)
const W = Number(process.env.W || 1080), H = Number(process.env.H || 720)
const dir = mkdtempSync(join(tmpdir(), 'spook-clip-')), out = new URL('../art/', import.meta.url).pathname
const b = await chromium.launch()
const context = await b.newContext({ viewport: { width: W, height: H }, recordVideo: { dir, size: { width: W, height: H } } })
const p = await context.newPage()
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
const began = Date.now()
await p.goto(process.env.GAME_URL || 'http://localhost:5233/?panel=0')
await p.waitForFunction(() => window.__game)
await p.evaluate(() => document.fonts.ready)
await p.addScriptTag({ type: 'module', content: readFileSync(new URL('./bot.mjs', import.meta.url), 'utf8') })
await p.waitForFunction(() => globalThis.SpookBot)
// fast-forward the scripted player to the moment it decides the chain will work
await p.evaluate(([room, plan]) => new Promise((done) => {
  const g = window.__game
  g.start(room); g.skip()
  for (const id of ['hint', 'prompt', 'queue']) document.getElementById(id).style.visibility = 'hidden'
  const bot = globalThis.SpookBot.makeBot(g.level, plan)
  g.drive((v) => bot.decide(v, g.forecast, g.simulate))
  g.speed = 40
  const wait = () => {
    if (bot.log.some((l) => l.startsWith('chain at'))) { g.speed = 1; return done() }
    requestAnimationFrame(wait)
  }
  requestAnimationFrame(wait)
}), [room, plan])
// start filming just before the first trap goes off
await p.waitForFunction(() => window.__game.state.chain.length > 0, null, { timeout: 60000 }).catch(() => {})
const start = Math.max(0, (Date.now() - began) / 1000 - 2)
let waited = 0
for (const [at, name] of (process.env.STILLS || '').split(',').filter(Boolean).map((x) => x.split(':')).sort((a, b) => a[0] - b[0])) {
  await p.waitForTimeout(Math.max(0, Number(at) - waited) * 1000); waited = Number(at)
  await p.screenshot({ path: out + name + '.png' })
}
await p.waitForTimeout(Math.max(0, seconds - 2 - waited) * 1000)
await context.close()
await b.close()
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
if (process.env.NOCLIP) { console.log('stills saved'); process.exit(0) }
const webm = join(dir, readdirSync(dir).find((f) => f.endsWith('.webm')))
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(start), '-t', String(seconds), '-i', webm, '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '30', '-preset', 'slow', '-r', '25', '-movflags', '+faststart', out + 'clip.mp4'])
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(Math.min(4, seconds / 2)), '-i', out + 'clip.mp4', '-frames:v', '1', '-q:v', '3', out + 'clip.jpg'])
console.log(`wrote art/clip.mp4 (${seconds} s) and art/clip.jpg`)
