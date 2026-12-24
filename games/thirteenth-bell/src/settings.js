// The player's settings: kept in this browser, read every frame where they apply.
const KEY = "thirteenth-bell.settings"; // fixed: the site writes the language here too
const DEFAULTS = { music: 0.6, sfx: 0.9, shake: 1, sensitivity: 1, invertY: false, calm: false, lang: "" };
export const LANGS = ["ca", "es", "en"];

export const settings = { ...DEFAULTS };
try { Object.assign(settings, JSON.parse((typeof localStorage === "undefined" ? null : localStorage.getItem(KEY)) ?? "{}")); } catch { /* a private window keeps nothing */ }
const asked = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("lang");
if (LANGS.includes(asked)) settings.lang = asked;
if (!LANGS.includes(settings.lang)) settings.lang = (typeof navigator === "undefined" ? [] : navigator.languages ?? []).map((l) => l.slice(0, 2)).find((l) => LANGS.includes(l)) ?? "en";
/** Less movement: the player's switch, or the system's. */
export const calm = () => settings.calm || (typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);

export function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* same */ } }
