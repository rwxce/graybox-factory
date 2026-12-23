// Written after every case, and on leaving.
import type { Game } from './sim.ts'
const KEY = 'seven-eyes.save.1'
export function save(g: Game) { try { localStorage.setItem(KEY, JSON.stringify(g)) } catch { /* private window */ } }
export function load(): Game | null { try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) as Game : null } catch { return null } }
export function clearSave() { try { localStorage.removeItem(KEY) } catch { /* private window */ } }
