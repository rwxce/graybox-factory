// What the player chose, kept in the browser.
const KEY = 'seven-days-owed.settings'
export const settings = { music: 0.6, sfx: 0.8, shake: 1, sensitivity: 1, muted: false, reduced: false }
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) ?? '{}')) } catch { /* private window */ }
export const saveSettings = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* private window */ } }
