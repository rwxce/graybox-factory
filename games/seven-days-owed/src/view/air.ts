// Weather and air of each place: motes, wisps, ash, fog, rain, and the glints on the marsh.
import { type World } from '../sim/core.ts'
import { mist } from './light.ts'
import { gentle, type Fx } from './fx.ts'
import { H, RAMP, W, hash, type Ctx } from './pal.ts'
import { at } from './stage.ts'

export const raining = (w: World) => w.level.biome !== 'crypt' && [3, 5, 6].includes(w.day)
export function water(c: Ctx) {
  const x0 = Math.floor(at.x / 14), y0 = Math.floor(at.y / 9)
  for (let j = 0; j < H / 9 + 1; j++) for (let i = 0; i < W / 14 + 2; i++) {
    const cx = x0 + i, cy = y0 + j, h = hash(cx, cy); if (h > 0.42) continue
    const k = Math.sin(at.time * (0.7 + h * 2) + h * 40 + cx * 0.4); if (k < 0.25) continue
    c.fillStyle = k > 0.85 ? '#8a86b8' : k > 0.6 ? '#5d5890' : '#453f70'
    const n = Math.round(2 + k * 6), x = Math.round(cx * 14 + hash(cy, cx) * 9 + at.time * 3 % 5) - at.x, y = Math.round(cy * 9 + h * 14) - at.y; c.fillRect(x, y, n, 1); if (k > 0.8) c.fillRect(x + 2, y + 1, n - 3, 1)
  }
}
export function drift(w: World, fx: Fx) { // new motes at the edges of what is seen
  if (at.dt <= 0) return
  const b = w.level.biome, x = at.x + fx.rnd() * W, y = at.y + fx.rnd() * H, p = fx.rnd()
  if (b === 'village' && p < 0.12) fx.bit(x, y, 10, 'gold', { vx: 8, vz: 3, drag: 0, life: 3 })
  if (b === 'graveyard' && p < 0.05) fx.bit(x, y, 2, 'teal', { vz: 10, vx: fx.rnd() * 8 - 4, drag: 0, life: 2.6, size: 2 })
  if (b === 'marsh' && p < 0.09) fx.bit(x, y, 6, 'plague', { vx: fx.rnd() * 20 - 10, vz: fx.rnd() * 6 - 2, drag: 0.2, life: 2.2 })
  if (b === 'wood' && p < 0.07) fx.bit(x, y, 60, 'dirt', { vx: -12, g: 0, vz: -22, drag: 0, life: 3, size: 2, lit: false })
  if (b === 'crypt' && p < 0.09) fx.bit(x, y, 20, 'dust', { vx: 3, vz: -4, drag: 0, life: 3 })
  if (b === 'moor' && p < 0.2) fx.bit(at.x + fx.rnd() * W * 1.3, y, 12, 'dust', { vx: -130, vy: 8, drag: 0, life: 1.4 })
  if (b === 'court' && p < 0.12) fx.bit(x, y, 80, 'dust', { vx: -8, vz: -18, drag: 0, life: 3.4 })
  if (raining(w)) for (let i = 0; i < 2; i++) { const rx = at.x + fx.rnd() * W, ry = at.y + fx.rnd() * H; fx.bit(rx, ry, 0, 'ice', { vx: 14, vz: 22, g: 160, life: 0.22, lit: false }); fx.bit(rx, ry, 0, 'ice', { vx: -14, vz: 22, g: 160, life: 0.22, lit: false }) }
}
export function over(c: Ctx, w: World) {
  const b = w.level.biome, thick = { graveyard: 0.75, marsh: 0.9, wood: 0.55, moor: 0.8, crypt: 0.3, court: 0.4, village: 0.25 }[b] ?? 0.4
  for (let i = 0; i < 3; i++) { // bands that lie on the level, not on the glass
    const y = ((((i * 131 - at.y) % 393) + 393) % 393) - 96, x = -((((at.x + at.time * (6 + i * 4) * (i % 2 ? -1 : 1)) % 512) + 512) % 512)
    c.globalAlpha = thick * (0.7 + 0.3 * Math.sin(at.time * 0.3 + i * 2)); c.drawImage(mist(), Math.round(x), y); c.drawImage(mist(), Math.round(x) + 512, y)
  }
  c.globalAlpha = 1
  if (!raining(w)) return
  c.fillStyle = RAMP.ice[3]; c.globalAlpha = 0.7
  const n = gentle() ? 26 : 80
  for (let i = 0; i < n; i++) { const v = 380 + hash(i, 1) * 160, y = ((hash(i, 2) * 400 + at.time * v - at.y) % 310 + 310) % 310 - 20, x = ((hash(i, 3) * 560 - at.time * v * 0.22 - at.x) % 520 + 520) % 520 - 20; for (let q = 0; q < 3; q++) c.fillRect(Math.round(x) - q, Math.round(y) + q * 4, 1, 4) }
  c.globalAlpha = 1
}
