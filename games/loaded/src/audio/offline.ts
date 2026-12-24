// The same desk and the same patches rendered without speakers, for checks that cannot listen (tools/hear.mjs).
// Channels of the result, in pairs: what comes out, music, effects, ambience, and the sum before the ceiling.
import type { Ev } from '../events.ts'
import { settings } from '../settings.ts'
import type { RivalId } from '../sim/rivals.ts'
import { Ambience, type Place } from './ambience.ts'
import { Deck, sink, type Mode } from './music.ts'
import { Player } from './play.ts'
import type { UiKind } from './sfx.ts'
import { createMixer } from './synth.ts'

export type Cue = { at: number } & ({ e: Ev } | { ui: UiKind } | { hit: [force: number, on: 'table' | 'die', heavy: boolean] } | { voice: [id: RivalId, text: string, lang: string] } | { his: boolean })
export type Job = { seconds: number; mode?: Mode; table?: number; bar?: number; suspicion?: number | [number, number]; air?: Place; cues?: Cue[]; seed?: number } // suspicion: one value, or from and to
export async function render(job: Job): Promise<Float32Array[]> {
  const ctx = new OfflineAudioContext(10, 48000 * job.seconds, 48000), merge = ctx.createChannelMerger(10); merge.connect(ctx.destination)
  const tap = (n: AudioNode, to: number) => { const g = ctx.createGain(), s = ctx.createChannelSplitter(2); g.channelCount = 2; g.channelCountMode = 'explicit'; n.connect(g).connect(s); s.connect(merge, 0, to); s.connect(merge, 1, to + 1) }
  const main = ctx.createGain(), m = createMixer(ctx, job.seed ?? 7, main), table = job.table ?? 0; for (const [i, n] of [main, m.musicBus, m.fxBus, m.ambBus, m.sum].entries()) tap(n, i * 2)
  m.levels(settings.music, settings.sfx, false, 0); m.key = job.mode ? sink(job.mode, table) : 0
  if (job.mode) {
    const [a, b] = Array.isArray(job.suspicion) ? job.suspicion : [job.suspicion ?? 0, job.suspicion ?? 0], mood = { mode: job.mode, table, suspicion: a }, d = new Deck(m, mood, 0.05, 0); d.step = (job.bar ?? 0) * 6
    // Written a little ahead of the clock, as it is live: thousands of notes waiting at once would cost what no player pays.
    const write = (until: number) => { while (d.next < until) { mood.suspicion = a + (b - a) * (d.next / job.seconds); d.tick() } }; write(0.6)
    for (let t = 0.25; t < job.seconds; t += 0.25) ctx.suspend(t).then(() => { write(Math.min(job.seconds, t + 0.6)); ctx.resume() })
  }
  if (job.air) { const a = new Ambience(m); a.set(job.air, table, 0); a.update(job.seconds) }
  const p = new Player(m)
  for (const c of job.cues ?? []) { if ('e' in c) p.event(c.e, c.at); else if ('ui' in c) p.ui(c.ui, c.at); else if ('hit' in c) p.hit(...c.hit, undefined, c.at); else if ('voice' in c) p.voice(...c.voice, c.at); else p.his = c.his }
  const from = performance.now(), b = await ctx.startRendering(); render.cost = (performance.now() - from) / 1000 / job.seconds; return Array.from({ length: 10 }, (_, i) => b.getChannelData(i))
}
render.cost = 0 // seconds of work for each second of sound
