// The drawn icons and portraits, by id. While a sheet is not there yet, a small stand-in of the same size.
import { board, INK, PICS, stamp } from './dom.ts'
type Sheet = { file: string; cell: [number, number]; index?: Record<string, [number, number]>; anims?: Record<string, { row: number; from: number }> }
const files = import.meta.glob<string>('../assets/{heroes,world}/*.png', { eager: true, query: '?url', import: 'default' })
const sheets = Object.values(import.meta.glob<Record<string, Sheet>>('../assets/heroes/sheets.json', { eager: true, import: 'default' }))[0] ?? {}
export const logo = files['../assets/world/logo.png'] as string | undefined
const images = new Map<string, Promise<HTMLImageElement>>()
function image(url: string) { let p = images.get(url); if (!p) { const i = new Image(); i.src = url; p = i.decode().then(() => i); images.set(url, p) } return p }

export function art(kind: 'icons' | 'portraits', id: string, cls = '') {
  const s = sheets[kind], url = s && files['../assets/heroes/' + s.file], at = s?.index?.[id] ?? (s?.anims?.[id] && [s.anims[id].from, s.anims[id].row]), n = kind === 'icons' ? 24 : 64
  const [w, h] = s?.cell ?? [n, n], c = board(w, h, cls), g = c.getContext('2d')!
  if (url && at) image(url).then((i) => g.drawImage(i, at[0] * w, at[1] * h, w, h, 0, 0, w, h)).catch(() => standIn(g, kind, id, n))
  else standIn(g, kind, id, n)
  return c
}
function standIn(g: CanvasRenderingContext2D, kind: string, id: string, n: number) {
  if (kind === 'portraits') { g.fillStyle = INK.d; g.fillRect(0, 0, n, n); g.save(); g.scale(4, 4); stamp(g, PICS.death, 0, 0); g.restore(); return }
  // A sign of its own for every id: half drawn from the name, then mirrored.
  let v = 7; for (const ch of id) v = (Math.imul(v, 31) + ch.charCodeAt(0)) >>> 0
  for (let y = 0; y < 7; y++) for (let x = 0; x < 4; x++) { v = (Math.imul(v, 1103515245) + 12345) >>> 0; if ((v >>> 16) % 5 < 3 && x + y > 1) { g.fillStyle = y < 3 ? INK.w : INK.b; g.fillRect(12 - (x + 1) * 2, 5 + y * 2, 2, 2); g.fillRect(12 + x * 2, 5 + y * 2, 2, 2) } }
}
