import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// A made-up sheet, printed the way the game-factory site does it: sections with an ID, and captioned drawings.
const drawing = (color, w = 600, h = 360) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${color}"/></svg>`)}`;

test("a game sheet in PDF becomes text and named drawings", async ({ page }, info) => {
  await page.setContent("<canvas width=600 height=360></canvas>");
  const png = (color) => page.evaluate((c) => {
    const canvas = document.querySelector("canvas");
    const g = canvas.getContext("2d");
    g.fillStyle = c;
    g.fillRect(0, 0, 600, 360);
    return canvas.toDataURL("image/png");
  }, color);
  const [red, green, blue] = [await png("#ff0000"), await png("#00ff00"), await png("#0000ff")];
  const figure = (src, caption) => `<figure><img src="${src}"><figcaption>${caption}</figcaption></figure>`;
  await page.setContent(`<style>body{font:14px/1.5 sans-serif;letter-spacing:.02em}h2{font-size:26px;break-before:page}small{font-size:11px}
    .g{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:0}img{width:100%;border-radius:12px}figcaption{font-size:11px}td{padding:4px 30px 4px 0}</style>
    <h1>Illa de prova</h1><p>Només és cànon el que han aprovat dues persones.</p>
    <h2>06 · Personatge</h2><small>ID: CHAR-001 · Estat: en revisió</small><p>La fletxa i l'ocell viuen al penya-segat.</p>
    <div class="g">${figure(red, "Silueta A")}${figure(green, "Emoció 1")}</div>
    <h2>09 · Jugabilitat</h2><small>ID: MECH-001 · Estat: en revisió</small>
    <table><tr><td>Regla</td><td>Emoció</td></tr><tr><td>la marea puja cada 3 minuts</td><td>urgència</td></tr></table>
    ${figure(blue, "Storyboard: vinyetes 1–4")}${figure(drawing("#ffcc00"), "Guió de color")}`);
  const pdf = info.outputPath("sheet.pdf");
  writeFileSync(pdf, await page.pdf({ format: "A4", printBackground: true, margin: { top: "40px", left: "40px", right: "40px", bottom: "40px" } }));
  const out = info.outputPath("design");
  console.log(execFileSync("node", [join(import.meta.dirname, "../skills/make-game/kit/read-sheet.mjs"), pdf, out], { encoding: "utf8" }).trim());

  const text = readFileSync(join(out, "sheet.md"), "utf8");
  for (const line of ["## 06 · Personatge", "ID: CHAR-001 · Estat: en revisió", "La fletxa i l'ocell viuen al penya-segat.", "la marea puja cada 3 minuts | urgència", "![Silueta A](images/char-001-silueta-a.png)"]) {
    expect(text).toContain(line);
  }
  expect(readdirSync(join(out, "pages"))).toEqual(["01.png", "02.png", "03.png"]);
  expect(readdirSync(join(out, "images")).sort()).toEqual(expect.arrayContaining(["char-001-emocio-1.png", "char-001-silueta-a.png", "mech-001-storyboard-vinyetes-1-4.png"]));

  // Each file holds its own drawing.
  const middle = (name) => page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const c = new OffscreenCanvas(image.width, image.height);
    c.getContext("2d").drawImage(image, 0, 0);
    return [...c.getContext("2d").getImageData(image.width / 2, image.height / 2, 1, 1).data.slice(0, 3)];
  }, `data:image/png;base64,${readFileSync(join(out, "images", name)).toString("base64")}`);
  expect(await middle("char-001-silueta-a.png")).toEqual([255, 0, 0]);
  expect(await middle("char-001-emocio-1.png")).toEqual([0, 255, 0]);
  expect(await middle("mech-001-storyboard-vinyetes-1-4.png")).toEqual([0, 0, 255]);
// Vector drawings are not separate pictures; the caption and the page picture still show them.
  expect(text).toContain("Guió de color");
});
