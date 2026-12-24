// What is on the picture while you play: wounds, one hint, one line of the story. Nothing else (GAME.md).
import { settings } from "../settings.js";
import { t } from "../strings.js";
export function createHud(root) {
  const wounds = root.querySelector("#wounds"), hint = root.querySelector("#hint"), line = root.querySelector("#line"); let drawn = "", hinted = "", until = 0, lineUntil = 0, queue = [];
  const mark = (s) => s.replace(/[<>&]/g, "").replace(/\{b\}(.*?)\{\/b\}/g, "<b>$1</b>");
  return {
    wounds(n, max) { const k = `${n}/${max}`; if (k === drawn) return; drawn = k; wounds.innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < n ? "cut" : ""}"></i>`).join(""); wounds.setAttribute("aria-label", t("wounds", { n, m: max })); },
    /** One at a time; the same one is not said again while it is there. seconds: how long it stays. */
    hint(key, names = {}, seconds = 0.25) { const s = key ? mark(t(key, Object.fromEntries(Object.entries(names).map(([k, v]) => [k, `{b}${v}{/b}`])))) : ""; if (key && s !== hinted) { hinted = s; hint.innerHTML = s; } if (key) until = Math.max(until, performance.now() + seconds * 1000); },
    clearHint() { until = 0; },
    say(words, who = "", seconds = Math.max(2.6, words.length * 0.062)) { queue.push({ words, who, seconds }); if (queue.length > 2) queue.splice(0, queue.length - 2); },
    update() {
      const now = performance.now(); hint.style.opacity = now < until ? 1 : 0; if (now > until + 400) hinted = "";
      if (now > lineUntil + 250 && queue.length) { const { words, who, seconds } = queue.shift(); line.replaceChildren(); if (who) { const e = document.createElement("em"); e.textContent = who; line.append(e); } line.append(words); lineUntil = now + seconds * 1000; }
      line.style.opacity = now < lineUntil ? 1 : 0;
    },
    clear() { queue = []; lineUntil = 0; until = 0; hint.style.opacity = line.style.opacity = 0; }, get busy() { return performance.now() < lineUntil || queue.length > 0; }, lang: () => settings.lang,
  };
}
