// To judge the sword's hit beside the one the game had. Nothing here shows without one of these words in the address:
//   ?hit=today   the hit as it was      ?hit=new   as it is now      both with a label, and H changes it while you play
//   &fight       Play goes straight to a fight with common monsters; &fight=hammer: with that weapon, whoever carries it
import { blocked, type World } from './sim/core.ts'
import type { ClassId } from './sim/core.ts'
import { SKILLS } from './sim/content.ts'
import { CLASSES, newWeapon, recalc, spawn } from './sim/sim.ts'
import { clearing, set } from './stage.ts'
import { weight } from './weight.ts'

const q = new URLSearchParams(location.search)
export const asked = q.has('hit'), fightAsked = q.has('fight') ? 'ghouls@' + (q.get('fight') || 'sword') : ''
weight.on = q.get('hit') !== 'today'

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
export function label() {
  if (!asked) return
  const el = document.createElement('div'); el.style.cssText = 'position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:99;font:700 14px system-ui;padding:4px 12px;border-radius:9px;pointer-events:none;color:#0b0b14'
  const put = () => { el.textContent = weight.on ? 'HIT: NEW   (H changes it)' : 'HIT: AS TODAY   (H changes it)'; el.style.background = weight.on ? '#ffd35a' : '#c9c9d6' }
  put(); document.body.append(el)
  addEventListener('keydown', (e) => { if (e.code === 'KeyH') { weight.on = !weight.on; put() } })
}
