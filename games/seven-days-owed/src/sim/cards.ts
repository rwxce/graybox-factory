// Level-up cards every class can draw. Class cards live in classes/.
import { defCard } from './content.ts'

defCard({ id: 'might', cls: 'any', max: 4, apply: (m, n) => { m.dmg *= 1 + 0.08 * n } })
defCard({ id: 'vigour', cls: 'any', max: 5, apply: (m, n) => { m.maxHp += 15 * n } })
defCard({ id: 'quick', cls: 'any', max: 3, apply: (m, n) => { m.speed *= 1 + 0.07 * n } }) // the legs
defCard({ id: 'swift', cls: 'any', max: 3, apply: (m, n) => { m.haste *= 1 + 0.06 * n } }) // the hands
defCard({ id: 'keen', cls: 'any', max: 3, apply: (m, n) => { m.crit += 0.05 * n } })
defCard({ id: 'leech', cls: 'any', max: 3, apply: (m, n) => { m.leech += 0.01 * n } })
defCard({ id: 'thorns', cls: 'any', max: 3, apply: (m, n) => { m.thorns += 9 * n } })
defCard({ id: 'greed', cls: 'any', max: 3, apply: (m, n) => { m.crit += 0.02 * n } }) // the gold itself is in killed(), sim.ts
