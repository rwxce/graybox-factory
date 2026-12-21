// The player's settings: kept in this browser, read every frame where they apply.
const KEY = "my-game-settings"; // rename per game, so two games on one site keep their own
const DEFAULTS = { music: 0.6, sfx: 0.9, shake: 1, sensitivity: 1, invertY: false };

export const settings = { ...DEFAULTS };
try {
  Object.assign(settings, JSON.parse(localStorage.getItem(KEY) ?? "{}"));
} catch {}

export function saveSettings() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {}
}
