// The dark of each day and what cuts it. The map is multiplied over the picture: white leaves a pixel as it is, dark hides it.
import type { World } from '../sim/core.ts'
import { tune } from '../tuning.ts'
import { H, W, bayer, keep, layer, noise, paint, type RGB } from './pal.ts'

// Light with no lamp near, at dawn and at nightfall of each day.
const days: [RGB, RGB][] = [
  [[242, 212, 180], [190, 134, 140]], [[214, 188, 176], [156, 116, 144]], [[176, 158, 174], [122, 98, 142]], [[150, 138, 176], [102, 88, 140]],
  [[122, 112, 162], [84, 74, 126]], [[98, 90, 146], [68, 60, 110]], [[78, 72, 126], [56, 50, 96]],
]
const steps = 6 // fixed: rings a light falls off in; more would look like a smooth gradient

export const fire: RGB = [255, 176, 104], soul: RGB = [120, 214, 196]
const spot = (r: number, c: RGB) => keep(`light${r}|${c}`, () => paint(r * 2, r * 2, (put) => {
  for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) {
    const f = 1 - Math.hypot(x - r + 0.5, y - r + 0.5) / r; if (f <= 0) continue
    const q = Math.min(1, Math.floor(f * 1.25 * steps + bayer(x, y)) / steps); if (q > 0) put(x, y, c, Math.round(q * 255))
  }
}))
const corners = () => keep('corners', () => paint(W, H, (put) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)), q = Math.floor((e - 0.82) * 7 + bayer(x, y)); if (q > 0) put(x, y, [16, 12, 30], Math.min(3, q) * 38) }
}))
// Slanting bars of late sun, one tile of a pattern that repeats.
const shafts = () => keep('shafts', () => paint(512, 512, (put) => {
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const a = (((x + y * 1) % 512) + 512) % 512 / 512, s = Math.sin(a * Math.PI * 6) * 0.6 + Math.sin(a * Math.PI * 14 + 1) * 0.4, q = Math.floor((s * 0.8 + 0.1) * 3 + bayer(x, y))
    if (q > 0) put(x, y, [255, 186, 104], Math.min(3, q) * 22)
  }
}))

export type Lights = ReturnType<typeof createLights>
export function createLights() {
  const c = layer(W, H)
  let cx = 0, cy = 0, dark = 0
  return {
    map: c.canvas,
    get dark() { return dark }, // 0 in full day, 1 in the blackest night
    begin(w: World, camX: number, camY: number) {
      cx = camX; cy = camY
      const [a, b] = days[Math.max(0, Math.min(6, w.day - 1))], k = Math.min(1, w.step / Math.max(1, w.places.length - 1)), inside = w.level.biome === 'crypt' ? 0.72 : w.mode === 'lair' ? 0.86 : 1
      const m = a.map((v, i) => Math.round((v + (b[i] - v) * k) * inside))
      dark = 1 - (m[0] + m[1] + m[2]) / 660
      c.globalCompositeOperation = 'source-over'; c.fillStyle = `rgb(${m})`; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter'
      const sun = w.level.biome === 'crypt' ? 0 : Math.max(0, 1 - (w.day - 1) * 0.36) * (1 - k * 0.6)
      if (sun > 0.05) { c.globalAlpha = sun; const ox = -(((camX % 512) + 512) % 512), oy = -(((camY % 512) + 512) % 512); for (let y = oy; y < H; y += 512) for (let x = ox; x < W; x += 512) c.drawImage(shafts(), x, y); c.globalAlpha = 1 }
    },
    // x, y in the world. It moves in steps of four so the dither stays still on the ground.
    add(x: number, y: number, r: number, col: RGB, power = 1) {
      r = Math.max(8, Math.round(r / 8) * 8); const sx = (Math.round((x - r) / 4) * 4) - cx, sy = (Math.round((y - r) / 4) * 4) - cy
      if (sx > W || sy > H || sx < -r * 2 || sy < -r * 2) return
      c.globalAlpha = Math.min(1, power * (0.35 + dark * 0.75)); c.drawImage(spot(r, col), sx, sy); c.globalAlpha = 1
    },
    end() { c.globalCompositeOperation = 'source-over'; c.drawImage(corners(), 0, 0) },
  }
}
export type Halo = { x: number; y: number; r: number; c: RGB }
// A weak bloom drawn on top, only for fire and magic.
export const halo = (r: number, c: RGB) => spot(Math.max(8, Math.round(r / 8) * 8), c)
export const mist = () => keep('mist', () => paint(512, 96, (put) => { // a band of fog that repeats sideways
  for (let y = 0; y < 96; y++) for (let x = 0; x < 512; x++) {
    const wrap = x / 512, n = noise(x / 46, y / 15) * (1 - wrap) + noise((x - 512) / 46, y / 15) * wrap, q = Math.floor(((n - 0.44) * 2.2 * Math.sin((y / 96) * Math.PI)) * 4 + bayer(x, y) * 0.9)
    if (q > 0) put(x, y, [150, 140, 190], Math.min(3, q) * 20)
  }
}))
