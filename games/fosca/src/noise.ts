// Deterministic noise. Everything in the trench is built from these, so the same world loads every time.
export function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hash2(x: number, y: number, seed = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2147483647)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// Value noise in -1..1. `period` (in lattice cells) makes it tile, for textures.
export function noise2(x: number, y: number, seed = 0, period = 0) {
  const xi = Math.floor(x), yi = Math.floor(y)
  const u = fade(x - xi), v = fade(y - yi)
  const wrap = (n: number) => (period ? ((n % period) + period) % period : n)
  const x0 = wrap(xi), x1 = wrap(xi + 1), y0 = wrap(yi), y1 = wrap(yi + 1)
  return lerp(lerp(hash2(x0, y0, seed), hash2(x1, y0, seed), u), lerp(hash2(x0, y1, seed), hash2(x1, y1, seed), u), v) * 2 - 1
}

export function fbm(x: number, y: number, octaves = 5, seed = 0, period = 0) {
  let sum = 0, amp = 0.5, total = 0
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x, y, seed + i * 17, period) * amp
    total += amp
    x *= 2; y *= 2; period *= 2; amp *= 0.5
  }
  return sum / total
}

// Sharp crests: good for rock strata and ripples.
export function ridged(x: number, y: number, octaves = 5, seed = 0, period = 0) {
  let sum = 0, amp = 0.5, total = 0
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise2(x, y, seed + i * 31, period))
    sum += n * n * amp
    total += amp
    x *= 2; y *= 2; period *= 2; amp *= 0.5
  }
  return sum / total
}

// Distance to the nearest and second nearest feature point, tiling over `period` cells.
export function worley(x: number, y: number, seed = 0, period = 0): [number, number] {
  const xi = Math.floor(x), yi = Math.floor(y)
  let a = 9, b = 9
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j
    const wx = period ? ((cx % period) + period) % period : cx, wy = period ? ((cy % period) + period) % period : cy
    const dx = cx + hash2(wx, wy, seed) - x, dy = cy + hash2(wx, wy, seed + 7) - y
    const d = Math.sqrt(dx * dx + dy * dy)
    if (d < a) { b = a; a = d } else if (d < b) b = d
  }
  return [a, b]
}
