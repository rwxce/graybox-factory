// Sound and music, all synthesized with Web Audio: no files. src/audio/ holds the desk, the patches, the score and the air; this reads the game and drives them.
import type { EventName } from './events.ts'
import { saveSettings, settings } from './settings.ts'
import type { GameEvent, World } from './sim/core.ts'
import { Ambience } from './audio/ambience.ts'
import { Score, type Mood } from './audio/music.ts'
import { Player } from './audio/play.ts'
import { SFX, type Scene } from './audio/sfx.ts'
import { BLOWS, bladeLine, tierOf, weight } from './weight.ts'
import { createMixer, type Mixer } from './audio/synth.ts'

export type Sound = { event(w: World, e: GameEvent): void; ui(kind: 'move' | 'press' | 'back'): void; update(w: World | null, screen: string, real: number): void; toggle(): boolean; muted: boolean; counts: Record<string, number> }
type Rig = { ctx: AudioContext; mixer: Mixer; player: Player; score: Score; air: Ambience }

const CALM = 3.5 // fixed: seconds without an enemy before the battle music gives up
const GATHERING = new Set(['smith', 'rescue', 'shrine'])

export function createSound(): Sound {
  const counts: Record<string, number> = {}
  let rig: Rig | null = null, fought = 0, heard = '', started = false // started: past the title, so menus belong to the run

  // Browsers refuse sound before the first key, click or touch, and so do we.
  const wake = () => {
    if (!rig) {
      const ctx = new AudioContext({ latencyHint: 'interactive' }), mixer = createMixer(ctx)
      rig = { ctx, mixer, player: new Player(mixer), score: new Score(mixer), air: new Ambience(mixer) }
    }
    if (rig.ctx.state !== 'running' && !document.hidden) rig.ctx.resume().catch(() => {})
  }
  for (const type of ['keydown', 'pointerdown', 'touchend']) addEventListener(type, wake, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => { if (rig) (document.hidden ? rig.ctx.suspend() : rig.ctx.resume()).catch(() => {}) })

  function mood(w: World | null, screen: string, real: number): Mood {
    if (screen === 'title') started = false; else if (screen === 'play') started = true
    if (!w || !started) return { mode: 'title', day: 1, rage: false, dusk: false }
    const m: Mood = { mode: 'walk', day: w.day, rage: false, dusk: w.mode === 'lair' }
    if (screen === 'end' || w.phase !== 'play') return { ...m, mode: w.phase === 'won' ? 'won' : 'lost' }
    const boss = w.foes.find((f) => f.boss && f.team === 'foe' && f.hp > 0)
    fought = w.foes.some((f) => f.team === 'foe' && f.awake && f.hp > 0) ? CALM : w.choice ? 0 : Math.max(0, fought - real)
    if (screen !== 'play' || (w.choice && w.choice.kind !== 'card')) return { ...m, mode: 'calm' } // choosing a card is a breath inside the fight, not the end of it
    if (boss) return { ...m, mode: 'boss', rage: boss.phase >= 2 }
    return { ...m, mode: fought > 0 ? 'battle' : GATHERING.has(w.level.place) ? 'calm' : 'walk' }
  }

  return {
    counts,
    get muted() { return settings.muted },
    event(w, e) {
      counts[e.type] = (counts[e.type] ?? 0) + 1
      const type = e.type as EventName
      if (!rig || rig.ctx.state !== 'running' || settings.muted || !SFX[type]) return
      const h = w.hero, zone = type === 'blow' ? w.zones.find((z) => z.kind === e.kind && Math.hypot(z.x - e.x, z.y - e.y) < 12) : undefined
      const scene: Scene = { weapon: h.weapons[h.slot].id, cls: h.cls, biome: w.level.biome, foe: zone?.team !== 'hero' }
      if (type === 'die') rig.score.halt(2.4)
      rig.player.event(type, weight.on && BLOWS.has(type) ? { ...e, tier: tierOf(w, e), blade: bladeLine(w, e) !== undefined } : e, scene, e.x - h.x, e.y - h.y)
    },
    ui(kind) { if (rig?.ctx.state === 'running' && !settings.muted) rig.player.ui(kind) },
    update(w, screen, real) {
      if (!rig || rig.ctx.state !== 'running') return
      const now = `${settings.music} ${settings.sfx} ${settings.muted}`
      if (now !== heard) { heard = now; rig.mixer.levels(settings.music, settings.sfx, settings.muted) }
      const m = mood(w, screen, real)
      rig.score.update(m); rig.mixer.talk(screen === 'play' && (w?.choice?.kind === 'talk' || w?.choice?.kind === 'card'))
      rig.air.update(w && m.mode !== 'title' ? w.level.biome : 'graveyard', screen === 'play' && !w?.choice ? 1 : 0.5, real)
    },
    toggle() { settings.muted = !settings.muted; saveSettings(); return settings.muted },
  }
}
