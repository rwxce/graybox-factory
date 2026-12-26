// Draws the world, one frame at a time: floor, shadows, light, warnings, bodies in depth order, magic, weather, marks.
// The pieces are in src/view/. Everything here reads the world and never changes it.
import { pointer, thumb } from './input.ts'
import { TILE, clamp, dist, type Foe, type GameEvent, type Pickup, type Prop, type Thing, type World } from './sim/core.ts'
import { settings } from './settings.ts'
import * as act from './view/actors.ts'
import * as aims from './view/aims.ts'
import { drift, over, water } from './view/air.ts'
import { blit, loaded, look } from './view/assets.ts'
import { createFx } from './view/fx.ts'
import { STRIP, TALL, bake, type Baked } from './view/ground.ts'
import { createLights, fire, halo } from './view/light.ts'
import { C, H, RAMP, W, element, fit, hex, keep, paint, type RampName } from './view/pal.ts'
import { at, body, mask, screen, shade, shine } from './view/stage.ts'
import { weight, type Clock, type Flashes } from './weight.ts'
import { drawTitle } from './view/title.ts'
import { drawEdge, drawSmear, drawZone, type Smear } from './view/zones.ts'

export { H, W }
export type View = { draw(w: World, real: number, mode: 'play' | 'title'): void; event(w: World, e: GameEvent): void; holding(): boolean; looking(): boolean; skip(): void; clock: Clock; flashes: Flashes; counts: Record<string, number>; cam: { x: number; y: number } }

// An arrow at the edge of the picture, turned to one of sixteen directions.
const arrow = (ramp: RampName, turn: number) => keep(`arrow${ramp}${turn}`, () => paint(17, 17, (put) => {
  const a = (turn / 16) * Math.PI * 2, k = RAMP[ramp].map(hex), n = hex(C.night)
  const inside = (x: number, y: number, grow: number) => { const u = x * Math.cos(a) + y * Math.sin(a), v = Math.abs(y * Math.cos(a) - x * Math.sin(a)); return u > -4 - grow && u < 6 + grow && v < (6 - u) * 0.62 + grow && !(u < -1 - grow && v < 1.6 - grow) }
  for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) { if (inside(x, y, 0)) put(x + 8, y + 8, k[x * Math.cos(a) + y * Math.sin(a) > 1 ? 0 : 1]); else if (inside(x, y, 1.4)) put(x + 8, y + 8, n) }
}))

export function createView(canvas: HTMLCanvasElement): View {
  const c = canvas.getContext('2d', { alpha: false })!, counts: Record<string, number> = {}, cam = { x: 0, y: 0 }, eye = { x: 0, y: 0 }
  const fx = createFx(), lights = createLights(), smears: Smear[] = [], known = new Set<number>()
  let baked: Baked | null = null, time = 0, swing = 1
  let shape = '', asking = false
  const ahead = { t: 9, x: 0, y: 0, seen: '' } // coming into a place with a rule, the picture shows what it is about and then comes back to you
  const lean = { x: 0, y: 0 }
  function frame(title: boolean, lair: boolean) { // the picture has the shape of the screen, whichever way the phone is held
    const now = `${innerWidth}x${innerHeight}x${devicePixelRatio}${title}${lair}`; if (now === shape || !innerWidth || !innerHeight) return
    shape = now; const k = fit(innerWidth, innerHeight, title, lair); canvas.width = W; canvas.height = H; c.imageSmoothingEnabled = false
    canvas.style.width = W * k + 'px'; canvas.style.height = H * k + 'px'; screen.k = k
  }
  type Entry = { y: number; go: () => void }
  const list: Entry[] = []

  const turned = (by: number, at: number, size: number) => clamp(by, Math.min(0, at - size * 0.86), Math.max(0, at - size * 0.14)) // the view never turns so far that the hero leaves it
  const LOOK = 1, BACK = 0.8 // fixed: seconds on the goal, and seconds on the way back
  function look0(w: World) {
    const to = aims.goal(w), id = `${w.seed}.${w.day}.${w.step}`; if (id === ahead.seen || w.mode !== 'place' || !w.level.aim) return // once: not again after a fall
    ahead.seen = id; if (!to || settings.reduced || dist(to.at, w.hero) < 110) return
    ahead.t = 0; ahead.x = to.at.x; ahead.y = to.at.y - 14
  }
  function follow(w: World, real: number, snap: boolean) {
    const h = w.hero, l = w.level, great = w.foes.find((f) => f.boss && f.hp > 0)
    const aims = thumb.aims, turnTo = great ? 0.5 : 1
    let x = h.x + (aims ? 0 : clamp(pointer.x * 0.2, -46, 46)), y = h.y + (H > W ? 14 : -10) + (aims ? 0 : clamp(pointer.y * 0.2, -28, 28))
    if (great && dist(great, h) < 420) { const side = Math.min(70, W * 0.22); x += clamp((great.x - h.x) * (W < 400 ? 0.45 : 0.3), -side, side); y += clamp((great.y - 75 - h.y) * 0.65, H > W ? -72 : -(H / 2 - 36), 45) } // all of it stays in the picture, and the hero too, above the buttons of an upright phone
    if (ahead.t < LOOK + BACK) { const u = clamp((ahead.t - LOOK) / BACK, 0, 1), e = 1 - u * u * (3 - 2 * u); x += (ahead.x - x) * e; y += (ahead.y - y) * e; snap = true }
    const k = snap ? 1 : 1 - Math.exp(-real * 6.5); eye.x += (x - eye.x) * k; eye.y += (y - eye.y) * k
    // A thumb on the right stick turns the view there. It is added after the map's edge has stopped the camera, so it works beside a wall too.
    lean.x += ((aims ? clamp(pointer.x * 0.5, -W * 0.22, W * 0.22) * turnTo : 0) - lean.x) * k; lean.y += ((aims ? clamp(pointer.y * 0.5, -H * 0.16, H * 0.16) * turnTo : 0) - lean.y) * k
    const lw = l.w * TILE, lh = l.h * TILE
    const beside = W < 400 ? Math.round(W * 0.2) : 0 // a narrow picture may look past the sides, or aiming there would not move it
    const over = great ? 64 : 0 // room above a lair for a tall monster's head, clear of its name
    const under = H > W ? Math.round(H * 0.3) : 0 // and below any map on an upright phone, where the thumbs are
    const cx = lw + beside * 2 < W ? (lw - W) / 2 : clamp(eye.x - W / 2, -beside, lw - W + beside), cy = lh + over + under < H ? (lh - H + under - over) / 2 : clamp(eye.y - H / 2, -over, lh - H + under)
    cam.x = Math.round(cx + turned(lean.x, h.x - cx, W)); cam.y = Math.round(cy + turned(lean.y, h.y - cy, H))
  }
  function notice(w: World, real: number) { // blades leave a smear, blows an afterglow
    for (const z of w.zones) {
      if (known.has(z.id) || z.t < z.warn) continue
      known.add(z.id); if (known.size > 500) known.clear()
      if (z.team === 'hero' && (z.live > 0.35 || z.kind === 'lanternlight')) continue
      if (z.shape === 'cone') { const m = w.hero.attack?.move.match(/\d$/); swing = m ? (+m[0] % 2 ? -1 : 1) * (Math.cos(z.aim) < 0 ? -1 : 1) : -swing }
      if (smears.length < 60) smears.push({ z: { ...z }, t: 0, dur: z.team === 'foe' ? 0.28 : z.shape === 'circle' ? 0.3 : z.arc > 5 ? 0.26 : 0.2, dir: swing, ramp: element(z.kind) })
    }
    for (let i = smears.length - 1; i >= 0; i--) if ((smears[i].t += weight.on && fx.holding() && smears[i].t > smears[i].dur * 0.3 ? 0 : real) >= smears[i].dur) smears.splice(i, 1)
  }

  function play(w: World, real: number) {
    const l = w.level, h = w.hero, fresh = !baked || baked.level !== l
    if (fresh || baked!.age !== loaded) baked = bake(l)
    if (fresh) { fx.reset(); act.forget(); smears.length = 0; known.clear() }
    const jump = Math.hypot(h.x - eye.x, h.y - eye.y) > 420
    if (fresh) look0(w); asking = !!w.choice; if (!asking) ahead.t += real
    follow(w, real, fresh || jump); fx.update(w, real); notice(w, real); drift(w, fx)
    const [sx, sy] = fx.shakeAt(), ox = cam.x + sx, oy = cam.y + sy, b = baked!
    at.x = ox; at.y = oy; at.time = time; at.dt = weight.on && fx.holding() ? 0 : real; at.wet = l.biome === 'marsh'; at.sun = l.biome === 'crypt' || w.mode === 'lair' ? 0 : Math.max(0, 1 - (w.day - 1) / 3)
    for (const k of [body, shine, shade]) k.clearRect(0, 0, W, H)
    lights.begin(w, ox, oy)

    // the bodies, in the order of their feet
    list.length = 0
    const inView = (x: number, y: number, m = 110) => x > ox - m && x < ox + W + m && y > oy - 40 && y < oy + H + m
    const own = act.owners(w)
    const front = h.y + 0.2 // who dies is drawn before the hero, from the blow until the body lies: he must not hide what he has done
    for (const k of w.corpses) if (inView(k.x, k.y)) { if (weight.on && k.t < act.LASTS) list.push({ y: Math.max(k.y, front), go: () => act.corpse(k, fx) }); else act.corpse(k, fx) } // the fallen lie under everybody
    for (const p of l.props) if (inView(p.x, p.y, 130)) list.push({ y: p.y, go: () => act.prop(w, p as Prop, fx, lights) })
    for (const t of l.things) if (inView(t.x, t.y)) list.push({ y: t.y, go: () => act.thing(w, t as Thing, lights) })
    for (const p of w.pickups) if (inView(p.x, p.y)) list.push({ y: p.y, go: () => act.pickup(p as Pickup, lights) })
    for (const f of fx.falls) list.push({ y: f.y, go: () => act.fall(f, 7) })
    for (const one of w.foes) if (one.hp > 0 || one.data.dead === undefined) { // the blow that kills stops the world one step before the body falls: until then it stands
      for (const f of act.brothers(one) as Foe[]) if (inView(f.x, f.y, 130)) list.push({ y: weight.on && one.hp <= 0 && !one.boss ? Math.max(f.y, front) : f.y, go: () => act.foe(w, f, f.data.second && one.data.act === one.data.who ? undefined : own.get(one.id), fx, lights) })
      if (weight.on && fx.blow(one)?.dead?.many) list.push({ y: front - 0.05, go: () => act.foe(w, one, own.get(one.id), fx, lights, true) })
      if (one.boss) list.push({ y: one.kind === 'miller' && one.data.stone ? one.data.sy : one.y - 1, go: () => act.extras(one) })
    }
    if (w.phase === 'play' || w.phase === 'won') list.push({ y: h.y + 0.1, go: () => act.hero(w, fx, lights) })
    const r0 = Math.max(0, Math.floor(oy / TILE)), r1 = Math.min(l.h - 1, Math.floor((oy + H + TALL) / TILE) + 1), wx = clamp(ox, 0, Math.max(0, l.w * TILE - 1)), ww = Math.min(W + 16, l.w * TILE - wx)
    for (let r = r0; r <= r1; r++) if (b.rows[r]) list.push({ y: (r + 1) * TILE - 1, go: () => {
      const y = r * TILE - TALL - oy; body.drawImage(b.walls, wx, r * STRIP, ww, STRIP, wx - ox, y, ww, STRIP)
      shine.globalCompositeOperation = 'destination-out'; shine.drawImage(b.walls, wx, r * STRIP, ww, STRIP, wx - ox, y, ww, STRIP); shine.globalCompositeOperation = 'source-over'
    } })
    list.sort((p, q) => p.y - q.y)
    for (const e of list) e.go()
    fx.bits(body, ox, oy, false)

    // floor, shadows
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
    c.fillStyle = C.night; c.fillRect(0, 0, W, H); c.drawImage(b.floor, -ox, -oy)
    if (at.wet) water(c)
    c.globalAlpha = 0.5; c.drawImage(shade.canvas, 0, 0); c.globalAlpha = 1

    // shots and zones shine too, so they are drawn on the light map before it is used
    for (const z of w.zones) if (z.t >= z.warn && z.dmg > 0) { const ramp = z.team === 'foe' ? fire : hex(RAMP[element(z.kind)][1]), mid = z.shape === 'line' || z.shape === 'cone' ? 0.5 : 0; lights.add(z.x + Math.cos(z.aim) * z.r * mid, z.y + Math.sin(z.aim) * z.r * mid, Math.min(160, z.r * 1.4), ramp, 0.7) } else if (z.team === 'foe') lights.add(z.x, z.y, Math.min(120, z.r * 1.2), fire, 0.35 * (z.t / Math.max(0.01, z.warn)))
    for (const s of w.shots) act.shotLight(s, lights)
    aims.shining(w, lights)
    for (const g of fx.glows) lights.add(g.x, g.y, g.r * (1 - (g.t / g.dur) * 0.4), g.c, 1 - g.t / g.dur)
    // the light falls on the floor now and on the bodies later: warnings go in between, at full strength
    const late = lights.map
    lights.end()
    c.globalCompositeOperation = 'multiply'; c.drawImage(late, 0, 0); c.globalCompositeOperation = 'source-over'
    if (weight.on && fx.dusk() > 0) { c.globalAlpha = 0.5 * fx.dusk(); c.fillStyle = C.night; c.fillRect(0, 0, W, H); c.globalAlpha = 1 } // under the warnings: danger never gets darker
    aims.floor(c, w, ox, oy, time)
    for (const z of w.zones) if (z.team === 'hero') drawZone(c, z, ox, oy, time)
    for (const z of w.zones) if (z.team === 'foe') drawZone(c, z, ox, oy, time)
    for (const s of smears) if (s.z.team === 'foe') drawSmear(c, s, ox, oy)
    const felling = weight.on && fx.felling(); if (felling) { fx.circles(c, ox, oy); for (const s of smears) if (s.z.team === 'hero') drawSmear(c, s, ox, oy) } // behind the one it kills, who must be seen
    for (let i = act.ghosts.length - 1; i >= 0; i--) { const g = act.ghosts[i]; if ((g.t += real) > 0.32) { act.ghosts.splice(i, 1); continue } c.globalAlpha = 0.6 * (1 - g.t / 0.32); blit(c, look(g.s, 'teal'), g.k, Math.round(g.x) - ox, Math.round(g.y) - oy, g.flip, 1.12, 0.86); c.globalAlpha = 1 }

    mask.globalCompositeOperation = 'copy'; mask.drawImage(late, 0, 0); mask.globalCompositeOperation = 'destination-in'; mask.drawImage(body.canvas, 0, 0)
    body.globalCompositeOperation = 'multiply'; body.drawImage(mask.canvas, 0, 0); body.globalCompositeOperation = 'source-over'
    c.drawImage(body.canvas, 0, 0); c.drawImage(shine.canvas, 0, 0)

    // what is brighter than the night
    aims.above(c, w, ox, oy, time)
    c.globalAlpha = 0.55; for (const z of w.zones) drawEdge(c, z, ox, oy); c.globalAlpha = 1
    if (!felling) for (const s of smears) if (s.z.team === 'hero') drawSmear(c, s, ox, oy)
    for (const s of w.shots) act.shot(c, s, w, fx)
    c.globalCompositeOperation = 'lighter'
    for (const g of fx.glows.slice(-4)) { const p = halo(Math.min(90, g.r * 0.6), g.c); c.globalAlpha = 0.22 * (1 - g.t / g.dur); c.drawImage(p, Math.round(g.x) - ox - (p.width >> 1), Math.round(g.y) - oy - 10 - (p.height >> 1)) }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
    fx.bits(c, ox, oy, true); if (!felling) fx.circles(c, ox, oy); fx.over(c, ox, oy); over(c, w); fx.labels(c, ox, oy); fx.screen(c)
    marks(w)
  }

  function marks(w: World) {
    const h = w.hero, hx = Math.round(h.x) - at.x, hy = Math.round(h.y) - at.y - 14
    const point = (x: number, y: number, ramp: RampName) => { // only when it is out of the picture
      const px = x - at.x, py = y - at.y; if (px > 6 && py > 6 && px < W - 6 && py < H - 6) return
      const a = Math.atan2(py - hy, px - hx), k = Math.min(Math.abs((Math.cos(a) > 0 ? W - 14 - hx : hx - 14) / (Math.cos(a) || 0.001)), Math.abs((Math.sin(a) > 0 ? H - 14 - hy : hy - 14) / (Math.sin(a) || 0.001))) - 2 - Math.round(Math.sin(time * 6) * 1.5)
      c.drawImage(arrow(ramp, ((Math.round((a / Math.PI) * 8) % 16) + 16) % 16), Math.round(hx + Math.cos(a) * k) - 8, Math.round(hy + Math.sin(a) * k) - 8)
    }
    const exit = w.level.things.find((t) => t.kind === 'exit' && t.open && !t.used); if (exit) point(exit.x, exit.y - 20, 'teal')
    const to = aims.goal(w); if (to) point(to.at.x, to.at.y - 14, to.mine ? 'teal' : 'ember')
    let left = w.level.aim && !w.level.aim.done ? 9 : 0; for (const f of w.foes) if (f.team === 'foe' && f.hp > 0) left++
    if (left > 0 && left <= 3) { const f = act.closest(w); if (f) point(f.x, f.y - 10, 'ember') }
    if (w.choice || w.phase !== 'play' || document.body.classList.contains('touch')) return // under a thumb there is no mark: the hero shows where it aims
    const x = clamp(Math.round(hx + pointer.x), 6, W - 7), y = clamp(Math.round(hy + 14 + pointer.y), 6, H - 7), gap = h.attack ? 4 : 3
    for (const [o, col] of [[1, C.night], [0, C.white]] as const) { c.fillStyle = col; for (const s of [-1, 1]) { c.fillRect(x + s * (gap + 2) - 1 - o, y - o, 3 + o * 2, 1 + o * 2); c.fillRect(x - o, y + s * (gap + 2) - 1 - o, 1 + o * 2, 3 + o * 2) } }
    c.fillStyle = C.teal; c.fillRect(x, y, 1, 1)
  }

  return {
    counts, cam, clock: fx.clock, flashes: fx.flashes, holding: () => fx.holding(), looking: () => !asking && ahead.t < LOOK + BACK, skip: () => { ahead.t = 9 },
    event(w, e) { counts[e.type] = (counts[e.type] ?? 0) + 1; fx.event(w, e) },
    draw(w, real, mode) { time += weight.on && fx.holding() ? 0 : real; frame(mode === 'title', w.mode === 'lair'); if (mode === 'title') { c.setTransform(1, 0, 0, 1, 0, 0); drawTitle(c, performance.now() / 1000) } else play(w, real) },
  }
}
