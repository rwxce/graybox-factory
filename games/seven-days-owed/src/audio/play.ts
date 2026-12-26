// Turns an event into a sound in its place: which bus, how near, how many at once.
import type { EventName } from '../events.ts'
import { SFX, UI, WEIGH, DEATH, even, type Ev, type Scene } from './sfx.ts'
import { Voice, type Mixer } from './synth.ts'

const CROWD = 26 // fixed: with this many sounding, small ones wait their turn
const SMALL = new Set<string>(['step', 'burn', 'shotwall', 'allyhit', 'chain', 'trap', 'notice'])
export class Player {
  m: Mixer; live: { type: string; end: number }[] = []; last: Record<string, number> = {}
  constructor(m: Mixer) { this.m = m }
  // dx, dy: from the hero, in pixels.
  event(type: EventName, e: Ev, s: Scene, dx = 0, dy = 0, at = this.m.ctx.currentTime + 0.004) {
    const p = SFX[type], { ctx, rng } = this.m
    this.live = this.live.filter((l) => l.end > at)
    if (at - (this.last[type] ?? -9) < p.gap || this.live.filter((l) => l.type === type).length >= p.max || (this.live.length >= CROWD && SMALL.has(type))) return
    this.last[type] = at
    const far = Math.hypot(dx, dy) / (170 * (p.reach ?? 1)), g = ctx.createGain(), pan = ctx.createStereoPanner(), quiet = 1 / (1 + far * far)
    g.gain.value = p.level * even(type, e.kind, s) * quiet * (p.vary ? 0.9 + rng() * 0.2 : 1); pan.pan.value = Math.max(-0.75, Math.min(0.75, dx / 260))
    g.connect(pan).connect(p.top ? this.m.top : this.m.fx)
    const wet = ctx.createGain(); wet.gain.value = (p.wet ?? 0.1) * (0.6 + Math.min(1, far) * 0.5); if (type !== 'warn') { pan.connect(wet); wet.connect(this.m.open); wet.connect(this.m.stone) } // a warning stays dry
    if (p.duck && quiet > 0.3) { this.m.duck('music', at, p.duck[0], p.duck[2]); if (p.duck[1] < 1) this.m.duck('fx', at, p.duck[1], p.duck[2]) }
    const v = new Voice(this.m, g, at, 2 ** (((rng() * 2 - 1) * (p.vary ?? 0)) / 12))
    p.play(v, e, s); if (e.tier) { WEIGH[e.tier](v); if (e.tier === 'kill' && e.way) DEATH[e.way](v); if (e.tier === 'kill' && quiet > 0.3) this.m.duck('music', at, 0.6, 0.16) }
    this.live.push({ type, end: v.end })
  }
  ui(kind: 'move' | 'press' | 'back') { UI[kind](new Voice(this.m, this.m.ui, this.m.ctx.currentTime + 0.004)) }
}
