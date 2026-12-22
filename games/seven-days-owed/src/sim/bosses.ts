// The seven great monsters. A move is a pose (f.state) and an ember shape; the brain picks two small ones, then a big one
// that leaves a window to hit back, always among those that fit the distance.
import { TAU, TILE, addShot, angle, clamp, dist, emit, turn, walk, type Foe, type Vec, type World, type Zone } from './core.ts'
import { defFoe, type FoeDef } from './content.ts'
import { at, forget, go, head, orbit, plant, put, reach, remember, rush, soak, spot, touch, type Body } from './foes.ts'
import { spawn, steer } from './sim.ts'
import { tune } from '../tuning.ts'

type Move = {
  id: string; big?: boolean; phase2?: boolean; near?: number; far?: number // near, far: the distances it is meant for
  time: (w: World) => number; rest: number // rest: seconds of 'tired' afterwards, the window to hit back
  begin: (w: World, f: Foe, t: Body) => void; tick?: (w: World, f: Foe, t: Body, dt: number) => void
}
type Great = {
  moves: Move[]; stroll: (w: World, f: Foe, t: Body, dt: number) => void
  shed: string[]; cap: number; always?: (w: World, f: Foe, dt: number) => void
}
// Seconds of warning: 0.9 on day one down to 0.5 on day seven. k makes one blow a little slower or faster than the rest.
const W = (w: World, k = 1) => Math.max(0.42, (0.9 - (0.4 * (w.day - 1)) / 6) * k) * tune.warnTime
const on = (p: Vec, aim: number, d: number): Vec => ({ x: p.x + Math.cos(aim) * d, y: p.y + Math.sin(aim) * d })
const tired = (f: Foe, s: number) => { f.data.rest = s; go(f, 'tired') }
const summons = (w: World) => w.foes.filter((o) => o.summoned && o.team === 'foe' && o.hp > 0).length
const shed = (w: World, f: Foe, kind: string, hp?: number) => { const p = spot(w, f, f.r + 34, 12, f); spawn(w, kind, p, { awake: true, summoned: true, hp }); emit(w, 'raise', p, { kind: f.kind }) }
const home = (f: Foe): Vec => ({ x: f.data.hx, y: f.data.hy })

function great(d: Omit<FoeDef, 'boss' | 'think'>, g: Great) {
  defFoe({
    ...d, boss: true,
    think(w, f, t, dt) {
      if (f.data.hx === undefined) { f.data.hx = f.x; f.data.hy = f.y; f.data.shed = 3; f.data.rest = 0; f.aim = angle(f, t); go(f, 'roar'); emit(w, 'bossroar', f, { kind: f.kind }) }
      f.data.lost = soak(w, f, f.data.hidden ? 1 : f.data.shell ?? 0)
      g.always?.(w, f, dt)
      const move = g.moves.find((m) => m.id === f.state)
      if (move) {
        move.tick?.(w, f, t, dt)
        if (f.state === move.id && f.t >= move.time(w)) tired(f, move.rest)
      } else if (f.state === 'roar' || f.state === 'rage') { if (f.t > 1.2) go(f, 'walk') }
      else if (f.phase === 1 && f.hp < f.maxHp / 2) { f.phase = 2; f.data.force = 1; forget(w, f); go(f, 'rage'); emit(w, 'bossphase', f, { kind: f.kind }) }
      else if (f.state === 'tired') { if (f.t > f.data.rest) go(f, 'walk') }
      else {
        f.state = 'walk'; g.stroll(w, f, t, dt)
        if ((f.data.shed -= dt) <= 0) { f.data.shed = 6; for (const kind of g.shed) if (summons(w) < g.cap) shed(w, f, kind) }
        if (f.t > (f.phase === 1 ? 0.8 : 0.5)) begin(w, f, t, g.moves)
      }
      remember(w, f)
    },
  })
}
function begin(w: World, f: Foe, t: Body, moves: Move[]) {
  const d = dist(f, t), big = f.n % (f.phase === 1 ? 3 : 2) === (f.phase === 1 ? 2 : 1)
  const known = moves.filter((m) => !m.phase2 || f.phase === 2), fits = known.filter((m) => d >= (m.near ?? 0) && d <= (m.far ?? Infinity))
  const rhythm = fits.filter((m) => !!m.big === big), list = rhythm.length ? rhythm : fits.length ? fits : known
  const score = (m: Move) => Math.min(3, f.n - (f.data['last_' + m.id] ?? -3)) + w.rnd() * 1.2 // the one not seen for longest, with a little doubt
  let m = list.map((o) => ({ o, s: score(o) })).sort((a, b) => b.s - a.s)[0].o
  if (f.data.force) { f.data.force = 0; m = moves.find((o) => o.phase2) ?? m } // the second half opens with what is new
  f.data['last_' + m.id] = f.n++; f.aim = angle(f, t); f.data.touched = 0
  go(f, m.id); plant(f); m.begin(w, f, t)
}

// ---------- day 1: a giant and his millstone ----------
// data.stone: 0 in his hands, 1 flying, 2 lying; data.sx, sy: where it is.
great({ id: 'miller', hp: 6200, dmg: 17, speed: 38, r: 22, xp: 40, gold: 40 }, {
  shed: ['crawler', 'crawler', 'crawler'], cap: 3,
  stroll: (w, f, t) => head(w, f, angle(f, t)),
  moves: [
    { id: 'slam', far: 85, time: (w) => W(w) + 0.35, rest: 0.8, begin: (w, f) => put(w, f, { kind: 'slam', ...on(f, f.aim, 30), r: 54, warn: W(w), knock: 160 }) },
    { id: 'sweep', far: 95, time: (w) => W(w) + 0.35, rest: 0.7, begin: (w, f) => put(w, f, { kind: 'sweep', shape: 'cone', r: 84, aim: f.aim, arc: 2.3, warn: W(w), dmg: f.dmg * 0.9 }) },
    { id: 'stomp', near: 85, time: (w) => W(w) + 0.9, rest: 0.6, // walks the blow to you: three cracks in a row
      begin: () => {}, tick: (w, f, _t, dt) => { for (let i = 0; i < 3; i++) if (at(f, 0.02 + i * 0.28, dt)) put(w, f, { kind: 'crack', ...on(f, f.aim, 50 + i * 48), r: 27, warn: W(w), dmg: f.dmg * 0.9 }) } },
    { id: 'throw', big: true, near: 40, time: (w) => W(w) * 2 + 1.6, rest: 1.6,
      begin: (w, f) => { f.data.far = reach(w, f, f.aim, 240); put(w, f, { kind: 'millstone', shape: 'line', r: f.data.far, aim: f.aim, width: 32, warn: W(w), live: 0.05, dmg: 0 }) },
      tick: (w, f, _t, dt) => {
        const out = W(w), back = out + 1.05 + W(w), fly = 0.5
        if (at(f, out + 0.55, dt)) { f.data.touched = 0; put(w, f, { kind: 'drag', shape: 'line', r: f.data.far, aim: f.aim, width: 32, warn: W(w) + 0.5, live: 0.05, dmg: 0 }) }
        const k = f.t < out ? 0 : f.t < back ? Math.min(1, (f.t - out) / fly) : Math.max(0, 1 - (f.t - back) / fly), moving = (f.t > out && f.t < out + fly) || f.t > back
        f.data.stone = f.t < out || k === 0 ? 0 : moving ? 1 : 2
        const p = on(f, f.aim, f.data.far * k); f.data.sx = p.x; f.data.sy = p.y
        if (moving && k > 0) touch(w, f, p, 16)
      } },
    { id: 'grind', big: true, phase2: true, time: (w) => W(w, 1.1) + 2.7, rest: 1.8, // the stone on its chain, round and round: get inside or stay out
      begin: (w, f) => put(w, f, { kind: 'grind', shape: 'ring', r: 98, width: 30, warn: W(w, 1.1), live: 2.6, every: 0.6, dmg: f.dmg * 0.9, follow: f.id }),
      tick: (w, f, t) => {
        const a = f.t * (TAU / 0.6), p = on(f, a, 83), spin = f.t < W(w, 1.1) + 2.6
        f.data.stone = spin ? 1 : 0; f.data.sx = p.x; f.data.sy = p.y
        if (f.t > W(w, 1.1)) steer(f, angle(f, t), 34)
      } },
  ],
})

// ---------- day 2: the bride in the marsh ----------
// data.hidden = 1 while she is under the water: nothing hurts her, and the view draws only ripples.
const pull = (w: World, f: Foe, force: number, dt: number) => { const h = w.hero, a = angle(h, f); if (h.roll <= 0 && dist(h, f) > f.r + 10) { h.vx += Math.cos(a) * force * dt; h.vy += Math.sin(a) * force * dt } }
great({ id: 'drowned', hp: 5700, dmg: 16, speed: 46, r: 16, xp: 45, gold: 50 }, {
  shed: ['ghoul', 'ghoul'], cap: 2,
  stroll: (w, f, t) => orbit(w, f, t, 52),
  moves: [
    { id: 'lash', far: 90, time: (w) => W(w) + 0.3, rest: 0.7, begin: (w, f) => put(w, f, { kind: 'lash', shape: 'cone', r: 82, aim: f.aim, arc: 1.3, warn: W(w) }) },
    { id: 'spout', time: (w) => W(w) + 1.1, rest: 0.6, begin: () => {}, // where you stand, three times
      tick: (w, f, t, dt) => { for (let i = 0; i < 3; i++) if (at(f, 0.02 + i * 0.5, dt)) { f.aim = angle(f, t); put(w, f, { kind: 'geyser', x: t.x, y: t.y, r: 28, warn: W(w), dmg: f.dmg * 0.75 }) } } },
    { id: 'rings', big: true, time: (w) => W(w) + 1.2, rest: 1.5, begin: () => {}, // three rings with dry ground between them
      tick: (w, f, _t, dt) => { for (let i = 0; i < 3; i++) if (at(f, 0.02 + i * 0.45, dt)) put(w, f, { kind: 'waterring', shape: 'ring', r: 54 + i * 50, width: 26, warn: W(w) }) } },
    { id: 'undertow', big: true, near: 30, far: 190, time: (w) => W(w) + 1.6, rest: 1.5,
      begin: (w, f) => put(w, f, { kind: 'undertow', r: 66, warn: W(w) + 1.3, dmg: f.dmg * 1.15, knock: 200 }), tick: (w, f, _t, dt) => { if (f.t < W(w) + 1.2) pull(w, f, 470, dt) } },
    { id: 'dive', near: 90, time: (w) => W(w) + 2, rest: 1.3, begin: () => {},
      tick: (w, f, t, dt) => {
        const up = 1.7 + W(w)
        f.data.hidden = f.t > 0.4 && f.t < up ? 1 : 0
        if (f.t > 0.4 && f.t < 1.7 && dist(f, t) > 6) head(w, f, angle(f, t), 135)
        if (at(f, 1.7, dt)) { f.vx = f.vy = 0; put(w, f, { kind: 'geyser', r: 46, warn: W(w), knock: 170 }) }
      } },
    { id: 'flood', big: true, phase2: true, time: (w) => W(w) + 1.6, rest: 1.7, begin: () => {},
      tick: (w, f, t, dt) => { for (let v = 0; v < 3; v++) if (at(f, 0.02 + v * 0.6, dt)) for (let i = 0; i < 6; i++) put(w, f, { kind: 'pool', ...(i ? spot(w, t, 130, 6, t) : { x: t.x, y: t.y }), r: 27, warn: W(w), live: 0.5, dmg: f.dmg * 0.75 }) } },
  ],
})

// ---------- day 3: a wall of bones ----------
// data.shell: how much of each blow the heap turns while it rebuilds itself. Hit it hard enough and it falls open.
great({ id: 'ossuary', hp: 6700, dmg: 26, speed: 15, r: 28, xp: 50, gold: 60 }, {
  shed: ['crawler', 'crawler', 'bowbones'], cap: 4,
  stroll: (w, f, t) => head(w, f, angle(f, t)),
  moves: [
    { id: 'crush', far: 125, time: (w) => W(w) + 0.35, rest: 0.8, begin: (w, f) => put(w, f, { kind: 'crush', shape: 'line', r: 122, aim: f.aim, width: 40, warn: W(w), knock: 150 }) },
    { id: 'heave', far: 80, time: (w) => W(w, 1.2) + 0.35, rest: 0.8, begin: (w, f) => put(w, f, { kind: 'heave', r: 66, warn: W(w, 1.2), dmg: f.dmg * 0.9, knock: 190 }) },
    { id: 'spikes', near: 60, time: (w) => W(w) + 1, rest: 0.7, begin: () => {},
      tick: (w, f, _t, dt) => { for (let i = 0; i < 7; i++) if (at(f, 0.02 + i * 0.12, dt)) put(w, f, { kind: 'spike', ...on(f, f.aim, 46 + i * 32), r: 19, warn: W(w) }) } },
    { id: 'spray', near: 70, time: (w) => W(w) + 1, rest: 0.8, begin: (w, f) => put(w, f, { kind: 'spray', shape: 'cone', r: 150, aim: f.aim, arc: 1.3, warn: W(w), live: 0.05, dmg: 0 }),
      tick: (w, f, _t, dt) => {
        for (let v = 0; v < 2; v++) if (at(f, W(w) + v * 0.45, dt)) {
          emit(w, 'shoot', f, { kind: 'bone' }) // the second volley fills the gaps of the first
          for (let i = 0; i < 7 - v; i++) addShot(w, { kind: 'bone', team: f.team, ...on(f, f.aim, 20), aim: f.aim + (i - 3 + v * 0.5) * 0.2, speed: 165, r: 4, dmg: f.dmg * 0.85, life: 1.8 })
        }
      } },
    { id: 'rebuild', big: true, time: (w) => W(w) + 2.7, rest: 1,
      begin: (w, f) => { f.data.shell = 0.3; f.data.taken = 0; put(w, f, { kind: 'shatter', r: 92, warn: W(w) + 2.4, dmg: f.dmg * 1.2, knock: 220 }) },
      tick: (w, f, _t, dt) => {
        f.data.taken += Math.max(0, f.data.lost)
        if (f.data.taken > f.maxHp * 0.02) { f.data.shell = 0; forget(w, f); emit(w, 'heavy', f, { kind: f.kind }); tired(f, 2) }
        else if (at(f, W(w) + 2.4, dt)) { f.data.shell = 0; f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.03); if (summons(w) < 4) shed(w, f, 'crawler') }
      } },
    { id: 'wall', big: true, phase2: true, time: (w) => W(w) * 2 + 0.7, rest: 1.7, begin: (w, f, t) => { f.data.wy = t.y }, // rows of ribs, then the rows between
      tick: (w, f, _t, dt) => { for (let v = 0; v < 2; v++) if (at(f, 0.02 + v * (W(w) + 0.3), dt)) for (let i = -3; i <= 3; i++) {
        const y = f.data.wy + i * 62 + v * 31; if (y > TILE && y < (w.level.h - 1) * TILE) put(w, f, { kind: 'ribs', shape: 'line', x: TILE, y, r: (w.level.w - 2) * TILE, aim: 0, width: 26, warn: W(w) })
      } } },
  ],
})

// ---------- day 4: the pale moth ----------
// data.z: how high she flies. A lamp or a fire in the lair (a prop with light) calls her away from you.
const lamp = (w: World, f: Foe): Vec => w.level.props.filter((p) => p.light && dist(p, home(f)) < 200).sort((a, b) => dist(a, w.hero) - dist(b, w.hero))[0] ?? home(f)
great({ id: 'moth', hp: 6800, dmg: 22, speed: 66, r: 18, xp: 55, gold: 70 }, {
  shed: ['crawler', 'crawler', 'wisp'], cap: 3,
  always: (_w, f, dt) => { const high = f.state === 'tired' ? 3 : f.state === 'swoop' ? 6 : 18; f.data.z = (f.data.z ?? 18) + (high - (f.data.z ?? 18)) * Math.min(1, dt * 5) },
  stroll: (w, f, t) => orbit(w, f, t, 68 + Math.sin(w.time * 2.2) * 22),
  moves: [
    { id: 'swoop', near: 45, time: (w) => W(w) + 0.65, rest: 0.9, begin: (w, f) => { f.data.far = reach(w, f, f.aim, 210); put(w, f, { kind: 'swoop', shape: 'line', r: f.data.far, aim: f.aim, width: 40, warn: W(w), live: 0.05, dmg: 0 }) },
      tick: (w, f) => { if (f.t > W(w) && f.t < W(w) + f.data.far / 380) { rush(f, 380); touch(w, f, f, 20) } } },
    { id: 'dust', time: (w) => W(w) + 0.9, rest: 0.6, begin: () => {}, // clouds that stay: the floor gets smaller
      tick: (w, f, t, dt) => { orbit(w, f, t, 50, 95); for (let i = 0; i < 4; i++) if (at(f, 0.02 + i * 0.25, dt)) put(w, f, { kind: 'dust', ...(i % 2 ? spot(w, t, 60, 6, t) : { x: t.x, y: t.y }), r: 29, warn: W(w), live: 4.5, every: 0.9, dmg: f.dmg * 0.7, knock: 20 }) } },
    { id: 'buffet', far: 60, time: (w) => W(w) + 0.35, rest: 0.8, begin: (w, f) => put(w, f, { kind: 'buffet', r: 60, warn: W(w), knock: 240 }) },
    { id: 'gale', big: true, time: (w) => W(w) + 1.7, rest: 1.4, begin: (w, f) => put(w, f, { kind: 'gale', shape: 'cone', r: 190, aim: f.aim, arc: 1.5, warn: W(w), live: 0.05, dmg: 0 }),
      tick: (w, f, _t, dt) => {
        if (f.t > W(w)) pull(w, f, -330, dt)
        for (let v = 0; v < 4; v++) if (at(f, W(w) + v * 0.4, dt)) { emit(w, 'shoot', f, { kind: 'scale' }); for (let i = 0; i < 5; i++) addShot(w, { kind: 'scale', team: f.team, ...on(f, f.aim, 14), aim: f.aim + (i - 2 + (v % 2) * 0.5) * 0.3, speed: 150, r: 4, dmg: f.dmg * 0.9, life: 1.9 }) }
      } },
    { id: 'drawn', big: true, time: (w) => W(w) + 1.9, rest: 1.8, begin: (w, f) => { const p = lamp(w, f); f.data.lx = p.x; f.data.ly = p.y; put(w, f, { kind: 'flare', ...p, r: 76, warn: W(w) + 1.5, dmg: f.dmg * 1.15, knock: 200 }) },
      tick: (w, f) => { const p = { x: f.data.lx, y: f.data.ly }, d = dist(f, p); if (d > 26) head(w, f, angle(f, p), 150); else orbit(w, f, p, 22, 80) } },
    { id: 'eyes', big: true, phase2: true, time: (w) => W(w) * 2 + 0.7, rest: 1.7, begin: () => {}, // her wings open: eight looks, then the eight between
      tick: (w, f, _t, dt) => { for (let v = 0; v < 2; v++) if (at(f, 0.02 + v * (W(w) + 0.3), dt)) for (let i = 0; i < 8; i++) put(w, f, { kind: 'eye', shape: 'line', r: 230, aim: f.aim + ((i + v * 0.5) * TAU) / 8, width: 18, warn: W(w) }) } },
  ],
})

// ---------- day 5: two executioners on one chain ----------
// One Foe with two bodies and one health, and a blow to either counts (body.ts). f is always the brother nearest the hero and the two
// trade places when that changes. data.who: which one stands at f.x, f.y (0 axe, 1 sword); the other is at data.x2, y2, facing
// data.aim2. data.act: who is striking (0 axe, 1 sword, 2 both).
const brother = (f: Foe, i: number): Body & { aim: number } => (f.data.who === i ? { x: f.x, y: f.y, r: f.r, aim: f.aim } : { x: f.data.x2, y: f.data.y2, r: f.r, aim: f.data.aim2 })
function face(f: Foe, i: number, aim: number) { if (f.data.who === i) f.aim = aim; else f.data.aim2 = aim }
function shift(w: World, f: Foe, i: number, aim: number, speed: number, dt: number) {
  if (f.root > 0) return
  const b = brother(f, i); walk(w.level, b, Math.cos(aim) * speed * dt, Math.sin(aim) * speed * dt)
  if (f.data.who === i) { f.x = b.x; f.y = b.y } else { f.data.x2 = b.x; f.data.y2 = b.y }
}
const towards = (w: World, f: Foe, i: number, p: Vec, speed: number, dt: number) => { const b = brother(f, i), d = dist(b, p); if (d > 3) shift(w, f, i, angle(b, p), Math.min(speed, d / dt), dt) }
// A dash of one brother along data.dash<i>, from second `from`.
function dash(w: World, f: Foe, i: number, from: number, far: number, dt: number) {
  if (at(f, from, dt)) f.data.touched = 0
  if (f.t > from && f.t < from + far / 400) { f.data.act = i; shift(w, f, i, f.data['dash' + i], 400, dt); touch(w, f, brother(f, i), 16) }
}
function mark(w: World, f: Foe, i: number, t: Vec, max: number, warn: number) {
  const b = brother(f, i), aim = angle(b, t); f.data['dash' + i] = aim; face(f, i, aim)
  f.data['far' + i] = reach(w, b, aim, max); put(w, f, { kind: 'dash', shape: 'line', x: b.x, y: b.y, r: f.data['far' + i], aim, width: 32, warn, live: 0.05, dmg: 0 })
}
great({ id: 'twins', hp: 8800, dmg: 25, speed: 50, r: 14, xp: 60, gold: 80 }, {
  shed: ['ghoul', 'hound'], cap: 2,
  always(w, f) {
    const D = f.data
    if (D.who === undefined) { D.who = 0; D.act = 2; D.aim2 = f.aim; const p = spot(w, { x: f.x, y: f.y + 44 }, 20, f.r, f); D.x2 = p.x; D.y2 = p.y }
    if (dist({ x: D.x2, y: D.y2 }, w.hero) < dist(f, w.hero) - 4) {
      const { x, y, aim } = f, face = D.face; f.x = D.x2; f.y = D.y2; f.aim = D.aim2; D.x2 = x; D.y2 = y; D.aim2 = aim; D.face = D.face2; D.face2 = face; D.who = 1 - D.who; f.vx = f.vy = 0
    }
  },
  stroll(w, f, t, dt) { // one on each side of you
    const a = Math.atan2(brother(f, 0).y - t.y, brother(f, 0).x - t.x) + 0.5
    for (const i of [0, 1]) { towards(w, f, i, on(t, a + i * Math.PI, 62), 62, dt); face(f, i, angle(brother(f, i), t)) }
    f.data.act = 2
  },
  moves: [
    { id: 'cleave', far: 95, time: (w) => W(w) * 2 + 0.55, rest: 0.8,
      begin: (w, f, t) => { const i = (f.data.act = f.data.lead = f.data.who), b = brother(f, i), aim = angle(b, t); face(f, i, aim); put(w, f, { kind: 'axe', shape: 'cone', x: b.x, y: b.y, r: 74, aim, arc: 2, warn: W(w) }) },
      tick: (w, f, t, dt) => { const o = 1 - f.data.lead; if (at(f, W(w) * 0.8, dt)) { f.data.act = o; mark(w, f, o, t, 170, W(w)) } dash(w, f, o, W(w) * 1.8, f.data['far' + o] ?? 0, dt) } },
    { id: 'chain', near: 40, time: (w) => W(w) + 0.9, rest: 0.8, begin: (_w, f) => { f.data.act = 2 }, // they spread, and the chain snaps tight between them
      tick: (w, f, t, dt) => {
        const a = f.data.side2 ?? 0
        if (f.t < 0.6) { if (f.t <= dt * 1.5) f.data.side2 = angle(t, brother(f, 0)); else for (const i of [0, 1]) towards(w, f, i, on(t, a + i * Math.PI, 78), 210, dt) }
        if (at(f, 0.6, dt)) { const p = brother(f, 0), q = brother(f, 1); put(w, f, { kind: 'chain', shape: 'line', x: p.x, y: p.y, r: dist(p, q), aim: angle(p, q), width: 24, warn: W(w) }) }
      } },
    { id: 'cross', big: true, time: (w) => W(w) * 1.6 + 0.6, rest: 1.4, begin: (w, f, t) => { mark(w, f, 0, t, 230, W(w)) },
      tick: (w, f, t, dt) => { if (at(f, W(w) * 0.6, dt)) mark(w, f, 1, t, 230, W(w)); dash(w, f, 0, W(w), f.data.far0, dt); if (f.t > W(w) * 0.6) dash(w, f, 1, W(w) * 1.6, f.data.far1, dt) } },
    { id: 'sentence', big: true, time: (w) => W(w) + 2.2, rest: 1.7, begin: () => {}, // the axe falls, the sword falls, the axe falls
      tick: (w, f, t, dt) => {
        for (let i = 0; i < 4; i++) {
          const from = 0.02 + i * 0.62, who = i % 2
          if (at(f, from, dt)) { f.data.act = who; f.data['jx' + who] = t.x; f.data['jy' + who] = t.y; face(f, who, angle(brother(f, who), t)); put(w, f, { kind: 'fall', x: t.x, y: t.y, r: 42, warn: W(w), knock: 140 }) }
          if (f.t > from + W(w) - 0.25 && f.t < from + W(w)) towards(w, f, who, { x: f.data['jx' + who], y: f.data['jy' + who] }, 700, dt)
        }
      } },
    { id: 'wheel', big: true, phase2: true, time: (w) => W(w) + 3.8, rest: 1.8, // the chain turns like a clock hand, faster and faster
      begin: (w, f, t) => { const p = brother(f, 0); f.data.act = 2; f.data.cx = clamp(t.x, 90, w.level.w * TILE - 90); f.data.cy = clamp(t.y, 90, w.level.h * TILE - 90); f.data.turn = Math.atan2(p.y - f.data.cy, p.x - f.data.cx) },
      tick: (w, f, _t, dt) => {
        const c = { x: f.data.cx, y: f.data.cy }, start = 0.6 + W(w)
        if (f.t > start) f.data.turn += dt * (1.1 + (f.t - start) * 0.35)
        for (const i of [0, 1]) towards(w, f, i, on(c, f.data.turn + i * Math.PI, 84), 420, dt)
        const p = on(c, f.data.turn, 84), hand = { x: p.x, y: p.y, aim: f.data.turn + Math.PI }
        if (at(f, 0.6, dt)) f.data.hand = put(w, f, { kind: 'chain', shape: 'line', ...hand, r: 168, width: 20, warn: W(w), live: 3, every: 0.5, dmg: f.dmg * 0.9 }).id
        else { const z = w.zones.find((o) => o.id === f.data.hand); if (z) Object.assign(z, hand) }
      } },
  ],
})

// ---------- day 6: the empty armour and his court ----------
great({ id: 'hollowking', hp: 9600, dmg: 24, speed: 42, r: 17, xp: 65, gold: 90 }, {
  shed: ['ghoul', 'ghoul'], cap: 3,
  stroll: (w, f, t) => { if (dist(f, t) > 46) head(w, f, angle(f, t)); else orbit(w, f, t, 48) },
  moves: [
    { id: 'cut', far: 90, time: (w) => W(w) * 3 + 0.45, rest: 1.2, begin: () => {}, // left, right, and the long one
      tick: (w, f, t, dt) => {
        for (let i = 0; i < 3; i++) if (at(f, 0.02 + i * (W(w) + 0.12), dt)) {
          f.aim = angle(f, t); f.data.cut = i
          if (i < 2) put(w, f, { kind: 'swing', shape: 'cone', r: 68, aim: f.aim, arc: 1.9, warn: W(w), follow: f.id }); else put(w, f, { kind: 'cleave', shape: 'line', r: 118, aim: f.aim, width: 26, warn: W(w), knock: 170, follow: f.id })
        }
        for (let i = 0; i < 2; i++) if (at(f, i * (W(w) + 0.12) + W(w) - 0.04, dt)) rush(f, 170)
      } },
    { id: 'lunge', time: (w) => W(w) + 0.55, rest: 0.9, begin: (w, f) => { f.data.far = reach(w, f, f.aim, 200); put(w, f, { kind: 'lunge', shape: 'line', r: f.data.far, aim: f.aim, width: 38, warn: W(w), live: 0.05, dmg: 0 }) },
      tick: (w, f) => { if (f.t > W(w) && f.t < W(w) + f.data.far / 460) { rush(f, 460); touch(w, f, f, 19) } } },
    { id: 'swords', big: true, time: (w) => W(w) + 1.9, rest: 1.5, begin: (w, f) => { f.data.a = w.rnd() * TAU }, // a dance of sword lines through where you stand
      tick: (w, f, t, dt) => { for (let i = 0; i < 7; i++) if (at(f, 0.02 + i * 0.27, dt)) { const aim = f.data.a + i * 1.13; put(w, f, { kind: 'swordline', shape: 'line', ...on(t, aim, -230), r: 460, aim, width: 15, warn: W(w), knock: 40 }) } } },
    { id: 'court', big: true, time: (w) => W(w) * 2 + 0.6, rest: 1.4, begin: (w, f) => { f.data.lances = 0 }, // he lifts a hand: a knight stands up, and lances fall in rings round him
      tick: (w, f, _t, dt) => {
        if (at(f, 0.3, dt) && !w.foes.some((o) => o.summoned && o.hp > 0 && (o.kind === 'knight' || o.kind === 'shieldbones'))) { shed(w, f, f.phase === 1 ? 'shieldbones' : 'knight', f.phase === 1 ? 34 : 70); shed(w, f, 'shieldbones', 34) }
        for (let v = 0; v < 2; v++) if (at(f, 0.02 + v * (W(w) + 0.25), dt)) put(w, f, { kind: 'lances', shape: 'ring', r: v ? 128 : 66, width: 46, warn: W(w) })
      } },
    { id: 'crownfall', big: true, phase2: true, time: (w) => W(w) * 3 + 1, rest: 1.8, begin: (_w, f, t) => { f.data.gx = t.x; f.data.gy = t.y }, // columns, rows, and the columns between
      tick: (w, f, _t, dt) => {
        const wide = w.level.w * TILE, high = w.level.h * TILE
        for (let v = 0; v < 3; v++) if (at(f, 0.02 + v * (W(w) + 0.25), dt)) for (let i = -4; i <= 4; i++) {
          const x = f.data.gx + i * 64 + (v === 2 ? 32 : 0), y = f.data.gy + i * 64
          if (v !== 1 && x > TILE && x < wide - TILE) put(w, f, { kind: 'swordline', shape: 'line', x, y: TILE, r: high - TILE * 2, aim: Math.PI / 2, width: 22, warn: W(w), knock: 40 })
          if (v === 1 && y > TILE && y < high - TILE) put(w, f, { kind: 'swordline', shape: 'line', x: TILE, y, r: wide - TILE * 2, aim: 0, width: 22, warn: W(w), knock: 40 })
        }
      } },
  ],
})

// ---------- day 7: root and bone ----------
const NIGHT = 5.6 // fixed: seconds the dark stays shut, long enough for three blows inside it
const gore = (w: World, f: Foe, t: Vec, arc: number) => { f.aim = angle(f, t); return put(w, f, { kind: 'antler', shape: 'cone', r: 88, aim: f.aim, arc, warn: W(w), knock: 140 }) }
great({ id: 'stag', hp: 11000, dmg: 27, speed: 54, r: 22, xp: 80, gold: 120 }, {
  shed: ['hound', 'crawler', 'crawler'], cap: 3,
  stroll: (w, f, t) => orbit(w, f, t, 66),
  moves: [
    { id: 'gore', far: 105, time: (w) => W(w) * 2 + 0.4, rest: 0.9, begin: (w, f, t) => gore(w, f, t, 1.4), // one toss of the head, and the toss back
      tick: (w, f, t, dt) => { if (at(f, W(w) - 0.04, dt)) rush(f, 200); if (at(f, W(w) + 0.15, dt)) gore(w, f, t, 2.2) } },
    { id: 'antlers', time: (w) => W(w) * 2 + 0.55, rest: 0.8, begin: () => {}, // five tines, then the four between them
      tick: (w, f, t, dt) => { for (let v = 0; v < 2; v++) if (at(f, 0.02 + v * (W(w) + 0.2), dt)) { if (!v) f.aim = angle(f, t); for (let i = 0; i < 5 - v; i++) put(w, f, { kind: 'antler', shape: 'cone', r: 185, aim: f.aim + (i - 2 + v * 0.5) * 0.52, arc: 0.24, warn: W(w) }) } } },
    { id: 'charge', big: true, time: (w) => (W(w) + 0.8) * 3, rest: 1.5, begin: (_w, f) => { f.data.runs = 0; f.data.from = 0; f.data.far = 0 },
      tick: (w, f, t) => { // two runs, three in the second half; a wall stuns it for longer
        const s = f.t - f.data.from
        if (!f.data.far) { f.aim = angle(f, t); f.data.far = Math.max(40, reach(w, f, f.aim, 300)); f.data.touched = 0; f.data.from = f.t; f.data.wall = f.data.far < 300 ? 1 : 0; put(w, f, { kind: 'charge', shape: 'line', r: f.data.far, aim: f.aim, width: 46, warn: W(w), live: 0.05, dmg: 0 }); return }
        if (s < W(w)) return
        if (s < W(w) + f.data.far / 430) { rush(f, 430); touch(w, f, f, 23); return }
        f.data.runs++; f.data.far = 0
        if (f.data.runs >= f.phase + 1) { if (f.data.wall) emit(w, 'heavy', f, { kind: f.kind }); tired(f, f.data.wall ? 2 : 1.5) }
      } },
    { id: 'roots', big: true, time: (w) => W(w) + 1.7, rest: 1.3, begin: () => {}, // rings outwards; in the second half they come back in
      tick: (w, f, _t, dt) => { for (let i = 0; i < 4; i++) if (at(f, 0.02 + i * 0.4, dt)) { const k = f.phase === 1 ? i : 3 - i; put(w, f, { kind: 'rootring', shape: 'ring', r: 50 + k * 46, width: 26, warn: W(w) }) } } },
    { id: 'night', big: true, phase2: true, time: (w) => W(w) + 1 + NIGHT, rest: 2, // the dark shuts round the two of you
      begin: (w, f) => { f.data.dark = put(w, f, { kind: 'night', shape: 'ring', r: 420, width: 260, warn: W(w) + 1, live: NIGHT, every: 0.9, dmg: f.dmg * 0.75, knock: 0, follow: f.id }).id },
      tick: (w, f, t, dt) => {
        const z: Zone | undefined = w.zones.find((o) => o.id === f.data.dark)
        if (z) z.width = 420 - (160 - 58 * clamp((f.t - 0.8) / 4, 0, 1))
        for (let i = 0; i < 3; i++) if (at(f, W(w) + 1.6 + i * 1.5, dt)) gore(w, f, t, 1.5)
        if (f.t > W(w) + 1) f.aim += clamp(turn(f.aim, angle(f, t)), -0.03, 0.03)
      } },
  ],
})
