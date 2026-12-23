// Reading a track at a second.
import type { Num, Step } from './types.ts'

export function num(track: Num | undefined, t: number, or = 0): number {
  if (track === undefined) return or
  if (typeof track === 'number') return track
  if (t <= track[0][0]) return track[0][1]
  for (let i = 1; i < track.length; i++) {
    const [t1, b] = track[i], [t0, a] = track[i - 1]
    if (t < t1) return a + (b - a) * ((t - t0) / (t1 - t0))
  }
  return track[track.length - 1][1]
}
const isTrack = <V,>(s: Step<V>): s is readonly (readonly [number, V])[] => Array.isArray(s)
export function step<V>(track: Step<V> | undefined, t: number, or: V): V {
  if (track === undefined) return or
  if (!isTrack(track)) return track
  let v = track[0][1]
  for (const [at, value] of track) if (t >= at) v = value
  return v
}
/** Seconds since the value last changed, for blends. */
export function since(track: Step<unknown> | undefined, t: number): number {
  if (track === undefined || !isTrack(track)) return t
  let at = 0
  for (const [k] of track) if (t >= k) at = k
  return t - at
}
export const stepValues = <V,>(track: Step<V> | undefined): V[] => track === undefined ? [] : isTrack(track) ? track.map((k) => k[1]) : [track]
