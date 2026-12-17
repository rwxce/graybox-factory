// Turns a game sheet (PDF) into files an agent can work with: the text, a picture of every page, and every
// drawing as its own file, named from its section and caption (CHAR-001 + "Silueta A" -> char-001-silueta-a.png).
//   npm install --no-save pdfjs-dist@6.5.438
//   node read-sheet.mjs sheet.pdf design
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const [pdf, out = "design"] = process.argv.slice(2);
if (!pdf) throw new Error("usage: node read-sheet.mjs sheet.pdf [output folder]");
const pdfjs = dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json"));
for (const dir of ["pages", "images"]) mkdirSync(join(out, dir), { recursive: true });

const slug = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const save = (path, dataUrl) => writeFileSync(path, Buffer.from(dataUrl.split(",")[1], "base64"));

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  // Nothing leaves this computer: the made-up address is answered from disk, and everything else is blocked.
  await page.route("**/*", (route) => {
    const { hostname, pathname } = new URL(route.request().url());
    if (hostname !== "sheet.local") return route.abort();
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html>" });
    if (pathname === "/sheet.pdf") return route.fulfill({ contentType: "application/pdf", body: readFileSync(resolve(pdf)) });
    return route.fulfill({ contentType: pathname.endsWith(".mjs") ? "text/javascript" : "application/octet-stream", body: readFileSync(join(pdfjs, pathname)) });
  });
  await page.goto("https://sheet.local/");
  const count = await page.evaluate(async () => {
    const lib = await import("/build/pdf.mjs");
    lib.GlobalWorkerOptions.workerSrc = "/build/pdf.worker.mjs";
    window.lib = lib;
    window.doc = await lib.getDocument({ url: "/sheet.pdf", wasmUrl: "/wasm/", standardFontDataUrl: "/standard_fonts/", cMapUrl: "/cmaps/" }).promise;
    return window.doc.numPages;
  });

  let section = "sheet";
  const text = [];
  const used = new Map();
  for (let n = 1; n <= count; n++) {
    const { lines, images, picture } = await page.evaluate(async (number) => {
      const SCALE = 3;
      const { lib, doc } = window;
      const sheet = await doc.getPage(number);
      const view = sheet.getViewport({ scale: 1 });
      const large = sheet.getViewport({ scale: SCALE });
      const canvas = new OffscreenCanvas(Math.ceil(large.width), Math.ceil(large.height));
      await sheet.render({ canvas: null, canvasContext: canvas.getContext("2d"), viewport: large }).promise;
      const url = async (c) => {
        const bytes = new Uint8Array(await (await c.convertToBlob({ type: "image/png" })).arrayBuffer());
        let s = "";
        for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
        return `data:image/png;base64,${btoa(s)}`;
      };

      // Text: pieces on the same baseline make a line; a wide gap is a new column.
      const pieces = (await sheet.getTextContent()).items.filter((i) => i.str?.trim()).map((i) => {
        const [, , , , x, y] = lib.Util.transform(view.transform, i.transform);
        return { text: i.str, x, y, w: i.width, size: Math.hypot(i.transform[2], i.transform[3]) };
      });
      const lines = [];
      for (const p of pieces.sort((a, b) => a.y - b.y || a.x - b.x)) {
        const line = lines.find((l) => Math.abs(l.y - p.y) < p.size * 0.35);
        if (line) line.pieces.push(p);
        else lines.push({ y: p.y, pieces: [p] });
      }
      for (const line of lines) {
        line.pieces.sort((a, b) => a.x - b.x);
        line.size = Math.max(...line.pieces.map((p) => p.size));
        line.cells = [];
        let end = null;
        for (const p of line.pieces) {
          const gap = end === null ? Infinity : p.x - end;
          if (gap > p.size * 1.5) line.cells.push({ x: p.x, text: p.text });
          else line.cells.at(-1).text += (gap > p.size * 0.15 ? " " : "") + p.text;
          end = p.x + p.w;
        }
        delete line.pieces;
      }

      // Drawings: follow the page's transforms to where each picture is painted.
      const { fnArray, argsArray } = await sheet.getOperatorList();
      const { OPS, Util } = lib;
      let matrix = view.transform;
      const stack = [];
      const boxes = [];
      const paints = [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject];
      fnArray.forEach((fn, i) => {
        if (fn === OPS.save || fn === OPS.paintFormXObjectBegin) stack.push(matrix);
        if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) matrix = stack.pop() ?? matrix;
        if (fn === OPS.transform) matrix = Util.transform(matrix, argsArray[i]);
        if (fn === OPS.paintFormXObjectBegin && argsArray[i][0]) matrix = Util.transform(matrix, argsArray[i][0]);
        if (!paints.includes(fn)) return;
        const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => [matrix[0] * x + matrix[2] * y + matrix[4], matrix[1] * x + matrix[3] * y + matrix[5]]);
        const [x0, x1] = [Math.min(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[0]))];
        const [y0, y1] = [Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[1]))];
        if (x1 - x0 > 40 && y1 - y0 > 40) boxes.push({ x0, x1, y0, y1 });
      });
      const images = [];
      for (const b of boxes) {
        const cut = new OffscreenCanvas(Math.round((b.x1 - b.x0) * SCALE), Math.round((b.y1 - b.y0) * SCALE));
        cut.getContext("2d").drawImage(canvas, -b.x0 * SCALE, -b.y0 * SCALE);
        images.push({ ...b, data: await url(cut) });
      }
      return { lines, images, picture: await url(canvas) };
    }, n);

    const number = String(n).padStart(2, "0");
    save(join(out, "pages", `${number}.png`), picture);
    const body = [...lines].sort((a, b) => a.size - b.size)[Math.floor(lines.length / 2)]?.size ?? 0;
    const idOf = (line) => line.cells.map((c) => c.text).join(" ").match(/\bID:\s*([A-Z]+-\d+)/)?.[1].toLowerCase();
    const rows = lines.map((line) => ({ y: line.y, id: idOf(line), text: (line.size > body * 1.35 ? "## " : "") + line.cells.map((c) => c.text.trim()).join(" | ") }));
    for (const image of images) {
      const id = rows.filter((r) => r.id && r.y < image.y0).at(-1)?.id ?? section;
      const caption = lines.filter((l) => l.y > image.y1 && l.y < image.y1 + 30).flatMap((l) => l.cells).find((c) => c.x > image.x0 - 8 && c.x < image.x1)?.text;
      let name = `${id}-${caption ? slug(caption) : `page-${number}`}`;
      used.set(name, (used.get(name) ?? 0) + 1);
      if (used.get(name) > 1) name += `-${used.get(name)}`;
      save(join(out, "images", `${name}.png`), image.data);
      rows.push({ y: image.y0, text: `![${caption?.trim() ?? ""}](images/${name}.png)` });
    }
    section = rows.filter((r) => r.id).at(-1)?.id ?? section;
    text.push(`<!-- page ${n} -->`, ...rows.sort((a, b) => a.y - b.y).map((r) => r.text), "");
  }
  writeFileSync(join(out, "sheet.md"), `${text.join("\n")}\n`);
  console.log(`${count} pages, ${[...used.values()].reduce((a, b) => a + b, 0)} drawings -> ${out}/`);
} finally {
  await browser.close();
}
