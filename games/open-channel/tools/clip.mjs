// Records the short clip for the home page: the forest at night, the torch, and someone standing at the edge of the beam.
// node tools/clip.mjs  ->  art/open-channel.mp4 and art/open-channel.jpg (needs ffmpeg and the dev server on :5205, or GAME_URL)
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { scratch } from '../../../skills/make-game/template/dev/scratch.mjs'
const dir = scratch('open-channel-clip'), out = new URL('../art/', import.meta.url).pathname
const seconds = Number(process.env.SECONDS || 10)
const b = await quiet(chromium).launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] })
const context = await b.newContext({ locale: 'en-GB', viewport: { width: 1080, height: 720 }, recordVideo: { dir, size: { width: 1080, height: 720 } } })
const p = await context.newPage()
const began = Date.now()
await p.goto(process.env.GAME_URL || 'http://localhost:5205/?panel=0')
await p.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60000 })
await p.evaluate(() => { localStorage.clear(); window.__game.start(3); window.__game.autopilot({ choices: { seven: 1, ona: 1 } }); window.__game.turbo(8) })
// fast-forward to the way out, when someone follows you, then play it at normal speed until the torch finds it
await p.waitForFunction(() => window.__game.state.objective === 'follow', null, { timeout: 240000, polling: 50 })
await p.evaluate(() => { window.__game.turbo(1); for (const id of ['obj', 'hint', 'prompt']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden' } })
// the clip is centred on the first time the torch finds it
await p.waitForFunction(() => window.__game.state.figureVisible, null, { timeout: 180000, polling: 50 })
const start = Math.max(0, (Date.now() - began) / 1000 - seconds * 0.45)
await p.waitForTimeout(seconds * 550 + 800)
await context.close()
await b.close()
const webm = join(dir, readdirSync(dir).find((f) => f.endsWith('.webm')))
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(start), '-t', String(seconds), '-i', webm, '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '30', '-preset', 'slow', '-r', '24', '-movflags', '+faststart', out + 'open-channel.mp4'])
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(Math.min(4, seconds / 2)), '-i', out + 'open-channel.mp4', '-frames:v', '1', '-q:v', '4', out + 'open-channel.jpg'])
console.log('wrote art/open-channel.mp4 and art/open-channel.jpg')
