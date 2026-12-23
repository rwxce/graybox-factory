// Sound and music, all synthesized with Web Audio: no files. src/audio/ holds the desk, the dice, the patches, the throats, the score and the air.
import type { Ev } from './events.ts'
import { settings } from './settings.ts'
import type { RivalId } from './sim/rivals.ts'
import { Ambience, type Place } from './audio/ambience.ts'
import { AHEAD, Score } from './audio/music.ts'
import { Player } from './audio/play.ts'
import type { UiKind } from './audio/sfx.ts'
import { createMixer, type Mixer } from './audio/synth.ts'

type Rig = { ctx: AudioContext; mixer: Mixer; player: Player; score: Score; air: Ambience; born: number }
const WAKING = 1500 // fixed: ms in which a new context may still be starting, so the first press is not lost
const PULSE = 50 // fixed: ms between looks at the score; a sixth of what it plans ahead
const SAY = 0.3, LETTER = 0.016 // fixed: seconds of mumbling for any line, and for each letter; 55 letters reach the longest
let rig: Rig | null = null, place: Place = 'none', table = 0, nerves = 0
const counts: Record<string, number> = {}

const running = () => (rig && (rig.ctx.state === 'running' || (rig.ctx.currentTime === 0 && !document.hidden && performance.now() - rig.born < WAKING)) ? rig : null)
const audible = () => (settings.muted ? null : running())
const wake = () => { if (rig && rig.ctx.state !== 'running' && !document.hidden) rig.ctx.resume().catch(() => {}) } // Safari also says "interrupted", after a call
function pulse() {
  if (rig?.ctx.state !== 'running') return
  rig.score.update(place === 'duel' ? nerves : 0, PULSE / 1000); rig.air.update(rig.ctx.currentTime + AHEAD)
}
function levels() { rig?.mixer.levels(settings.music, settings.sfx, settings.muted) }

export const audio = {
  counts,
  /** Call it inside a gesture, as often as you like. Before the first one there is no sound and no AudioContext. */
  unlock() {
    if (rig) return wake()
    const ctx = new AudioContext({ latencyHint: 'interactive' }), mixer = createMixer(ctx)
    rig = { ctx, mixer, player: new Player(mixer), score: new Score(mixer), air: new Ambience(mixer), born: performance.now() }
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start() // older iPhones only believe a sound that starts inside the gesture
    wake(); levels(); rig.score.scene(place, table); rig.air.set(place, table); setInterval(pulse, PULSE)
    for (const type of ['pointerdown', 'touchend', 'keydown']) addEventListener(type, wake, { capture: true, passive: true }) // a phone may refuse to resume without a finger
    document.addEventListener('visibilitychange', () => { if (document.hidden) rig!.ctx.suspend().catch(() => {}); else wake() })
  },
  event(e: Ev, at: { table: number; suspicion: number }) {
    nerves = at.suspicion; const live = running(); if (!live) return
    counts[e.type] = (counts[e.type] ?? 0) + 1
    if (e.type === 'handsUp' || e.type === 'win' || e.type === 'lose') live.score.halt()
    else if (e.type === 'sorry') live.score.play(1.2)
    else if (e.type === 'hand') live.score.play(0.8)
    if (settings.muted) { live.player.still(); return }
    live.player.event(e)
  },
  /** force: 0 to 1. x: where on the table, if known. The last 'throw' says whose dice they are: the rival's sound from across the table. */
  hit(force: number, on: 'table' | 'die', heavy: boolean, x?: number) { audible()?.player.hit(force, on, heavy, x) },
  /** letters: the length of the line on screen, which becomes 0.4 to 1.2 seconds. A new line hushes the one before. */
  voice(rival: RivalId, letters: number) { audible()?.player.voice(rival, SAY + letters * LETTER) },
  ui(kind: UiKind) { audible()?.player.ui(kind) },
  /** May be called every frame. 'none' is silence: music, air and heartbeat. */
  scene(s: Place, t = 0) {
    t = Math.min(6, Math.max(0, t)); if (s === place && t === table) return
    place = s; table = t; if (s !== 'duel') nerves = 0
    if (rig) { rig.player.still(); rig.player.hiccups = false; rig.score.scene(s, t); rig.air.set(s, t) }
  },
  tick(suspicion: number) { nerves = suspicion; rig?.player.listen(suspicion > 0) }, // nobody accuses a suspicion of 0: with "hands up" on, it means the game is paused
  levels,
}
