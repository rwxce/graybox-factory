// Each game is one file with its icon inside, as a data address. Chrome drops an address over 2 MB without a word, and the tab
// is left with no icon (LOADED, December 2026). No headless browser asks for tab icons, so the size is looked at here.
import { expect, test } from "@playwright/test";
import { readdirSync } from "node:fs";

for (const game of readdirSync(new URL("../games", import.meta.url), { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name)) {
  test(`${game} has a tab icon that Chrome accepts`, async ({ page, request }) => {
    const html = await (await request.get(`/ca/${game}/`)).text();
    const link = html.match(/<link\b[^>]*\brel="(?:shortcut )?icon"[^>]*>/)?.[0] ?? "";
    const href = link.match(/\bhref="([^"]+)"/)?.[1] ?? "";
    expect(href.slice(0, 11)).toBe("data:image/");
    expect(href.length).toBeLessThan(1_000_000);
    const width = await page.evaluate((src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth); i.onerror = () => ok(0); i.src = src; }), href);
    expect(width).toBeGreaterThanOrEqual(32);
  });
}
