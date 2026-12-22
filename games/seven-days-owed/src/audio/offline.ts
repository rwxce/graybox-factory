// The same desk and the same patches rendered without speakers, for checks that cannot listen.
// Channels of the result, in pairs: what comes out, music, effects, ambience, and the sum before the ceiling.
import type { EventName } from '../events.ts'
import { settings } from '../settings.ts'
import { AIR, Ambience } from './ambience.ts'
import { Deck, sink, type Mood } from './music.ts'
import { Player } from './play.ts'
import type { Ev, Scene } from './sfx.ts'
import { createMixer, type Mixer } from './synth.ts'

export type Cue = { at: number; type: EventName; e?: Ev; scene?: Partial<Scene>; dx?: number }
export type Job = { seconds: number; mood?: Mood; bar?: number; cues?: Cue[]; biome?: string; seed?: number }
const SCENE: Scene = { weapon: 'sword', cls: 'warrior', biome: 'graveyard', foe: true }
export async function render(job: Job): Promise<Float32Array[]> {
  const ctx = new OfflineAudioContext(10, 48000 * job.seconds, 48000), merge = ctx.createChannelMerger(10); merge.connect(ctx.destination)
  const tap = (n: AudioNode, to: number) => { const g = ctx.createGain(), s = ctx.createChannelSplitter(2); g.channelCount = 2; g.channelCountMode = 'explicit'; n.connect(g).connect(s); s.connect(merge, 0, to); s.connect(merge, 1, to + 1) }
  const main = ctx.createGain(), m: Mixer = createMixer(ctx, job.seed ?? 7, main)
  for (const [i, n] of [main, m.musicBus, m.fxBus, m.ambBus, m.sum].entries()) tap(n, i * 2)
  m.levels(settings.music, settings.sfx, false, 0); m.key = sink(job.mood?.day ?? 1)
  if (job.mood) { const d = new Deck(m, job.mood, 0.05, 0); d.step = (job.bar ?? 0) * 16; while (d.next < job.seconds) d.tick() }
  if (job.biome) { const a = new Ambience(m); a.update(job.biome, 1, 0); for (let t = 0.3; t < job.seconds - 1; t += AIR[job.biome].every) a.say(AIR[job.biome], t) }
  const p = new Player(m); for (const c of job.cues ?? []) p.event(c.type, c.e ?? {}, { ...SCENE, ...c.scene }, c.dx, 0, c.at)
  const b = await ctx.startRendering()
  return Array.from({ length: 10 }, (_, i) => b.getChannelData(i))
}
