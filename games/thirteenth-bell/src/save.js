// The story kept in this browser: where you are, and the dawn of every night so that you can go back to it.
const KEY = "thirteenth-bell.save"; // fixed: one story at a time
const read = () => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); return s?.v === 1 ? s : null; } catch { return null; } };
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* a private window: the game goes on without it */ } };
export const hasSave = () => { const s = read(); return !!s?.now && !s.now.over; };
export const load = () => read()?.now ?? null;
/** Dawns by night: { 1: run, 2: run }. */
export const dawns = () => read()?.dawns ?? {};
/** points: the points of the night that is on (sim/points.js); without them the old ones go. */
export function save(run, points = null) { const s = read() ?? { v: 1, dawns: {} }; s.now = structuredClone(run); s.points = points; if (run.phase === "day" && !run.over) s.dawns[run.night] = structuredClone(run); write(s); }
/** The points of the night that was on when the game was left. */
export const points = () => read()?.points ?? [];
export function forget() { try { localStorage.removeItem(KEY); } catch { /* nothing to forget */ } }
export function clearDawns() { const s = read(); if (s) { s.dawns = {}; write(s); } }
