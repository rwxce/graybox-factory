// The target shots of the look check: each builds a world posed in that moment.
import { TILE, addZone, blocked, type ClassId, type Vec, type World } from './sim/core.ts'
import { createWorld, enter, newWeapon, recalc, spawn } from './sim/sim.ts'
import { makeLevel } from './sim/levels.ts'

// The middle of the widest clearing, so nobody poses inside a wall.
export function clearing(w: World): Vec {
  const l = w.level; let best = l.start, most = -1
  for (let y = 5; y < l.h - 5; y++) for (let x = 7; x < l.w - 7; x++) {
    let open = 0
    for (let j = -4; j <= 4; j++) for (let i = -8; i <= 8; i++) if (!blocked(l, (x + i) * TILE, (y + j) * TILE, 4)) open++
    if (open > most) { most = open; best = { x: x * TILE, y: y * TILE } }
  }
  return best
}
export function set(cls: ClassId, place: string, day: number, land = day, weapon = 0): World {
  const w = createWorld(cls, 7); w.day = land; w.level = makeLevel(place, land, w.rnd); w.day = day
  w.step = land === 1 ? 0 : 2; w.choice = null; w.queue = []; enter(w); w.foes = []; w.hero.weapons[0].forge = weapon as 0; recalc(w); w.hero.safe = 0; w.events = []
  return w
}

export function stage(id: string): World {
  if (id === 'fight') {
    const w = set('necromancer', 'wilds', 4, 2, 2), h = w.hero, c = clearing(w); h.x = c.x - 90; h.y = c.y + 10; h.fuel = 3; h.weapons.push(newWeapon('bell'))
    for (const [x, y] of [[-20, -35], [-10, 40], [-45, 5]]) { const t = spawn(w, 'thrall', { x: c.x + x, y: c.y + y }, { team: 'hero', summoned: true }); t.state = 'walk'; t.aim = 0 }
    for (const [x, y, k] of [[75, 5, 'hound*'], [130, -45, 'hound'], [140, 40, 'hound'], [30, -60, 'ghoul']] as const) { const f = spawn(w, k, { x: c.x + x, y: c.y + y }, { awake: true }); f.state = 'walk' }
    addZone(w, { kind: 'claw', team: 'foe', x: c.x + 75, y: c.y + 5, r: 58, warn: 1, dmg: 1 }).t = 0.6
    return w
  }
  if (id === 'boss') {
    const w = set('archer', 'lair:stag', 7, 7, 3), h = w.hero, c = clearing(w); h.x = c.x - 110; h.y = c.y + 62; h.aim = -0.5; h.roll = 0.15; h.rollAim = Math.PI
    const b = spawn(w, 'stag', { x: c.x + 70, y: c.y - 5 }); b.state = 'antlers'; b.t = 0.5; b.aim = 2.75
    addZone(w, { kind: 'antler', team: 'foe', shape: 'cone', x: b.x - 20, y: b.y, r: 165, aim: 2.75, arc: 0.95, warn: 1, dmg: 1, follow: 0 }).t = 0.65
    return w
  }
  const w = set('warrior', 'wilds', 1), h = w.hero
  for (const [x, y] of [[95, -8], [150, -30], [185, 20]]) { const p = { x: h.x + x, y: h.y + y }; if (!blocked(w.level, p.x, p.y, 8)) spawn(w, 'ghoul', p) }
  return w
}
