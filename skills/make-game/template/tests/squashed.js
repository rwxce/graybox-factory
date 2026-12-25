// Everything drawn keeps its shape: a canvas painted at one size and shown at another makes every face wide or thin.
// Runs inside the page: `await page.evaluate(squashed)` gives one line for each drawing that is more than 2% off.
// The usual cause: it was measured once, or only when the window changes, and its place changed later because a row
// appeared or a panel opened. A ResizeObserver on that place cures it.
// Something stretched on purpose (a gradient, fog) says so in the page: data-stretch.
export function squashed() {
  const out = [], WORST = 0.02;
  for (const e of document.querySelectorAll("canvas, img, video")) {
    if (e.closest("[data-stretch]") || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const css = getComputedStyle(e), fit = css.objectFit;
    if (fit === "cover" || fit === "contain" || fit === "none" || fit === "scale-down") continue; // the browser keeps the shape
    // The place it was given, before any tilt or scale, which are often on purpose.
    const w = e.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight), h = e.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
    const W = e.naturalWidth ?? e.videoWidth ?? e.width, H = e.naturalHeight ?? e.videoHeight ?? e.height;
    if (w < 16 || h < 16 || !W || !H) continue; // too small to tell: one pixel is already more than 2%
    const off = W / H / (w / h) - 1;
    // Rounding to whole pixels is not squashing.
    if (Math.abs(off) > WORST + 1 / Math.min(w, h, W, H)) out.push(`${e.id ? "#" + e.id : e.className || e.tagName.toLowerCase()} is drawn ${W}x${H} and shown ${Math.round(w)}x${Math.round(h)}`);
  }
  // A 3D picture can fill its canvas well and still be squashed by its camera.
  const aspect = window.__game?.aspect, main = document.querySelector("canvas");
  if (aspect && main?.clientHeight && Math.abs(aspect / (main.clientWidth / main.clientHeight) - 1) > WORST) out.push(`the camera sees ${aspect.toFixed(2)} wide and its canvas is ${(main.clientWidth / main.clientHeight).toFixed(2)}`);
  return out;
}
