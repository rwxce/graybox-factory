// Language picker: remember the choice (it beats the browser language on the next
// visit to the root page) and land on the same section in the other language.
// The key keeps the project's old name so saved choices survive the rename.
const KEY = "make-games-ai:lang";

// Explicit locale URLs, including shared links to /ca/#games, establish the
// same preference as the picker. Never write it from a game.
function rememberPage() {
  try { localStorage.setItem(KEY, document.documentElement.lang); } catch {}
}
rememberPage();
window.addEventListener("pageshow", event => { if (event.persisted) rememberPage(); });

function currentSection() {
  if (location.hash.length > 1) return location.hash;
  let id = "";
  for (const s of document.querySelectorAll("main section[id]")) {
    if (s.getBoundingClientRect().top <= window.innerHeight * 0.35) id = s.id;
  }
  return id ? `#${id}` : "";
}

for (const a of document.querySelectorAll("a[data-lang]")) {
  a.addEventListener("click", () => {
    try {
      localStorage.setItem(KEY, a.dataset.lang);
    } catch {}
    const url = new URL(a.href);
    url.hash = currentSection();
    a.href = url.href;
  });
}
