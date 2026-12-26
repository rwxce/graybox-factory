// The answer to every event: particles, numbers, shake, hit-stop, flashes. A bigger event gets a bigger answer.
import type { EventName } from '../events.ts'
import { BODY, bodyCentre } from '../sim/body.ts'
import { TAU, dist, type GameEvent, type World } from '../sim/core.ts'
import { settings } from '../settings.ts'
import type { Death } from './deaths.ts'
import { fire, soul } from './light.ts'
import { BLADES, BLOWS, Clock, Flashes, TIERS, bladeLine, tierOf, victim, wayOf, weight, type Tier, type Way } from '../weight.ts'
import { C, H, RAMP, W, bayer, element, hex, keep, line, paint, type Ctx, type RampName, type RGB } from './pal.ts'

type Bit = { on: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; drag: number; t: number; life: number; size: number; ramp: RampName; lit: boolean; home: number }
type Label = { x: number; y: number; t: number; life: number; text: string; ramp: RampName; big: boolean; vx: number }
type Bolt = { x: number; y: number; to: { x: number; y: number }; t: number }
type Ring = { x: number; y: number; r: number; t: number; dur: number; ramp: RampName }
type Glow = { x: number; y: number; r: number; t: number; dur: number; c: RGB }
// What a blow does to the drawing of the one it lands on, and the mark it leaves. t: real seconds, u: the world's.
type Blow = { t: number; u: number; a: number; tier: Tier; white: boolean; x: number; y: number; dead?: Dead }
// Who dies, and how. rank: its turn when one blow kills several. nx, ny: how far it is moved aside, so that a pile can be read; only the picture moves.
export type Dead = Death & { x: number; y: number; many: boolean; nx: number; ny: number }
type Mark = { x: number; y: number; a: number; long: number; fat: number; t: number; star: boolean; tier: Tier; ramp: RampName }
type Fall = { kind: string; x: number; y: number; t: number; dur: number; ally: boolean }

// The colour of what flies off, for each way to die.
const DUST: Partial<Record<Way, RampName>> = { crush: 'dust', ash: 'gold', shatter: 'ice', strike: 'storm', unwrite: 'teal', soul: 'teal', toll: 'gold', bleed: 'blood', bury: 'dirt', rot: 'plague', pierce: 'teal' }
const ROOM = 34, ASIDE = 24 // fixed: px between two bodies that fall together, and the most one is moved for it

const calm = matchMedia('(prefers-reduced-motion: reduce)')
export const gentle = () => settings.reduced || calm.matches

// ---------- the pixel font: digits only, 3x5 and 5x7 ----------
const s3 = ['7,5,5,5,7', '2,6,2,2,7', '7,1,7,4,7', '7,1,3,1,7', '5,5,7,1,1', '7,4,7,1,7', '7,4,7,5,7', '7,1,2,2,2', '7,5,7,5,7', '7,5,7,1,7'].map((g) => g.split(',').map(Number))
const s5 = ['14,27,27,27,27,27,14', '6,14,6,6,6,6,15', '30,3,3,14,24,24,31', '30,3,3,14,3,3,30', '27,27,27,31,3,3,3', '31,24,30,3,3,27,14', '14,24,30,27,27,27,14', '31,3,6,6,12,12,12', '14,27,27,14,27,27,14', '14,27,27,15,3,3,14'].map((g) => g.split(',').map(Number))
const text = (s: string, big: boolean, ramp: RampName) => keep(`n${s}${big}${ramp}`, () => {
  const font = big ? s5 : s3, w = big ? 5 : 3, h = big ? 7 : 5, k = RAMP[ramp].map(hex), n = hex(C.night)
  return paint(s.length * (w + 1) + 1, h + 2, (put) => {
    const on = (x: number, y: number) => { const i = Math.floor(x / (w + 1)), col = x - i * (w + 1); return i >= 0 && i < s.length && col >= 0 && col < w && y >= 0 && y < h && (font[+s[i]][y] >> (w - 1 - col)) & 1 }
    for (let y = -1; y <= h; y++) for (let x = -1; x < s.length * (w + 1); x++) {
      if (on(x, y)) put(x + 1, y + 1, k[y < h / 2 ? 0 : 1]); else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x - 1, y - 1)) put(x + 1, y + 1, n)
    }
  })
})
const hurtEdge = () => keep('hurtEdge', () => paint(W, H, (put) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.min(x, y, W - 1 - x, H - 1 - y); if (e < 26 && bayer(x, y) > e / 26) put(x, y, [178, 40, 70], 210) }
}))

export type Fx = ReturnType<typeof createFx>
export function createFx() {
  const bits: Bit[] = Array.from({ length: 800 }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, t: 0, life: 1, size: 1, ramp: 'dust', lit: false, home: 0 }))
  const labels: Label[] = [], bolts: Bolt[] = [], rings: Ring[] = [], glows: Glow[] = [], falls: Fall[] = [], facing = new Map<string, boolean>()
  let next = 0, trauma = 0, time = 0, holdTo = 0, holdFree = 0, flash = { t: 0, dur: 1, c: C.white, a: 0 }, edge = 0
  const clock = new Clock(), flashes = new Flashes(), blows = new Map<number, Blow>(), marks: Mark[] = [], felled = new Set<string>(), deaths = new Map<string, Dead>(), kick = { x: 0, y: 0 }
  let heroWhite = false, dusk = false, dark = 0, pile: Dead[] = [], sum = 0, sumLabel: Label | undefined
  const rnd = Math.random // looks only: nothing here goes back to the simulation

  const bit = (x: number, y: number, z: number, ramp: RampName, o: Partial<Bit> = {}) => { const b = bits[next = (next + 1) % bits.length]; Object.assign(b, { on: true, x, y, z, vx: 0, vy: 0, vz: 0, g: 0, drag: 2, t: 0, life: 0.5, size: 1, ramp, lit: true, home: 0 }, o); return b }
  const burst = (x: number, y: number, z: number, ramp: RampName, n: number, speed: number, o: Partial<Bit> = {}) => {
    for (let i = 0; i < n; i++) { const a = rnd() * TAU, v = speed * (0.3 + rnd() * 0.9); bit(x, y, z, ramp, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, vz: 20 + rnd() * speed * 0.8, g: 260, drag: 1.5, life: 0.25 + rnd() * 0.4, size: rnd() < 0.35 ? 2 : 1, ...o }) }
  }
  const dust = (x: number, y: number, n: number, v = 26, wet = false) => burst(x, y, 1, wet ? 'ice' : 'dust', n, v, { lit: false, g: wet ? 220 : 40, vz: wet ? 55 : 10, life: 0.4, size: wet ? 1 : 2 })
  const rise = (x: number, y: number, r: number, ramp: RampName, n: number, h = 40) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r; bit(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, rnd() * 6, ramp, { vz: h * (0.5 + rnd()), g: -10, drag: 0.6, life: 0.5 + rnd() * 0.7, size: rnd() < 0.3 ? 2 : 1 }) } }
  const label = (x: number, y: number, n: number, ramp: RampName, big = false) => { if (labels.length > 40) labels.shift(); labels.push({ x: x + rnd() * 10 - 5, y, t: 0, life: big ? 0.9 : 0.6, text: String(Math.max(0, Math.round(n))), ramp, big, vx: rnd() * 16 - 8 }) }
  const ring = (x: number, y: number, r: number, ramp: RampName, dur = 0.35) => { rings.push({ x, y, r, t: 0, dur, ramp }) }
  const glow = (x: number, y: number, r: number, c: RGB, dur = 0.25) => { if (glows.length < 24) glows.push({ x, y, r, c, t: 0, dur }) }
  const shake = (n: number) => { trauma = Math.min(1, Math.max(trauma, n * 0.8) + n * 0.25) }
  // One owner for hit-stop: the later end wins, and after one there is a breath before the next small one.
  const stop = (ms: number) => { if (weight.on) { clock.stop(ms); return } const now = performance.now(); if (ms < 60 && now < holdFree) return; holdTo = Math.max(holdTo, now + Math.min(150, ms)); holdFree = holdTo + 90 }
  const light = (c: string, a: number, dur = 0.25) => { if (weight.on) flashes.ask(time, true); if (gentle()) a *= 0.3; if (a >= flash.a * (1 - flash.t / flash.dur)) flash = { t: 0, dur, c, a } }

  const el = (e: GameEvent) => element(e.kind)
  const lamp = (r: RampName): RGB => hex(RAMP[r][1])
  const answers: Record<EventName, (w: World, e: GameEvent) => void> = {
    step: (w, e) => dust(e.x, e.y, w.level.biome === 'marsh' ? 4 : 2, 12, w.level.biome === 'marsh'),
    roll: (w, e) => { dust(e.x, e.y, 10, 44, w.level.biome === 'marsh'); burst(e.x, e.y, 12, 'teal', 6, 40, { g: 0 }) },
    dodge: (_, e) => { ring(e.x, e.y - 10, 26, 'teal', 0.3); burst(e.x, e.y, 16, 'teal', 14, 90, { g: 0 }); glow(e.x, e.y, 64, soul); stop(40) },
    swing: (_, e) => dust(e.x, e.y, 3, 24),
    shoot: (w, e) => { const h = w.hero, r = el(e); for (let i = 0; i < 6; i++) { const a = h.aim + (rnd() - 0.5) * 0.9, v = 50 + rnd() * 90; bit(h.x + Math.cos(h.aim) * 14, h.y + Math.sin(h.aim) * 10, 16, r, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 6, life: 0.25 }) } glow(e.x + Math.cos(h.aim) * 14, e.y - 14, 40, lamp(r), 0.12) },
    swap: (_, e) => { rise(e.x, e.y, 10, 'bone', 8, 60); ring(e.x, e.y - 14, 16, 'bone', 0.2) },
    skill: (_, e) => { const r = el(e); ring(e.x, e.y, 34, r, 0.35); rise(e.x, e.y, 18, r, 18, 70); glow(e.x, e.y - 10, 96, lamp(r), 0.35); shake(0.25) },
    nofuel: (_, e) => burst(e.x, e.y, 22, 'dust', 6, 22, { g: 60, life: 0.4 }),
    hit: (w, e) => { e = chest(w, e); burst(e.x, e.y, 14, 'bone', 7, 95); label(e.x, e.y - 30, e.n ?? 0, 'bone'); shake(0.12); stop(28) },
    heavy: (w, e) => { e = chest(w, e); burst(e.x, e.y, 14, 'bone', 16, 140); dust(e.x, e.y, 6, 40); ring(e.x, e.y - 12, 20, 'bone', 0.18); label(e.x, e.y - 32, e.n ?? 0, 'gold', true); shake(0.35); stop(65) },
    crit: (w, e) => { e = chest(w, e); burst(e.x, e.y, 14, 'gold', 20, 170); star(e.x, e.y - 14); label(e.x, e.y - 34, e.n ?? 0, 'gold', true); glow(e.x, e.y - 10, 56, lamp('gold'), 0.15); shake(0.4); stop(80) },
    chain: (w, e) => { const o = w.foes.find((f) => f.id === e.n); if (o) { bolts.push({ x: e.x, y: e.y - 14, to: { x: o.x, y: o.y - 14 }, t: 0 }); burst(o.x, o.y, 14, 'storm', 8, 80, { g: 0 }); glow(o.x, o.y, 56, lamp('storm'), 0.15) } },
    burn: (_, e) => { rise(e.x, e.y, 6, 'gold', 5, 50); label(e.x, e.y - 26, e.n ?? 0, 'gold') },
    block: (w, e) => { const a = w.hero.aim; burst(e.x + Math.cos(a) * 12, e.y + Math.sin(a) * 9, 16, 'bone', 12, 110); shake(0.3); stop(45) },
    parry: (w, e) => { const a = w.hero.aim, x = e.x + Math.cos(a) * 13, y = e.y + Math.sin(a) * 9; star(x, y - 16); ring(e.x, e.y - 12, 44, 'teal', 0.35); burst(x, y, 16, 'teal', 26, 190, { g: 60 }); glow(e.x, e.y - 10, 120, soul, 0.35); light(C.teal, 0.22, 0.2); shake(0.5); stop(120) },
    hurt: (_, e) => { burst(e.x, e.y, 16, 'blood', 18, 120); label(e.x, e.y - 44, e.n ?? 0, 'blood', true); edge = 0.45; shake(0.65); stop(75) },
    die: (_, e) => { burst(e.x, e.y, 14, 'teal', 50, 150, { g: -40, life: 1.2 }); rise(e.x, e.y, 14, 'teal', 40, 90); ring(e.x, e.y - 10, 90, 'teal', 0.8); glow(e.x, e.y, 160, soul, 0.9); edge = 0.9; light('#5a2432', 0.5, 0.9); shake(1); stop(150) },
    warn: (_, e) => burst(e.x, e.y, 2, 'ember', 4, 30, { g: -20, life: 0.4 }),
    blow: (w, e) => {
      const z = w.zones.find((o) => o.kind === e.kind && dist(o, e) < 1), n = e.n ?? 20
      if (!z || z.team === 'hero') { if (z && z.shape !== 'cone' && z.shape !== 'line') { const r = el(e); burst(e.x, e.y, 4, r, Math.min(22, 6 + n / 4), 60 + n); if (z.dmg > 0) glow(e.x, e.y, n * 1.6, lamp(r)) } return }
      const big = Math.min(1, n / 110)
      for (let i = 0; i < 6 + n / 5; i++) { // sparks and dirt from inside the shape itself
        const line = z.shape === 'line', a = z.shape === 'circle' || z.shape === 'ring' ? rnd() * TAU : line ? z.aim : z.aim + (rnd() - 0.5) * z.arc, d = z.shape === 'ring' ? z.r - rnd() * z.width : (line ? rnd() : Math.sqrt(rnd())) * z.r, s = line ? (rnd() - 0.5) * z.width : 0
        const x = z.x + Math.cos(a) * d - Math.sin(a) * s, y = z.y + Math.sin(a) * d + Math.cos(a) * s
        bit(x, y, 1, i % 3 ? 'ember' : 'dirt', { lit: i % 3 > 0, vx: Math.cos(a) * 30, vy: Math.sin(a) * 20, vz: 50 + rnd() * 110 * (0.5 + big), g: 280, life: 0.35 + rnd() * 0.4, size: rnd() < 0.5 ? 2 : 1 })
      }
      glow(e.x, e.y, Math.min(140, 32 + n), fire); shake(0.12 + big * 0.55)
    },
    explode: (_, e) => { const r = el(e), n = e.n ?? 36, x: RampName = r === 'teal' ? 'gold' : r; burst(e.x, e.y, 6, x, 34, 190); dust(e.x, e.y, 14, 80); ring(e.x, e.y, n, x, 0.35); glow(e.x, e.y, n * 2.4, lamp(x), 0.35); shake(0.6); stop(50) },
    shotwall: (_, e) => { burst(e.x, e.y, 10, el(e), 6, 60); dust(e.x, e.y, 3, 20) },
    notice: (_, e) => { labels.push({ x: e.x, y: e.y - 46, t: 0, life: 0.55, text: '!', ramp: 'ember', big: true, vx: 0 }) },
    kill: (w, e) => { facing.set(`${e.x},${e.y}`, w.hero.x < e.x); burst(e.x, e.y, 14, 'bone', 18, 130); burst(e.x, e.y, 10, 'shadow', 12, 70, { g: -30, life: 0.8, lit: false, size: 2 }); wisp(e.x, e.y, 3); shake(0.28); stop(50) },
    raise: (_, e) => { rise(e.x, e.y, 10, 'teal', 26, 70); dust(e.x, e.y, 8, 40); ring(e.x, e.y, 24, 'teal', 0.4); glow(e.x, e.y - 8, 80, soul, 0.5); shake(0.15) },
    allyhit: (_, e) => burst(e.x, e.y, 14, 'teal', 6, 70),
    allydie: (_, e) => { falls.push({ kind: e.kind ?? 'thrall', x: e.x, y: e.y, t: 0, dur: 0.6, ally: true }); burst(e.x, e.y, 12, 'bone', 14, 100); burst(e.x, e.y, 12, 'teal', 12, 60, { g: -60, life: 0.8 }) },
    trap: (_, e) => { burst(e.x, e.y, 3, 'bone', 10, 110); ring(e.x, e.y, 18, 'teal', 0.25); glow(e.x, e.y, 40, soul); shake(0.15) },
    bossroar: (_, e) => { for (const r of [60, 110, 170]) ring(e.x, e.y - 30, r, 'ember', 0.3 + r / 260); burst(e.x, e.y, 40, 'ember', 30, 170, { g: 0, life: 0.7 }); glow(e.x, e.y - 30, 160, fire, 0.6); shake(0.85) },
    bossphase: (_, e) => { for (const r of [50, 120, 220]) ring(e.x, e.y - 20, r, 'ember', 0.3 + r / 300); burst(e.x, e.y, 40, 'ember', 60, 230, { life: 1 }); dust(e.x, e.y, 20, 120); glow(e.x, e.y - 20, 240, fire, 0.8); light(C.ember, 0.3, 0.45); shake(1); stop(150) },
    bossdie: (_, e) => { falls.push({ kind: e.kind ?? '', x: e.x, y: e.y, t: 0, dur: 2.6, ally: false }); for (const r of [70, 150, 280]) ring(e.x, e.y - 20, r, 'teal', 0.4 + r / 260); burst(e.x, e.y, 40, 'bone', 80, 260, { life: 1.3 }); rise(e.x, e.y, 50, 'teal', 90, 90); glow(e.x, e.y - 20, 320, soul, 1.6); light(C.white, 0.6, 0.7); shake(1); stop(150) },
    pickup: (_, e) => { const r: RampName = e.kind === 'heart' ? 'blood' : e.kind === 'ore' ? 'ice' : e.kind === 'gold' ? 'gold' : 'teal', big = e.kind === 'relic' || e.kind === 'weapon'; burst(e.x, e.y, 8, r, big ? 40 : 7, big ? 130 : 55, { g: 60 }); if (big) { ring(e.x, e.y - 8, 60, r, 0.5); rise(e.x, e.y, 16, r, 30, 90); glow(e.x, e.y, 140, soul, 0.7); shake(0.3); light(C.teal, 0.2) } else if (e.n) label(e.x, e.y - 24, e.n, r) },
    use: (_, e) => { burst(e.x, e.y, 14, 'gold', 24, 110); rise(e.x, e.y, 14, 'teal', 20, 70); glow(e.x, e.y - 8, 96, lamp('gold'), 0.5); shake(0.15) },
    clear: (_, e) => { ring(e.x, e.y - 8, 130, 'teal', 0.7); rise(e.x, e.y, 60, 'teal', 40, 60); glow(e.x, e.y, 200, soul, 0.9) },
    levelup: (_, e) => { ring(e.x, e.y - 8, 40, 'gold', 0.4); ring(e.x, e.y - 8, 80, 'teal', 0.7); rise(e.x, e.y, 14, 'gold', 50, 110); glow(e.x, e.y - 10, 180, lamp('gold'), 0.9); light(C.white, 0.18, 0.3); shake(0.25) },
    choose: (_, e) => { rise(e.x, e.y, 12, 'teal', 16, 70); glow(e.x, e.y - 10, 72, soul, 0.3) },
    forge: (_, e) => { burst(e.x, e.y, 20, 'gold', 40, 170); star(e.x, e.y - 20); glow(e.x, e.y - 14, 110, lamp('gold'), 0.5); shake(0.4) },
    great: (_, e) => { for (const r of [40, 90, 160]) ring(e.x, e.y - 14, r, 'teal', 0.3 + r / 200); burst(e.x, e.y, 20, 'teal', 70, 210, { g: 20, life: 1 }); rise(e.x, e.y, 24, 'gold', 50, 130); star(e.x, e.y - 24); glow(e.x, e.y - 14, 260, soul, 1.2); light(C.teal, 0.4, 0.5); shake(0.8) },
    dawn: (_, e) => { light('#ffd9a0', 0.4, 1.4); rise(e.x, e.y, 120, 'gold', 50, 30) },
    dusk: (_, e) => { light('#5a3a78', 0.45, 1.6); rise(e.x, e.y, 160, 'shadow', 50, 24); shake(0.2) },
    night: (_, e) => { light(C.night, 0.85, 1.6); ring(e.x, e.y, 200, 'shadow', 0.9); shake(0.45) },
    soul: (_, e) => { wisp(e.x, e.y, 16); ring(e.x, e.y - 10, 110, 'teal', 0.8); rise(e.x, e.y, 30, 'teal', 70, 130); glow(e.x, e.y - 20, 260, soul, 1.4); light(C.teal, 0.35, 0.8); shake(0.5) },
    won: (_, e) => { light(C.white, 0.7, 1.4); for (const r of [80, 160, 300]) ring(e.x, e.y, r, 'gold', 0.5 + r / 260); rise(e.x, e.y, 180, 'gold', 140, 80); rise(e.x, e.y, 60, 'teal', 80, 120); glow(e.x, e.y, 320, lamp('gold'), 2) },
    lost: (_, e) => { light(C.night, 0.95, 2.2); rise(e.x, e.y, 30, 'teal', 90, 140); ring(e.x, e.y, 240, 'shadow', 1.2); edge = 1.2; shake(0.9) },
  }
  // A blow that lands, in one place. Everything about it is sized by the tier.
  function impact(w: World, e: GameEvent) {
    const f = victim(w, e), tier = tierOf(w, e), T = TIERS[tier], s = BODY[e.kind ?? ''], h = w.hero, big = !!f?.boss, slow = gentle()
    const m = f && s ? { x: e.x + bodyCentre(f).x - f.x, y: e.y + bodyCentre(f).y - f.y } : { x: e.x, y: e.y } // the middle of the drawn body, as a point on the ground
    const a = Math.atan2(m.y - h.y, m.x - h.x), ax = Math.cos(a), ay = Math.sin(a), wide = s ? s.wide : 24, tall = s ? s.tall : 30
    const x = m.x - ax * wide * (big ? 0.3 : 0.22), y = m.y - ay * tall * (big ? 0.3 : 0.15), z = 12, gold = tier === 'crit', ramp: RampName = gold ? 'gold' : 'bone'
    clock.stop(T.stop, tier === 'crit' || tier === 'kill', true)
    const line = bladeLine(w, e), dies = tier === 'kill', way = wayOf(e), first = !dies || ![...blows.values()].some((b) => b.tier === 'kill' && b.u === 0)
    const dead = dies && !big && f ? die(w, e, f.x, f.y, first, line) : undefined, cut = !!dead && /cut|sunder|reap/.test(way)
    // One who dies is never painted white: it keeps its colours, and the ground round it goes dark instead. That change of light counts as a flash too.
    const flashed = !slow && flashes.ask(time); if (dies && clock.left > 0.06) dusk = flashed
    const size = Math.min(1, tall / 40) // several that die of one swing share one light, and a small one gets a small answer: they must be seen
    if (f) { blows.set(f.id, { t: -1, u: 0, a, tier, white: flashed && (!dies || big), x: e.x, y: e.y, dead }); if (f.hp <= 0) felled.add(`${f.kind}${f.x},${f.y}`) }
    // a blade leaves the line of its swing; a blunt or a magic blow leaves a star. Who dies of anything but a cut has the mark in its own picture, and one swing leaves one line
    if (marks.length < 12 && (!dead || (cut && first))) marks.push({ x: dies ? m.x : x, y: (dies ? m.y : y) - z, a: line ?? a, long: T.mark * (!dies ? 1 : line === undefined ? 0.6 : 0.6 + 0.9 * size), fat: dies ? 0.03 : 0.085, t: -1, star: line === undefined, tier, ramp })
    for (let i = 0; i < (dead ? (first ? 10 : 3) * size : T.sparks); i++) { const b = a + (rnd() - 0.5) * 1.1, v = (90 + rnd() * 170) * (0.7 + T.trauma * 0.6); bit(x, y, z, dead && !cut ? DUST[way] ?? ramp : i % 4 === 0 ? 'gold' : ramp, { vx: Math.cos(b) * v, vy: Math.sin(b) * v * 0.8, vz: 10 + rnd() * 90, g: 300, drag: 3, life: 0.2 + rnd() * 0.3, size: rnd() < 0.4 ? 2 : 1 }) }
    if (tier !== 'light') dust(e.x, e.y, dead ? (first ? (way === 'crush' ? 22 : 8) * size : 0) : 6, way === 'crush' ? 90 : 46)
    if (cut) for (let i = -8; i <= 8; i += size < 1 || !first ? 3 : 1) bit(m.x + Math.cos(dead!.turn) * i * 2, m.y + Math.sin(dead!.turn) * i * 2, z, 'teal', { vx: -Math.sin(dead!.turn) * (rnd() * 40 - 20), vz: 14 + rnd() * 46, g: -20, drag: 1.4, life: 0.6 + rnd() * 0.6, size: rnd() < 0.4 ? 2 : 1 })
    if (!dies) glow(x, y, 26 + T.mark, lamp(gold ? 'gold' : 'bone'), 0.14); else if (dead && first) glow(m.x, m.y, 60 * size * size, cut ? soul : lamp(DUST[way] ?? 'bone'), 0.5)
    const over = e.y - (dies && s && !big ? s.tall + s.up + 14 : 32)
    if (dead && !first && sumLabel && labels.includes(sumLabel)) { sum += e.n ?? 0; Object.assign(sumLabel, { text: String(sum), big: true, ramp: 'gold', x: pile.reduce((a, d) => a + d.x, 0) / pile.length, y: Math.min(sumLabel.y, over) }) } // one swing, one number: five on top of each other say nothing
    else { label(m.x, over, e.n ?? 0, e.type === 'hit' ? 'bone' : 'gold', e.type !== 'hit'); if (dead) { sum = e.n ?? 0; sumLabel = labels.at(-1) } }
    trauma = Math.max(trauma, T.trauma) // sized by the heaviest blow, not by how many there are
    kick.x = ax * T.kick; kick.y = ay * T.kick
  }
  // Writes down how it dies. Several of one blow make room for each other and fall one after another, the nearest first.
  function die(w: World, e: GameEvent, x: number, y: number, first: boolean, line = 0) {
    const h = w.hero, a = e.aim ?? Math.atan2(y - h.y, x - h.x), way = wayOf(e), dir = Math.cos(BLADES.has(way) ? Math.atan2(y - h.y, x - h.x) : a) < 0 ? -1 : 1
    const one: Dead = { way, dir, turn: way === 'arrow' || way === 'bolt' || way === 'pierce' ? a : line, by: e.by ?? '', x, y, rank: 0, many: false, nx: 0, ny: 0 }
    if (first) pile = []
    pile.push(one); deaths.set(`${x},${y}`, one)
    if (pile.length < 2) return one
    pile.sort((p, q) => dist(p, h) - dist(q, h)).forEach((p, i) => { p.rank = i; p.many = true; p.nx = p.ny = 0 })
    for (let k = 0; k < 20; k++) for (const p of pile) for (const q of pile) if (p.rank < q.rank) {
      let dx = q.x + q.nx - p.x - p.nx, dy = (q.y + q.ny - p.y - p.ny) * 1.8; const d = Math.hypot(dx, dy); if (d >= ROOM) continue
      if (d < 1) { dx = q.rank % 2 ? 1 : -1; dy = 0.6 } const by = (ROOM - d) / 2 / Math.max(1, d)
      q.nx += dx * by; q.ny += (dy * by) / 1.8; p.nx -= dx * by; p.ny -= (dy * by) / 1.8
    }
    for (const p of pile) { const d = Math.hypot(p.nx, p.ny); if (d > ASIDE) { p.nx *= ASIDE / d; p.ny *= ASIDE / d } }
    return one
  }
  // A blow on a great monster shows where it lands on the drawn body, on the side of the hero; the feet are far below.
  function chest(w: World, e: GameEvent): GameEvent {
    const s = BODY[e.kind ?? ''], f = w.foes.find((o) => o.boss && o.kind === e.kind); if (!s || !f) return e
    const m = bodyCentre(f), x = e.x + m.x - f.x, y = e.y + m.y - f.y, a = Math.atan2(w.hero.y - y, w.hero.x - x)
    return { ...e, x: x + Math.cos(a) * s.wide * 0.3, y: y + Math.sin(a) * s.tall * 0.3 }
  }
  function star(x: number, y: number) { for (let i = 0; i < 4; i++) for (let n = 0; n < 5; n++) { const a = (i * TAU) / 4 + Math.PI / 4; bit(x, y, 0, 'gold', { vx: Math.cos(a) * (60 + n * 46), vy: Math.sin(a) * (60 + n * 46), drag: 7, life: 0.24 }) } }
  // The body comes down. It has a picture of its own, so no burst goes over it.
  function down(w: World, e: GameEvent) { facing.set(`${e.x},${e.y}`, w.hero.x < e.x); wisp(e.x, e.y, 3) }
  function wisp(x: number, y: number, n: number) { for (let i = 0; i < n; i++) bit(x + rnd() * 12 - 6, y, 12, 'teal', { vx: rnd() * 80 - 40, vy: rnd() * 60 - 30, vz: 24, drag: 2.4, life: 0.9, size: 2, home: 1 }) }

  return {
    bit, burst, dust, rise, glow, glows, falls, facing, rnd, clock, flashes,
    /** The last blow this monster took, if it still shows. Of the twins, only the one that was struck. */
    blow(f: { id: number; x: number; y: number }) { const b = blows.get(f.id < 0 ? Math.floor(-f.id / 2) : f.id); return b && (f.id > 0 || dist(b, f) < 40) ? b : undefined },
    /** How far the night closes round the one who dies, 0 to 1: at once with the blow, and slowly back, or its end would be a flash too. */
    dusk: () => dark,
    /** How the body that fell here died. */
    dead: (c: { x: number; y: number }) => deaths.get(`${c.x},${c.y}`),
    /** Somebody has just died of a blow: from the blow until the body lies. */
    felling() { for (const b of blows.values()) if (b.tier === 'kill') return true; return false },
    heroWhite: () => heroWhite,
    event(w: World, e: GameEvent) {
      if (weight.on) {
        if (BLOWS.has(e.type) && e.n !== undefined) return impact(w, e) // without a number it is a great monster running into a wall
        if (e.type === 'hurt') heroWhite = !gentle() && flashes.ask(time)
        if ((e.type === 'kill' || e.type === 'bossdie') && felled.delete(`${e.kind}${e.x},${e.y}`)) { // the blow has already stopped the world and shaken it: this is only the body coming down
          const was = clock.left, t = trauma
          if (deaths.has(`${e.x},${e.y}`)) down(w, e); else answers[e.type as EventName]?.(w, e)
          clock.left = was; if (e.type === 'kill') trauma = t
          return
        }
        if (e.type === 'burn') { const f = victim(w, e); if (f && f.hp <= 0 && !f.boss) die(w, e, f.x, f.y, true) } // burnt to death with nobody near: ash too
        else if (e.type === 'kill' && deaths.has(`${e.x},${e.y}`)) { shake(0.28); stop(50); return down(w, e) }
      }
      answers[e.type as EventName]?.(w, e)
    },
    holding: () => (weight.on ? clock.left > 0 : performance.now() < holdTo),
    reset() { for (const b of bits) b.on = false; labels.length = bolts.length = rings.length = falls.length = glows.length = 0; facing.clear(); edge = 0; trauma = 0; blows.clear(); marks.length = 0; felled.clear(); deaths.clear(); pile = []; dusk = false; dark = 0; kick.x = kick.y = 0; clock.left = clock.owed = 0 },
    shakeAt(): [number, number] {
      const k = trauma * trauma * settings.shake * (gentle() ? 0.2 : 1)
      if (weight.on) { const j = settings.shake * (gentle() ? 0 : 1); return [Math.round((Math.sin(time * 71) + Math.sin(time * 113 + 1)) * 4.5 * k + kick.x * j), Math.round((Math.sin(time * 83 + 2) + Math.sin(time * 127)) * 3.5 * k + kick.y * j)] }
      return [Math.round((Math.sin(time * 71) + Math.sin(time * 113 + 1)) * 4.5 * k), Math.round((Math.sin(time * 83 + 2) + Math.sin(time * 127)) * 3.5 * k)]
    },
    update(w: World, dt: number) {
      time += dt; trauma = Math.max(0, trauma - dt * 1.9); flash.t += dt; edge = Math.max(0, edge - dt)
      if (weight.on) {
        dark = dusk && clock.left > 0 ? 1 : Math.max(0, dark - dt / 0.3)
        const run = clock.left > 0 ? 0 : dt, back = Math.exp(-dt * 16); kick.x *= back; kick.y *= back
        for (const [id, b] of blows) { b.t = b.t < 0 ? 0 : b.t + dt; b.u += run; if (b.u > 0.4) blows.delete(id) }
        for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i]; m.t = m.t < 0 ? 0 : m.t + dt; if (m.t > 0.15) marks.splice(i, 1) }
      }
      const h = w.hero
      for (const b of bits) {
        if (!b.on) continue
        b.t += dt; if (b.t >= b.life) { b.on = false; continue }
        if (b.home && b.t > 0.25) { b.vx += (h.x - b.x) * 14 * dt; b.vy += (h.y - b.y) * 14 * dt }
        const k = Math.exp(-b.drag * dt); b.vx *= k; b.vy *= k; b.vz -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
        if (b.z < 0) { b.z = 0; b.vz *= -0.35; b.vx *= 0.6; b.vy *= 0.6 }
      }
      const age = <T extends { t: number }>(l: T[], end: (o: T) => number) => { for (let i = l.length - 1; i >= 0; i--) if ((l[i].t += dt) >= end(l[i])) l.splice(i, 1) }
      age(labels, (o) => o.life); age(bolts, () => 0.18); age(rings, (o) => o.dur); age(glows, (o) => o.dur); age(falls, (o) => o.dur)
      if (facing.size > 80) facing.clear(); if (deaths.size > 80) for (const k of deaths.keys()) { if (deaths.size <= 50) break; deaths.delete(k) }
    },
    // lit = false: dirt and dust, drawn with the bodies and darkened by the night. true: what shines.
    bits(c: Ctx, camX: number, camY: number, lit: boolean) {
      for (const b of bits) {
        if (!b.on || b.lit !== lit) continue
        const x = Math.round(b.x) - camX, y = Math.round(b.y - b.z) - camY; if (x < -2 || y < -2 || x > W || y > H) continue
        const k = b.t / b.life; c.fillStyle = RAMP[b.ramp][Math.min(4, Math.floor(k * 5))]; const s = k > 0.6 ? 1 : b.size; c.fillRect(x, y, s, s)
      }
    },
    /** The rings on the ground. Behind the bodies while somebody dies: they would cover it. */
    circles(c: Ctx, camX: number, camY: number) {
      for (const r of rings) {
        const k = r.t / r.dur, rad = Math.max(3, Math.round((r.r * (1 - (1 - k) * (1 - k))) / 4) * 4), f = Math.floor(k * 4)
        const pic = keep(`ring${rad}|${f}|${r.ramp}`, () => paint(rad * 2 + 2, rad * 2 + 2, (put) => { // walks the circle, not the square
          const q = RAMP[r.ramp].map(hex), thick = Math.max(1, 3 - f)
          for (let i = 0, n = Math.ceil(rad * 9); i < n; i++) { const a = (i / n) * TAU; for (let t = 0; t < thick; t++) { const x = Math.round(rad + Math.cos(a) * (rad - t)), y = Math.round(rad + Math.sin(a) * (rad - t)); if (bayer(x, y) > f * 0.22) put(x, y, q[Math.min(3, t + (f >> 1))]) } }
        }))
        c.drawImage(pic, Math.round(r.x) - camX - rad, Math.round(r.y) - camY - rad)
      }
    },
    over(c: Ctx, camX: number, camY: number) {
      for (const m of marks) { // the slash. It opens in one frame, holds, and closes from its tail
        const k = Math.min(3, Math.floor(m.t / 0.0375)), r = Math.round(m.long / 2) + 3, a = ((Math.round((m.a / TAU) * 32) % 32) + 32) % 32
        const pic = keep(`mark${r}|${a}|${k}|${m.star}|${m.ramp}|${m.fat}`, () => paint(r * 2 + 1, r * 2 + 1, (put) => {
          const q = RAMP[m.ramp].map(hex), n = hex(C.night), white = hex(C.white), fat = r * m.fat * [1, 0.9, 0.6, 0.35][k], from = [-1, -0.8, -0.3, 0.2][k]
          const arms = m.star ? [0, 1, 2, 3].map((i) => ({ a: (a / 32) * TAU + (i * Math.PI) / 4, long: i % 2 ? 0.55 : 1 })) : [{ a: (a / 32) * TAU, long: 1 }]
          for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
            let best = 9
            for (const arm of arms) { const al = (x * Math.cos(arm.a) + y * Math.sin(arm.a)) / ((r - 2) * arm.long), ac = Math.abs(y * Math.cos(arm.a) - x * Math.sin(arm.a)); if (Math.abs(al) > 1 || (m.star ? Math.abs(al) < k * 0.22 : al < from)) continue; best = Math.min(best, ac / Math.max(0.5, fat * (1 - al * al))) }
            if (best < 0.75) put(x + r, y + r, white); else if (best < 1.3) put(x + r, y + r, q[k < 2 ? 1 : 2]); else if (best < 1.8 && k < 2) put(x + r, y + r, n, 170)
          }
        }))
        c.drawImage(pic, Math.round(m.x) - camX - r, Math.round(m.y) - camY - r)
      }
      for (const b of bolts) {
        const n = 6; let px = b.x, py = b.y
        for (let i = 1; i <= n; i++) { const j = i === n ? 0 : 7, x = b.x + ((b.to.x - b.x) * i) / n + (rnd() - 0.5) * j * 2, y = b.y + ((b.to.y - b.y) * i) / n + (rnd() - 0.5) * j * 2; c.fillStyle = RAMP.storm[2]; line(c, px - camX, py - camY + 1, x - camX, y - camY + 1); c.fillStyle = RAMP.storm[0]; line(c, px - camX, py - camY, x - camX, y - camY); px = x; py = y }
      }
    },
    labels(c: Ctx, camX: number, camY: number) {
      for (const l of labels) {
        const k = l.t / l.life, up = (1 - (1 - k) ** 3) * 16, x = Math.round(l.x + l.vx * k) - camX, y = Math.round(l.y - up) - camY
        if (k > 0.8 && Math.floor(l.t * 30) % 2) continue
        if (l.text === '!') { c.fillStyle = C.night; c.fillRect(x - 2, y - 1, 5, 11); c.fillStyle = RAMP.ember[1]; c.fillRect(x - 1, y, 3, 6); c.fillRect(x - 1, y + 7, 3, 2); continue }
        const p = text(l.text, l.big, l.ramp); c.drawImage(p, x - (p.width >> 1), y)
      }
    },
    screen(c: Ctx) {
      if (flash.t < flash.dur && flash.a > 0) { c.globalAlpha = flash.a * (Math.ceil((1 - flash.t / flash.dur) * 6) / 6); c.fillStyle = flash.c; c.fillRect(0, 0, W, H); c.globalAlpha = 1 }
      if (edge > 0) { c.globalAlpha = Math.min(1, edge * 2) * (gentle() ? 0.4 : 1); c.drawImage(hurtEdge(), 0, 0); c.globalAlpha = 1 }
    },
  }
}
