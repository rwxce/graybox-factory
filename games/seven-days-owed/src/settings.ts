// What the player chose, kept in the browser.
const KEY = 'seven-days-owed.settings'
export const settings = { music: 0.6, sfx: 0.8, shake: 1, sensitivity: 1, muted: false, reduced: false, varied: false }
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) ?? '{}')) } catch { /* private window */ }
// ?roads=new and ?roads=today set the switch from the address, to play the two weeks side by side.
const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('roads')
if (asked) settings.varied = asked === 'new'
export const saveSettings = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* private window */ } }
