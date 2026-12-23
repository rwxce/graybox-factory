// Paper limbs with brass pins. The cloth is painted once, in greys, and dyed here for everybody. len is the distance to the next joint; top is how far the card reaches above its own.
import type { Clothes } from '../types.ts'
import { PX, cutOut } from './sprites.ts'
export const LIMB = {
  thigh: { w: 0.62, h: 1.05, top: 0.2, len: 0.75 }, shin: { w: 0.86, h: 1.2, top: 0.18, len: 0.9 },
  arm: { w: 0.56, h: 0.98, top: 0.2, len: 0.66 }, fore: { w: 0.62, h: 1.12, top: 0.18, len: 0.72 },
  sleeve: { w: 0.62, h: 1.12, top: 0.18, len: 0.72 }, fist: { w: 0.62, h: 1.12, top: 0.18, len: 0.72 }, neck: { w: 0.44, h: 0.6, top: 0.3, len: 0 },
  torso: { w: 1.6, h: 1.9, top: 1.55, len: 1.35 }, skirt: { w: 1.9, h: 1.5, top: 0.25, len: 0 },
} as const
type Part = keyof typeof LIMB
const files = import.meta.glob('../assets/clothes/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const loaded = new Map<string, Promise<HTMLImageElement>>()
const piece = (n: string) => { let p = loaded.get(n); if (!p) loaded.set(n, (p = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no cloth ' + n)); i.src = files[`../assets/clothes/${n}.webp`] }))); return p }

type Dye = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void
/** One painted piece, dyed. The pattern goes under the painted folds, so it is part of the cloth. */
async function dyed(n: string, w: number, h: number, colour: string, pattern?: Dye, fine = 1) {
  const img = await piece(n), c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); const g = c.getContext('2d')!
  g.fillStyle = colour; g.fillRect(0, 0, w, h); if (pattern) { g.save(); g.scale(fine, fine); pattern(g, 0, 0, w / fine, h / fine); g.restore() }
  g.globalCompositeOperation = 'multiply'; g.drawImage(img, 0, 0, w, h)
  g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0, w, h); return c
}
const bands = (upright: boolean, step: number, wide: number): Dye => (g, x, y, w, h) => { g.fillStyle = 'rgba(255,246,222,.75)'; for (let i = step * 0.6; i < (upright ? w : h); i += step) upright ? g.fillRect(x + i, y, wide, h) : g.fillRect(x, y + i, w, wide) }
const PATTERN: Partial<Record<NonNullable<Clothes['pattern']>, Dye>> = {
  stripes: bands(false, 34, 9),
  dots: (g, x, y, w, h) => { g.fillStyle = 'rgba(255,244,216,.85)'; for (let r = 0, j = 0; j < h; j += 19, r++) for (let i = (r % 2) * 13 + 6; i < w; i += 26) { g.beginPath(); g.arc(x + i, y + j + 8, 4.6, 0, 7); g.fill() } },
  check: (g, x, y, w, h) => { g.fillStyle = 'rgba(30,18,20,.2)'; for (let i = 6; i < w; i += 30) g.fillRect(x + i, y, 11, h); for (let j = 6; j < h; j += 30) g.fillRect(x, y + j, w, 11) },
}
export async function limbs(c: Clothes, skin: string, _adult: boolean, fine = 1) {
  const out = {} as Record<Part, HTMLCanvasElement>, u = PX / 100 * fine, gown = c.kind === 'nightdress' || c.kind === 'robe', tights = c.kind === 'dress' || c.kind === 'nightdress'
  const pattern = c.kind === 'pyjamas' && c.pattern === 'stripes' ? bands(true, 17, 4) : c.pattern && PATTERN[c.pattern], cable = c.pattern === 'cable', shoe = c.shoes ?? '#5a3a26'
  const trunk = c.kind === 'jumper' ? (cable ? 'cable' : 'knit') : c.kind === 'pyjamas' ? (c.pattern === 'check' ? 'pyjamas' : 'knit') : c.kind === 'suit' ? 'suit' : c.kind === 'coat' || c.kind === 'robe' ? 'coat' : 'dress'
  const leg = tights ? '#cdb596' : c.bottom, legs = c.kind === 'pyjamas' ? pattern : undefined
  const make = async (n: Part, list: readonly (readonly [string, number, number, number, number, string, Dye?])[], pin?: [number, number], over?: (g: CanvasRenderingContext2D) => void) => {
    const L = LIMB[n], q = document.createElement('canvas'); q.width = Math.ceil(L.w * PX * fine); q.height = Math.ceil(L.h * PX * fine); const g = q.getContext('2d')!
    for (const [p, x, y, w, h, colour, pat] of list) g.drawImage(await dyed(p, w * u, h * u, colour, pat, fine), x * u, y * u)
    g.scale(u, u); over?.(g)
    if (pin) { const [x, y] = pin; g.fillStyle = '#c99a3a'; g.strokeStyle = '#6b4a1c'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff0c0'; g.beginPath(); g.arc(x - 1.6, y - 1.6, 1.7, 0, 7); g.fill() }
    out[n] = cutOut(q, q.width, q.height, 3 * fine)
  }
  const fist = await dyed('hand', 43 * u, 43 * u, skin)
  // The neck has no cream edge: it goes down into the collar, which has one.
  { const q = document.createElement('canvas'), L = LIMB.neck; q.width = Math.ceil(L.w * PX * fine); q.height = Math.ceil(L.h * PX * fine); const g = q.getContext('2d')!, d = await dyed('thigh', q.width * 1.3, q.height * 1.4, skin); g.scale(u, u)
    g.beginPath(); g.moveTo(3, 0); g.lineTo(41, 0); g.quadraticCurveTo(38, 26, 41, 46); g.quadraticCurveTo(22, 72, 3, 46); g.quadraticCurveTo(6, 26, 3, 0); g.clip(); g.drawImage(d, -7, -10, 58, 84)
    const f = g.createLinearGradient(0, 6, 0, 56); f.addColorStop(0, 'rgba(70,24,14,.55)'); f.addColorStop(0.7, 'rgba(70,24,14,.08)'); f.addColorStop(1, 'rgba(50,20,14,.4)'); g.fillStyle = f; g.fillRect(0, 0, 44, 60); out.neck = q }
  await Promise.all([
    make('thigh', [['thigh', 7, 4, 48, 98, leg, legs]], [31, 20]),
    make('shin', [['shin', 11, 4, 40, 86, leg, legs], ['boot', 9, 64, 70, 53, shoe]], [31, 18]),
    make('arm', [[cable ? 'arm-cable' : 'arm', 5, 3, 46, 92, c.top, pattern]], [28, 20]),
    make('fore', [['hand', 12, 72, 38, 38, skin], [cable ? 'fore-cable' : 'fore', 8, 3, 42, 80, c.top, pattern]], [29, 18]),
    make('sleeve', [[cable ? 'fore-cable' : 'fore', 8, 3, 42, 80, c.top, pattern]], [29, 18]),
    // Closed round a thing: the back of the painted hand as it is, its fingers folded away from us.
    make('fist', [], undefined, (g) => { const w = fist.width, h = fist.height; g.drawImage(fist, 0, h * 0.16, w, h * 0.38, 9, 74, 43, 16); g.drawImage(fist, 0, h * 0.54, w, h * 0.46, 9, 90, 43, 13) }),
    make('torso', [[trunk, 5, 3, 150, 182, c.top, pattern]], undefined, (g) => {
      if (c.kind === 'suit') { g.fillStyle = '#efe2c6'; g.beginPath(); g.moveTo(64, 12); g.lineTo(80, 74); g.lineTo(98, 12); g.fill(); g.fillStyle = '#c79a3c'; g.beginPath(); g.moveTo(80, 26); g.lineTo(66, 18); g.lineTo(66, 35); g.lineTo(94, 18); g.lineTo(94, 35); g.fill() }
      if (c.kind === 'robe') { g.strokeStyle = '#d9a63c'; g.lineWidth = 7; g.beginPath(); g.moveTo(86, 70); g.quadraticCurveTo(92, 130, 92, 182); g.moveTo(14, 170); g.quadraticCurveTo(80, 190, 146, 170); g.stroke(); g.strokeStyle = 'rgba(80,45,15,.5)'; g.lineWidth = 1.5; g.stroke() }
      if (c.kind === 'pyjamas' && trunk === 'knit') { g.strokeStyle = 'rgba(40,25,20,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(80, 26); g.lineTo(80, 172); g.stroke(); for (const y of [52, 88, 124]) { g.fillStyle = '#f0e2c2'; g.beginPath(); g.arc(80, y, 5.5, 0, 7); g.fill(); g.stroke() } }
    }),
    make('skirt', [[gown ? 'gown' : 'skirt', 4, 4, 182, 142, c.kind === 'dress' ? c.bottom : c.top, pattern]]),
  ])
  return out
}
