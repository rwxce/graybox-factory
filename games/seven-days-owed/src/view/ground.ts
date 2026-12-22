// The level's floor and walls, painted once when the hero enters: ground with variants, paths with ragged edges, walls with height.
import { TILE, type Level } from '../sim/core.ts'
import { loaded, look, sheet } from './assets.ts'
import { bayer, hash, layer, noise, type RGB } from './pal.ts'

export const biomes = ['village', 'graveyard', 'marsh', 'wood', 'crypt', 'moor', 'court']
export type Baked = { level: Level; age: number; floor: HTMLCanvasElement; walls: HTMLCanvasElement; rows: boolean[] }
const T = TILE
export const TALL = 24 // fixed: how high a wall stands, in the art's pixels
export const STRIP = T + TALL

// Colour of one pixel of the level: from the biome's big textures (128 px, no visible repeat), else its 16 px tiles, else grey.
function reader(name: string) {
  const s = sheet('world/' + name); if (!s) return null
  const pic = look(s, 'base'), c = layer(pic.width, pic.height); c.drawImage(pic, 0, 0)
  const d = c.getImageData(0, 0, pic.width, pic.height).data, w = pic.width, h = pic.height
  return (x: number, y: number): RGB => { const i = ((((y % h) + h) % h) * w + (((x % w) + w) % w)) * 4; return [d[i], d[i + 1], d[i + 2]] }
}
function pixels(biome: string): (col: number, x: number, y: number) => RGB {
  const small = tiles(biome), [g, p, t, f] = ['ground', 'path', 'walltop', 'wallfront'].map((n) => reader(`${n}.${biome}`))
  return (col, x, y) => (col < 6 ? g?.(x, y) : col < 8 ? p?.(x, y) : col < 12 ? t?.(x, y) : f?.(x, y)) ?? small(col, x, y)
}
function tiles(biome: string): (col: number, x: number, y: number) => RGB {
  const s = sheet('world/tiles'), row = Math.max(0, biomes.indexOf(biome))
  if (!s) return (col, x, y) => {
    const n = hash(x + col * 31, y + row * 57), b = col < 6 ? 84 : col < 8 ? 118 : col < 12 ? 52 : 98
    const brick = col >= 12 && (y % 8 === 7 || (x + (y >> 3) * 5) % 11 === 0) ? -34 : 0
    const v = b + brick + (n > 0.86 ? 12 : n < 0.12 ? -10 : 0) + (col >= 12 && y < 2 ? 34 : 0); return [v, v, v + 8]
  }
  const pic = look(s, 'base'), c = layer(pic.width, pic.height); c.drawImage(pic, 0, 0)
  const rows = Math.max(1, Math.floor(pic.height / T)), d = c.getImageData(0, 0, pic.width, pic.height).data, top = (row % rows) * T
  return (col, x, y) => { const i = ((top + (y & 15)) * pic.width + col * T + (x & 15)) * 4; return [d[i], d[i + 1], d[i + 2]] }
}

export function bake(l: Level): Baked {
  const w = l.w * T, h = l.h * T, px = pixels(l.biome), fc = layer(w, h), im = fc.createImageData(w, h), d = im.data
  const solid = (x: number, y: number) => x < 0 || y < 0 || x >= l.w || y >= l.h || l.solid[y * l.w + x] > 0
  const isPath = (x: number, y: number) => (l.ground[Math.max(0, Math.min(l.h - 1, y)) * l.w + Math.max(0, Math.min(l.w - 1, x))] === 6 || l.ground[Math.max(0, Math.min(l.h - 1, y)) * l.w + Math.max(0, Math.min(l.w - 1, x))] === 7 ? 1 : 0)
  // the lightest and darkest colours of this ground, for the tufts
  const tones: RGB[] = []; for (let i = 0; i < 256; i += 3) tones.push(px(i % 2, i & 15, i >> 4))
  tones.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2])
  const lite = tones[Math.floor(tones.length * 0.95)], deep = tones[Math.floor(tones.length * 0.06)]
  const set = (x: number, y: number, c: RGB, k = 1) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; d[i] = Math.min(255, c[0] * k); d[i + 1] = Math.min(255, c[1] * k); d[i + 2] = Math.min(255, c[2] * k); d[i + 3] = 255 }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const tx = x >> 4, ty = y >> 4, g = l.ground[ty * l.w + tx]
    // how much path is around this pixel, smoothed between tile centres and roughened, so its edge never follows the grid
    const gx = (x - 7.5) / T, gy = (y - 7.5) / T, x0 = Math.floor(gx), y0 = Math.floor(gy), u = gx - x0, v = gy - y0
    const p = (isPath(x0, y0) * (1 - u) + isPath(x0 + 1, y0) * u) * (1 - v) + (isPath(x0, y0 + 1) * (1 - u) + isPath(x0 + 1, y0 + 1) * u) * v
    const edge = p <= 0 ? 0 : p + (noise(x / 5, y / 5) - 0.5) * 0.5 + (hash(x, y) - 0.5) * 0.14
    const path = p > 0 && edge > 0.46, col = path ? (g === 7 || (g !== 6 && hash(tx, ty) > 0.6) ? 7 : 6) : g < 6 ? g : hash(tx, ty) > 0.8 ? 1 : 0
    let c = px(col, x, y)
    // broad patches of light and dark in three steps, so the repeat of the tiles does not show
    const patch = Math.floor(noise(x / 52 + 9, y / 40) * 2.4 + noise(x / 17, y / 15) * 0.7 + bayer(x, y) * 0.55)
    let k = [1.2, 1.4, 1.6, 1.8][Math.max(0, Math.min(3, patch))]
    if (p > 0 && !path && edge > 0.36) k *= 0.82 // the path lies a little lower: a dark lip around it
    // walls darken the floor at their foot
    const up = solid(tx, ty - 1) ? y & 15 : 99, left = solid(tx - 1, ty) ? x & 15 : 99, right = solid(tx + 1, ty) ? 15 - (x & 15) : 99
    const near = Math.min(up, left * 1.6, right * 2); if (near < 9 && near / 9 < 0.25 + bayer(x, y) * 0.75) k *= near < 3 ? 0.55 : 0.7
    set(x, y, c, k)
  }
  // tufts and pebbles, thicker beside paths and walls
  for (let i = 0; i < (l.w * l.h) * 1.1; i++) {
    const x = Math.floor(hash(i, 3) * w), y = Math.floor(hash(i, 7) * h), tx = x >> 4, ty = y >> 4
    if (solid(tx, ty) || isPath(tx, ty)) continue
    const by = solid(tx, ty - 1) || solid(tx - 1, ty) || solid(tx + 1, ty) || isPath(tx + 1, ty) || isPath(tx - 1, ty) || isPath(tx, ty + 1) || isPath(tx, ty - 1)
    if (!by && hash(i, 11) > 0.35) continue
    if (l.biome === 'crypt' || l.biome === 'court') { for (let n = 0; n < 3; n++) { const a = x + n * 2 - 2, b = y + ((n * 7) % 3); set(a, b, lite, 0.9); set(a, b + 1, deep) } continue }
    for (let n = -2; n <= 2; n++) { const t = 2 + Math.floor(hash(i, n + 20) * 4), lean = n > 0 ? 1 : n < 0 ? -1 : 0; for (let q = 0; q < t; q++) set(x + n + (q > 2 ? lean : 0), y - q, q >= t - 2 ? lite : deep) }
  }
  fc.putImageData(im, 0, 0)

  // Every row of walls is a strip of its own (top lifted one tile, front below) that takes its place in the depth order.
  const wc = layer(w, l.h * STRIP), wi = wc.createImageData(w, l.h * STRIP), e = wi.data, rows: boolean[] = []
  // Far from any edge the wall sinks into the night: tiles to the nearest floor, smoothed between tile centres.
  const sunk = new Float32Array(l.w * l.h); for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) { let n = 0; while (n < 4 && solid(x, y - n) && solid(x, y + n) && solid(x - n, y) && solid(x + n, y)) n++; sunk[y * l.w + x] = n }
  const sunkAt = (x: number, y: number) => sunk[Math.max(0, Math.min(l.h - 1, y)) * l.w + Math.max(0, Math.min(l.w - 1, x))]
  const sink = (x: number, y: number) => { const gx = (x - 7.5) / T, gy = (y - 7.5) / T, x0 = Math.floor(gx), y0 = Math.floor(gy), u = gx - x0, v = gy - y0; return (sunkAt(x0, y0) * (1 - u) + sunkAt(x0 + 1, y0) * u) * (1 - v) + (sunkAt(x0, y0 + 1) * (1 - u) + sunkAt(x0 + 1, y0 + 1) * u) * v }
  for (let ty = 0; ty < l.h; ty++) {
    let any = false
    for (let tx = 0; tx < l.w; tx++) if (solid(tx, ty)) {
      any = true
      const front = !solid(tx, ty + 1) || ty === l.h - 1, v = Math.floor(hash(tx, ty) * 4), back = !solid(tx, ty - 1), lf = !solid(tx - 1, ty), rt = !solid(tx + 1, ty)
      for (let y = 0; y < (front ? STRIP : T); y++) for (let x = 0; x < T; x++) {
        const top = y < T, wx = tx * T + x; let c = top ? px(8 + v, wx, ty * T + y) : px(12 + v, wx, y - T < 10 ? y - T : y - T + 32 - TALL) /* the cap and the foot; what is left out is in the middle */, k = top ? [1.9, 1.65, 1.4, 1.15, 0.9, 0.7][Math.max(0, Math.min(5, Math.floor((sink(wx, ty * T + y) - 0.8) * 1.7 + bayer(wx, ty * T + y))))] : 1.2 - (y - T) * 0.018
        if (top) { if ((lf && x < 1) || (rt && x > 14) || (back && y < 1)) k = 0.3; else if ((lf && x < 2) || (back && y < 2)) k = 2.8; if (front && y > 13) k = 2.6 }
        else { if (y === T) k = 0.4; if ((lf && x === 0) || (rt && x === 15) || y === STRIP - 1) k = 0.35 }
        const i = ((ty * STRIP + y) * w + wx) * 4; e[i] = Math.min(255, c[0] * k); e[i + 1] = Math.min(255, c[1] * k); e[i + 2] = Math.min(255, c[2] * k); e[i + 3] = 255
      }
    }
    rows.push(any)
  }
  wc.putImageData(wi, 0, 0)
  return { level: l, age: loaded, floor: fc.canvas, walls: wc.canvas, rows }
}
