// One save of the whole road and of the table as it stood when the hand began. Written after every hand, on every change at the bench and on leaving.
import type { Run } from './sim/run.ts'
const KEY = 'loaded.save.1'
export type Kept = { run: Run; taught: string[] }
export const save = (k: Kept) => { try { localStorage.setItem(KEY, JSON.stringify(k)) } catch { /* private window */ } }
export const clearSave = () => { try { localStorage.removeItem(KEY) } catch { /* private window */ } }
export function load(): Kept | null { try { const k = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return k?.run?.v === 1 ? k : null } catch { return null } }
export const hasSave = () => !!load()
