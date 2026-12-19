// The numbers someone may want to adjust live in tuning.json; the game reads them here, as `tune.sneak`.
// Read them where they are used, every frame. A copy made at load time will not follow the control panel.
import list from './tuning.json' with { type: 'json' }

type List = typeof list
export type Tune = { [K in keyof List]: List[K]['value'] }
export const tune = Object.fromEntries(Object.entries(list).map(([name, entry]) => [name, entry.value])) as Tune
