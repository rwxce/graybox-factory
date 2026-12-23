// What the player chose, kept in the browser.
export type Lang = 'ca' | 'es' | 'en'
const KEY = 'loaded.settings', first = (navigator.language || 'en').slice(0, 2)
export const settings = { music: 0.6, sfx: 0.8, shake: 1, muted: false, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, lang: (first === 'ca' || first === 'es' ? first : 'en') as Lang }
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) ?? '{}')) } catch { /* private window */ }
export const saveSettings = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* private window */ } }
