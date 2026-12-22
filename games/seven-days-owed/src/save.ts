// One save of the whole moment, monsters and ground too. Written every few seconds and whenever the player looks away, so nobody loses more than a breath.
import { rng, type World } from './sim/core.ts'
const KEY = 'seven-days-owed.save.2' // 2: the maps go in order, without hours. A save without its ground is an older one, from a dawn.
const pack = (_k: string, v: unknown) => (v === Infinity ? 'inf' : v instanceof Uint8Array ? { bytes: Array.from(v, (n) => String.fromCharCode(n + 48)).join('') } : v)
const unpack = (_k: string, v: any) => (v === 'inf' ? Infinity : typeof v?.bytes === 'string' ? Uint8Array.from(v.bytes, (c: string) => c.charCodeAt(0) - 48) : v)
export function save(w: World) { if (w.phase === 'play') try { localStorage.setItem(KEY, JSON.stringify({ ...w, rnd: undefined, events: [] }, pack)) } catch { /* private window */ } }
export function hasSave() { try { return !!localStorage.getItem(KEY) } catch { return false } }
export function clearSave() { try { localStorage.removeItem(KEY) } catch { /* private window */ } }
export function load(fresh: World): World | null {
  try {
    const s = localStorage.getItem(KEY); if (!s) return null
    const d = JSON.parse(s, unpack); return { ...fresh, ...d, rnd: rng(d.seed + d.day * 7919 + Math.floor(d.time * 60)) }
  } catch { return null }
}
