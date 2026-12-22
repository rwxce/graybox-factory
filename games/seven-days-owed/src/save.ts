// One save, written at each dawn: enough to wake up on that day with the same hero.
import { rng, type World } from './sim/core.ts'
const KEY = 'seven-days-owed.save.2' // 2: the maps go in order, without hours
export function save(w: World) { try { localStorage.setItem(KEY, JSON.stringify({ ...w, rnd: undefined, level: undefined, foes: [], shots: [], zones: [], corpses: [], pickups: [], events: [] }, (_k, v) => (v === Infinity ? 'inf' : v))) } catch { /* private window */ } }
export function hasSave() { try { return !!localStorage.getItem(KEY) } catch { return false } }
export function clearSave() { try { localStorage.removeItem(KEY) } catch { /* private window */ } }
export function load(fresh: World): World | null {
  try { const s = localStorage.getItem(KEY); if (!s) return null; const d = JSON.parse(s, (_k, v) => (v === 'inf' ? Infinity : v)); return { ...fresh, ...d, rnd: rng(d.seed + d.day * 7919), level: fresh.level } } catch { return null }
}
