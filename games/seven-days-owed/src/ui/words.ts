// Names put together from strings.ts.
import { has, t } from '../strings.ts'
import type { Weapon } from '../sim/core.ts'
type Args = Record<string, string | number>
export const first = (keys: string[], args?: Args) => { const k = keys.find(has); return k ? t(k, args) : '' }
export const weaponName = (w: Weapon) => (w.great ? t('weapon.great', { weapon: 'weapon.' + w.id }) : w.forge ? t('weapon.name', { weapon: 'weapon.' + w.id, n: w.forge }) : t('weapon.' + w.id))
export const traitNames = (w: Weapon) => (w.traits.length ? w.traits.map((x) => t('trait.' + x)).join(' · ') : t('weapon.plain'))
