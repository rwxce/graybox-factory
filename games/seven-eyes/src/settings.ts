// What the player chose, kept in the browser.
const KEY = 'seven-eyes.settings'
export type Lang = 'ca' | 'es' | 'en'
const spoken = (typeof navigator === 'undefined' ? ['ca'] : navigator.languages ?? [navigator.language]).map((l) => l.slice(0, 2))
// The site's own choice comes before the browser's; what is chosen in the game comes before both.
let asked = ''; try { asked = localStorage.getItem('make-games-ai:lang') ?? localStorage.getItem('lang') ?? '' } catch { /* private window, or Node */ }
export const settings = { music: 0.5, sfx: 0.8, muted: false, reduced: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, wait: false, pace: 1, /** what has been shown once */ taught: '', lang: ([asked, ...spoken].find((l) => l === 'ca' || l === 'es' || l === 'en') ?? 'en') as Lang }
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) ?? '{}')) } catch { /* private window */ }
{ const l = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lang'); if (l === 'ca' || l === 'es' || l === 'en') settings.lang = l }
export const saveSettings = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* private window */ } }
export const LANGS: readonly Lang[] = ['ca', 'es', 'en']
export const tr = (t: readonly [string, string, string]) => t[LANGS.indexOf(settings.lang)]
