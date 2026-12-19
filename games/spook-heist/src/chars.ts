// The characters, drawn with the pen: the monster (after the icon), the guards and the dog.
// Sizes are in pixels; (x, y) is the point between the feet.
import { INK, MINT, LIGHT, GOLD, blob, ink, path, smooth, hash, line } from './pen.ts'

export interface MonsterPose {
  dir: 1 | -1
  walk: number // walking phase, radians; NaN when standing
  squash?: number // 1 = normal, <1 flatter
  dark?: boolean // in shadow: body dims, eyes glow
  carry?: boolean // holds the stolen piece
  look?: number // -1..1 eyes look up/down
  tiptoe?: boolean
  alpha?: number
}

export function drawMonster(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, pose: MonsterPose, time: number) {
  const s = size / 100 // the drawing is designed 100 px tall
  const walking = !Number.isNaN(pose.walk)
  const bob = walking ? Math.abs(Math.sin(pose.walk)) * 6 : Math.sin(time * 2.2) * 1.5
  const sq = pose.squash ?? 1
  ctx.save()
  ctx.globalAlpha = pose.alpha ?? 1
  ctx.translate(x, y)
  ctx.scale(pose.dir * s / Math.sqrt(sq), s * sq)
  const w = Math.max(1.6, 3.2 * s) / s
  // feet
  const f1 = walking ? Math.sin(pose.walk) * 10 : 0
  const lift = pose.tiptoe ? 3 : 0
  for (const [fx, ph] of [[-14, f1], [12, -f1]]) {
    blob(ctx, fx + ph, -5 - lift - Math.max(0, Math.sin(pose.walk + (fx < 0 ? 0 : Math.PI))) * (walking ? 6 : 0), 11, 6, 31 + fx, 1)
    ink(ctx, pose.dark ? '#4f8c6a' : '#5fb874', w)
  }
  ctx.translate(0, -bob)
  // body: a furry egg
  const body: [number, number][] = []
  const n = 26
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const r = 1 + (i % 2 ? 0.05 : -0.02) + hash(i, 4) * 0.03
    const rx = 36 * r, ry = (Math.sin(a) < 0 ? 46 : 38) * r
    body.push([Math.cos(a) * rx, -44 + Math.sin(a) * ry])
  }
  // horns
  for (const side of [-1, 1]) {
    path(ctx, [[side * 14, -78], [side * 22, -100], [side * 30, -106], [side * 27, -90], [side * 25, -76]], true, 50 + side, 1)
    ink(ctx, '#f1dcb0', w)
    line(ctx, side * 17, -88, side * 26, -92, w * 0.6, 52 + side)
  }
  smooth(ctx, body, 7, 1.4)
  ink(ctx, pose.dark ? '#5a9a83' : MINT, w)
  // belly spots
  ctx.fillStyle = pose.dark ? 'rgba(40,70,60,0.35)' : 'rgba(60,140,90,0.35)'
  blob(ctx, -20, -30, 6, 5, 3, 0.6); ctx.fill(); blob(ctx, -24, -18, 3.5, 3, 4, 0.5); ctx.fill()
  // arm
  const arm = walking ? Math.sin(pose.walk + Math.PI) * 6 : 0
  if (pose.carry) {
    blob(ctx, 30, -58, 10, 9, 8, 1); ink(ctx, GOLD, w)
    line(ctx, 25, -60, 35, -56, w * 0.5, 9)
    blob(ctx, 26, -50, 8, 7, 10, 1); ink(ctx, pose.dark ? '#5a9a83' : MINT, w)
  } else {
    blob(ctx, 30 + arm * 0.3, -32 + arm, 8, 7, 11, 1); ink(ctx, pose.dark ? '#5a9a83' : MINT, w)
  }
  // eyes: big and yellow, looking ahead
  const look = pose.look ?? 0
  const blink = Math.sin(time * 1.3) > 0.985 ? 0.15 : 1
  for (const [ex, er] of [[-6, 13], [18, 12]]) {
    ctx.save(); ctx.translate(ex, -58); ctx.scale(1, blink)
    blob(ctx, 0, 0, er, er * 1.05, 12 + ex, 0.8)
    ink(ctx, pose.dark ? '#fff27a' : LIGHT, w)
    blob(ctx, 4.5, look * 4 - 1, er * 0.42, er * 0.46, 13 + ex, 0.4)
    ink(ctx, INK, 0)
    ctx.restore()
  }
  if (pose.dark) { ctx.globalAlpha = 0.25 * (pose.alpha ?? 1); for (const [ex, er] of [[-6, 20], [18, 19]]) { blob(ctx, ex, -58, er, er, 14, 0); ink(ctx, LIGHT, 0) } ctx.globalAlpha = pose.alpha ?? 1 }
  // brow and grin
  line(ctx, -14, -76, 0, -73, w * 0.8, 15)
  line(ctx, 10, -73, 26, -76, w * 0.8, 16)
  path(ctx, [[-4, -38], [8, -30], [24, -36], [20, -40], [6, -36]], true, 17, 0.6)
  ink(ctx, '#6e3f86', w * 0.8)
  path(ctx, [[10, -34], [13, -30], [15, -35]], true, 18, 0.3); ink(ctx, '#fff6e0', w * 0.4)
  ctx.restore()
}

export type GuardLook = 'normal' | 'brave' | 'headphones' | 'torch' | 'dog'
export interface GuardPose {
  type: GuardLook
  dir: 1 | -1
  walk: number // NaN when standing
  fright: number // 0 calm .. 1 hair on end
  spin: number // legs spinning, 0..1
  run: boolean
  alert: boolean
  sees: boolean
  play?: boolean // dog playing
  torchOn?: boolean
}

const UNIFORM: Record<string, string> = { normal: '#3f5a96', brave: '#7a3b4f', headphones: '#2f7a73', torch: '#6a5a2e', dog: '#b07a4a' }
const SKIN = ['#f2c7a0', '#d9a47a', '#a8714c', '#f0d2b4'] // fixed: a few skin tones for the guards

export function drawGuard(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: GuardPose, time: number, seed: number) {
  if (p.type === 'dog') return drawDog(ctx, x, y, size * 0.5, p, time, seed)
  const s = size / 100
  const walking = !Number.isNaN(p.walk)
  const w = Math.max(1.6, 3.2 * s) / s
  ctx.save()
  ctx.translate(x, y)
  const jump = p.fright > 0 && !p.run ? Math.sin(Math.min(1, p.fright) * Math.PI) * 26 : 0
  const shiver = p.fright > 0 ? Math.sin(time * 60) * 2 * p.fright : 0
  ctx.translate(shiver * s, -jump * s)
  ctx.scale(p.dir * s, s)
  const big = p.type === 'brave' ? 1.18 : 1
  const skin = SKIN[seed % SKIN.length]
  const uni = UNIFORM[p.type]
  // legs
  if (p.spin > 0) {
    // the cartoon wheel of legs before he bolts
    ctx.save(); ctx.translate(0, -16)
    for (let k = 0; k < 6; k++) {
      const a = time * 40 + (k / 6) * Math.PI * 2
      line(ctx, 0, 0, Math.cos(a) * 18, Math.sin(a) * 14, w * 1.6, 60 + k, '#2c2a3a')
    }
    ctx.globalAlpha = 0.5
    smooth(ctx, Array.from({ length: 10 }, (_, i) => [Math.cos(i / 10 * Math.PI * 2) * 20, Math.sin(i / 10 * Math.PI * 2) * 15] as [number, number]), 61, 2)
    ink(ctx, null, w * 0.6)
    ctx.restore()
  } else {
    const ph = walking ? Math.sin(p.walk) : 0
    const stride = p.run ? 18 : 10
    for (const k of [-1, 1]) {
      const fx = k * 6 + ph * stride * k
      path(ctx, [[k * 7, -38], [fx, -2]], false, 62 + k, 1)
      ink(ctx, null, w * 3.6, '#2c2a3a')
      blob(ctx, fx + 4, -2, 8, 4, 63 + k, 0.6); ink(ctx, INK, 0)
    }
  }
  // body
  ctx.save(); ctx.scale(big, big)
  const lean = p.run ? 12 : 0
  path(ctx, [[-17, -38], [-19 + lean, -84], [17 + lean, -84], [17, -38]], true, 64, 1.4)
  ink(ctx, uni, w)
  line(ctx, -16, -48, 16, -48, w * 1.4, 65, '#2c2a3a')
  blob(ctx, 8 + lean, -72, 3, 3, 66, 0.3); ink(ctx, GOLD, w * 0.5)
  // arms
  if (p.fright > 0.05 || p.run) {
    for (const k of [-1, 1]) { path(ctx, [[k * 14 + lean, -80], [k * 26 + lean, -100], [k * 24 + lean, -112]], false, 67 + k, 1.5); ink(ctx, null, w * 2.6, uni) }
  } else {
    const sw = walking ? Math.sin(p.walk) * 8 : 0
    path(ctx, [[2, -80], [4 + sw, -62], [6 + sw, -50]], false, 68, 1); ink(ctx, null, w * 2.6, uni)
    blob(ctx, 6 + sw, -48, 4, 4, 69, 0.4); ink(ctx, skin, w * 0.6)
  }
  // torch
  if (p.type === 'torch' && !p.run) {
    path(ctx, [[10, -66], [26, -68], [26, -61], [10, -61]], true, 70, 0.6); ink(ctx, '#55505f', w * 0.8)
    blob(ctx, 27, -64.5, 3, 4.5, 71, 0.3); ink(ctx, p.torchOn ? LIGHT : '#888', w * 0.6)
  }
  // head
  const hx = lean * 1.2
  blob(ctx, hx, -100, 15, 17, 72, 1.2)
  ink(ctx, skin, w)
  // hair on end when frightened
  if (p.fright > 0.05) {
    const n = 7
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (k - (n - 1) / 2) * 0.28
      const len = 10 + p.fright * 20 + Math.sin(time * 30 + k) * 2
      line(ctx, hx + Math.cos(a) * 12, -100 + Math.sin(a) * 14, hx + Math.cos(a) * (12 + len), -100 + Math.sin(a) * (14 + len), w * 1.2, 73 + k, '#3a2a20')
    }
  } else {
    // cap
    path(ctx, [[hx - 15, -108], [hx - 12, -124], [hx + 12, -124], [hx + 15, -108]], true, 74, 0.8); ink(ctx, uni, w)
    path(ctx, [[hx + 8, -109], [hx + 24, -107], [hx + 15, -112]], true, 75, 0.5); ink(ctx, '#2c2a3a', w * 0.6)
  }
  // face
  if (p.fright > 0.05) {
    for (const ex of [-1, 9]) { blob(ctx, hx + ex, -103, 5.5, 6.5, 76 + ex, 0.5); ink(ctx, '#fff', w * 0.6); blob(ctx, hx + ex + 1, -103, 1.6, 1.6, 77, 0.1); ink(ctx, INK, 0) }
    blob(ctx, hx + 6, -89, 5, 6.5, 78, 0.6); ink(ctx, '#5a2030', w * 0.6)
  } else {
    for (const ex of [1, 9]) { blob(ctx, hx + ex, -102, 1.8, p.alert ? 3 : 2, 79 + ex, 0.2); ink(ctx, INK, 0) }
    if (seed % 2 === 0) { path(ctx, [[hx + 1, -94], [hx + 6, -96], [hx + 12, -94], [hx + 7, -92]], true, 80, 0.4); ink(ctx, '#4a3424', 0) }
    else line(ctx, hx + 3, -93, hx + 9, -93, w * 0.6, 81)
    if (p.alert) line(ctx, hx - 2, -108, hx + 6, -106, w * 0.7, 82)
  }
  // headphones
  if (p.type === 'headphones') {
    path(ctx, [[hx - 13, -100], [hx - 12, -118], [hx, -124], [hx + 12, -118], [hx + 13, -100]], false, 83, 0.8); ink(ctx, null, w * 1.6, '#e0457b')
    blob(ctx, hx - 13, -100, 4, 7, 84, 0.4); ink(ctx, '#e0457b', w * 0.6)
    if (!p.fright) for (let k = 0; k < 2; k++) { const ph = (time * 1.5 + k * 0.5) % 1; ctx.globalAlpha = 1 - ph; ctx.font = `${12}px sans-serif`; ctx.fillStyle = '#e0457b'; ctx.fillText('♪', hx - 24 - ph * 10, -116 - ph * 18); ctx.globalAlpha = 1 }
  }
  ctx.restore()
  ctx.restore()
}

function drawDog(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: GuardPose, time: number, seed: number) {
  const s = size / 100
  const walking = !Number.isNaN(p.walk)
  const w = Math.max(1.6, 5 * s) / s
  ctx.save()
  ctx.translate(x, y)
  const hop = p.play ? Math.abs(Math.sin(time * 9)) * 14 : walking ? Math.abs(Math.sin(p.walk * 1.5)) * 3 : 0
  ctx.scale(p.dir * s, s)
  ctx.translate(0, -hop)
  const ph = walking || p.play ? Math.sin((p.play ? time * 18 : p.walk * 1.5)) : 0
  for (const [lx, k] of [[-26, 1], [-14, -1], [18, 1], [30, -1]]) { line(ctx, lx, -30, lx + ph * 7 * k, -2, w * 1.8, 90 + lx, '#6e4a2c') }
  // tail wags
  const wag = Math.sin(time * (p.play ? 30 : p.sees ? 22 : 6)) * 0.5
  line(ctx, -38, -48, -38 - Math.cos(wag) * 18, -58 - Math.sin(wag) * 12 - 10, w * 1.6, 91, '#6e4a2c')
  blob(ctx, 0, -42, 40, 20, 92 + seed, 1.2); ink(ctx, UNIFORM.dog, w)
  blob(ctx, -10, -46, 10, 8, 93, 0.6); ink(ctx, '#d9b08a', 0)
  // head
  blob(ctx, 38, -66, 20, 18, 94, 1); ink(ctx, UNIFORM.dog, w)
  blob(ctx, 55, -60, 10, 8, 95, 0.6); ink(ctx, '#d9b08a', w * 0.7)
  blob(ctx, 63, -63, 4, 3.5, 96, 0.3); ink(ctx, INK, 0)
  path(ctx, [[26, -78], [20, -60], [32, -66]], true, 97, 0.6); ink(ctx, '#6e4a2c', w * 0.7)
  blob(ctx, 44, -72, 2.6, p.sees ? 3.5 : 2.6, 98, 0.2); ink(ctx, INK, 0)
  // collar
  line(ctx, 22, -54, 30, -48, w * 1.4, 99, '#d0304a')
  if (p.sees) { ctx.font = 'bold 26px sans-serif'; ctx.fillStyle = INK; ctx.fillText('!', 40, -96) }
  ctx.restore()
}
