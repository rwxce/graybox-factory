// The short film of the home page, 11 seconds that start on play: Martina is caught, a crib goes wrong, coffee gets salt. It never shows the last case.
// node tools/clip.mjs [ca|es|en] [WxH] [out.mp4]      needs ffmpeg and a build or GAME_URL
import { chromium } from '@playwright/test'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const [lang = 'ca', size = '1280x720', out = join(tmpdir(), `seven-eyes-${lang}.mp4`)] = process.argv.slice(2), [width, height] = size.split('x').map(Number)
/** for = seconds on screen; at = where the scene is; then what the hand does, at which second of the shot. */
export const SHOTS = [
  { for: 5.6, at: ['canelons', { room: 'kitchen', t: 7.4, rung: 1, play: true }], hand: [[0, 'over', 'martina'], [1.1, 'point', 'martina'], [2, 'show']] },
  { for: 2.8, at: ['gat', { room: 'living', t: 11.2, rung: 0, play: true }], hand: [] },
  { for: 2.6, at: ['junts', { room: 'dining', t: 10.4, rung: 0, play: true }], hand: [] },
]
const url = (process.env.GAME_URL ?? 'file://' + fileURLToPath(new URL('../dist/SevenEyes.html', import.meta.url))) + `?lang=${lang}&auto`, dir = mkdtempSync(join(tmpdir(), 'seven-eyes-'))
const b = await quiet(chromium).launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] }), c = await b.newContext({ viewport: { width, height }, recordVideo: { dir, size: { width, height } } }), p = await c.newPage(), began = Date.now()
await p.goto(url); await p.waitForFunction(() => window.__game?.state.ready); const wait = (ms) => p.waitForTimeout(Math.max(0, ms))
// Every picture is loaded once before the film, so no cut waits.
for (const s of SHOTS) { await p.evaluate((a) => window.__game.at(...a), s.at); await wait(500) }
let start = 0
for (const s of SHOTS) {
  await p.evaluate((a) => window.__game.at(...a), s.at); if (!start) start = Date.now() - began; const t0 = Date.now()
  for (const [t, what, id] of s.hand) {
    await wait(t * 1000 - (Date.now() - t0)); if (what === 'show') { await p.click('#show'); continue }
    const at = await p.evaluate((id) => { const q = window.__game.table.stage.boxes().find((x) => x.id === id), r = document.querySelector('#stage').getBoundingClientRect(); return [r.x + (q.x + q.w / 2) * r.width, r.y + (q.y + q.h * 0.45) * r.height] }, id)
    await p.mouse.move(...at, { steps: 18 }); if (what === 'point') await p.mouse.click(...at)
  }
  await wait(s.for * 1000 - (Date.now() - t0))
}
await c.close(); await b.close()
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(start / 1000 + 0.12), '-t', '10.9', '-i', join(dir, readdirSync(dir)[0]), '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-r', '30', '-movflags', '+faststart', out])
console.log(out)
