// Only unprefixed entry pages load this script. Keep deep links intact.
(function () {
  let saved;
  try { saved = localStorage.getItem("make-games-ai:lang"); } catch {}
  const candidates = [saved, ...(navigator.languages || []), navigator.language];
  const lang = candidates.map(value => (value || "").toLowerCase().split("-")[0])
    .find(code => ["ca", "es", "en"].includes(code)) || "en";
  const page = document.currentScript.dataset.page;
  const root = page.endsWith("/") ? "../" : "./";
  location.replace(root + lang + "/" + page + location.search + location.hash);
})();
