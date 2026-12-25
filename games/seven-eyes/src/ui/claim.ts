// What is being claimed, as a picture: "me, on the sofa"; crossed out when they swear they never did it.
import { card } from '../art/sprites.ts'
import { MOODS, drawFace } from '../scene/face.ts'
import { HEADS, head, skullOf } from '../scene/heads.ts'
import type { HeadId } from '../types.ts'
const tickets = new WeakMap<HTMLCanvasElement, number>()
/** Only what is drawn: one hoof print of a long row must not become a speck. */
function trim(c: HTMLCanvasElement) {
  const { width: w, height: h } = c, d = c.getContext('2d')!.getImageData(0, 0, w, h).data; let l = w, r = -1, t = h, b = -1
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 40) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y }
  if (r < 0) return c
  const o = document.createElement('canvas'); o.width = r - l + 2; o.height = b - t + 2; o.getContext('2d')!.drawImage(c, -l, -t); return o
}
export async function paintClaim(c: HTMLCanvasElement, picture: readonly string[]) {
  const mine = (tickets.get(c) ?? 0) + 1, no = picture[0] === 'no', list = picture.filter((p) => p !== 'no'); tickets.set(c, mine)
  const images = await Promise.all(list.map(async (name): Promise<HTMLCanvasElement> => {
    if (!(name in HEADS)) { const [n, s] = name.split(':'); return trim(await card(n, s ?? '')) }
    const id = name as HeadId, q = document.createElement('canvas'); q.width = q.height = 220; const g = q.getContext('2d')!; g.drawImage(skullOf(await head(id), HEADS[id]), 0, 0, 220, 220); drawFace(g, HEADS[id], MOODS.calm, 220, 0, 0, 0, null)
    const cut = document.createElement('canvas'); cut.width = 170; cut.height = 180; cut.getContext('2d')!.drawImage(q, -25, 0); return cut
  }))
  if (mine !== tickets.get(c)) return
  const h = 96, g = c.getContext('2d')!; c.height = h; c.width = Math.max(1, images.reduce((w, i) => w + 104, 8)); g.clearRect(0, 0, c.width, h)
  images.forEach((i, n) => { const k = Math.min(96 / i.width, 88 / i.height), w = i.width * k, y = i.height * k; g.drawImage(i, 8 + n * 104 + (96 - w) / 2, (h - y) / 2, w, y) })
  if (no) { g.strokeStyle = '#a63a26'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(c.width - 100, 8); g.lineTo(c.width - 8, h - 8); g.moveTo(c.width - 8, 8); g.lineTo(c.width - 100, h - 8); g.stroke() }
}
