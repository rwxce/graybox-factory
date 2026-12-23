// Scripted players. They see what a person sees, with a person's delays, and only use the same inputs.
import { best, chance, count, crooked, isRat, opposite, plain, smell, tipped, type Die, type Dir, type Face } from './dice.ts'
import { act, can, guilty, myCount, PLEASES, type Duel } from './duel.ts'
import { allDice, bone, canWork, fit, tools, trade, work, type Run } from './run.ts'
import { RIVALS } from './rivals.ts'
export type Kind = 'honest' | 'careful' | 'reckless'
const REACT = 0.28, THINK = 1.3, PATIENCE = 9, LIMIT = 13, SLIP = 0.3, SLOW = 0.18 // fixed: a person's hands: to react, to read the dice, how long they would wait for a chance, how much smell they dare lay on a table, how often they take the obvious way, and how often their nerve fails and they let go late

export class Bot {
  kind: Kind; rnd: () => number
  pause = 0; away = 0; waited = 0; waits: number[] = []; tried = 0; hand = -1; suspected = false; noticed = 0
  constructor(kind: Kind, rnd: () => number) { this.kind = kind; this.rnd = rnd }
  bestTip(d: Duel): { i: number; dir: Dir; gain: number } | null {
    const s = d.me, tops = s.lies.map((l) => l.top), target = d.him.done ? d.told : null, now = best(s.dice, tops, s.left, target).worth; let b: { i: number; dir: Dir; gain: number } | null = null
    for (let i = 0; i < 5; i++) if (s.dice[i]) for (const dir of ['up', 'left', 'right', 'down'] as Dir[]) { const t = tops.slice(); t[i] = tipped(s.lies[i], dir).top; const gain = best(s.dice, t, s.left, target).worth - now; if (gain > (b?.gain ?? 0.04)) b = { i, dir, gain } }
    return b
  }
  drive(d: Duel, dt: number) {
    this.away = d.eyes.on ? 0 : this.away + dt
    if (d.hand !== this.hand) { this.hand = d.hand; this.waited = 0; this.tried = 0; this.suspected = false; this.noticed = 0 }
    const cheat = this.kind !== 'honest'
    if (d.push || d.pull) { // let go in time: the eyes flick before they come back
      const x = (d.push ?? d.pull)!, left = (1 - x.p) * (d.push ? 0.7 : 0.9)
      if (this.kind === 'careful' && (d.eyes.on || (d.eyes.warned && left > d.eyes.left))) { this.pause += dt; if (this.pause > (this.shaky ? REACT * 3 : REACT * 0.6)) { act(d, { do: 'release' }); this.pause = REACT } } else this.pause = 0
      return
    }
    if ((this.pause -= dt) > 0) return
    if (d.pointing) { const c = d.cheat; act(d, { do: 'point', at: c?.done ? (c.kind === 'sum' ? 'sum' : c.kind === 'thump' || c.kind === 'mouth' ? { die: c.i } : 'hands') : null }); return }
    if (!this.suspected && d.cheat?.done && can(d, 'accuse')) { this.suspected = true; if (this.rnd() < 0.55) { act(d, { do: 'accuse' }); this.pause = 0.8; return } } // a person notices about half of them
    switch (d.phase) {
      case 'gift': this.pause = 1; act(d, { do: 'gift' }); return
      case 'roll': if (can(d, 'egg')) { act(d, { do: 'egg' }); this.pause = this.rnd() } return
      case 'ask': act(d, { do: 'answer', yes: chance(d.me.dice, d.told) > 0.25 }); this.pause = THINK; return
      case 'talk': act(d, { do: 'talk', reply: this.rnd() < 0.7 ? (PLEASES[d.talks % 4] as 0 | 1) : ((1 - PLEASES[d.talks % 4]) as 0 | 1) }); this.pause = THINK; return
      case 'hands': if (can(d, 'swallow') && guilty(d) > 0) { act(d, { do: 'swallow' }); this.pause = 0.5 } return
      case 'mine': break
      default: return
    }
    if (!d.me.thrown) { act(d, { do: 'throw' }); this.pause = 0; this.think = THINK; return }
    if ((this.think -= dt) > 0) return
    const tops = d.me.lies.map((l) => l.top), plan = best(d.me.dice, tops, d.me.left, d.him.done ? d.told : null)
    if (cheat && d.tricks > 0 && (plan.mask === 0 || count(d.me.dice, tops).rats >= 2) && !(this.kind === 'careful' && d.suspicion > 75)) {
      const useful = d.him.done ? myCount(d).total <= d.told : plan.worth < 0.9
      if (useful) {
        const sleeve = can(d, 'sleeve') && d.sleeve && crooked(d.sleeve) && this.kind === 'careful' && this.away < 0.45
        const t = this.bestTip(d)
        if (t && this.waited < PATIENCE) {
          if (this.kind === 'reckless' || (!d.eyes.on && !d.eyes.warned && this.away > REACT && this.away < 1.1)) { this.waits.push(this.waited); this.shaky = this.rnd() < SLOW; if (!(sleeve && t.gain < 0.15 && act(d, { do: 'sleeve' }))) act(d, { do: 'push', i: t.i, dir: t.dir }); this.pause = 0; return }
          if (d.eyes.on && can(d, 'distract')) { act(d, { do: 'distract' }); this.pause = REACT; return }
          this.waited += dt; return
        }
      }
    }
    const mask = this.slip(d, plan.mask)
    if (mask === 0) { act(d, { do: 'stop' }); this.pause = THINK / 2; return }
    for (let i = 0; i < 5; i++) { const keep = !(mask >> i & 1); if (d.me.dice[i] && d.me.kept[i] !== keep && !isRat(d.me.dice, tops, i)) act(d, { do: 'keep', i }) }
    act(d, { do: 'throw' }); this.think = THINK
  }
  think = 0; shaky = false
  /** Now and then a person takes the obvious way: keep the group and throw the rest. */
  slip(d: Duel, mask: number) {
    if (!d.me.left || this.rnd() > SLIP) return mask
    const c = myCount(d), tops = d.me.lies.map((l) => l.top); if (c.rats >= 2 || (d.him.done && c.total > d.told)) return 0
    let m = 0; for (let i = 0; i < 5; i++) if (d.me.dice[i] && c.values[i] !== c.group && !isRat(d.me.dice, tops, i)) m |= 1 << i
    return m
  }
  /** The bench. The careful one works on what this rival cannot tell; the reckless one on everything. */
  bench(r: Run) {
    if (this.kind === 'honest') return
    const v = RIVALS[r.table], own = (d: Die) => smell(d, v.sharp, v.blind), low = () => r.dice.reduce((a, b) => (own(b) < own(a) || (own(b) === own(a) && b.pips[1] === 1 && a.pips[1] !== 1) ? b : a))
    if (r.offer.length) { const want = ['twin', 'mirror', 'cat', 'seven', 'soap', 'hiccup', 'egg', 'ice'].find((p) => r.offer.includes(p as never)) as never; const d = allDice(r).find((x) => !x.part && r.dice.includes(x) && !x.paint.length) ?? low(); fit(r, want, d.id) }
    const order = this.kind === 'careful' ? tools(r.table).filter((t) => t !== v.sharp).sort((a, b) => Number(v.blind.includes(b)) - Number(v.blind.includes(a))) : (['lead', 'paint', 'file'] as const).filter((t) => tools(r.table).includes(t))
    for (let guard = 0; r.jobs > 0 && guard < 20; guard++) {
      const t = order[guard % Math.max(1, order.length)]; if (!t) break
      const all = r.dice.slice().sort((a, b) => (this.kind === 'careful' ? own(a) - own(b) : 0)), f: Face = t === 'paint' ? 1 : 6
      const d = all.find((x) => canWork(r, t, x, t === 'paint' && x.pips[1] !== 1 ? opposite(2) : f)); if (d) work(r, t, d.id, t === 'paint' && d.pips[1] !== 1 ? 5 : f)
    }
    if (this.kind === 'careful') this.lay(r, own)
  }
  /** Lays the best five that this rival can bear, and the crookedest die left goes up the sleeve. */
  lay(r: Run, own: (d: Die) => number) {
    const five = [1, 2, 3, 4].map(plain), base = 0.45, gain = (d: Die) => chance([d, ...five], null) - base
    const all = allDice(r).map((d) => ({ d, g: crooked(d) ? gain(d) : 0, s: own(d) })); let left = LIMIT
    const row = all.filter((x) => x.g > 0.01).sort((a, b) => b.g / (b.s + 2) - a.g / (a.s + 2)).filter((x) => x.s <= left && (left -= x.s, true)).slice(0, 5).map((x) => x.d)
    for (let i = 0; i < 5; i++) if (!row.includes(r.dice[i])) bone(r, r.dice[i].id)
    for (const x of row) if (!r.dice.includes(x)) { const free = r.dice.find((y) => !row.includes(y))!; trade(r, x.id, free.id) }
    if (r.sleeve) { const up = r.bag.reduce((a, b) => (Math.max(...b.pips) * b.paint.length > Math.max(...a.pips) * a.paint.length ? b : a), r.sleeve); trade(r, up.id, r.sleeve.id) }
  }
}
