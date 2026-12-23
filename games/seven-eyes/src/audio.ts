// All the sound of the game. It listens to what happens (events.ts) and answers; nobody needs to call it except for music and the odd sheep.
import { on, type EventName } from './events.ts'
import { settings } from './settings.ts'
import { tune } from './tuning.ts'
import { desk, levels, type Desk } from './audio/kit.ts'
import { say, type Said } from './audio/voice.ts'
import { EFFECTS, type EffectName } from './audio/effects.ts'
import { band, CAROL, moveTo, play, strain, type Place } from './audio/music.ts'
import type { HeadId, Mood } from './types.ts'
export type { Place, EffectName }

let live: { ctx: AudioContext; d: Desk; born: number } | null = null, started = false, voice: Said | null = null, place: Place = 'none', ducked = false
const players = band()
/** Nothing is queued while the context sleeps, or it would all sound at once on waking. */
const ready = () => live && !document.hidden && (live.ctx.state === 'running' || performance.now() - live.born < 400) ? live.d : null

function wake() {
  if (document.hidden) return
  if (!live) {
    const AC = window.AudioContext ?? (window as any).webkitAudioContext; if (!AC) return
    const ctx: AudioContext = new AC({ latencyHint: 'interactive' }), d = desk(ctx); live = { ctx, d, born: performance.now() }; levels(d, settings, 0, 0); if (ducked) d.held.gain.value = HELD
    moveTo(d, players, place)
  }
  // 'interrupted' is what iOS says after a call; anything but running is asked to run.
  if (live.ctx.state !== 'running') void live.ctx.resume().catch(() => { /* the next touch will do it */ })
}
const HELD = 0.35 // fixed: how much music is left when the game asks for quiet

export function initAudio() {
  if (started) return; started = true
  for (const n of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const) addEventListener(n, wake, { capture: true, passive: true })
  const look = () => { if (!live) return; if (document.hidden) { hush(); void live.ctx.suspend() } else wake() }
  document.addEventListener('visibilitychange', look); addEventListener('pageshow', look); addEventListener('focus', look); addEventListener('pagehide', () => { hush(); void live?.ctx.suspend() })
  setInterval(() => { const d = ready(); if (!d) return; levels(d, settings); play(d, players, d.ctx.currentTime + 1) }, 120)
  for (const n of ['pointerup', 'pointercancel', 'keyup', 'blur'] as const) addEventListener(n, () => setTimeout(letLever), true)
  // The bubble goes, the voice goes: a line that is hurried says nothing more.
  const b = document.querySelector<HTMLElement>('#bubble'); if (b) new MutationObserver(() => { if (b.hidden) hush() }).observe(b, { attributes: true, attributeFilter: ['hidden'] })
  on(answer)
}

export function setMusic(p: Place) { if (p === place) return; place = p; if (live) moveTo(live.d, players, p) }
export function duck(yes: boolean) { ducked = yes; live?.d.held.gain.setTargetAtTime(yes ? HELD : 1, live.d.ctx.currentTime, 0.15) }
export function sfx(name: EffectName, x = 0, wait = 0) { const d = ready(); if (d) EFFECTS[name](d, d.ctx.currentTime + 0.005 + wait, x) }
export function hush() { if (!voice || !live) return; const t = live.ctx.currentTime; if (t < voice.end) { voice.stop(t); under(live.d, t, t) } voice = null }
/** Music makes room from `from` to `to`. */
function under(d: Desk, from: number, to: number) { const g = d.under.gain; g.cancelScheduledValues(from); if (to > from) g.setTargetAtTime(0.45, from, 0.05); g.setTargetAtTime(1, to + 0.15, 0.35) }
function silence(d: Desk, from: number, len: number) { const g = d.hole.gain; g.cancelScheduledValues(from); g.setTargetAtTime(0.06, from, 0.05); g.setTargetAtTime(1, from + len, 0.7) }

// ---- What needs more than one recipe
let shutAt = 0, bribeAt = -9, scrubAt = 0, scrubT = 0, lever: GainNode | null = null
function letLever() { if (!lever || !live || document.querySelector('.held')) return; lever.gain.setTargetAtTime(0, live.ctx.currentTime, 0.015); lever = null }
export const heard = (e: string) => ['talk', 'press', 'shut', 'bribe', 'wash', 'seal', 'scrub'].includes(e) || e in EFFECTS
function answer(e: EventName, data?: any) {
  const d = ready(); if (!d) return; const t = d.ctx.currentTime + 0.005
  if (e === 'talk') { hush(); voice = say(d, data.who as HeadId | 'off', String(data.text ?? ''), data.mood as Mood | undefined, settings.lang, tune.typeMs / 1000, t); under(d, t, voice.end) }
  else if (e === 'press') { if (document.querySelector('.held')) { lever = d.ctx.createGain(); lever.connect(d.fx); EFFECTS.ratchet({ ...d, fx: lever }, t, tune.holdMs / 1000) } else sfx('click') }
  else if (e === 'shut') { shutAt = Math.max(t, shutAt + 0.17); EFFECTS.shut(d, shutAt, 0) } // two eyes never close as one
  else if (e === 'bribe') { bribeAt = t; EFFECTS.bribe(d, t, 0) } else if (e === 'wash') EFFECTS.wash(d, t - bribeAt < 0.2 ? t + 0.45 : t, 0) // the bite first, then the eye it buys
  else if (e === 'seal') EFFECTS.seal(d, t, data === 'gold' ? 2 : data === 'silver' ? 1 : 0)
  else if (e === 'zoom') EFFECTS.zoom(d, t, Number(data ?? 1))
  else if (e === 'scrub') {
    const now = performance.now() / 1000; if (now - scrubAt < 0.045) return
    const s = Number(document.querySelector<HTMLElement>('#rail')?.style.getPropertyValue('--t')) * Number(document.querySelector('#rail')?.getAttribute('aria-valuemax') ?? 14), gap = now - scrubAt, v = gap < 0.4 ? (s - scrubT) / gap : 1; scrubAt = now; scrubT = s; EFFECTS.scrub(d, t, Number.isFinite(v) ? v : 1)
  } else if (e in EFFECTS) EFFECTS[e as EffectName](d, t, 0)
  if (e === 'breaks') silence(d, t, 1.7)
  if (e === 'arrive') players.layers = 4; else if (e === 'breaks' || e === 'backs') players.layers = Math.max(1, players.layers - 1)
}

// ---- To be measured without ears
/** 'voice:martina', 'voice:martina:nervous:text', 'sfx:coal', 'sfx:scrub:12', 'music:title', 'music:title:strings only', 'melody', 'mix'. The same seed gives the same sound. */
export async function renderDemo(name: string, seconds = 0, seed = 7, lang = 'ca'): Promise<AudioBuffer> {
  const [kind, who = '', mood = '', ...rest] = name.split(':'), text = rest.join(':') || 'No m’he mogut del sofà en tota la tarda. Ho juro per la meva germana.'
  const len = seconds || ({ voice: 0.8 + text.length * tune.typeMs / 1000, sfx: 3.5, music: 45, melody: 24, mix: 24 } as Record<string, number>)[kind] || 5, ctx = new OfflineAudioContext(1, Math.ceil(len * 44100), 44100)
  let s = seed; const d = desk(ctx, () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }); levels(d, { music: 0.5, sfx: 0.8, muted: false }, 0, 0)
  if (kind === 'voice') say(d, who as HeadId, text, (mood || undefined) as Mood | undefined, lang, tune.typeMs / 1000, 0.05)
  if (kind === 'sfx') EFFECTS[who as EffectName](d, 0.05, Number(mood) || (who === 'ratchet' ? tune.holdMs / 1000 : 0))
  if (kind === 'music') { const b = band(); moveTo(d, b, who as Place, 0); b.layers = Number(mood) || 4; play(d, b, len, 0) }
  if (kind === 'melody') { let t = 0.1; for (const part of ['a', 'a', 'b'] as const) t += strain(d, d.music, t, part, 0.5, 2, (who || 'strings') as 'strings', { bass: false, chop: false, drum: false, drone: false }, true) }
  if (kind === 'mix') {
    const b = band(); moveTo(d, b, 'case', 0); play(d, b, len, 0); let t = 2; const talk = (w: HeadId, m: Mood, x: string) => { const v = say(d, w, x, m, lang, tune.typeMs / 1000, t); under(d, t, v.end); t = v.end + 1.2 }
    talk('martina', 'swear', 'No m’he mogut del sofà en tota la tarda.'); EFFECTS.point(d, t, 0); t += 0.8; EFFECTS.breaks(d, t, 0); silence(d, t, 1.7); t += 1.6; talk('martina', 'collapse', '…És que surto molt malament a les fotos.'); EFFECTS.lever(d, t, 0); t += 0.35; EFFECTS.coal(d, t, 0); t += 1; EFFECTS.wrong(d, t, 0); EFFECTS.page(d, t, 0); EFFECTS.shut(d, t, 0); EFFECTS.shut(d, t + 0.17, 0); talk('page', 'calm', 'Dotze canelons. I vós li poseu un llaç.')
  }
  return ctx.startRendering()
}
export const demo = { effects: Object.keys(EFFECTS) as EffectName[], carol: CAROL }
