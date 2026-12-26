// The drawn sheets, as they are on disk today. A sheet that is missing becomes a grey shape of the same size.
import { C, RAMP, bayer, hex, layer, paint, type Ctx, type RGB } from './pal.ts'

export type Anim = { row: number; from: number; n: number; fps: number }
export type Cut = { x: number; y: number; w: number; h: number; fx: number; fy: number } // a piece of a sheet; fx, fy = its foot
export type Look = 'base' | 'glow' | 'white' | 'teal' | 'ice' | 'stone' | 'dark'
export type Sheet = {
  name: string; real: boolean; looks: Partial<Record<Look, HTMLCanvasElement>>; cell: [number, number]; foot: [number, number]
  anims: Record<string, Anim>; index: Record<string, any>; grip: Record<string, [number, number]>; raw: any
}

export const grey = new URLSearchParams(location.search).has('grey')
const pngs = import.meta.glob('../assets/**/*.png', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>
const lists = import.meta.glob('../assets/**/*.json', { eager: true, import: 'default' }) as Record<string, any>
const sheets = new Map<string, Sheet>() // 'folder/name', only once its picture has loaded
export let loaded = 0 // goes up with every sheet that arrives, so baked pictures know they are old

if (!grey) for (const [path, list] of Object.entries(lists)) {
  const dir = path.replace(/[^/]+$/, ''), folder = dir.split('/').at(-2)!
  for (const [name, e] of Object.entries((list?.sheets ?? list) as Record<string, any>)) {
    const src = e && typeof e === 'object' && pngs[dir + (e.file ?? name + '.png')]
    if (!src) continue
    const img = new Image()
    img.onload = () => {
      const c = layer(img.width, img.height); c.drawImage(img, 0, 0)
      const cell = (e.cell ?? [img.width, img.height]) as [number, number]
      sheets.set(`${folder}/${name}`, { name, real: true, looks: { base: c.canvas }, cell, foot: e.foot ?? [cell[0] >> 1, cell[1] - 2], anims: e.anims ?? {}, index: e.index ?? {}, grip: e.grip ?? {}, raw: e })
      loaded++
    }
    img.src = src
  }
}
export const sheet = (key: string) => sheets.get(key)

const teal = RAMP.teal.map(hex), ice = RAMP.ice.map(hex), slate = RAMP.dust.map(hex), white = hex(C.white), night = hex(C.night)
// Another version of the whole sheet, made the first time it is needed.
export function look(s: Sheet, k: Look): HTMLCanvasElement {
  const have = s.looks[k]; if (have) return have
  const base = s.looks.base!, c = layer(base.width, base.height); c.drawImage(base, 0, 0)
  const im = c.getImageData(0, 0, base.width, base.height), d = im.data
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue
    const r = d[i], g = d[i + 1], b = d[i + 2], l = (r * 0.3 + g * 0.59 + b * 0.11) / 255
    if (k === 'glow') { // eyes, flames and souls: what shines by itself in the dark
      const fire = r > 215 && g > 85 && b < 130 && r - b > 105 && s.real, soul = g > 185 && b > 145 && g - r > 40
      if (!fire && !soul) d[i + 3] = 0
      continue
    }
    const p = i / 4, ramp = k === 'teal' ? teal : k === 'stone' ? slate : ice
    const to: RGB = k === 'white' ? white : k === 'dark' ? night : l < 0.12 ? [16, 34, 44] : ramp[Math.max(0, Math.min(4, 4 - Math.floor(l * 4.6 + bayer(p % base.width, Math.floor(p / base.width)) * 0.5)))]
    d[i] = to[0]; d[i + 1] = to[1]; d[i + 2] = to[2]
  }
  c.putImageData(im, 0, 0)
  return (s.looks[k] = c.canvas)
}

// A grey body with a dark outline and two eyes: clear, the right size, and plainly not finished.
const boxes = new Map<string, Sheet>()
export function box(w: number, h: number, eyes = true, tone = 150): Sheet {
  w = Math.round(w); h = Math.round(h); const key = `${w}|${h}|${eyes}|${tone}`
  let s = boxes.get(key); if (s) return s
  const pic = paint(w, h, (put) => {
    const cut = Math.min(w, h) * 0.28
    const inside = (x: number, y: number) => { const cx = Math.max(cut - x, x - (w - 1 - cut), 0), cy = Math.max(cut - y, y - (h - 1 - cut * 0.5), 0); return x >= 0 && y >= 0 && x < w && y < h && cx * cx + cy * cy <= cut * cut }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)
      const v = tone + (y < h * 0.4 ? 40 : 0) - (x < w * 0.35 ? 30 : 0) - (y / h > 0.6 + bayer(x, y) * 0.3 ? 35 : 0)
      put(x, y, edge ? night : [v, v, v + 6])
    }
    if (eyes) for (const ex of [0.55, 0.78]) for (let i = 0; i < 2; i++) put(Math.round(w * ex), Math.round(h * 0.25) + i, night)
  })
  s = { name: key, real: false, looks: { base: pic }, cell: [w, h], foot: [w >> 1, h - 2], anims: {}, index: {}, grip: {}, raw: {} }
  boxes.set(key, s); return s
}

export function cut(s: Sheet, anim: string, i: number): Cut {
  const a = s.anims[anim], [w, h] = s.cell
  if (!a) return { x: 0, y: 0, w, h, fx: s.foot[0], fy: s.foot[1] }
  return { x: (a.from + (((i % a.n) + a.n) % a.n)) * w, y: a.row * h, w, h, fx: s.foot[0], fy: s.foot[1] }
}
// A named piece: {x,y,w,h,foot} or [col,row] of the sheet's cell. The first name that exists wins.
export function named(s: Sheet | undefined, ...names: string[]): Cut | null {
  if (!s) return null
  for (const n of names) {
    const e = s.index[n]; if (!e) continue
    if (Array.isArray(e)) return { x: e[0] * s.cell[0], y: e[1] * s.cell[1], w: s.cell[0], h: s.cell[1], fx: s.foot[0], fy: s.foot[1] }
    const w = e.w ?? s.cell[0], h = e.h ?? s.cell[1]
    return { x: e.x ?? 0, y: e.y ?? 0, w, h, fx: e.foot?.[0] ?? w >> 1, fy: e.foot?.[1] ?? h - 2 }
  }
  return null
}
// Draws a piece with its foot on x, y (whole screen pixels). sx, sy squash it around the foot.
export function blit(c: Ctx, pic: HTMLCanvasElement, k: Cut, x: number, y: number, flip = false, sx = 1, sy = 1) {
  if (!flip && sx === 1 && sy === 1) { c.drawImage(pic, k.x, k.y, k.w, k.h, x - k.fx, y - k.fy, k.w, k.h); return }
  c.setTransform(flip ? -sx : sx, 0, 0, sy, x, y); c.drawImage(pic, k.x, k.y, k.w, k.h, -k.fx, -k.fy, k.w, k.h); c.setTransform(1, 0, 0, 1, 0, 0)
}
