// Plays the same fight on a clock of our own, frame by frame, so nothing depends on how fast this computer is.
//   node dev/hit/film.mjs <url> <out folder> <today|new> [scene] [seconds] [--png]
// Writes frames.raw (480x270 RGB), log.json (one line per frame and per event) and, with --png, nothing else.
import { chromium } from '@playwright/test'
import { quiet } from '../../../../skills/make-game/template/dev/quiet.mjs'
import { mkdirSync, openSync, writeSync, closeSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [url, out, hit, scene = 'ghouls', seconds = '12', extra = ''] = process.argv.slice(2), HZ = Number(process.env.HZ ?? 60)
mkdirSync(out, { recursive: true })
const b = await quiet(chromium).launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] })
const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 })
p.on('pageerror', (e) => console.error('page error', e.message))
if (process.env.CALM) await p.emulateMedia({ reducedMotion: "reduce" })
await p.addInitScript(() => { // our own clock
  let now = 0, todo = []; performance.now = () => now
  window.requestAnimationFrame = (f) => todo.push(f)
  window.__tick = (ms) => { now += ms; const l = todo; todo = []; for (const f of l) f(now) }
  let s = 12345; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647 // looks only, but the same looks both times
})
await p.goto(`${url}?hit=${hit}${extra}`); await p.waitForFunction(() => window.__game)
await p.waitForTimeout(1500); await p.evaluate(() => { for (let i = 0; i < 5; i++) window.__tick(16.667) })
await p.evaluate(([scene]) => window.__game.hit.scene(scene), [scene])
const fd = openSync(join(out, 'frames.raw'), 'w'), log = []
const n = Math.round(Number(seconds) * HZ)
let size = null
for (let i = 0; i < n; i += 30) {
  const part = await p.evaluate(([from, count, ms]) => {
    const c = document.getElementById('game'), g = window.__game, rows = []; let all = null
    for (let k = 0; k < count; k++) {
      window.__tick(ms); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      all ??= new Uint8Array(c.width * c.height * 3 * count); const o = k * c.width * c.height * 3
      for (let a = 0, b = 0; a < d.length; a += 4, b += 3) { all[o + b] = d[a]; all[o + b + 1] = d[a + 1]; all[o + b + 2] = d[a + 2] }
      const w = g.world, h = w.hero
      rows.push({ f: from + k, w: w.time, cam: [g.hit.cam.x, g.hit.cam.y], at: g.hit.at(), hero: [h.x, h.y], hp: h.hp, flashed: [g.hit.flashes.at.length, g.hit.flashes.refused], hurt: h.hurtT > 0.12, move: h.attack?.move, foes: w.foes.map((f) => [f.id, f.kind, +f.x.toFixed(1), +f.y.toFixed(1), f.hp, f.state]), events: g.hit.events.splice(0) })
    }
    let s = ''; for (let a = 0; a < all.length; a += 32768) s += String.fromCharCode.apply(null, all.subarray(a, a + 32768))
    return { rows, size: [c.width, c.height], data: btoa(s) }
  }, [i, Math.min(30, n - i), 1000 / HZ])
  size = part.size; log.push(...part.rows); writeSync(fd, Buffer.from(part.data, 'base64'))
}
closeSync(fd); writeFileSync(join(out, 'log.json'), JSON.stringify({ hz: HZ, size, hit, scene, rows: log })); await b.close()
console.log(out, size, log.length, 'frames, world time', (log.at(-1).w - log[0].w).toFixed(2))
