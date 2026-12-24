// Turns an event into a sound in its place: which channel, when, how many at once.
import type { Ev, EventName } from '../events.ts'
import type { RivalId } from '../sim/rivals.ts'
import { Dice } from './dice.ts'
import { hic, SFX, UI, type Patch, type UiKind } from './sfx.ts'
import { Voice, type Mixer } from './synth.ts'
import { mumble } from './voices.ts'

const SAME_TICK = 0.06 // fixed: events closer than this came out of the rules together
const CROWD = 24 // fixed: with this many sounding, tiny ones are not missed
const HEARTS = 14 // fixed: more seconds of heartbeat than the longest "hands on the table" the panel allows
const HEART = 0.85 // fixed: how loud the heart is
export class Player {
  m: Mixer; dice: Dice; came: Partial<Record<EventName, number>> = {}; last: Record<string, number> = {}; live: number[] = []
  his = false; hiccups = false; heart: GainNode | null = null; heard = true; talking: { end: number; hush(now?: number): void } | null = null
  constructor(m: Mixer) { this.m = m; this.dice = new Dice(m) }
  /** Plays it and says when it starts. */
  event(e: Ev, now = this.m.ctx.currentTime): number {
    const p = SFX[e.type]; let wait = 0
    for (const [k, s] of Object.entries(p.after ?? {})) if (now - (this.came[k as EventName] ?? -9) < SAME_TICK) wait = Math.max(wait, s)
    this.came[e.type] = now
    if (e.type === 'throw') this.his = e.who === 'him'
    if (e.type === 'handsUp') this.beat(now + wait + 0.9)
    if (this.heart && ['sorry', 'caught', 'win', 'lose', 'hand'].includes(e.type)) this.still(now)
    if (e.type === 'swallow') this.hiccups = true
    if (e.type === 'win' || e.type === 'lose') this.hiccups = false
    const at = this.patch(e.type, p, (v) => p.play(v, e), now + wait, p.trim?.(e))
    if (e.type === 'hand' && this.hiccups) hic(new Voice(this.m, this.m.fx, at + 0.6, 0.9 + this.m.rng() * 0.25), 0) // it is still down there
    return at
  }
  ui(kind: UiKind, now = this.m.ctx.currentTime) { this.patch(kind, UI[kind], (v) => UI[kind].play(v, { type: 'hand' }), now) }
  hit(force: number, on: 'table' | 'die', heavy: boolean, x?: number, at?: number) { this.dice.hit(force, on, heavy, this.his, x, at) }
  voice(id: RivalId, text: string, lang: string, now = this.m.ctx.currentTime) { this.talking?.hush(now); this.talking = mumble(this.m, id, text, lang, now + 0.03); this.m.duck(now, 0.72, this.talking.end - now) }
  private patch(key: string, p: Patch, play: (v: Voice) => void, at: number, trim = 1) {
    const { ctx, rng } = this.m, before = this.last[key] ?? -9, gap = p.gap ?? 0.03; at += 0.004
    if (at - before < gap) at = Math.min(before + gap, at + 0.6) // rats come in threes: one after another
    this.live = this.live.filter((t) => t > at); if (p.size === 'tiny' && this.live.length > CROWD) return at
    this.last[key] = at
    const g = ctx.createGain(), wet = ctx.createGain(); g.gain.value = p.level * trim * (p.vary ? 0.9 + rng() * 0.2 : 1); wet.gain.value = p.wet ?? 0.05
    g.connect(p.top ? this.m.top : this.m.fx); g.connect(wet).connect(this.m.cellar)
    if (p.duck) this.m.duck(at, p.duck[0], p.duck[1])
    const v = new Voice(this.m, g, at, 2 ** (((rng() * 2 - 1) * (p.vary ?? 0)) / 12)); play(v); this.live.push(v.end); return at
  }
  // The heart: slow, then less slow, until somebody decides.
  private beat(at: number) {
    this.still(at - 0.9); const g = (this.heart = this.m.ctx.createGain()); g.gain.value = HEART; this.heard = true; g.connect(this.m.top)
    const v = new Voice(this.m, g, at); for (let t = 0, gap = 0.86; t < HEARTS; t += gap, gap = Math.max(0.42, gap * 0.94)) { v.thump(56, 1, 0.16, t); v.osc({ at: t, a: 0.004, f: 150, f2: 95, d: 0.09, g: 0.32 }); v.thump(48, 0.7, 0.17, t + gap * 0.3) } // 150 Hz: a phone cannot say 56
  }
  listen(on: boolean) { if (this.heart && on !== this.heard) { this.heard = on; this.heart.gain.setTargetAtTime(on ? HEART : 0, this.m.ctx.currentTime, 0.05) } }
  still(now = this.m.ctx.currentTime) { const h = this.heart; if (!h) return; this.heart = null; h.gain.cancelScheduledValues(now); h.gain.setTargetAtTime(0, now, 0.03); setTimeout(() => h.disconnect(), 400) }
}
