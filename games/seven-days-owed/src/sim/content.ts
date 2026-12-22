// The shapes content is written in. Each table lives in its own file and registers here by being imported in sim.ts.
import type { ClassId, Foe, Hero, Mods, Shot, Vec, Weapon, World } from './core.ts'

export type WeaponDef = {
  id: string; cls: ClassId
  // Starts or continues the main attack while the button is held. Set h.attack = {move, dur…}; tick() does the rest.
  attack: (w: World, h: Hero, wp: Weapon) => void
  // Called every step while h.attack is set: release the blow at its moment (use h.attack.fired).
  tick: (w: World, h: Hero, wp: Weapon) => void
  // The second move: called every step while guard is held (h.guarding = seconds held), then once with released = true.
  guard: (w: World, h: Hero, wp: Weapon, released: boolean) => void
  reach: number // how far the AI player should stand
}
export type SkillDef = { id: string; cls: ClassId; cost: number; cd: number; cast: (w: World, h: Hero) => boolean } // false = nothing happened, no cost
export type CardDef = { id: string; cls: ClassId | 'any'; max: number; apply: (m: Mods, times: number) => void }
export type FoeDef = {
  id: string; hp: number; dmg: number; speed: number; r: number; xp: number; gold: number; boss?: boolean
  think: (w: World, f: Foe, target: Vec & { r: number }, dt: number) => void // sets f.vx/vy through steer(), adds zones and shots
}
export const WEAPONS: Record<string, WeaponDef> = {}
export const SKILLS: Record<string, SkillDef> = {}
export const CARDS: Record<string, CardDef> = {}
export const FOES: Record<string, FoeDef> = {}
export const shotEnds: Record<string, (w: World, s: Shot) => void> = {}
export const defWeapon = (d: WeaponDef) => { WEAPONS[d.id] = d }
export const defSkill = (d: SkillDef) => { SKILLS[d.id] = d }
export const defCard = (d: CardDef) => { CARDS[d.id] = d }
export const defFoe = (d: FoeDef) => { FOES[d.id] = d }
