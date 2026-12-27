// Downloads the CC0 textures of the cellar from Poly Haven (https://polyhaven.com/license), and draws the leather mat out of one of them:
// tinted, scratched, with its stitching. Re-run to rebuild src/assets/tex.
//   node tools/fetch-tex.mjs          needs network, cwebp and the game's own Playwright
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { scratch } from '../../../skills/make-game/template/dev/scratch.mjs'

const TEXTURES = { wood: ['rough_wood', 1024, 74], stone: ['stone_brick_wall_001', 768, 62], leather: ['fabric_leather_02', 0, 0] } // name: [asset, side in the game, quality]
const tmp = scratch('loaded-polyhaven'), out = 'src/assets/tex'
mkdirSync(out, { recursive: true })
const pack = (from, name, side, q) => execFileSync('cwebp', ['-quiet', '-q', String(q), '-resize', String(side), String(side), from, '-o', join(out, name + '.webp')])
const raw = {}
for (const [name, [id, side, q]] of Object.entries(TEXTURES)) {
  const maps = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json()
  for (const [map, key] of [['col', 'Diffuse'], ['nor', 'nor_gl']]) {
    const file = join(tmp, `${id}_${map}.jpg`)
    if (!existsSync(file)) { const r = await fetch(maps[key]['1k'].jpg.url); if (!r.ok) throw new Error(`${id} ${map}: ${r.status}`); writeFileSync(file, Buffer.from(await r.arrayBuffer())) }
    raw[`${name}_${map}`] = file; if (side) pack(file, `${name}_${map}`, side, q)
  }
}

// ---------- the mat ----------
const url = (f) => 'data:image/jpeg;base64,' + readFileSync(f).toString('base64')
const browser = await quiet(chromium).launch(), page = await browser.newPage()
const mat = await page.evaluate(async ([col, nor]) => {
  const N = 1024, img = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i }
  const sheet = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c.getContext('2d', { willReadFrequently: true }) }
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  // The hide without its seam: the part to the right of it.
  const lay = async (src) => { const g = sheet(), i = await img(src), x = i.width * 0.42; g.drawImage(i, x, 0, i.width - x, i.height * 0.62, 0, 0, N, N); return g }
  const hide = await lay(col), bumps = await lay(nor), soft = sheet(); soft.filter = 'blur(26px)'; soft.drawImage(hide.canvas, 0, 0)
  // Height: creases, old cuts, and the thread standing up along the edge.
  const h = sheet(); h.fillStyle = '#808080'; h.fillRect(0, 0, N, N); const cuts = sheet()
  const crease = (pts, w, dark) => { h.lineWidth = w; h.strokeStyle = dark; h.filter = `blur(${w * 0.45}px)`; h.beginPath(); h.moveTo(...pts[0]); h.quadraticCurveTo(...pts[1], ...pts[2]); h.stroke(); h.filter = 'none' }
  for (const [a, b, c] of [[[0, 330], [420, 300], [1024, 372]], [[640, 0], [600, 430], [676, 1024]], [[120, 1024], [230, 820], [90, 610]], [[1024, 760], [880, 800], [810, 1024]]]) { crease([a, b, c], 15, 'rgba(60,60,60,.5)'); crease([a, b, c].map(([x, y]) => [x + 7, y + 8]), 9, 'rgba(190,190,190,.4)') }
  cuts.lineCap = 'round'
  for (let i = 0; i < 150; i++) {
    const x = rnd() * N, y = rnd() * N, a = rnd() * 6.3, l = 20 + rnd() ** 3 * 260, bend = (rnd() - 0.5) * l * 0.3, w = 0.5 + rnd() * 1.1
    for (const [g, style, lw] of [[cuts, `rgba(255,255,255,${0.12 + rnd() * 0.5})`, w], [h, 'rgba(30,30,30,.4)', w + 0.8]]) { g.strokeStyle = style; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 - Math.sin(a) * bend, y + Math.sin(a) * l / 2 + Math.cos(a) * bend, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke() }
  }
  const thread = sheet(), IN = 30, STEP = 16 // the stitches: how far from the edge, and how long
    for (let side = 0; side < 4; side++) for (let d = IN; d < N - IN; d += STEP) {
    if (rnd() < 0.045) continue // a few have gone
    const off = IN + Math.sin(d * 0.021 + side) * 2.5 + (rnd() - 0.5) * 2, at = (k, o) => (side === 0 ? [k, o] : side === 1 ? [k, N - o] : side === 2 ? [o, k] : [N - o, k])
    const a = at(d, off - 1.5), b = at(d + STEP * 0.6, off + 1.5)
    for (const [g, c, w] of [[h, '#3a3a3a', 8], [h, '#e0e0e0', 3.4], [thread, '#fff', 3.4]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke() }
  }
  const px = (g) => g.getImageData(0, 0, N, N), A = px(hide), S = px(soft), B = px(bumps), H = px(h).data, C = px(cuts).data, T = px(thread).data
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), cl = (v) => Math.min(1, Math.max(0, v)), lum = (D, i) => (D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11) / 255
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, l = lum(A.data, i), m = lum(S.data, i), edge = Math.min(x, y, N - 1 - x, N - 1 - y)
    let c = mix([62, 30, 84], [150, 82, 176], cl((m - 0.36) * 3.4)); c = c.map((v) => v * (0.62 + cl((l - m) * 4 + 0.5) * 0.76))
    const wear = cl((l - m) * 9 - 0.35) * 0.55 + (C[i + 3] / 255) * 0.62 + cl(1 - edge / 11) * 0.5 * (0.4 + l)
    c = mix(c, [186, 128, 104], cl(wear)); c = mix(c, [70, 36, 84], cl(1 - Math.abs(edge - 30) / 11) * 0.35); c = mix(c, [176, 128, 96], T[i + 3] / 255 * 0.85)
    A.data[i] = c[0]; A.data[i + 1] = c[1]; A.data[i + 2] = c[2]; A.data[i + 3] = 255
    const at = (X, Y) => H[(Math.min(N - 1, Math.max(0, Y)) * N + Math.min(N - 1, Math.max(0, X))) * 4]
    B.data[i] = Math.min(255, Math.max(0, B.data[i] + (at(x - 1, y) - at(x + 1, y)) * 0.8)); B.data[i + 1] = Math.min(255, Math.max(0, B.data[i + 1] - (at(x, y - 1) - at(x, y + 1)) * 0.8)); B.data[i + 3] = 255
  }
  hide.putImageData(A, 0, 0); bumps.putImageData(B, 0, 0); return [hide.canvas.toDataURL('image/png'), bumps.canvas.toDataURL('image/png')]
}, [url(raw.leather_col), url(raw.leather_nor)])
await browser.close()
mat.forEach((d, i) => { const f = join(tmp, `mat${i}.png`); writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); pack(f, i ? 'mat_nor' : 'mat_col', 1024, 74) })
const all = ['wood_col', 'wood_nor', 'stone_col', 'stone_nor', 'mat_col', 'mat_nor'].map((n) => [n, statSync(join(out, n + '.webp')).size])
for (const [n, b] of all) console.log(n.padEnd(12), Math.round(b / 1024) + ' KB'); console.log('total', Math.round(all.reduce((a, [, b]) => a + b, 0) / 1024) + ' KB')
