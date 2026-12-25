// What is on the picture while you play: wounds, one hint, one line of the story. The stroke of the bell for some seconds each time it rings, and for good once the water rises (GAME.md).
import { settings } from "../settings.js";
import { t } from "../strings.js";
// Her sash, a strip for each wound she can still take. A wound tears one off.
const WHOLE = '<svg viewBox="0 0 22 46"><path d="M6 3c5-2 8 0 9 3 1 9-3 13-2 21 0 6 3 9 3 15l-4-3-2 5-3-5-3 3c2-7-1-10-1-17C3 17 7 12 6 3z"/><path class="fold" d="M9 7c1 8-3 13-2 20 0 5 1 7 1 10"/></svg>', CUT = '<svg class="cut" viewBox="0 0 22 46"><path d="M6 3c5-2 8 0 9 3 0 3 0 5-1 8l-3-3-1 5-3-4-2 3c0-4 2-7 1-12z"/></svg>';
export function createHud(root) {
  const wounds = root.querySelector("#wounds"), hint = root.querySelector("#hint"), line = root.querySelector("#line"), hold = root.querySelector("#hold"), kept = root.querySelector("#kept"), bell = root.querySelector("#strokes"); let rung = "", rings = 0, drawn = "", hinted = "", until = 0, told = 0, lineUntil = 0, queue = [];
  const mark = (s) => s.replace(/[<>&]/g, "").replace(/\{b\}(.*?)\{\/b\}/g, "<b>$1</b>");
  return {
    wounds(n, max) { const k = `${n}/${max}`; if (k === drawn) return; drawn = k; wounds.innerHTML = Array.from({ length: max }, (_, i) => (i < n ? CUT : WHOLE)).join(""); wounds.setAttribute("aria-label", t("wounds", { n, m: max })); },
    /** The bell as a row of thirteen: whoever does not count, or plays without sound, sees how much of the night is left. */
    strokes(n, stay) { const k = `${n}/${settings.lang}`; if (k !== rung) { rung = k; rings = performance.now() + 5000; bell.replaceChildren(t(stay ? "strokeBack" : "strokeOf", { n }), ...[Object.assign(document.createElement("span"), { innerHTML: Array.from({ length: 13 }, (_, i) => `<i class="${i < n ? "on" : ""}${i >= 8 ? " late" : ""}"></i>`).join("") })]); } bell.style.opacity = n > 0 && (stay || performance.now() < rings) ? 1 : 0; },
    /** Only while it matters: hunted, or hurt. */
    danger(on) { wounds.classList.toggle("shown", !!on); },
    /** One at a time; the same one is not said again while it is there. seconds: how long it stays. */
    hint(key, names = {}, seconds = 0.25) { const s = key ? mark(t(key, Object.fromEntries(Object.entries(names).map(([k, v]) => [k, `{b}${v}{/b}`])))) : ""; const fresh = key && s !== hinted; if (fresh) { hinted = s; hint.innerHTML = s; line.style.setProperty("--under-hint", `${hint.offsetHeight}px`); } if (key) { const now = performance.now(), end = now + seconds * 1000; until = fresh ? end : Math.max(until, end); if (seconds >= 0.9) told = end; else if (fresh) told = 0; } },
    /** Is an answer to something the player did still on the picture? */
    get told() { return performance.now() < told; },
    /** How much of a held action is done, 0 to 1. */
    hold(k) { hold.style.opacity = k > 0 ? 1 : 0; if (k > 0) hold.firstElementChild.style.scale = `${Math.min(1, k)} 1`; },
    /** A point to come back to. */
    saved() { kept.textContent = t("kept"); kept.getAnimations().forEach((a) => a.cancel()); kept.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], 2600); },
    cut() { queue = []; lineUntil = Math.min(lineUntil, performance.now()); },
    clearHint() { until = 0; },
    say(words, who = "", seconds = Math.max(2.6, words.length * 0.062)) { queue.push({ words, who, seconds }); if (queue.length > 2) queue.splice(0, queue.length - 2); },
    update() {
      const now = performance.now(); hint.style.opacity = now < until ? 1 : 0; if (now > until + 400) hinted = "";
      if (now > lineUntil + 250 && queue.length) { const { words, who, seconds } = queue.shift(); line.replaceChildren(); if (who) { const e = document.createElement("em"); e.textContent = who; line.append(e); } line.append(words); lineUntil = now + seconds * 1000; }
      line.style.opacity = now < lineUntil ? 1 : 0;
    },
    clear() { queue = []; lineUntil = 0; until = told = 0; hint.style.opacity = line.style.opacity = 0; }, get busy() { return performance.now() < lineUntil || queue.length > 0; }, lang: () => settings.lang,
  };
}
