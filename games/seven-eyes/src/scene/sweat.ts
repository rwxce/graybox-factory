// Sweat. It swells at the hairline, runs down the temple along the edge of the face and drops off the jaw. Each painted head is measured once, so it never crosses an eye, a brow, the nose or the mouth: there it would be a tear.
import type { HeadSpec } from './face.ts'

type P = [number, number]
export interface Skin { /** Left and right, from the temple down to the jaw. */ runs: [P[], P[]]; /** Where a drop may sit on the forehead. */ brow: P[]; /** Size of a drop, in parts of the picture. */ r: number; /** A beard drinks what arrives. */ soaks: boolean }
const N = 256 // fixed: rows the drawing is measured in; finer only finds brush strokes

export function measure(head: CanvasImageSource, h: HeadSpec): Skin {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(head, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data
  const at = (x: number, y: number) => { const i = (Math.round(y * N) * N + Math.round(x * N)) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]] }
  const mid = at(h.ex, h.ey - h.er * 0.4), far = (p: number[], q: number[]) => p[3] < 200 ? 999 : Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2])
  const size = Math.max(0.6, Math.min(1.05, h.hr / 0.27)), r = 0.0185 * size, px = 1 / N
  const like = (p: number[], was: number[]) => far(p, was) < 95 && far(p, mid) < 210
  /** How far the skin goes from the middle of the cheek outwards, on one row. A freckle does not end a face. */
  const edge = (y: number, side: number) => { let x = h.ex + side * h.gap * (Math.abs(y - h.ey) < h.er ? 1.35 : 1), was = mid, n = 0; while (n++ < 90) { const p = at(x + side * px, y); if (!like(p, was) && !like(at(x + side * px * 3, y), was) && !like(at(x + side * px * 5, y), was)) break; if (like(p, was)) was = was.map((v, i) => v * 0.7 + p[i] * 0.3); x += side * px } return Math.abs(x - h.ex) }
  /** The hairline above a place, or null if there is no room for a drop over a raised brow. */
  const over = h.ey - h.browY - h.er * 0.95, line = (x: number) => { let y = over, was = at(x, y); if (!like(was, mid)) return null; while (y > 0.05) { const p = at(x, y - px); if (!like(p, was) && !like(at(x, y - px * 3), was)) break; was = was.map((v, i) => v * 0.7 + p[i] * 0.3); y -= px } return over - y > r * 1.6 ? y + r * 2.1 : null }
  const beside = h.gap + h.er * 1.1 + r * 1.15
  const runs = ([-1, 1] as const).map((side) => {
    const p: P[] = []
    // Born on the forehead, if there is skin outside the end of the brow; if not, at the temple, higher than the pupil. A drop never crosses a brow.
    for (let k = beside; k > beside - h.er * 0.55 && !p.length; k -= 0.01) { const y = line(h.ex + side * k); if (y !== null) p.push([h.ex + side * k, Math.min(y, over - r * 0.4)]) }
    if (!p.length) p.push([h.ex + side * beside, h.ey - h.er * 0.75])
    // Round the outside of the brow and the eye, then along the edge of the cheek to the jaw. An ear is not the cheek: the line only bends a little on each row.
    let l = beside
    for (let y = Math.max(p[0][1] + r, h.ey - h.browY * 0.75); y < h.chin - 0.01; y += px * 2) {
      const by = y < h.ey + h.er * h.tall * 1.1, want = edge(y, side) - r * 1.05
      l = by ? beside : Math.max(l - 0.0075, Math.min(l + 0.004, want)); if (!by && (l < h.mw * 1.2 || (h.beard && want < l - 0.03))) break
      p.push([h.ex + side * l, y])
    }
    return p.map((q, i): P => { if (i < 2 || i > p.length - 3) return q; const n = p.slice(i - 2, i + 3); return [n.reduce((a, v) => a + v[0], 0) / 5, q[1]] })
  }) as [P[], P[]]
  const brow: P[] = []
  for (const k of [-0.55, 0.2, 0.7]) { const x = h.ex + k * h.gap, y = line(x); if (y !== null) brow.push([x, y]) }
  return { runs, brow, r, soaks: !!h.beard }
}
const along = (p: P[], k: number): P => { const i = Math.max(0, Math.min(p.length - 1.001, k * (p.length - 1))), n = Math.floor(i), a = p[n], b = p[n + 1] ?? a; return [a[0] + (b[0] - a[0]) * (i - n), a[1] + (b[1] - a[1]) * (i - n)] }
const luck = (n: number) => { const v = Math.sin(n * 91.7) * 4375.5; return v - Math.floor(v) }
/** side or place on the forehead, from how much sweat it is there, where in the turn it starts */
const DROPS = [[1, 0.05, 0], [0, 0.3, 0.47], [1, 0.6, 0.5], [0, 0.8, 0.93]] as const
/** wet = a clock that runs faster the hotter it gets. */
export function drawSweat(g: CanvasRenderingContext2D, k: Skin, sweat: number, wet: number, s: number) {
  for (const [i, [bx, by]] of k.brow.entries()) { const v = Math.min(1, Math.max(0, (sweat - 0.25 - i * 0.2) / 0.2)); if (v > 0) { const u = (wet * 0.55 + i * 0.37) % 1; drop(g, bx * s, by * s, k.r * s * 0.8 * v * Math.min(1, u * 3) * (1 - Math.max(0, u - 0.85) / 0.15), 1, 0) } }
  for (const [i, [side, need, off]] of DROPS.entries()) {
    const path = k.runs[side], v = Math.min(1, Math.max(0, (sweat - need) / 0.12)); if (v <= 0 || path.length < 3) continue
    const turn = wet + off, u = turn % 1, n = Math.floor(turn) * 7 + i, from = luck(n) * 0.16, r = k.r * s * (0.85 + luck(n + 3) * 0.3) * v
    if (u < 0.42) { const q = u / 0.42, [x, y] = along(path, from); drop(g, x * s, y * s, r * (1 - (1 - q) ** 2) * (1 + Math.sin(wet * 40) * 0.02), 1, 0); continue }
    // It hesitates, and then it goes.
    const q = (u - 0.42) / 0.58, run = Math.min(1, q / 0.8), go = from + (1 - from) * (run * run * 0.75 + run * 0.25 - Math.sin(run * Math.PI * 4) * 0.035), a = along(path, from), p = along(path, go), next = along(path, Math.min(1, go + 0.06))
    g.save(); g.globalAlpha = 0.2 * v * (1 - Math.max(0, q - 0.8) / 0.2); g.strokeStyle = '#eefaff'; g.lineWidth = r * 0.7; g.beginPath(); g.moveTo(a[0] * s, a[1] * s); for (let j = 1; j <= 12; j++) { const m = along(path, from + (go - from) * j / 12); g.lineTo(m[0] * s, m[1] * s - r) } g.stroke(); g.restore()
    const off2 = Math.max(0, q - 0.8) / 0.2, fall = k.soaks ? 0 : off2 * off2 * 0.17, lean = off2 ? 0 : Math.atan2(p[0] - next[0], Math.max(1e-4, next[1] - p[1])) * 0.8
    g.save(); g.globalAlpha = k.soaks ? 1 - off2 : Math.min(1, (1 - off2) * 3); drop(g, p[0] * s, (p[1] + fall) * s, r, 1.16, lean); g.restore()
  }
}
/** Clear water in the paint of the rest: pale blue, a thin dark edge, a white glint. Round below, pointed above. */
function drop(g: CanvasRenderingContext2D, x: number, y: number, r: number, long: number, lean: number) {
  if (r < 0.6) return
  g.save(); g.translate(x, y); g.rotate(lean); const top = -r * 2.15 * long
  g.beginPath(); g.moveTo(0, top); g.bezierCurveTo(r * 0.22, top * 0.62, r, -r * 0.72, r, 0); g.arc(0, 0, r, 0, Math.PI); g.bezierCurveTo(-r, -r * 0.72, -r * 0.22, top * 0.62, 0, top); g.closePath()
  const f = g.createLinearGradient(-r, top * 0.6, r * 0.8, r); f.addColorStop(0, '#f2fcff'); f.addColorStop(0.45, '#bfe6f5'); f.addColorStop(1, '#79b9d8'); g.fillStyle = f; g.fill()
  g.lineJoin = 'round'; g.strokeStyle = '#2f6485'; g.lineWidth = Math.max(0.8, r * 0.17); g.stroke()
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(-r * 0.36, -r * 0.18, r * 0.2, r * 0.4, 0.3, 0, 7); g.fill()
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = r * 0.16; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, r * 0.62, 0.25, 1.25); g.stroke(); g.restore()
}
