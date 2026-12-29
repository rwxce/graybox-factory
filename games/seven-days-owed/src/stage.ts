// The target shots of the look check: each builds a world posed in that moment.
import { TILE, addZone, blocked, type ClassId, type Vec, type World } from './sim/core.ts'
import { SKILLS } from './sim/content.ts'
import { CLASSES, createWorld, enter, newWeapon, recalc, spawn } from './sim/sim.ts'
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

// Fights to look at a blow, for dev/hit/ and the playtest: window.__game.hit.scene('kill@hammer').
const FIGHTS: Record<string, [string, number, number][]> = {
  one: [['ghoul', 60, 0], ['ghoul!', 330, 0]], // !: asleep and far, so the end of the first is not the end of the fight
  ghouls: [['ghoul', 95, -8], ['ghoul', 150, -30], ['ghoul', 185, 20], ['hound', -120, 30], ['shieldbones', 170, -10]],
  kill: [['ghoul.', 0, 0], ['ghoul!', 330, 0]], // one that dies of the first blow, as far away as the weapon likes
  pile: [['crawler.', 0, 0], ['crawler.', 6, 9], ['crawler.', 5, -9], ['crawler.', 13, 3], ['crawler.', 12, -5], ['ghoul!', 330, 0]],
  row: [['ghoul.', 50, 0], ['hound.', 110, 6], ['shieldbones.', 170, -6], ['cultist.', 225, 4], ['crawler.', 270, -4], ['ghoul.', 300, 8], ['ghoul!', 420, 0]], // .: one blow is enough, so each swing of the sword shows its own cut
  swarm: [['crawler', 90, 0], ['crawler', 100, 20], ['crawler', 110, -20], ['crawler', -90, 0], ['crawler', -100, 25], ['crawler', 130, 5], ['ghoul', 150, 0], ['ghoul', -150, 0]],
}
// scene@weapon, or scene@skill, and :monster to change who dies
export function fight(asked: string): World {
  const [, id, tool = 'sword', who] = asked.match(/^(\w+)@?(\w+)?:?(\w+)?$/) ?? [], cls = (Object.keys(CLASSES) as ClassId[]).find((c) => CLASSES[c].weapons.includes(tool)) ?? SKILLS[tool]?.cls ?? 'warrior'
  const far: Record<string, number> = { mage: 74, archer: 78 }, near = /daggers|shadowstep|blink|frostnova|ward/.test(tool) ? 24 : /lantern|skull|command|drain|boneprison|plague/.test(tool) ? 70 : /stormorb/.test(tool) ? 60 : /charge|leap|groundsplit|trapfield/.test(tool) ? (tool === 'trapfield' ? 40 : 60) : far[cls] ?? 28
  const w = set(cls, 'wilds', 1), h = w.hero, c = clearing(w); h.x = c.x - 40; h.y = c.y
  w.level.waves = []; w.flags = {}
  w.level.props = w.level.props.filter((p) => Math.hypot(p.x - c.x, p.y - c.y) > 130) // nothing stands in front of the fight
  for (const [kind, x, y] of FIGHTS[id] ?? FIGHTS.ghouls) { const by = id === 'kill' || id === 'pile' ? near : 0, p = { x: h.x + x + by, y: h.y + y }; for (let i = 0; i < 40 && blocked(w.level, p.x, p.y, 9); i++) { p.x += (c.x - p.x) * 0.1; p.y += (c.y - p.y) * 0.1 } const f = spawn(w, who && kind.endsWith('.') ? who : kind.replace(/[!.]/, ''), p, { awake: !kind.endsWith('!') }); if (kind.endsWith('.')) f.hp = 1 }
  if (CLASSES[cls].weapons.includes(tool)) h.weapons = [newWeapon(tool)]; else if (SKILLS[tool]) h.skills = [tool]
  h.fuel = h.maxFuel
  h.cards.keen = 3 // one blow in a few is a critical, as at the end of the first map
  recalc(w)
  return w
}
