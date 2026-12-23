// How a paper person stands. Angles in degrees, 0 = hanging down, positive = towards the side they face.
import type { Pose } from '../types.ts'

export interface Joints { lift: number; lean: number; head: number; armF: number; foreF: number; armB: number; foreB: number; legF: number; shinF: number; legB: number; shinB: number; turn: number }
const J = (o: Partial<Joints>): Joints => ({ lift: 0, lean: 0, head: 0, armF: 8, foreF: 10, armB: -17, foreB: 9, legF: 0, shinF: 0, legB: 0, shinB: 0, turn: 0, ...o })

/** t moves the ones that move. */
export const POSES: Record<Pose, (t: number) => Joints> = {
  stand: (t) => J({ lean: Math.sin(t * 2) * 0.8, head: Math.sin(t * 1.3) * 2 }),
  sit: (t) => J({ lift: -0.75, legF: 82, shinF: -78, legB: 76, shinB: -74, armF: 30, foreF: 30, armB: 24, foreB: 30, head: Math.sin(t) * 3 }),
  kneel: (t) => J({ lift: -0.95, legF: 80, shinF: -150, legB: 10, shinB: -95, armF: 50, foreF: 55, armB: 40, foreB: 60, lean: 6, head: Math.sin(t * 2) * 3 }),
  crouch: (t) => J({ lift: -0.85, legF: 95, shinF: -120, legB: 70, shinB: -115, armF: 35, foreF: 40, armB: 30, foreB: 40, lean: 18, head: -6 + Math.sin(t * 3) * 2 }),
  reach: () => J({ armF: 150, foreF: 10, armB: -30, foreB: 14, lean: 7, head: -8 }),
  climb: (t) => J({ armF: 160, foreF: 10, armB: -168, foreB: -14, legF: 60 + Math.sin(t * 6) * 20, shinF: -80, legB: 10 - Math.sin(t * 6) * 20, shinB: -20, lean: 5, head: -10 }),
  /** Along a rope, hand over hand, at the height of the chest. */
  haul: (t) => J({ armF: 92 + Math.sin(t * 6) * 12, foreF: 26, armB: 62 - Math.sin(t * 6) * 12, foreB: 44, legF: 34 + Math.sin(t * 6) * 18, shinF: -52, legB: -8 - Math.sin(t * 6) * 18, shinB: -16, lean: 8, head: -6 }),
  eat: (t) => { const k = Math.max(0, Math.sin(t * 7)); return J({ armF: 84 + k * 12, foreF: 134 + k * 14, armB: -26, foreB: 22, lean: 4, head: -6 + k * 6 }) },
  lie: (t) => J({ turn: 90, lift: -1.55, legF: 8, legB: -4, armF: 14 + Math.sin(t * 1.4) * 5, foreF: 20, head: 4 }),
  point: () => J({ armF: 92, foreF: 2, armB: -20, foreB: 60, lean: -3 }),
  hold: (t) => J({ armF: 58, foreF: 42, armB: 50, foreB: 48, head: Math.sin(t * 2) * 2 }),
  hide: (t) => J({ armF: -35, foreF: -30, armB: -35, foreB: -30, lean: -5, head: Math.sin(t * 5) * 5 }),
  whisper: () => J({ lean: 20, head: 10, armF: 90, foreF: 70, armB: -22 }),
  push: (t) => J({ lean: 16, armF: 82, foreF: 5, armB: 76, foreB: 8, legB: -22, shinB: -10, legF: 18 + Math.sin(t * 6) * 6, shinF: -14 }),
  pull: (t) => J({ lean: -16 + Math.sin(t * 9) * 5, armF: 80, foreF: 8, armB: 74, foreB: 8, legF: 25, shinF: -6, head: -8 }),
  swear: () => J({ armF: 60, foreF: 110, armB: -20, foreB: 10 }),
  shrug: () => J({ armF: 28, foreF: 85, armB: -28, foreB: -85, head: 7 }),
  run: (t) => J({ lean: 14, armF: Math.sin(t * 14) * 50, foreF: 80, armB: -Math.sin(t * 14) * 50, foreB: 80 }),
  tiptoe: (t) => J({ lift: 0.12, lean: 10, armF: 50, foreF: 60 + Math.sin(t * 5) * 8, armB: 40, foreB: 70, head: Math.sin(t * 3) * 6 }),
}
export function mix(a: Joints, b: Joints, k: number): Joints { const o = { ...a }; for (const i in o) { const n = i as keyof Joints; o[n] = a[n] + (b[n] - a[n]) * k } return o }
/** Legs follow the ground covered, so they match in both directions of time. */
export function walk(j: Joints, x: number, speed: number): Joints {
  const k = Math.min(1, Math.abs(speed) / 1.2); if (!k) return j
  const s = Math.sin(x * 2.6), c = Math.cos(x * 2.6)
  return { ...j, legF: j.legF * (1 - k) + s * 30 * k, legB: j.legB * (1 - k) - s * 30 * k, shinF: j.shinF * (1 - k) - Math.max(0, c) * 38 * k, shinB: j.shinB * (1 - k) - Math.max(0, -c) * 38 * k, lift: j.lift + Math.abs(c) * 0.12 * k, armB: j.armB - s * 14 * k }
}
