// The title: Death, the hourglass and seven candles. The drawn background when it exists, a plain one until then, and life on top.
import { TAU, clamp } from '../sim/core.ts'
import { look, sheet } from './assets.ts'
import { gentle } from './fx.ts'
import { halo, mist } from './light.ts'
import { C, H as SH, RAMP, TITLE, W as SW, bayer, hash, hex, keep, noise, paint, type Ctx } from './pal.ts'

const [W, H] = TITLE
// Where the moving things sit in the picture; the sheet's entry may give its own points.
const points = { glass: [197, 162] as [number, number], candles: [[171, 193], [181, 192], [191, 191], [201, 190], [210, 189], [219, 187], [228, 187]] as [number, number][] }

const plain = () => keep('titlePlain', () => paint(W, H, (put) => {
  const n = hex(C.night), d = hex(C.dusk), b = hex(C.bone), m = [48, 62, 58] as [number, number, number]
  const shape = (px: number, py: number) => { const x = px + 6, y = py - 34
    if (Math.hypot((x - 143) / 17, (y - 112) / 22) < 1) return x > 139 && y > 100 && y < 128 && x < 158 ? n : b // hood
    if (y > 124 && y < 224 && x > 122 - (y - 124) * 0.35 && x < 158 - (y > 160 ? 14 : 0) + (y - 124) * 0.1) return bayer(x, y) < 0.3 + ((x % 13) / 26) ? d : b
    if (y > 138 && y < 152 && x > 150 && x < 208) return b // the arm
    if (y > 168 && y < 184 && x > 142 && x < 256) return [96, 70, 66] as typeof n
    if (y > 183 && y < 226 && ((x > 163 && x < 172) || (x > 242 && x < 251))) return [70, 50, 56] as typeof n
    if (Math.hypot((x - 268) / 13, (y - 182) / 12) < 1) return [238, 230, 220] as typeof n // the hero, on one knee
    if (y > 192 && y < 248 && x > 262 - (y - 192) * 0.25 && x < 276 + (y - 192) * 0.55) return bayer(x, y) < 0.35 ? d : b
    if (x > 355 && x < 396 && y > 124 + Math.abs(x - 375) * 0.25 && y < 172) return [92, 90, 108] as typeof n
    if (y > 172 && y < 222 && x > 322 && x < 392 && x > 340 - (y - 172) * 0.35) return n
    return null
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = shape(x, y); if (s) { const e = !shape(x - 1, y) || !shape(x + 1, y) || !shape(x, y - 1) || !shape(x, y + 1); put(x, y, e ? n : s); continue }
    if (y < 182) { put(x, y, n); continue }
    const g = noise(x / 22, y / 9) + (y - 182) / 200 + bayer(x, y) * 0.4; put(x, y, g > 0.95 ? m : g > 0.6 ? [38, 44, 54] : [30, 27, 46])
  }
}))

export function drawTitle(c: Ctx, time: number) {
  const s = sheet('world/title'), glass = (s?.raw.hourglass ? [s.raw.hourglass.x, s.raw.hourglass.y] : points.glass) as [number, number], candles = (s?.raw.flames ?? points.candles) as [number, number][], slow = gentle() ? 0.3 : 1
  c.setTransform(1, 0, 0, 1, Math.round(clamp(SW / 2 - 184, SW - W, 0)), Math.round((SH - H) * 0.7)) // a screen of another shape cuts the drawing: Death and the hourglass stay
  c.drawImage(s ? look(s, 'base') : plain(), 0, 0)
  for (let i = 0; i < 70; i++) { // stars in the empty half of the sky
    const x = Math.floor(hash(i, 1) * W), y = Math.floor(hash(i, 2) ** 1.5 * 98), k = Math.sin(time * (0.6 + hash(i, 4) * 1.8) * slow + i) * 0.5 + 0.5
    c.fillStyle = k > 0.8 && hash(i, 5) > 0.6 ? RAMP.bone[1] : k > 0.35 ? '#6b6390' : '#3a345a'; c.fillRect(x, y, 1, 1)
    if (k > 0.94 && hash(i, 6) > 0.86) { c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3) }
  }
  const fog = (y: number, v: number, a: number) => { c.globalAlpha = a; const x = -Math.floor((time * v * slow) % 512); c.drawImage(mist(), x, y); c.drawImage(mist(), x + 512, y); c.globalAlpha = 1 }
  fog(146, 5, 0.6)
  // sand: a thread through the neck, grains that bounce on the heap, light that breathes
  const [gx, gy] = glass, breath = Math.sin(time * 1.7 * slow)
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.2 + breath * 0.04; const g = halo(40, [70, 200, 175]); c.drawImage(g, gx - (g.width >> 1), gy - (g.height >> 1)); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
  c.fillStyle = RAMP.teal[0]; for (let i = 0; i < 9; i++) if ((i + Math.floor(time * 16)) % 3) c.fillRect(gx, gy + i, 1, 1)
  for (let i = 0; i < 5; i++) { const k = (time * 1.4 + i / 5) % 1, side = hash(i, Math.floor(time * 1.4 + i / 5)) * 8 - 4; c.fillStyle = RAMP.teal[1]; c.fillRect(Math.round(gx + side * k), Math.round(gy + 10 - Math.sin(k * Math.PI) * 3), 1, 1) }
  for (let i = 0; i < 9; i++) { const k = (time * 0.16 * slow + i / 9) % 1; c.fillStyle = RAMP.teal[k < 0.3 ? 1 : k < 0.65 ? 2 : 3]; c.fillRect(Math.round(gx + Math.sin(k * 7 + i * 2) * (5 + k * 16)), Math.round(gy - 6 - k * 74), k < 0.4 ? 2 : 1, k < 0.4 ? 2 : 1) }
  candles.forEach(([x, y], i) => { // each flame leans on its own
    const lean = Math.round(Math.sin(time * 5 * slow + i * 1.9) + Math.sin(time * 8.3 * slow + i) * 0.6), tall = 5 + Math.round(Math.sin(time * 9 * slow + i * 2.3))
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.16 + 0.03 * Math.sin(time * 9 * slow + i * 3); const h = halo(24, [230, 180, 110]); c.drawImage(h, x - 24, y - 26); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
    for (let n = 0; n < tall; n++) { const r = n < 2 ? 1 : n < tall - 2 ? 1 : 0; c.fillStyle = RAMP.gold[n < 2 ? 0 : n < tall - 1 ? 1 : 2]; c.fillRect(x - r + (n > 2 ? lean : 0), y - n, r * 2 + 1, 1) }
  })
  fog(196, -7, 0.6); fog(222, 11, 0.9)
  for (let i = 0; i < 12; i++) { const k = (time * 0.05 * slow + hash(i, 9)) % 1, x = hash(i, 8) * W + Math.sin(time * 0.5 + i) * 12; c.fillStyle = Math.sin(k * TAU * 3 + i) > 0 ? '#7d76a0' : '#4d4770'; c.fillRect(Math.round(x), Math.round(H - k * 130), 1, 1) }
  c.setTransform(1, 0, 0, 1, 0, 0)
}
