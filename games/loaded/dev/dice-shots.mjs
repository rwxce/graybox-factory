// Pictures of the dice on the real graphics card, into shots/dice/.   node dev/dice-shots.mjs [sheet|strips|webkit]...
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, webkit } from '@playwright/test'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { createServer } from 'vite'

const root = join(import.meta.dirname, '..'), out = join(root, 'shots/dice'), what = process.argv.slice(2), want = (x) => !what.length || what.includes(x)
mkdirSync(out, { recursive: true })
const server = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1' } }); await server.listen()
const browser = what.includes('webkit') ? await quiet(webkit).launch() : await quiet(chromium).launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] })
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } }); page.on('pageerror', (e) => console.log('error', e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text()))
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/dev/dice.html`); await page.waitForFunction(() => window.labReady, null, { timeout: 60000 })
  const save = async (name, data) => { writeFileSync(join(out, name), Buffer.from(data.split(',')[1], 'base64')); console.log(join(out, name)) }
  const tag = what.includes('webkit') ? 'webkit-' : ''
  if (want('sheet') || tag) for (const [name, turn] of [['sheet.png', 0.35], ['sheet-side.png', -0.75]]) await save(tag + name, await page.evaluate((turn) => {
    const n = lab.count(), cols = 6, W = 374, H = 520, sheet = Object.assign(document.createElement('canvas'), { width: cols * W, height: Math.ceil(n / cols) * H }), x = sheet.getContext('2d'); x.fillStyle = '#1d1420'; x.fillRect(0, 0, sheet.width, sheet.height); x.fillStyle = '#efe3c8'; x.font = '22px system-ui'
    for (let k = 0; k < n; k++) { const ox = (k % cols) * W, oy = Math.floor(k / cols) * H, name = lab.kind(k, 220, 1, turn); x.drawImage(document.querySelector('canvas'), ox, oy); lab.kind(k, 60, 1, turn); x.drawImage(document.querySelector('canvas'), ox + 10, oy + 390); lab.kind(k, 60, 2, turn); x.drawImage(document.querySelector('canvas'), ox + 140, oy + 382, 204, 204 * 0.66 + 0); x.fillText(name, ox + 12, oy + 30) }
    return sheet.toDataURL('image/png')
  }, turn))
  if (want('strips') && !tag) for (const [name, o] of [['strip-five', { n: 5, seed: 3 }], ['strip-lead', { n: 2, seed: 4, heavy: [true, false] }], ['strip-kept', { n: 3, seed: 7, keep: [[-2.6, 2.2], [1.3, 2.2]] }], ['strip-his', { n: 5, seed: 9, size: 0.7 }], ['strip-drawn', { n: 5, seed: 3, tries: 0 }]]) {
    const r = await page.evaluate(({ o }) => {
      const N = 24, cols = 6, w = 400, h = 330, info = lab.throw({ ...o, w, h, ratio: 1 }), s = o.size ? 1.1 : 1.6, sheet = Object.assign(document.createElement('canvas'), { width: cols * w, height: (N / cols) * h }), x = sheet.getContext('2d'); x.fillStyle = '#efe3c8'; x.font = '18px system-ui'
      for (let k = 0; k < N; k++) { const t = (s * (k + 1)) / N; lab.at(t); x.drawImage(document.querySelector('canvas'), (k % cols) * w, Math.floor(k / cols) * h); x.fillText(t.toFixed(2), (k % cols) * w + 8, Math.floor(k / cols) * h + 24) }
      return { url: sheet.toDataURL('image/png'), check: info.check, tries: info.tries, hits: info.hits.length, info: lab.info() }
    }, { o })
    await save(name + '.png', r.url); console.log(JSON.stringify({ ...r, url: undefined }))
  }
} finally { await browser.close(); await server.close() }
