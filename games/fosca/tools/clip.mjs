// Records the short clip the home page shows: the sub flying the twilight canyon, no HUD.
// node tools/clip.mjs  ->  ../../site/public/games/dive.mp4 and dive.jpg (needs ffmpeg and the dev server)
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { scratch } from '../../../skills/make-game/template/dev/scratch.mjs'
const dir = scratch('fosca-clip'), out = new URL('../../../site/public/games/', import.meta.url).pathname
const b = await quiet(chromium).launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] })
const context = await b.newContext({ viewport: { width: 1080, height: 720 }, recordVideo: { dir, size: { width: 1080, height: 720 } } })
const p = await context.newPage()
const began = Date.now()
await p.goto(process.env.GAME_URL || 'http://localhost:5199/')
await p.waitForFunction(() => window.fosca)
await p.click('#start')
await p.evaluate(() => {
  const f = window.fosca
  for (const id of ['hud', 'overlay']) document.getElementById(id).style.display = 'none'
  f.save.beacons = 2; f.items.restore([], [], 2); f.warp(344, 24)
  // the same simple pilot as the playtest: chase the nearest pearl ahead
  const held = new Set()
  const key = (code, down) => { if (down === held.has(code)) return; down ? held.add(code) : held.delete(code); window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code })) }
  const tick = () => {
    const pos = f.sub.pos
    let best = null, bd = 1e9
    for (const q of f.items.pearls) { if (q.taken || q.p.z < pos.z + 4) continue; const d = q.p.distanceTo(pos); if (d < bd) { bd = d; best = q.p } }
    if (best) {
      let turn = Math.atan2(best.x - pos.x, best.z - pos.z) - f.sub.state.yaw
      turn = Math.atan2(Math.sin(turn), Math.cos(turn))
      key('KeyA', turn > 0.1); key('KeyD', turn < -0.1); key('KeyW', true)
      key('Space', best.y - pos.y > 1); key('KeyC', best.y - pos.y < -1)
    }
    requestAnimationFrame(tick)
  }
  tick()
})
await p.waitForTimeout(1500)
const start = (Date.now() - began) / 1000
await p.waitForTimeout(8600)
await context.close()
await b.close()
const webm = join(dir, readdirSync(dir).find((f) => f.endsWith('.webm')))
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(start), '-t', '8', '-i', webm, '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '32', '-preset', 'slow', '-r', '20', '-movflags', '+faststart', out + 'dive.mp4'])
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '2', '-i', out + 'dive.mp4', '-frames:v', '1', '-q:v', '4', out + 'dive.jpg'])
console.log('wrote dive.mp4 and dive.jpg')
