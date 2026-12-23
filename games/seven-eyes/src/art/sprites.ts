// Painted cards. A sprite is a drawing in SVG, in units of the theatre (a child is 5 tall); here it gets its grain, its brush strokes and its cream edge.
export interface Sprite { w: number; h: number; draw: (state: string) => string; /** no cream edge: cloth, light, smoke */ bare?: true; /** which painted picture a state uses, when it is not its own */ painted?: (state: string) => string; /** what the code draws on top of a painted picture: eyes that move */ over?: (state: string) => string }
const all = new Map<string, Sprite>()
export const def = (name: string, s: Sprite) => { all.set(name, s) }
export const has = (name: string) => all.has(name)
export const spriteNames = () => [...all.keys()]
/** What is missing is a grey box with its name on it, so nobody waits. */
export const get = (name: string): Sprite => all.get(name) ?? { w: 1.6, h: 1.6, draw: () => `<rect x="4" y="4" width="152" height="152" fill="#8b8790"/><text x="80" y="86" font-size="26" text-anchor="middle" fill="#1d1a22">${name}</text>` }

export const PX = 96 // fixed: pixels per unit; a phone at 3x shows about 80
const EDGE = 0.055 // fixed: the cream edge of every card, in units
const CARD = '#f4e6c8'
const cache = new Map<string, Promise<HTMLCanvasElement>>()

let grain: HTMLCanvasElement | null = null
/** Brush strokes and paper tooth, one tile for everything. */
function paint(): HTMLCanvasElement {
  if (grain) return grain
  const c = document.createElement('canvas'); c.width = c.height = 512
  const g = c.getContext('2d')!; let s = 7
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512); g.lineCap = 'round'
  for (let i = 0; i < 2600; i++) {
    const x = r() * 512, y = r() * 512, a = -0.5 + r() * 0.5, l = 14 + r() * 60, v = r() < 0.5 ? 255 : 0
    g.strokeStyle = `rgba(${v},${v},${v},${0.03 + r() * 0.06})`; g.lineWidth = 1 + r() * 7
    for (const [ox, oy] of [[0, 0], [-512, 0], [0, -512], [512, 0], [0, 512]]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke() }
  }
  const d = g.getImageData(0, 0, 512, 512)
  for (let i = 0; i < d.data.length; i += 4) { const n = (r() - 0.5) * 26; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n }
  g.putImageData(d, 0, 0); return (grain = c)
}

/** A drawing in assets/props/<name>.webp, or <name>@<state>.webp, takes the place of the coded one, in the same box. */
const painted = import.meta.glob('../assets/props/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const paintedUrl = (name: string, state: string) => painted[`../assets/props/${state ? `${name}@${state}` : name}.webp`]
const load = (url: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(url)); i.src = url })
const picture = (svg: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('a sprite does not draw: ' + svg.slice(0, 300))); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) })

/** Grain over whatever is already drawn, without touching what is empty. */
export function addPaint(g: CanvasRenderingContext2D, w: number, h: number, strength = 0.85, grain = 1) {
  g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = strength
  const t = document.createElement('canvas'); t.width = w; t.height = h; const q = t.getContext('2d')!
  q.drawImage(g.canvas, 0, 0); q.globalCompositeOperation = 'overlay'; q.fillStyle = q.createPattern(paint(), 'repeat')!; q.save(); q.scale(grain, grain); q.fillRect(0, 0, w / grain, h / grain); q.restore()
  q.globalCompositeOperation = 'destination-in'; q.drawImage(g.canvas, 0, 0)
  g.drawImage(t, 0, 0); g.restore()
}
/** The card the thing was cut from: its own shape, a little bigger, in cream. */
export function cutOut(src: CanvasImageSource, w: number, h: number, edge: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, e = edge * (0.8 + 0.25 * Math.sin(i * 2.3)); g.drawImage(src, Math.cos(a) * e, Math.sin(a) * e) }
  g.globalCompositeOperation = 'source-in'; g.fillStyle = CARD; g.fillRect(0, 0, w, h)
  g.globalCompositeOperation = 'source-over'; g.drawImage(src, 0, 0); return c
}
/** The finished card, with a margin for its edge. fine = how many times sharper than usual, for the magnifying glass; those are not kept. */
export function card(name: string, state = '', fine = 1): Promise<HTMLCanvasElement> {
  const key = name + '|' + state, was = fine === 1 && cache.get(key), P = PX * fine; if (was) return was
  const s = get(name), m = s.bare ? 0 : EDGE * P + 2 * fine, w = Math.ceil(s.w * P + m * 2), h = Math.ceil(s.h * P + m * 2)
  const url = paintedUrl(name, s.painted ? s.painted(state) : state), svg = (inside: string) => picture(`<svg xmlns="http://www.w3.org/2000/svg" width="${s.w * P}" height="${s.h * P}" viewBox="0 0 ${s.w * 100} ${s.h * 100}">${inside}</svg>`)
  const made = (url ? load(url) : svg(s.draw(state))).then(async (img) => {
    const over = url && s.over ? await svg(s.over(state)) : null
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!
    if (url) { const k = Math.min(s.w * P / img.width, s.h * P / img.height), iw = img.width * k, ih = img.height * k; g.imageSmoothingQuality = 'high'; g.drawImage(img, m + (s.w * P - iw) / 2, m + s.h * P - ih, iw, ih); if (over) g.drawImage(over, m, m, s.w * P, s.h * P) } else { g.drawImage(img, m, m, s.w * P, s.h * P); addPaint(g, w, h, 0.85, 1 + (fine - 1) * 0.6) }
    return s.bare ? c : cutOut(c, w, h, EDGE * P)
  })
  if (fine === 1) cache.set(key, made); return made
}
export const margin = (name: string) => get(name).bare ? 0 : EDGE + 2 / PX
