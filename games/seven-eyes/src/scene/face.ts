// The acting. One drawing of a head without a face, and eyes, brows and mouth that move over it as numbers, so a face can fall apart slowly.
import type { HeadId, Mood } from '../types.ts'
import { drawSweat, type Skin } from './sweat.ts'
import bechamel from '../assets/key/bechamel.webp?url'

export interface Face {
  lidL: number; lidR: number; low: number; wide: number; pupil: number; lx: number; ly: number
  bLy: number; bLa: number; bRy: number; bRa: number
  mw: number; mo: number; mc: number; ma: number; teeth: number; tongue: number; my: number
  blush: number; sweat: number; tilt: number; dy: number; squash: number
}
const F = (o: Partial<Face>): Face => ({ lidL: 0.1, lidR: 0.1, low: 0, wide: 1, pupil: 1, lx: 0, ly: 0, bLy: 0, bLa: 0, bRy: 0, bRa: 0, mw: 1, mo: 0, mc: 0.2, ma: 0, teeth: 0, tongue: 0, my: 0, blush: 0.25, sweat: 0, tilt: 0, dy: 0, squash: 0, ...o })
/** L and R are the sides of the picture. Brow angle: positive lifts the inner end (worried). */
export const MOODS: Record<Mood, Face> = {
  calm: F({}),
  smile: F({ mc: 0.8, mo: 0.25, teeth: 1, low: 0.2, blush: 0.4 }),
  smug: F({ lidL: 0.45, lidR: 0.45, bLy: 0.2, bRy: 0.7, bRa: -8, mc: 0.55, ma: 0.5, mw: 0.85, tilt: -3 }),
  swear: F({ wide: 1.12, bLy: 0.75, bRy: 0.75, bLa: 10, bRa: 10, mc: 0.75, mo: 0.35, teeth: 1, mw: 1.25, tilt: 3 }),
  // Caught out, never frightened: heavy lids, a glance to the side, half a smile that does not hold.
  nervous: F({ lidL: 0.3, lidR: 0.24, lx: 0.7, bLy: 0.2, bRy: 0.6, bLa: 12, bRa: 8, mc: 0.22, ma: 0.55, mw: 1.05, mo: 0.12, teeth: 1, sweat: 0.7, pupil: 0.8 }),
  shock: F({ lidL: -0.1, lidR: -0.1, wide: 1.32, pupil: 0.55, bLy: 1.25, bRy: 1.25, bLa: 8, bRa: 8, mw: 0.5, mo: 0.95, mc: 0, dy: -0.03, squash: -0.05 }),
  collapse: F({ lidL: 0.3, lidR: 0.12, wide: 1.1, pupil: 0.6, lx: -0.2, ly: 0.3, bLy: 0.2, bRy: 0.7, bLa: 26, bRa: 22, mw: 1.25, mo: 0.22, mc: -0.75, teeth: 1, sweat: 1, tilt: 5, dy: 0.05, squash: 0.06, blush: 0.8 }),
  think: F({ lx: 0.35, ly: -0.9, bLy: 0.8, bRy: 0.05, bLa: -6, bRa: 6, mw: 0.5, mc: -0.1, ma: 0.9, tilt: -6 }),
  excuse: F({ wide: 1.15, lx: 0, ly: -0.15, bLy: 0.95, bRy: 0.5, bLa: 12, bRa: -4, mc: 0.6, mo: 0.45, mw: 1.05, teeth: 1, sweat: 0.35, tilt: 4 }),
  proud: F({ lidL: 0.8, lidR: 0.8, bLy: 0.8, bRy: 0.8, mc: 0.75, mw: 1.0, dy: -0.05, tilt: -4, blush: 0.4 }),
  sulk: F({ lidL: 0.35, lidR: 0.35, lx: -0.7, ly: 0.2, bLy: -0.45, bRy: -0.45, bLa: -14, bRa: -14, mw: 0.6, mc: -0.7, my: 0.1, tilt: 6, blush: 0.5 }),
  sweet: F({ wide: 1.2, pupil: 1.35, bLy: 0.55, bRy: 0.55, bLa: 14, bRa: 14, mc: 0.55, mw: 0.7, tilt: 6, blush: 0.6 }),
  sleepy: F({ lidL: 0.72, lidR: 0.6, bLy: 0.35, bRy: 0.2, mw: 0.55, mo: 0.2, mc: -0.1, tilt: 8, dy: 0.04 }),
  whisper: F({ lx: 0.85, lidL: 0.3, lidR: 0.3, bLy: -0.1, bRy: 0.3, bRa: -6, mw: 0.45, mo: 0.35, ma: 0.7, tilt: 8 }),
  shout: F({ lidL: 0.25, lidR: 0.25, wide: 1.1, bLy: -0.5, bRy: -0.5, bLa: -18, bRa: -18, mw: 1.15, mo: 1.15, mc: 0.1, teeth: 1, tongue: 1, tilt: -3, squash: -0.04 }),
  eat: F({ lidL: 0.85, lidR: 0.85, bLy: 0.6, bRy: 0.6, mw: 0.9, mo: 0.6, mc: 0.5, tongue: 1, blush: 0.6 }),
  // Pretending, eyes squeezed, one of them open enough to see whether it works. Nobody cries in this game.
  weep: F({ lidL: 1, lidR: 0.55, lx: -0.2, ly: -0.1, bLy: 0.35, bRy: 0.75, bLa: 24, bRa: 18, mc: -0.7, mw: 1.15, my: 0.1, tilt: -6, dy: 0.02, blush: 0.6 }),
}
export const mixFace = (a: Face, b: Face, k: number): Face => { const o = { ...a }; for (const i in o) { const n = i as keyof Face; o[n] = a[n] + (b[n] - a[n]) * k } return o }

/** Where the face goes on the drawing and what is particular to it. All in parts of the picture's width and height. */
export interface HeadSpec {
  /** Middle of the eyes, half the distance between them, size of the eye. */
  ex: number; ey: number; gap: number; er: number; tall: number
  mx: number; my: number; mw: number
  iris: string; brow: string; browW: number; browY: number
  skin: string; lip: string
  teeth: 'gap' | 'none' | 'brace' | 'full' | 'one' | 'big'
  lash: number; bag: number; blush: string
  /** The head alone, for the small figure: middle, half width, chin line. */
  hx: number; hy: number; hr: number; chin: number
  /** How quickly the mouth moves, and how high the voice is. */
  pace: number; pitch: number
  /** Beard over the mouth: draws the mouth smaller and brighter. */
  beard?: true
  /** How heavy the lids are at rest, and how much the corners of the mouth curl. */
  rest?: number; curl?: number
  /** Half the width of the neck under the chin. */
  neck?: number
  /** One corner of the mouth always a little higher. */
  crook?: number
  /** Little ones stand lower at the fire. */
  small?: number
  /** Where shoulders and collar start, if it is not just under the chin. */
  cut?: number
  /** Outlines of the hair that hangs below the chin. */
  plaits?: readonly (readonly (readonly [number, number])[])[]
}

const TAU = Math.PI * 2
const sauce = new Image(); sauce.src = bechamel
/** Draws only the face. s = width of the drawing in pixels. */
export function drawFace(g: CanvasRenderingContext2D, h: HeadSpec, f: Face, s: number, t: number, blink: number, talk: number, marks: string | null, skin?: Skin, wet = 0) {
  const X = (n: number) => n * s, line = Math.max(1, s * 0.0065), ink = '#2a1a16'
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'
  // Cheeks
  for (const side of [-1, 1]) {
    const x = X(h.ex + side * h.gap * 1.55), y = X(h.ey + h.er * 2.1), r = X(h.er * 1.5)
    const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, h.blush); q.addColorStop(1, 'rgba(0,0,0,0)')
    g.globalAlpha = f.blush; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  g.globalAlpha = 1
  for (const side of [-1, 1]) {
    const lid = Math.min(1, Math.max((side < 0 ? f.lidL : f.lidR) + (h.rest ?? 0) * Math.max(0, 1.25 - f.wide) * 4, blink)), x = X(h.ex + side * h.gap), y = X(h.ey), rx = X(h.er) * (0.92 + 0.08 * f.wide), ry = X(h.er * h.tall) * f.wide
    if (lid > 0.7) { // closed: a curve, and the lid a little darker than the face
      const shade = g.createRadialGradient(x, y - ry * 0.2, 0, x, y - ry * 0.1, rx * 1.1); shade.addColorStop(0, 'rgba(120,50,30,.05)'); shade.addColorStop(0.8, 'rgba(120,50,30,.24)'); shade.addColorStop(1, 'rgba(120,50,30,0)'); g.fillStyle = shade; g.fillRect(x - rx * 1.2, y - ry * 1.2, rx * 2.4, ry * 1.85)
      g.strokeStyle = ink; g.lineWidth = line * 1.5; g.beginPath(); g.moveTo(x - rx, y + ry * 0.1); g.quadraticCurveTo(x, y + ry * 0.62, x + rx, y + ry * 0.1); g.stroke()
      for (let i = 0; i < h.lash; i++) { const a = side * (0.35 + i * 0.3); g.beginPath(); g.moveTo(x + a * rx, y + ry * 0.32); g.lineTo(x + a * rx * 1.25, y + ry * 0.62); g.stroke() }
    } else {
      g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fillStyle = '#fbf3df'; g.fill(); g.clip()
      const sh = g.createLinearGradient(0, y - ry, 0, y + ry); sh.addColorStop(0, 'rgba(90,55,60,.42)'); sh.addColorStop(0.45, 'rgba(90,55,60,0)'); g.fillStyle = sh; g.fillRect(x - rx, y - ry, rx * 2, ry * 2)
      const pr = X(h.er) * 0.52 * (0.75 + f.pupil * 0.25), px = x + f.lx * rx * 0.5, py = y + f.ly * ry * 0.42
      g.fillStyle = h.iris; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill()
      g.strokeStyle = 'rgba(30,15,12,.55)'; g.lineWidth = line * 0.8; g.stroke()
      g.fillStyle = '#1b100e'; g.beginPath(); g.arc(px, py, pr * 0.58 * f.pupil, 0, TAU); g.fill()
      g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(px + pr * 0.35, py - pr * 0.38, pr * 0.26, 0, TAU); g.fill()
      // Lids are skin sliding over the eye.
      g.fillStyle = h.skin; const drop = (Math.max(0, lid) * 2) * ry
      g.beginPath(); g.moveTo(x - rx * 1.2, y - ry * 1.3); g.lineTo(x + rx * 1.2, y - ry * 1.3); g.lineTo(x + rx * 1.2, y - ry + drop); g.quadraticCurveTo(x, y - ry + drop - ry * 0.35 * (1 - lid * 1.6), x - rx * 1.2, y - ry + drop); g.fill()
      g.strokeStyle = ink; g.lineWidth = line * 1.25; g.beginPath(); g.moveTo(x + rx * 1.2, y - ry + drop); g.quadraticCurveTo(x, y - ry + drop - ry * 0.35 * (1 - lid * 1.6), x - rx * 1.2, y - ry + drop); g.stroke()
      if (f.low > 0) { g.beginPath(); g.moveTo(x - rx * 1.2, y + ry * 1.3); g.lineTo(x + rx * 1.2, y + ry * 1.3); g.lineTo(x + rx * 1.2, y + ry); g.quadraticCurveTo(x, y + ry - f.low * ry * 1.6, x - rx * 1.2, y + ry); g.fill(); g.stroke() }
      g.restore()
      g.strokeStyle = ink; g.lineWidth = line; g.beginPath(); g.ellipse(x, y, rx, ry, 0, Math.PI * 1.04, Math.PI * 1.96); g.stroke()
      g.globalAlpha = 0.45; g.lineWidth = line * 0.7; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0.15, Math.PI - 0.15); g.stroke(); g.globalAlpha = 1
      g.lineWidth = line * 1.1
      for (let i = 0; i < h.lash; i++) { const a = side < 0 ? Math.PI * (1.08 + i * 0.09) : Math.PI * (1.92 - i * 0.09), k = 1.28 - i * 0.03; g.beginPath(); g.moveTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry); g.lineTo(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k); g.stroke() }
    }
    for (let i = 0; i < h.bag; i++) { g.globalAlpha = 0.4; g.strokeStyle = ink; g.lineWidth = line * 0.8; g.beginPath(); g.ellipse(x, y + ry * (0.25 + i * 0.22), rx * 1.05, ry, 0, 0.5, Math.PI - 0.5); g.stroke(); g.globalAlpha = 1 }
    // Brow: a brush stroke, thick inside, thin outside.
    const by = X(h.ey - h.browY) - (side < 0 ? f.bLy : f.bRy) * X(h.er) * 0.75, an = ((side < 0 ? f.bLa : f.bRa) * Math.PI) / 180 * -side, bw = X(h.er) * 1.05, th = X(h.browW)
    g.save(); g.translate(x, by); g.rotate(-an); g.scale(-side, 1); g.fillStyle = h.brow
    g.beginPath(); g.moveTo(bw, -th * 0.45); g.quadraticCurveTo(0, -th * 1.5, -bw, th * 0.35); g.quadraticCurveTo(0, -th * 0.1, bw, th * 0.6); g.closePath(); g.fill(); g.restore()
  }
  mouth(g, h, f, s, talk, t, ink, line)
  if (marks) mark(g, h, f, s, marks)
  if (skin && f.sweat > 0.05) drawSweat(g, skin, f.sweat, wet, s)
  g.restore()
}
function mouth(g: CanvasRenderingContext2D, h: HeadSpec, f: Face, s: number, talk: number, t: number, ink: string, line: number) {
  const w = h.mw * s * f.mw * (1 - talk * 0.14), x = h.mx * s, y = (h.my + f.my * 0.05) * s, open = Math.max(0, Math.max(f.mo, talk * 0.75)) * h.mw * s * 0.95, c = f.mc * h.mw * s * 0.55, a = (f.ma + (h.crook ?? 0)) * h.mw * s * 0.3
  const L: [number, number] = [x - w, y - c * 0.55 + a * 0.5], R: [number, number] = [x + w, y - c * 0.55 - a]
  g.strokeStyle = ink; g.lineWidth = line * 1.5
  const upper = () => g.bezierCurveTo(x - w * 0.4, y + c * 0.5, x + w * 0.4, y + c * 0.5, R[0], R[1])
  if (open > line * 1.6) {
    const shape = () => { g.beginPath(); g.moveTo(L[0], L[1]); upper(); g.bezierCurveTo(x + w * 0.75, y + c * 0.5 + open * 1.25, x - w * 0.75, y + c * 0.5 + open * 1.25, L[0], L[1]); g.closePath() }
    shape(); g.fillStyle = '#5a1f22'; g.fill(); g.save(); g.clip()
    if (f.tongue > 0 || talk > 0.3) { g.fillStyle = '#c9615c'; g.beginPath(); g.ellipse(x + a * 0.2, y + c * 0.5 + open * 0.95, w * 0.55, open * 0.42, 0, 0, TAU); g.fill() }
    if (f.teeth > 0 || talk > 0.2) teeth(g, h.teeth, x, Math.min(L[1], y + c * 0.4) , w, Math.min(open * 0.62, h.mw * s * 0.42) + Math.abs(c) * 0.35, line, ink)
    g.restore(); shape(); g.strokeStyle = ink; g.lineWidth = line * 1.5; g.stroke()
  } else { // A brush stroke: thin at the ends, thickest a little off the middle.
    const m = line * 1.15; g.beginPath(); g.moveTo(L[0], L[1]); g.bezierCurveTo(x - w * 0.4, y + c * 0.5 - m, x + w * 0.4, y + c * 0.5 - m * 0.6, R[0], R[1]); g.bezierCurveTo(x + w * 0.5, y + c * 0.5 + m, x - w * 0.35, y + c * 0.5 + m * 1.5, L[0], L[1]); g.closePath(); g.fillStyle = ink; g.fill(); g.lineWidth = line * 0.5; g.stroke()
  }
  // A little colour under the line, so a closed mouth has a lip. Corners only when the mouth means something.
  if (open <= line * 1.6) { g.fillStyle = 'rgba(178,74,58,.34)'; g.beginPath(); g.moveTo(x - w * 0.62, y + c * 0.35 + line * 0.7); g.quadraticCurveTo(x, y + c * 0.5 + line * 1.2, x + w * 0.62, y + c * 0.35 - a * 0.4 + line * 0.7); g.quadraticCurveTo(x, y + c * 0.5 + line * 5.4, x - w * 0.62, y + c * 0.35 + line * 0.7); g.fill() }
  const curl = line * 1.3 * (h.curl ?? 1) * (open > line * 1.6 ? 1 : Math.min(1, Math.abs(f.mc) * 1.6 - 0.2)); g.lineWidth = line * 0.75; if (curl > line * 0.4) { g.beginPath(); g.arc(L[0], L[1], curl, 0.6, 3.6); g.stroke(); g.beginPath(); g.arc(R[0], R[1], curl, -0.6, 2.4); g.stroke() }
  g.globalAlpha = 0.35; g.beginPath(); g.ellipse(x, y + c * 0.45 + open * 0.98 + h.mw * s * 0.2, w * 0.3, h.mw * s * 0.07, 0, 0.2, Math.PI - 0.2); g.stroke(); g.globalAlpha = 1
}
function teeth(g: CanvasRenderingContext2D, kind: HeadSpec['teeth'], x: number, top: number, w: number, d: number, line: number, ink: string) {
  g.fillStyle = '#fff6e2'; g.strokeStyle = 'rgba(60,30,25,.45)'; g.lineWidth = line * 0.7
  const box = (cx: number, tw: number, th: number) => { g.beginPath(); g.moveTo(cx - tw / 2, top - d); g.lineTo(cx - tw / 2, top + th * 0.8); g.quadraticCurveTo(cx - tw / 2, top + th, cx, top + th); g.quadraticCurveTo(cx + tw / 2, top + th, cx + tw / 2, top + th * 0.8); g.lineTo(cx + tw / 2, top - d); g.closePath(); g.fill(); g.stroke() }
  if (kind === 'none') { box(x - w * 0.72, w * 0.36, d * 0.7); box(x + w * 0.72, w * 0.36, d * 0.7); return }
  if (kind === 'one') { box(x + w * 0.18, w * 0.34, d); return }
  if (kind === 'gap') { box(x - w * 0.27, w * 0.36, d * 1.15); box(x + w * 0.27, w * 0.36, d * 1.15); box(x - w * 0.7, w * 0.36, d * 0.7); box(x + w * 0.7, w * 0.36, d * 0.7); return }
  if (kind === 'big') { box(x - w * 0.2, w * 0.4, d * 1.4); box(x + w * 0.2, w * 0.4, d * 1.4); box(x - w * 0.62, w * 0.4, d * 0.8); box(x + w * 0.62, w * 0.4, d * 0.8); return }
  for (let i = -3; i <= 3; i++) box(x + i * w * 0.29, w * 0.29, d * (1 - Math.abs(i) * 0.08))
  if (kind === 'brace') { g.strokeStyle = '#8fa3b8'; g.lineWidth = line * 1.3; g.beginPath(); g.moveTo(x - w, top + d * 0.45); g.lineTo(x + w, top + d * 0.45); g.stroke(); g.fillStyle = '#b9c8d6'; for (let i = -3; i <= 3; i++) g.fillRect(x + i * w * 0.29 - line * 1.5, top + d * 0.45 - line * 1.5, line * 3, line * 3) }
  void ink
}
/** What the scene left on the face. */
function mark(g: CanvasRenderingContext2D, h: HeadSpec, f: Face, s: number, kind: string) {
  const x = h.mx * s, y = (h.my - 0.012) * s - h.mw * s * (0.34 + Math.max(0, f.mc) * 0.18), w = h.mw * s * 1.25, blob = (cx: number, cy: number, r: number) => { g.beginPath(); g.ellipse(cx, cy, r * 1.25, r, 0, 0, TAU); g.fill() }
  if (kind.includes('bechamel') && sauce.naturalWidth) { const sw = w * 2.9, sh = sw * sauce.naturalHeight / sauce.naturalWidth; g.drawImage(sauce, x - sw / 2, y - sh * 0.36, sw, sh) }
  if (kind.includes('falsebrow')) { const bx = (h.ex + h.gap) * s, by = (h.ey - h.browY * 0.86) * s; g.save(); g.translate(bx, by); g.rotate(0.28); g.scale(0.62, 0.8); g.fillStyle = '#6b4327'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, -w * 0.1); g.bezierCurveTo(d * w * 0.5, -w * 0.4, d * w * 0.9, w * 0.15, d * w * 1.25, -w * 0.32); g.bezierCurveTo(d * w * 1.1, w * 0.4, d * w * 0.3, w * 0.35, 0, w * 0.12); g.fill() } g.restore() }
  if (kind.includes('falsemo')) { g.fillStyle = '#6b4327'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x, y - w * 0.1); g.bezierCurveTo(x + d * w * 0.5, y - w * 0.4, x + d * w * 0.9, y + w * 0.15, x + d * w * 1.25, y - w * 0.32); g.bezierCurveTo(x + d * w * 1.1, y + w * 0.4, x + d * w * 0.3, y + w * 0.35, x, y + w * 0.12); g.fill() } }
  if (kind.includes('choc') || kind.includes('grape')) { g.fillStyle = kind.includes('choc') ? '#6a3b22' : '#7d8f3f'; for (let i = 0; i < 9; i++) blob(x + Math.cos(i * 2.4) * w * 1.0, y + w * 0.5 + Math.sin(i * 2.4) * w * 0.55, w * (0.05 + (i % 3) * 0.03)) }
  if (kind.includes('soot')) { g.fillStyle = 'rgba(29,26,34,.5)'; for (let i = 0; i < 7; i++) blob(h.ex * s + Math.cos(i * 1.9) * h.gap * s * 2, h.ey * s + Math.sin(i * 2.7) * h.gap * s * 1.9, s * (0.012 + (i % 3) * 0.008)) }
}
