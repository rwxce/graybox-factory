// Colours, the dither pattern and small pixel canvases that everything in the view shares.
export let W = 480, H = 270 // the native picture. It takes the shape of the screen and always shows about as much ground: fit() below
export const TITLE = [480, 270] as const // fixed: the size of the title's drawing
export type Ctx = CanvasRenderingContext2D
export type RGB = [number, number, number]

export const C = { night: '#14101f', dusk: '#2f2a4a', moss: '#4f6b58', bone: '#c9b48a', ember: '#ff8a3d', teal: '#6ff2d6', white: '#fff8e4' }

// Bright to dark. A particle walks along its ramp as it dies. `ember` is only for danger and real fire.
export const RAMP = {
  ember: ['#fff1c8', '#ffc06a', '#ff8a3d', '#b8452e', '#5a2432'],
  teal: ['#effff9', '#a8ffe9', '#6ff2d6', '#2f9c8e', '#1d4f55'],
  bone: ['#fff8e4', '#e8d6ac', '#c9b48a', '#86705f', '#4b3f52'],
  gold: ['#fffbe0', '#ffeaa0', '#ecc85c', '#a5823f', '#54423a'], // the hero's own fire: pale, never ember
  ice: ['#ffffff', '#d8f4ff', '#9cd4f0', '#5a86bc', '#344a7c'],
  storm: ['#ffffff', '#e4dcff', '#b3a2ff', '#7460d0', '#3c3278'],
  plague: ['#f2ffcf', '#c8e67c', '#8fb84e', '#55773f', '#2f4738'],
  blood: ['#ffd0d0', '#e8687a', '#b23a54', '#6d2440', '#38182e'],
  shadow: ['#d6c8f0', '#9b86c6', '#64528e', '#3d3260', '#211b36'],
  dust: ['#b0a6b8', '#8a8098', '#645b78', '#463f5c', '#2f2a4a'],
  dirt: ['#a08a70', '#7c6656', '#5a4848', '#40343e', '#2a2230'],
} as const
export type RampName = keyof typeof RAMP

// Other workers invent kinds all the time, so the look comes from words inside the name.
const words: [RegExp, RampName][] = [
  [/swordwave|crescent|piercer|hawk|reap|soul|lantern/i, 'teal'], [/^(bolt|boltburst)$|crossbow|quarrel/i, 'bone'],
  [/fire|flame|meteor|burn|scorch|breath|ember2?|torch|sun|star/i, 'gold'], [/frost|ice|blizz|snow|cold|freez|shard|shatter|splinter/i, 'ice'], [/storm|light?ning|orb|spark|bolt|thunder|shock|chain|conduct/i, 'storm'],
  [/plague|poison|rot|bloat|spore/i, 'plague'], [/blood|drain|bleed|leech/i, 'blood'], [/shadow|dark|curse|hex|void|rift/i, 'shadow'],
  [/bone|arrow|volley|skull|prison|slash|cleave|chop|pommel|riposte|stab|knife|axe|sword|dagger|hammer|scythe|trap|snap|caltrops|grave|ground|quake|split|leap|charge/i, 'bone'],
]
const known = new Map<string, RampName>()
export function element(kind = ''): RampName {
  let r = known.get(kind)
  if (!r) { r = words.find(([re]) => re.test(kind))?.[1] ?? 'teal'; known.set(kind, r) }
  return r
}

export const hex = (s: string): RGB => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]
const order = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export const bayer = (x: number, y: number) => (order[(y & 3) * 4 + (x & 3)] + 0.5) / 16
export function hash(x: number, y: number) { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
export function noise(x: number, y: number) { // smooth value noise, 0..1
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

export function layer(w: number, h: number): Ctx {
  const e = document.createElement('canvas'); e.width = Math.max(1, w); e.height = Math.max(1, h)
  const c = e.getContext('2d')!; c.imageSmoothingEnabled = false; return c
}
const whole: Ctx[] = [] // the canvases as big as the picture
export const picture = () => { const c = layer(W, H); whole.push(c); return c }
/** The size of one art pixel on this screen, in css pixels. The title's drawing covers the screen; play keeps its amount of ground, a little closer on a phone. */
export function zoom(vw: number, vh: number, title = false, lair = false) {
  if (title) return Math.max(vw / TITLE[0], vh / TITLE[1])
  const k = Math.sqrt((vw * vh) / (480 * 270 * (Math.min(vw, vh) < 500 ? 0.84 : 1))), dpr = devicePixelRatio || 1; if (lair && vh / k < 262) return vh / 296 // a great monster is tall: a low screen steps back
  const sharp = Math.round(k * dpr) / dpr
  return Math.abs(sharp / k - 1) < 0.07 ? sharp : k // whole screen pixels when they are near
}
/** Shapes the picture for the screen. */
export function fit(vw: number, vh: number, title: boolean, lair: boolean) {
  const k = zoom(vw, vh, title, lair); W = Math.ceil(vw / k - 0.01); H = Math.ceil(vh / k - 0.01); kept.clear()
  for (const c of whole) { c.canvas.width = W; c.canvas.height = H; c.imageSmoothingEnabled = false }
  return k
}
// Paints a small canvas pixel by pixel. put writes one pixel: colour and alpha 0..255.
export function paint(w: number, h: number, draw: (put: (x: number, y: number, c: RGB, a?: number) => void) => void) {
  const c = layer(w, h), im = c.createImageData(c.canvas.width, c.canvas.height), d = im.data
  draw((x, y, col, a = 255) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * im.width + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = a })
  c.putImageData(im, 0, 0); return c.canvas
}
// Small pictures made once and kept. Emptied when it grows too big: the next frame makes what it needs again.
const kept = new Map<string, HTMLCanvasElement>()
export function keep(key: string, make: () => HTMLCanvasElement) {
  let c = kept.get(key)
  if (!c) { if (kept.size > 900) kept.clear(); c = make(); kept.set(key, c) }
  return c
}
// A straight line of whole pixels.
export function line(c: Ctx, x0: number, y0: number, x1: number, y1: number, size = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1)
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
  for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), size, size)
}
// A shaded ball with a dark outline: orbs, coins, sparks.
export const ball = (ramp: RampName, r: number) => keep(`ball${ramp}${r}`, () => {
  const s = r * 2 + 3, m = r + 1, k = RAMP[ramp].map(hex), n = hex(C.night)
  return paint(s, s, (put) => {
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const d = Math.hypot(x - m, y - m), l = Math.hypot(x - m + r * 0.3, y - m + r * 0.3) / (r + 0.5)
      if (d < r + 0.3) put(x, y, k[Math.min(3, Math.floor(l * 3 + bayer(x, y) * 0.6))]); else if (d < r + 1.3) put(x, y, n, 200)
    }
  })
})
