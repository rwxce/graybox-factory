// How heavy a blow lands. ?hit=today plays the hit as it was before (compare.ts).
// Pure: no DOM and no clock, so dev/hit/measure.mjs reads the same numbers as the view and the sound.
import type { GameEvent, World } from './sim/core.ts'
import { announced } from './sim/roads.ts'

export const weight = { on: true }
export type Tier = 'light' | 'heavy' | 'crit' | 'kill'
// stop: ms the world stands still. white: ms the body is white. squash: how much the drawing gives. shudder: px the body shakes along the blow; the map never does.
// The world moves in steps of 16.7 ms, so a stop is a whole number of them: 3, 4, 6 and 7.
// mark: px of the slash. sparks: how many fly on, along the blow. fly: how fast, 1 is plain.
export const TIERS: Record<Tier, { stop: number; white: number; squash: number; shudder: number; mark: number; sparks: number; fly: number }> = {
  light: { stop: 50, white: 50, squash: 0.14, shudder: 2, mark: 30, sparks: 7, fly: 0.94 },
  heavy: { stop: 67, white: 67, squash: 0.2, shudder: 3, mark: 42, sparks: 13, fly: 1.03 },
  crit: { stop: 100, white: 83, squash: 0.26, shudder: 4, mark: 52, sparks: 18, fly: 1.11 },
  kill: { stop: 117, white: 83, squash: 0.3, shudder: 4, mark: 58, sparks: 24, fly: 1.15 },
}
export const BLOWS = new Set(['hit', 'heavy', 'crit'])
/** The monster a blow has just landed on. It is asked in the same step, before the simulation buries it. */
export const victim = (w: World, e: GameEvent) => w.foes.find((f) => f.kind === e.kind && f.data.dead === undefined && ((f.x === e.x && f.y === e.y) || (f.data.x2 === e.x && f.data.y2 === e.y)))
export function tierOf(w: World, e: GameEvent): Tier {
  const f = victim(w, e); if (f && f.hp <= 0) return 'kill'
  return e.type === 'crit' ? 'crit' : e.type === 'heavy' ? 'heavy' : 'light'
}
// The line each swing leaves, on the screen, in radians for a hero who faces right: down, up again, level; the riposte opens from the head.
const LINES: Record<string, (number | undefined)[]> = {
  sword: [0.7, -0.6, 0.1, 1.5], greatsword: [0.4, -0.4, undefined, 0.1, 1.5], axes: [0.8, -0.8, 0.1, 0, 0], scythe: [0.15, -0.3, 0.1, 0, 0], daggers: [0.6, -0.6, 0.2, 0.2, 0.2], blooddagger: [0.6, -0.6, 0.2, 0.2, 0.2],
}
/** The line of the blade in the hero's hands, or of the one that flies, if the blow is a blade's. */
export function bladeLine(w: World, e: GameEvent): number | undefined {
  if (!BLADES.has(wayOf(e))) return
  const h = w.hero, id = h.weapons[h.slot].id, m = h.attack?.move ?? '', line = (m.startsWith(id) && !FLYING.test(e.by ?? '') ? LINES[id]?.[+(m.match(/\d$/)?.[0] ?? 0)] : undefined) ?? 0.1
  return e.x < h.x ? -line : line
}

// Each kind of weapon kills in a way of its own (view/cleave.ts and view/deaths.ts draw them, audio/sfx.ts gives each a sound). By the kind of the shot, zone or blow.
export type Way = 'cut' | 'sunder' | 'reap' | 'hew' | 'stab' | 'crush' | 'hurl' | 'ash' | 'shatter' | 'strike' | 'unwrite' | 'arrow' | 'bolt' | 'pierce' | 'jaws' | 'soul' | 'toll' | 'bleed' | 'bury' | 'rot'
const KILLS: Record<Way, string> = {
  cut: 'slash riposte whirl swordwave hawk', sunder: 'cleave greatcleave ghostcleave', reap: 'scythe reap crescent', hew: 'chop axespin axe axeback', stab: 'stab shadowstep',
  crush: 'hammer hammerslam quake leap groundsplit', hurl: 'pommel charge warcry bulwark boltburst detonate thorns',
  ash: 'firebolt fireburst fireball breath scorch meteor burn', shatter: 'shard icespike splinter shatter frostnova icewall blizzard blink wardbreak', strike: 'stormorb stormbolt orbburst lightning chain', unwrite: 'rune sigil selfrune rift riftend',
  arrow: 'arrow knife volley mark', bolt: 'bolt', pierce: 'longarrow piercer echoline', jaws: 'trap smalltrap snap caltrops',
  soul: 'soulwisp lanternlight skull', toll: 'bellwave bellecho', bleed: 'bloodstab bloodrip bloodnova drain', bury: 'thrallclaw gravehands boneprison', rot: 'plague',
}
export const BLADES = new Set<Way>(['cut', 'sunder', 'reap', 'hew', 'stab'])
const FLYING = /swordwave|crescent|ghost|axe$|axeback|hawk|knife/
export const WAY: Record<string, Way> = Object.fromEntries(Object.entries(KILLS).flatMap(([way, l]) => l.split(' ').map((by) => [by, way as Way])))
export const wayOf = (e: GameEvent): Way => WAY[e.by ?? ''] ?? 'hurl'

// Seconds the world must have run since the last stop, or a whirl in a crowd would lock the game.
const BREATH = 0.25 // fixed: before a plain blow may stop it again
const REST = 0.35, SHORT = 50 // fixed: after a kill or a critical before another gets its whole stop; until then it gets a plain one, in ms
const DEBT = 0.1, LEAST = 17, LESS = 0.7 // fixed: once the world owes this many seconds a plain blow stops it for one frame only, in ms, as it did before, and a big one for this part of its stop: a crowd is never slower to beat
const HURRY = 0.25 // fixed: how much faster the world may run while it gives back what the stops took
/** Nobody is hurried while a blow is announced: a warning lasts what it was designed to last. */
export const warned = (w: World) => w.zones.some((z) => z.team === 'foe' && z.t < z.warn) || w.shots.some((s) => s.team === 'foe') || announced(w)
// One owner of the hit-stop. It eats the world's own time, so a stop lasts the same at 60, 120 or 144 Hz.
export class Clock {
  left = 0; since = 9; whole = 9; total = 0; stops = 0; owed = 0; pays = true
  stop(ms: number, sure = false, blow = false) {
    if (blow && this.pays && this.owed > DEBT) ms = ms <= SHORT ? LEAST : ms * LESS
    if (this.left > 0) { this.total += Math.max(0, ms / 1000 - this.left); this.left = Math.max(this.left, ms / 1000); return } // the same blow on two bodies: the longer one, never both
    if (this.since < (sure ? 0.1 : BREATH)) return
    if (sure) { if (this.whole < REST) ms = Math.min(ms, SHORT); else this.whole = 0 }
    this.left = ms / 1000; this.since = 0; this.total += this.left; this.stops++
  }
  /** Takes seconds of real time, gives back what is left for the world. */
  pass(dt: number, calm = false) {
    const eaten = Math.min(this.left, dt); this.left -= eaten; if (this.left < 1e-6) this.left = 0
    this.owed += eaten; let run = dt - eaten
    if (this.pays && calm && this.owed > 0) { const back = Math.min(this.owed, run * HURRY); this.owed -= back; run += back }
    return run
  }
  ran(dt: number) { this.since += dt; this.whole += dt }
}

// WCAG 2.3.1: never more than three flashes in any second. Flashes that start together are one.
export class Flashes {
  at: number[] = []; refused = 0
  ask(now: number, must = false) {
    this.at = this.at.filter((t) => now - t < 1)
    if (this.at.some((t) => now - t < 0.034)) return true
    if (this.at.length >= 3 && !must) { this.refused++; return false }
    this.at.push(now); return true
  }
}
