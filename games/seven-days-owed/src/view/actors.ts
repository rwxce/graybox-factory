// The hero, the weapon in their hands, monsters, the raised, the fallen and everything that stands in the level.
import { TAU, dist, turn, type Corpse, type Foe, type Hero, type Pickup, type Prop, type Shot, type Thing, type World, type Zone } from '../sim/core.ts'
import { blit, box, cut, look, named, sheet, type Cut, type Sheet } from './assets.ts'
import { gentle, type Fx } from './fx.ts'
import { fire, soul, type Lights } from './light.ts'
import { C, RAMP, ball, bayer, element, hash, hex, keep, line, paint, type Ctx } from './pal.ts'
import { at, body, cast, mirror, put, shade, shadow, shine } from './stage.ts'
import { drawSmear } from './zones.ts'
import { TIERS, weight } from '../weight.ts'
import { settings } from '../settings.ts'
import * as cleave from './cleave.ts'
import * as deaths from './deaths.ts'
export { LASTS } from './deaths.ts'

const X = (v: number) => Math.round(v) - at.x, Y = (v: number) => Math.round(v) - at.y
const order = ['sword', 'greatsword', 'axes', 'hammer', 'firestaff', 'frostwand', 'stormorb', 'tome', 'longbow', 'crossbow', 'daggers', 'traplauncher', 'scythe', 'lantern', 'bell', 'blooddagger']
const ease = (k: number) => 1 - (1 - k) ** 3, mix = (a: number, b: number, k: number) => a + (b - a) * Math.max(0, Math.min(1, k))

// How far a struck body is from its place, in px: to one side and the other, thirty times a second, and less and less.
const shudder = (px: number, t: number) => px * settings.shake * Math.exp(-t * 7) * (Math.floor(t * 30) % 2 ? -1 : 1)

// ---------- the weapon ----------
type Pose = { ang: number; out: number; lift: number }
const heavy = new Set(['greatsword', 'hammer', 'scythe']), stab = new Set(['daggers', 'blooddagger']), raised = new Set(['tome', 'lantern', 'bell', 'stormorb']), staff = new Set(['firestaff', 'frostwand'])
function pose(h: Hero, id: string, aim: number, side: number): Pose {
  const a = h.attack, k = a ? Math.min(1, a.t / a.dur) : 0, move = a?.move ?? '', step = +(move.match(/\d$/)?.[0] ?? 0), dir = (step % 2 ? -1 : 1) * side
  if (raised.has(id)) { const up = a ? Math.sin(Math.min(1, k * 1.6) * Math.PI) : h.guarding ? 0.8 : 0; return { ang: id === 'bell' && a ? Math.sin(k * 14) * 0.5 * (1 - k) * side : 0, out: 11 + up * 3, lift: 5 + up * 9 + Math.sin(at.time * 3) } }
  if (staff.has(id)) {
    const up = -Math.PI / 2 + side * 0.2
    if (a) return { ang: up + turn(up, aim + side * -0.25) * (k < 0.75 ? 1 : 1 - (k - 0.75) * 4), out: 12 - 6 * Math.max(0, 1 - k * 2.2), lift: 0 }
    return h.guarding ? { ang: aim, out: 11 + Math.sin(at.time * 40) * 0.7, lift: 0 } : { ang: up, out: 11, lift: 0 }
  }
  if (id === 'longbow' || id === 'crossbow' || id === 'traplauncher') {
    const reload = move === 'crossbow2'
    return { ang: aim + (reload ? side * 0.7 * Math.sin(k * Math.PI) : 0), out: a && !reload ? 10 - 6 * (1 - ease(k)) : h.guarding ? 7 - Math.min(2, h.guarding * 3) : 10, lift: 0 }
  }
  const rest = heavy.has(id) ? -Math.PI / 2 - side * 0.75 : aim - side * 0.55
  if (!a) return h.guarding ? { ang: id === 'sword' ? aim - side * 1.5 : aim - side * 2.3 + (h.guarding >= 0.8 ? Math.sin(at.time * 60) * 0.05 : 0), out: 5, lift: 2 } : { ang: rest, out: 9, lift: Math.sin(at.time * 2.5) * 0.8 }
  if (/whirl|axespin|scythe[23]|axes2/.test(move)) return { ang: aim + side * (k * TAU * (move === 'whirl' ? 3 : 1) - 1.2), out: 11, lift: 0 }
  if (move === 'leap') return { ang: k < 0.6 ? -Math.PI / 2 - side * 0.5 : aim + side * 0.6, out: 9, lift: 6 }
  if (stab.has(id) || move === 'charge') { const p = Math.sin(Math.min(1, k * 1.5) * Math.PI); return { ang: aim + dir * 0.35 * (1 - p), out: 7 + p * 11, lift: 0 } }
  const back = aim - dir * (heavy.has(id) ? 2.3 : 1.9), end = aim + dir * (heavy.has(id) ? 1.2 : 1.5), hit = heavy.has(id) ? 0.45 : 0.32
  const ang = k < hit ? mix(aim - dir * 1.2, back, k / hit) : k < hit + 0.25 ? mix(back, end, ease((k - hit) / 0.25)) : mix(end, end - dir * 0.3, (k - hit - 0.25) * 2)
  return { ang, out: 10 + (k > hit ? 3 * (1 - k) : -3), lift: 0 }
}
function weapon(h: Hero, x: number, y: number, p: Pose, bright: boolean) {
  const wp = h.weapons[h.slot], s = sheet('heroes/weapons'), row = order.indexOf(wp.id), up = raised.has(wp.id)
  const pic = s ?? box(wp.id === 'greatsword' || wp.id === 'scythe' ? 34 : 24, 6, false, 180), grip = s?.grip[wp.id] ?? (s ? [12, 24] : [4, 3]), cw = pic.cell[0], ch = pic.cell[1], sx = s ? (wp.great ? 4 : wp.forge) * cw : 0, sy = s ? row * ch : 0
  const q = up ? p.ang : (Math.round((p.ang / TAU) * 40) / 40) * TAU, turned = !up && Math.cos(q) < -0.01, flip = up && Math.cos(h.attack?.aim ?? h.aim) < 0
  const hx = Math.round(x), hy = Math.round(y - p.lift)
  const go = (c: Ctx, img: HTMLCanvasElement) => { c.translate(hx, hy); c.rotate(q); c.scale(flip ? -1 : 1, turned ? -1 : 1); c.drawImage(img, sx, sy, cw, ch, -grip[0], -grip[1], cw, ch); c.setTransform(1, 0, 0, 1, 0, 0) }
  go(body, look(pic, bright ? 'white' : 'base'))
  shine.globalCompositeOperation = 'destination-out'; go(shine, look(pic, 'base')); shine.globalCompositeOperation = 'source-over'; go(shine, look(pic, bright ? 'white' : 'glow'))
}
function shield(h: Hero, x: number, y: number, flip: boolean) {
  const wp = h.weapons[h.slot], s = sheet('heroes/shields'), b = s ?? box(13, 17, false, 170), col = s ? (wp.great ? 4 : wp.forge) : 0, g = s?.grip.shield ?? [b.cell[0] >> 1, b.cell[1] >> 1]
  const early = h.guarding > 0 && h.guarding < 0.2 // still a parry: it shines
  put(b, { x: col * b.cell[0], y: 0, w: b.cell[0], h: b.cell[1], fx: g[0], fy: g[1] }, Math.round(x), Math.round(y), { flip, look: early && Math.floor(at.time * 30) % 2 ? 'white' : 'base', bright: early })
}

// ---------- the hero ----------
type Ghost = { s: Sheet; k: Cut; x: number; y: number; flip: boolean; t: number }
export const ghosts: Ghost[] = []
const mind = { x: 0, y: 0, phase: 0, moving: 0, ghost: 0, squash: 0 }
export function hero(w: World, fx: Fx, lights: Lights) {
  const h = w.hero, a = h.attack, s = sheet(`heroes/${h.cls}`) ?? box(22, 46), aim = h.roll > 0 ? h.rollAim : a?.aim ?? h.aim, ax = Math.cos(aim), ay = Math.sin(aim), side = ax < 0 ? -1 : 1
  const dx = h.x - mind.x, dy = h.y - mind.y, d = Math.hypot(dx, dy); mind.x = h.x; mind.y = h.y
  mind.moving = d > 0.15 && d < 40 ? 0.1 : mind.moving - at.dt
  const view = Math.abs(ax) > 0.55 ? 'side'
    : ay > 0 ? 'down' : 'up', run = view === 'side' ? 'run' : view
  if (d < 40) mind.phase += (d / 9) * (view === 'side' ? (dx * side < -0.1 ? -1 : 1) : dy * ay < -0.1 ? -1 : 1) // feet move as far as the body does
  let k = mind.moving > 0 || h.roll > 0 ? cut(s, run, Math.floor(mind.phase + 600)) : view === 'side' ? cut(s, 'idle', Math.floor(at.time * (s.anims.idle?.fps ?? 5))) : cut(s, view, 1) // the step with both feet nearest the ground stands
  if (h.hurtT > 0 && view === 'side') k = cut(s, 'hurt', h.hurtT > 0.1 ? 0 : 1)
  const flip = view === 'side' && side < 0, x = X(h.x) + (h.hurtT > 0 && !gentle() ? Math.round(shudder(2, 0) * (Math.floor(performance.now() / 33) % 2 ? 1 : -1)) : 0), jump = a?.move === 'leap' ? Math.sin(Math.min(1, a.t / a.dur) * Math.PI) * 26 : 0, y = Y(h.y) - Math.round(jump)
  shadow(X(h.x), Y(h.y), 11 - jump * 0.15); cast(s, k, X(h.x), Y(h.y), flip)
  const rolling = h.roll > 0, sx = rolling ? 1.18 : 1, sy = rolling ? 0.78 : 1
  if (rolling && (mind.ghost -= at.dt) <= 0 && at.dt > 0) { mind.ghost = 0.035; ghosts.push({ s, k, x: h.x, y: h.y, flip, t: 0 }) }
  const id = h.weapons[h.slot].id, p = pose(h, id, aim, side), hx = x + Math.cos(raised.has(id) || staff.has(id) && !a && !h.guarding ? (side > 0 ? 0 : Math.PI) : p.ang) * p.out * 0.4 + ax * p.out * 0.9, hy = y - 18 + ay * p.out * 0.6
  const white = h.hurtT > 0.12 && (!weight.on || fx.heroWhite()), behind = (view === 'up') || (heavy.has(id) && !a && !h.guarding), away = h.buffs.axeout > 0 && id === 'axes'
  const arms = (front: boolean) => {
    if (rolling) return
    if (front !== behind && !away) weapon(h, hx, hy, p, white)
    if (id === 'sword' && front !== (view === 'up')) {
      const g = h.guarding > 0
      if (g) shield(h, x + ax * 12, y - 18 + ay * 8, side < 0); else shield(h, x + (view === 'side' ? side * 6 : view === 'down' ? 9 : -9), y - 14, side < 0)
    }
  }
  if (at.wet) mirror(shade, s, k, x, Y(h.y), flip)
  arms(false)
  const blink = h.safe > 0.05 && h.safe < 0.95 && !rolling && h.hurtT <= 0 && Math.floor(at.time * 20) % 2 === 0
  put(s, k, x, y, { flip, sx, sy, look: white ? 'white' : 'base', bright: white, alpha: blink ? 0.65 : 1 })
  arms(true)
  const wp = h.weapons[h.slot], tip = { x: h.x + Math.cos(p.ang) * 22 + ax * 8, y: h.y + Math.sin(p.ang) * 18 }
  lights.add(h.x, h.y - 14, 104, [196, 214, 206]); lights.add(h.x, h.y - 14, 40, soul, 0.5)
  if (wp.great || wp.forge === 3) { lights.add(tip.x, tip.y - 16, 40, soul, wp.great ? 1 : 0.5); if (at.dt > 0 && fx.rnd() < (wp.great ? 0.5 : 0.15)) fx.bit(tip.x, tip.y, 18, 'teal', { vz: 14, life: 0.5 }) }
  if (at.dt > 0) {
    if (h.guarding >= 0.8 && fx.rnd() < 0.5) fx.bit(tip.x, tip.y, 18, 'teal', { vx: fx.rnd() * 60 - 30, vz: 30, life: 0.3, size: 2 })
    if (h.buffs.haste && fx.rnd() < 0.3) fx.bit(h.x, h.y, 6 + fx.rnd() * 24, 'teal', { life: 0.35 })
    if (staff.has(id) && fx.rnd() < 0.18) fx.bit(tip.x, tip.y, 24, element(id), { vz: 18, life: 0.45 })
  }
}

// ---------- monsters ----------
type Mem = { x: number; y: number; phase: number; wind: boolean; blow: number; state: string; swung: boolean; face: number; veil: number }
const mem = new Map<number, Mem>()
export const forget = () => { mem.clear(); ghosts.length = 0; seen.clear(); kinds.clear() }
const walks = /^(idle|walk|move|roam|circle|flee|chase|slink|orbit|strafe|drift|follow|wait|swim|fly|sleep)/i, thrown = /dash|dive|rush|charge|loose|gore|sweep|blow$|roll/i, rests = /pant|spent|tired|recover|rest|stagger|daze|stuck|open/i
export function foeSheet(kind: string, r = 7, boss = false): Sheet { return sheet(`foes/${kind}`) ?? box(boss ? r * 4.6 : Math.max(12, r * 3.4), boss ? r * 4.4 : Math.max(12, r * 5.4), true, boss ? 130 : 150) }
// The miller's stone and its chain, the twins' other half, and the ripples over the drowned one.
const links = (x0: number, y0: number, x1: number, y1: number, sag: number) => {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 5))
  for (let i = 0; i <= n; i++) { const k = i / n, x = Math.round(x0 + (x1 - x0) * k), y = Math.round(y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * sag); body.fillStyle = C.night; body.fillRect(x - 2, y - 2, i % 2 ? 5 : 4, i % 2 ? 4 : 5); body.fillStyle = RAMP.dust[i % 2 ? 0 : 1]; body.fillRect(x - 1, y - 1, i % 2 ? 3 : 2, i % 2 ? 2 : 3) }
}
const millstone = (turn: number) => keep(`stone${turn}`, () => paint(37, 31, (p) => {
  const k = RAMP.dust.map(hex), n = hex(C.night)
  for (let y = -15; y <= 15; y++) for (let x = -18; x <= 18; x++) {
    const top = Math.hypot(x / 17, (y + 4) / 10), side = Math.hypot(x / 17, (y - 2) / 10); if (top > 1.06 && side > 1.06 && !(Math.abs(x) < 17 && y > -4 && y < 2)) continue
    const a = Math.atan2((y + 4) * 1.7, x) + turn * 0.26, groove = Math.abs(((a / TAU) * 8 + 8) % 1 - 0.5) < 0.09
    p(x + 18, y + 15, top <= 0.95 ? (top < 0.2 ? n : groove ? k[3] : bayer(x, y) < 0.3 ? k[0] : k[1]) : top <= 1.06 ? k[0] : side > 0.96 && y > 2 ? n : k[3])
  }
}))
export function extras(f: Foe) {
  if (f.kind === 'miller' && f.data.stone) {
    const sx = X(f.data.sx), sy = Y(f.data.sy), spin = f.data.stone === 1 ? Math.floor(at.time * 24) % 3 : 0, b = millstone(spin)
    shadow(sx, sy + 4, 19); links(X(f.x) + Math.cos(f.aim) * 16, Y(f.y) - 34, sx, sy - 8, f.data.stone === 2 ? 12 : 3)
    body.drawImage(b, sx - 18, sy - 22 + (spin ? -2 : 0)); shine.globalCompositeOperation = 'destination-out'; shine.drawImage(b, sx - 18, sy - 22 + (spin ? -2 : 0)); shine.globalCompositeOperation = 'source-over'
  }
  if (f.kind === 'twins' && f.data.x2 !== undefined) links(X(f.x), Y(f.y) - 30, X(f.data.x2), Y(f.data.y2) - 30, Math.max(2, 26 - dist(f, { x: f.data.x2, y: f.data.y2 }) * 0.16))
}
// The twins are one monster to the rules; here each brother is a body with his own memory, so trading places never shows.
export function brothers(f: Foe): Foe[] {
  if (f.kind !== 'twins' || f.data.x2 === undefined) return [f]
  const who = f.data.who ?? 0, act = f.data.act ?? 2, still = (i: number) => (act === 2 || act === i ? f.state : 'walk')
  return [{ ...f, id: -f.id * 2 - who, state: still(who) }, { ...f, id: -f.id * 2 - (1 - who), x: f.data.x2, y: f.data.y2, aim: f.data.aim2 ?? 0, state: still(1 - who), data: { ...f.data, second: 1 } }]
}
function ripples(f: Foe) { for (let i = 0; i < 3; i++) { const k = (at.time * 0.8 + i / 3) % 1, r = Math.round((8 + k * 26) / 2) * 2, n = Math.round(r * 1.6); body.fillStyle = RAMP.ice[k < 0.5 ? 1 : 3]; shine.fillStyle = RAMP.ice[2]; for (let j = 0; j < n; j++) { const a = (j / n) * TAU; if (bayer(j, i) > 1 - k) continue; (j % 5 ? body : shine).fillRect(Math.round(X(f.x) + Math.cos(a) * r), Math.round(Y(f.y) + Math.sin(a) * r * 0.45), 2, 1) } } }
export function foe(w: World, f: Foe, own: Zone | undefined, fx: Fx, lights: Lights, outline = false) { // outline: only the white rim round a pile, which goes behind all of its bodies
  let m = mem.get(f.id); if (!m) mem.set(f.id, m = { x: f.x, y: f.y, phase: f.id * 0.7, wind: false, blow: 9, state: '', swung: false, face: w.hero.x < f.x ? -1 : 1, veil: 1 })
  const s = foeSheet(f.kind, f.r, f.boss), d = Math.hypot(f.x - m.x, f.y - m.y); m.x = f.x; m.y = f.y
  if (d < 30) m.phase += d / (f.boss ? 13 : 7)
  if (/wisp|moth|bloat/.test(f.kind)) m.phase += at.dt * 5
  if (Math.abs(Math.cos(f.aim)) > 0.2) m.face = Math.cos(f.aim) < 0 ? -1 : 1
  if (m.state !== f.state) { m.state = f.state; m.swung = m.blow < 0.1 }
  const wind = !!own && own.t < own.warn
  if (m.wind && !wind) { m.blow = 0; m.swung = true }
  m.wind = wind; m.blow += at.dt
  if (f.boss && f.data.hidden) { ripples(f); return }
  const sword = f.kind === 'twins' && f.id % 2 !== 0, frame = (anim: string, i: number) => cut(s, sword && s.anims[anim + '2'] ? anim + '2' : anim, i)
  let k: Cut
  if (/^(rage|roar)/.test(f.state) && s.anims.rage) k = frame(f.phase > 1 || f.state === 'rage' ? 'rage' : 'attack', f.phase > 1 || f.state === 'rage' ? Math.floor(at.time * 6) : 0)
  else if (f.hurtT > 0 && !wind && !f.boss) k = frame('hurt', 0)
  else if (wind) k = frame('attack', 0)
  else if (m.blow < 0.18 || thrown.test(f.state)) k = frame('attack', 1)
  else if (walks.test(f.state) || f.stun > 0) k = f.boss && f.phase > 1 && s.anims.rage ? frame('rage', Math.floor(m.phase * 0.6 + at.time * 2)) : frame('move', Math.floor(m.phase))
  else if (rests.test(f.state) || m.swung) k = frame('attack', 2)
  else k = frame('attack', f.t < 0.3 ? 0 : f.t < 0.5 ? 1 : 2) // a state nobody told the view about
  const flip = m.face < 0, ally = f.team === 'hero', hidden = !!f.data.hidden, drawnUp = !s.real ? 0 : f.kind === 'moth' ? 14 : 0, float = /wisp|moth/.test(f.kind) ? Math.round(Math.sin(at.time * 3 + f.id) * 2) - drawnUp : 0
  const tremble = wind && own!.t > own!.warn - 0.18 ? (Math.floor(at.time * 40) % 2 ? 1 : 0) : 0, air = (f.data.z ?? 0) || (f.state === 'pounce' && own && own.t > own.warn - 0.18 ? 12 : 0)
  const x = X(f.x) + tremble, y = Y(f.y) - float - Math.round(air), hit = f.hurtT > 0.05
  if (!hidden) { shadow(X(f.x), Y(f.y), f.boss ? f.r * 2.1 : f.r * 1.5); cast(s, k, X(f.x), Y(f.y), flip); if (at.wet) mirror(shade, s, k, X(f.x), Y(f.y), flip) }
  const covers = f.boss && w.hero.y < f.y - 8 && w.hero.y > f.y - f.r * 6 && Math.abs(w.hero.x - f.x) < f.r * 2.2 // a giant between you and the picture turns to glass
  m.veil += ((covers ? 0.68 : 1) - m.veil) * Math.min(1, at.dt * 8)
  const born = m.veil < 0.97 ? m.veil : ally && f.life < 0.5 ? 0.5 : 1
  const rock = !!f.data.stoned || !!(f.data.held && f.data.tied) // roads.ts: nothing hurts it now, so no blow turns it white
  if (weight.on) {
    const b = fx.blow(f), T = b && TIERS[b.tier], calm = gentle(); let sx = 1, sy = 1, px = 0, py = 0, white = false
    if (b && T) {
      white = b.white && b.t * 1000 < T.white - 1 && (f.boss || !fx.felling()) // beside one who dies nobody else turns white: it would cover it
      const give = T.squash * (f.boss ? 0.25 : 1) * (calm ? 0.3 : 1), q = b.u > 0 ? give * Math.cos(b.u * 24) * Math.exp(-b.u * 11) : give // flat while the world holds, then it springs past itself and back
      sx += q; sy -= q
      if (!calm) { const far = shudder(T.shudder * (f.boss ? 0.7 : 1), b.t); px = Math.round(Math.cos(b.a) * far); py = Math.round(Math.sin(b.a) * far) } // it shakes, and the map does not
    } else if (!f.boss && !calm) {
      if (wind) { const c = Math.min(1, (own!.t / own!.warn) * 1.3); sx += 0.07 * c; sy -= 0.1 * c; px = -Math.round(Math.cos(f.aim) * 2 * c) } // it gathers itself
      else if (m.blow < 0.1) { sx -= 0.06; sy += 0.08; px = Math.round(Math.cos(f.aim) * 3) } // and lets go
    }
    if (f.boss && !calm && /^(rage|roar)/.test(f.state)) px += Math.round(shudder(1, 0) * (Math.floor(at.time * 24) % 2 ? 1 : -1)) // it roars with its whole body
    if (b?.dead && s.real) {
      const d = b.dead, k = Math.min(1, b.t / 0.07), go = d.way === 'cut' ? cleave.struck : deaths.struck
      go(s, f.kind, d, w.hero.x < f.x, x + px + Math.round(d.nx * k), y + py + Math.round(d.ny * k), b.t, outline ? 'outline' : d.many ? 'among' : 'alone'); if (outline) return
    }
    else put(s, k, x + px, y + py, { flip, look: white && !f.boss && !rock ? 'white' : ally ? (f.kind === 'thrall' && s.real ? 'base' : 'teal') : rock ? 'stone' : 'base', bright: white && !f.boss && !rock, alpha: hidden ? 0.1 + 0.06 * Math.sin(at.time * 5 + f.id) : born, outline: (f.elite || b?.tier === 'kill') && !f.boss && !hidden, sx, sy })
    const faint = b && T && !hidden && (f.boss ? (white ? (b.tier === 'light' ? 0.3 : 0.5) : 0) : !b.white && b.tier !== 'kill' && b.t * 1000 < T.white - 1 ? 0.3 : 0) // giants never go all white; nor does anybody past three flashes a second or with less motion
    if (faint) { shine.globalAlpha = faint; blit(shine, look(s, 'white'), k, x + px, y + py, flip, sx, sy); shine.globalAlpha = 1 }
    const lit = wind && !f.boss ? own!.warn - own!.t : 9
    if (lit < 0.2 && lit > 0.08) { const ex = x + (flip ? -5 : 5), ey = y - Math.round(Math.min(44, f.r * 5.6) * 0.8); shine.fillStyle = RAMP.ember[0]; shine.fillRect(ex - 3, ey, 7, 1); shine.fillRect(ex, ey - 3, 1, 7) } // the glint that says now
  } else put(s, k, x, y, { flip, look: hit && !f.boss ? 'white' : ally ? (f.kind === 'thrall' && s.real ? 'base' : 'teal') : rock ? 'stone' : 'base', bright: hit && !f.boss, alpha: hidden ? 0.1 + 0.06 * Math.sin(at.time * 5 + f.id) : born, outline: f.elite && !hidden, sx: hit && !f.boss ? 1.08 : 1, sy: hit && !f.boss ? 0.94 : 1 })
  if (hidden) { if (at.dt > 0 && fx.rnd() < 0.06) fx.bit(f.x, f.y, 1, 'dust', { lit: false, life: 0.4, size: 2 }); return }
  if (f.chill > 0) { body.globalAlpha = 0.5; const ice = look(s, 'ice'); body.setTransform(flip ? -1 : 1, 0, 0, 1, x, y); body.drawImage(ice, k.x, k.y, k.w, k.h, -k.fx, -k.fy, k.w, k.h); body.setTransform(1, 0, 0, 1, 0, 0); body.globalAlpha = 1 }
  if (f.hurtT > 0.09 && f.boss && !weight.on) { shine.globalAlpha = 0.3; blit(shine, look(s, 'white'), k, x, y, flip); shine.globalAlpha = 1 } // a whole white giant at every arrow would blind
  const tall = f.boss ? f.r * 4.5 : Math.min(44, f.r * 5.6)
  if (ally) lights.add(f.x, f.y - 12, 48, soul, 0.7)
  if (f.boss) lights.add(f.x, f.y - 40, 128, f.phase > 1 ? [220, 130, 100] : [150, 130, 160], 0.7)
  if (f.elite) lights.add(f.x, f.y - 12, 48, [190, 170, 140], 0.6)
  if (f.burn > 0) { lights.add(f.x, f.y - 14, 56, fire); if (at.dt > 0 && fx.rnd() < 0.45) fx.bit(f.x + (fx.rnd() - 0.5) * f.r * 2, f.y + 1, fx.rnd() * tall * 0.6, 'gold', { vz: 34, life: 0.4, size: 2 }) }
  if (f.chill > 0 && at.dt > 0 && fx.rnd() < 0.1) fx.bit(f.x + (fx.rnd() - 0.5) * f.r * 2, f.y, fx.rnd() * tall, 'ice', { vz: -8, life: 0.6 })
  if (f.curse > 0) for (let i = 0; i < 3; i++) { const q = at.time * 2.4 + (i * TAU) / 3; shine.fillStyle = RAMP.shadow[i === 0 ? 0 : 1]; shine.fillRect(Math.round(x + Math.cos(q) * (f.r + 5)), Math.round(y - tall * 0.55 + Math.sin(q) * 4), 2, 2) }
  if (f.stun > 0) for (let i = 0; i < 3; i++) { const q = at.time * 7 + (i * TAU) / 3, sx = Math.round(x + Math.cos(q) * 9), sy = Math.round(y - tall - 3 + Math.sin(q) * 3); shine.fillStyle = RAMP.gold[1]; shine.fillRect(sx - 1, sy, 3, 1); shine.fillRect(sx, sy - 1, 1, 3) }
  if (f.root > 0) { shine.fillStyle = RAMP.bone[2]; for (let i = -2; i <= 2; i++) { shine.fillRect(x + i * 4, y - 4 + Math.abs(i), 1, 5 - Math.abs(i)) } }
  if ((f.data.ward ?? 0) > 0 || (f.data.shell ?? 0) > 0) { shine.fillStyle = RAMP.shadow[1]; for (let i = 0; i < 12; i++) { const q = (i * TAU) / 12 + at.time; shine.fillRect(Math.round(x + Math.cos(q) * (f.r + 9)), Math.round(y - tall * 0.45 + Math.sin(q) * tall * 0.55), 1, 1) } }
  if (!f.boss && !ally && f.hp > 0 && f.hp < f.maxHp) { const n = Math.max(12, Math.round(f.r * 2.4)), v = Math.ceil((f.hp / f.maxHp) * n), bx = x - (n >> 1), by = y - Math.round(tall) - 6; shine.fillStyle = C.night; shine.fillRect(bx - 1, by - 1, n + 2, 4); shine.fillStyle = RAMP.blood[3]; shine.fillRect(bx, by, n, 2); shine.fillStyle = RAMP.bone[1]; shine.fillRect(bx, by, v, 2) }
}
const NEXT = 0.05 // fixed: seconds between two that fall of one blow, so the eye can count them
export function corpse(c: Corpse, fx: Fx) {
  const d = fx.dead(c), pic = foeSheet(c.kind)
  if (d && pic.real) {
    const flip = !!fx.facing.get(`${c.x},${c.y}`), x = X(c.x + d.nx), y = Y(c.y + d.ny), t = Math.max(0, c.t - Math.min(4, d.rank) * NEXT)
    return d.way === 'cut' ? cleave.fallen(pic, { ...c, t }, d, flip, x, y, d.many) : deaths.fallen(pic, c, d, flip, x, y, t, d.many)
  }
  const s = foeSheet(c.kind), k = cut(s, 'die', Math.min(2, Math.floor(c.t * 7))), hop = weight.on && c.t < 0.24 ? Math.round(Math.sin((c.t / 0.24) * Math.PI) * 6) : 0; put(s, k, X(c.x), Y(c.y) - hop, { flip: fx.facing.get(`${c.x},${c.y}`), sy: s.real ? 1 : 0.35, alpha: c.t < 0.3 ? 1 : 0.7, look: c.t < 0.06 && !weight.on ? 'white' : 'base' })
}
export function fall(f: Fx['falls'][number], r: number) { const s = foeSheet(f.kind, r, !f.ally), k = f.t / f.dur; if (k > 0.75 && Math.floor(f.t * 24) % 2) return; put(s, cut(s, 'die', Math.min(2, Math.floor(k * 3.6))), X(f.x) + (k < 0.5 && !f.ally ? Math.floor(f.t * 30) % 2 : 0), Y(f.y), { look: f.t < 0.12 && !weight.on ? 'white' : f.ally ? 'teal' : 'base', bright: f.t < 0.12 && !weight.on, sy: s.real ? 1 : 1 - k * 0.6 }) }

// ---------- what stands in the level ----------
const seen = new Map<Prop, number>()
const cool = /mush|soul|wisp|crystal|shrine|fung|ghost|glow/i
const kinds = new Map<Prop, string>()
function variant(s: Sheet, p: Prop) { // the level says tree; which tree follows from where it stands
  let v = kinds.get(p); if (v) return v
  const all = [p.kind, p.kind + '2', p.kind + '3'].filter((n) => s.index[n] && !/^(ruin|fence)/.test(n)); v = all.length && !/\d$/.test(p.kind) ? all[Math.floor(hash(Math.round(p.x), Math.round(p.y)) * all.length)] : p.kind
  kinds.set(p, v); return v
}
export function propCut(p: Prop): [Sheet, Cut] { const s = sheet('world/props'), k = s ? named(s, variant(s, p), p.kind) : null; if (s && k) return [s, k]; const b = box(Math.max(14, p.solid * 2.6), Math.max(16, p.solid * 4), false, 96); return [b, cut(b, '', 0)] }
export function prop(w: World, p: Prop, fx: Fx, lights: Lights) {
  const [s, k] = propCut(p), x = X(p.x), y = Y(p.y), h = w.hero, top = p.y - k.fy, left = p.x - k.fx
  const hides = (o: { x: number; y: number }) => p.y > o.y && o.y - 8 > top && o.x > left + 4 && o.x < left + k.w - 4 && k.h > 28
  const to = hides(h) ? 0.4 : 1, a = seen.get(p) ?? 1, alpha = Math.abs(to - a) < 0.05 ? to : a + (to - a) * Math.min(1, at.dt * 9)
  seen.set(p, alpha); if (p.solid) shadow(x, y, p.solid * 1.35); if (k.h > 14) cast(s, k, x, y)
  put(s, k, x, y, { alpha })
  const power = p.light ?? (s.real ? s.index[p.kind]?.light ?? 0 : 0); if (!power) return
  const teal = cool.test(p.kind), r = power > 8 ? power : teal ? 56 : 104
  lights.add(p.x, p.y - k.fy * (teal ? 0.4 : 0.6), r + Math.round(Math.sin(at.time * 11 + p.x) + Math.sin(at.time * 17 + p.y)) * (teal ? 0 : 4), teal ? soul : fire)
  if (at.dt > 0 && fx.rnd() < (teal ? 0.03 : /brazier|fire|torch|pyre/.test(p.kind) ? 0.22 : 0)) fx.bit(p.x + (fx.rnd() - 0.5) * 8, p.y + 1, k.fy * 0.72, teal ? 'teal' : 'ember', { vz: teal ? 9 : 34, vx: fx.rnd() * 10 - 5, life: teal ? 1.4 : 0.8, size: teal || fx.rnd() < 0.6 ? 1 : 2 })
}
const thingSize = { chest: [22, 18], exit: [44, 50], smith: [46, 40], captive: [20, 40], shrine: [26, 42] } as const
export function thing(w: World, t: Thing, lights: Lights) {
  const s = sheet('world/things'), on = t.kind === 'chest' || t.kind === 'captive' ? t.used : t.open
  const k = named(s, ...(on ? [`${t.kind}.open`, `${t.kind}.free`, `${t.kind}-open`, `${t.kind}_open`, `${t.kind}Open`, `${t.kind}1`] : [`${t.kind}-shut`, `${t.kind}_shut`, `${t.kind}Shut`, `${t.kind}-closed`, `${t.kind}_closed`, `${t.kind}Closed`, `${t.kind}0`]), t.kind, ...(t.kind === 'exit' ? [on ? 'gate-open' : 'gate-shut', on ? 'gate_open' : 'gate_shut', 'gate'] : t.kind === 'smith' ? ['forge'] : []))
  const b = box(thingSize[t.kind][0], thingSize[t.kind][1], false, on ? 170 : 110), x = X(t.x), y = Y(t.y)
  shadow(x, y, (k?.w ?? b.cell[0]) * 0.42); if (s && k) cast(s, k, x, y)
  if (s && k) put(s, k, x, y); else put(b, cut(b, '', 0), x, y)
  if (t.kind === 'smith') lights.add(t.x, t.y - 16, 104, fire)
  if (!t.open || t.used) return
  lights.add(t.x, t.y - 14, t.kind === 'exit' ? 96 : 64, soul)
  const by = y - (k ? k.fy : b.foot[1]) - 9 + Math.round(Math.sin(at.time * 5) * 2) // something to do here
  for (let i = 0; i < 4; i++) { shine.fillStyle = C.night; shine.fillRect(x - 5 + i, by + i - 1, 10 - i * 2 + 1, 3) } for (let i = 0; i < 4; i++) { shine.fillStyle = RAMP.teal[i < 2 ? 1 : 2]; shine.fillRect(x - 3 + i, by + i, 7 - i * 2, 1) }
}
export function pickup(p: Pickup, lights: Lights) {
  const x = X(p.x), hop = p.t < 0.4 ? Math.sin((p.t / 0.4) * Math.PI) * 12 : 2 + Math.sin(at.time * 4 + p.id) * 1.5, y = Y(p.y) - Math.round(hop); shadow(x, Y(p.y), 4)
  if (p.kind === 'weapon' && p.weapon) {
    const s = sheet('heroes/weapons'); if (s) put(s, { x: (p.weapon.great ? 4 : p.weapon.forge) * s.cell[0], y: order.indexOf(p.weapon.id) * s.cell[1], w: s.cell[0], h: s.cell[1], fx: s.cell[0] >> 1, fy: s.cell[1] >> 1 }, x, y - 8); else { const b = box(24, 6, false, 190); put(b, cut(b, '', 0), x, y - 6) }
    shine.fillStyle = RAMP.teal[2]; for (let i = 0; i < 34; i++) if ((i + Math.floor(at.time * 14)) % 3) shine.fillRect(x + (i % 2), y - 20 - i, 1, 1)
    lights.add(p.x, p.y - 8, 56, soul); return
  }
  const s = sheet('world/pickups'), k = s?.anims[p.kind] ? cut(s, p.kind, Math.floor(at.time * s.anims[p.kind].fps)) : named(s, p.kind)
  if (s && k) put(s, k, x, y); else { const b = ball(p.kind === 'gold' ? 'gold' : p.kind === 'ore' ? 'ice' : p.kind === 'heart' ? 'blood' : 'teal', p.kind === 'relic' ? 6 : 3); body.drawImage(b, x - (b.width >> 1), y - b.height); shine.drawImage(b, x - (b.width >> 1), y - b.height) }
  lights.add(p.x, p.y - 4, p.kind === 'relic' ? 80 : 24, p.kind === 'relic' ? soul : [190, 170, 130], p.kind === 'relic' ? 1 : 0.6)
}

// ---------- shots: always over the dark ----------
const long: Record<string, number> = { arrow: 13, longarrow: 20, bolt: 9, knife: 8, piercer: 26, icespike: 15, splinter: 6, shard: 8, bone: 12 }
const bubble = (r: number, f: number, el: 'teal' | 'bone') => keep(`bub${r}|${f}|${el}`, () => paint(r * 2 + 3, r * 2 + 3, (p) => {
  const k = RAMP[el].map(hex)
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y); if (d > r) continue; const e = r - d, a = Math.atan2(y, x); if (e < 1.2) p(x + r, y + r, k[Math.sin(a * 3 + f * 1.57) > 0.4 ? 0 : 1]); else if (e < 6 && (x * 3 + y * 5 + f) % 4 === 0) p(x + r, y + r, k[2], 200); else if (x < 0 && y < 0 && Math.abs(d - r * 0.72) < 0.8 && a < -1.9 && a > -2.7) p(x + r, y + r, k[0]) }
}))
export function shot(c: Ctx, s: Shot, w: World, fx: Fx) {
  const foe = s.team === 'foe', el = foe ? 'ember' : element(s.kind), q = RAMP[el], x = X(s.x), y = Y(s.y) - 12, a = Math.atan2(s.vy, s.vx), ca = Math.cos(a), sa = Math.sin(a), v = Math.hypot(s.vx, s.vy)
  if (s.kind === 'ward' || s.kind === 'bulwark') { const b = bubble(Math.round(s.r), Math.floor(at.time * 6) % 4, s.kind === 'ward' ? 'teal' : 'bone'); c.drawImage(b, X(w.hero.x) - Math.round(s.r), Y(w.hero.y) - 18 - Math.round(s.r)); return }
  if (s.kind === 'trap' || s.kind === 'smalltrap') {
    const r = s.kind === 'trap' ? 7 : 5, gy = y + 12; c.fillStyle = C.night; c.fillRect(x - r - 1, gy - 3, r * 2 + 3, 6); c.fillStyle = q[3]; c.fillRect(x - r, gy - 2, r * 2 + 1, 4); c.fillStyle = q[1]
    for (let i = -r; i <= r; i += 2) { c.fillRect(x + i, gy - 3 - (Math.abs(i) < r - 1 ? 1 : 0), 1, 2); c.fillRect(x + i, gy + 1, 1, 2) }
    c.fillStyle = RAMP.teal[Math.floor(at.time * 3 + s.id) % 3 ? 2 : 0]; c.fillRect(x - 1, gy - 1, 3, 2); return
  }
  if (at.dt > 0 && v > 20 && fx.rnd() < 0.6) fx.bit(s.x - ca * 4, s.y - sa * 4, 12, el, { vx: fx.rnd() * 16 - 8, vy: fx.rnd() * 16 - 8, vz: 4, life: 0.3, size: s.r > 5 ? 2 : 1 })
  if (s.kind === 'crescent' || s.kind === 'swordwave') { drawSmear(c, { z: { ...s, kind: s.kind, team: 'hero', shape: 'cone', r: 22, aim: a, arc: 2.6, width: 0, x: s.x - ca * 12, y: s.y - sa * 12 } as unknown as Zone, t: 0.22 + (Math.floor(at.time * 14) % 2) * 0.2, dur: 1, dir: 1, ramp: 'teal' }, at.x, at.y); return }
  if (s.kind === 'lobtrap') { const z = Math.round(Math.sin((s.t / (s.t + s.life)) * Math.PI) * 26), t = at.time * 14; shadow(x, y + 12, 5); c.fillStyle = C.night; line(c, x - Math.cos(t) * 5 - 1, y + 9 - z - Math.sin(t) * 5, x + Math.cos(t) * 5 - 1, y + 9 - z + Math.sin(t) * 5, 4); c.fillStyle = q[1]; line(c, x - Math.cos(t) * 5, y + 10 - z - Math.sin(t) * 5, x + Math.cos(t) * 5, y + 10 - z + Math.sin(t) * 5, 2); return }
  if (s.kind === 'hawk') { const f = Math.floor(at.time * 12) % 2 ? -4 : 3; for (const [o, col] of [[1, C.night], [0, q[1]]] as const) { c.fillStyle = col; line(c, x - sa * 9, y - 8 + ca * 9 * 0.6 + f + o, x, y - 8 + o, 2); line(c, x + sa * 9, y - 8 - ca * 9 * 0.6 + f + o, x, y - 8 + o, 2); line(c, x - ca * 5, y - 8 - sa * 4 + o, x + ca * 6, y - 8 + sa * 5 + o, 2) } return }
  if (s.kind === 'axe' || s.kind === 'axeback') { const t = at.time * 26; for (const [o, col] of [[2, C.night], [0, q[3]]] as const) { c.fillStyle = col; line(c, x - Math.cos(t) * 8 - o / 2, y - Math.sin(t) * 8 - o / 2, x + Math.cos(t) * 8 - o / 2, y + Math.sin(t) * 8 - o / 2, 2 + o) } c.fillStyle = q[0]; line(c, x + Math.cos(t) * 8 - Math.sin(t) * 4, y + Math.sin(t) * 8 + Math.cos(t) * 4, x + Math.cos(t) * 8 + Math.sin(t) * 5, y + Math.sin(t) * 8 - Math.cos(t) * 5, 3); return }
  const n = long[s.kind] ?? (/arrow|bolt|spear|spike|feather|needle|thorn|antler|dart/i.test(s.kind) && !/fire|storm/.test(s.kind) ? 12 : 0)
  if (n) { // something thin that points where it flies
    c.fillStyle = C.night; line(c, x - ca * n - 1, y - sa * n - 1, x + ca * 3 - 1, y + sa * 3 - 1, 3)
    c.fillStyle = q[foe ? 2 : 3]; line(c, x - ca * n, y - sa * n, x, y, s.r > 5 ? 2 : 1); c.fillStyle = q[foe ? 1 : 1]; line(c, x - ca * n * 0.45, y - sa * n * 0.45, x + ca * 2, y + sa * 2, s.kind === 'piercer' || s.r > 5 ? 2 : 1); c.fillStyle = q[0]; c.fillRect(x + Math.round(ca * 3) - 1, y + Math.round(sa * 3) - 1, 2, 2); return
  }
  const r = Math.max(2, Math.min(24, Math.round(s.r * (s.kind === 'stormorb' ? 1.1 : 0.9))))
  for (let i = 4; i > 0; i--) { const e = Math.max(1, Math.round((r * 2 * (5 - i)) / 6)), t = i * Math.min(5, v * 0.018); c.fillStyle = q[Math.min(4, 1 + i)]; c.fillRect(Math.round(x - ca * t * 1.4 - e / 2 + Math.sin(at.time * 30 + i * 2)), Math.round(y - sa * t * 1.4 - e / 2), e, e) }
  const b = ball(el, r + (Math.floor(at.time * 12 + s.id) % 3 === 0 ? 1 : 0)); c.drawImage(b, x - (b.width >> 1), y - (b.height >> 1))
  if (s.kind === 'skull') { c.fillStyle = C.night; c.fillRect(x + (ca > 0 ? 0 : -4), y - 2, 2, 3); c.fillRect(x + (ca > 0 ? 3 : -1), y - 2, 2, 3); c.fillRect(x - 2, y + 4, 5, 1) }
  if (s.kind === 'stormorb') { c.fillStyle = RAMP.storm[0]; for (let i = 0; i < 2; i++) { const t = fx.rnd() * TAU; line(c, x + Math.cos(t) * r, y + Math.sin(t) * r, x + Math.cos(t + 0.5) * (r + 7), y + Math.sin(t + 0.5) * (r + 7)) } }
}
export const shotLight = (s: Shot, lights: Lights) => lights.add(s.x, s.y - 10, /trap$/.test(s.kind) ? 24 : Math.min(120, 28 + s.r * 5), s.team === 'foe' ? fire : hex(RAMP[element(s.kind)][1]), 0.9)
// Whose blow is coming: the zone each monster is winding up.
export function owners(w: World) { const m = new Map<number, Zone>(); for (const z of w.zones) { const id = z.by || z.follow; if (id && (!m.has(id) || z.t < z.warn)) m.set(id, z) } return m }
export const closest = (w: World) => { let b: Foe | null = null, d = 1e9; for (const f of w.foes) if (f.team === 'foe' && f.hp > 0 && !f.data.hidden) { const n = dist(f, w.hero); if (n < d) { d = n; b = f } } return b }
