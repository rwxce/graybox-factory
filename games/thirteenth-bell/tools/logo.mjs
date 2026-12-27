// The finished logo from Codex's take: a white speck painted over with the letter's own colour, cut to its edges, scaled.   node tools/logo.mjs
import { chromium } from "@playwright/test";
import { quiet } from "../../../skills/make-game/template/dev/quiet.mjs";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const src = "data:image/png;base64," + readFileSync("design/art/takes/logo-1.png").toString("base64"), b = await quiet(chromium).launch(), p = await b.newPage();
const out = await p.evaluate(async (src) => {
  const i = new Image(); i.src = src; await i.decode();
  const c = Object.assign(document.createElement("canvas"), { width: i.width, height: i.height }), g = c.getContext("2d"); g.drawImage(i, 0, 0);
  g.drawImage(c, 1266, 308, 20, 28, 1266, 274, 20, 28); const n = 640; // the speck near the top of the H, under a piece of the same letter
  const all = g.getImageData(0, 0, c.width, c.height).data; let l = 1e9, t = 1e9, r = 0, m = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (all[(y * c.width + x) * 4 + 3] > 24) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); m = Math.max(m, y); }
  const w = r - l + 9, h = m - t + 9, k = 1200 / w, o = Object.assign(document.createElement("canvas"), { width: 1200, height: Math.round(h * k) }); const q = o.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(c, l - 4, t - 4, w, h, 0, 0, o.width, o.height);
  const z = Object.assign(document.createElement("canvas"), { width: 480, height: 360 }), zz = z.getContext("2d"); zz.fillStyle = "#0f2733"; zz.fillRect(0, 0, 480, 360); zz.drawImage(c, 1217, 260, 120, 90, 0, 0, 480, 360);
  return { url: o.toDataURL(), zoom: z.toDataURL(), n, size: [o.width, o.height] };
}, src);
writeFileSync("shots/logo-cut.png", Buffer.from(out.url.split(",")[1], "base64")); writeFileSync("shots/blot.png", Buffer.from(out.zoom.split(",")[1], "base64")); await b.close();
execFileSync("cwebp", ["-quiet", "-q", "88", "shots/logo-cut.png", "-o", "src/assets/art/logo.webp"]); console.log(out.n, "pixels mended", out.size.join("x"));
