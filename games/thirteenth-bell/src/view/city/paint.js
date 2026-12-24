// Painted surfaces, drawn once on canvases in the hand of src/assets/art/wall.webp: flat gouache patches with a thin dark edge, drips, no noise.
import * as THREE from "three";
import { mulberry } from "../ink.js";

const canvas = (w, h = w) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c.getContext("2d", { willReadFrequently: true }); };
const texture = (g, wrap = true) => { const t = new THREE.CanvasTexture(g.canvas); if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t; };
const mix = (a, b, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");

/** A shape with a hand-cut edge through points. */
function cut(g, pts, r, wob) {
  g.beginPath(); const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n], l = Math.hypot(bx - ax, by - ay), k = Math.max(2, Math.round(l / (wob * 5 + 4)));
    for (let j = 0; j < k; j++) { const t = j / k, x = ax + (bx - ax) * t + (r() - 0.5) * wob, y = ay + (by - ay) * t + (r() - 0.5) * wob; if (i || j) g.lineTo(x, y); else g.moveTo(x, y); }
  }
  g.closePath();
}
/** A cloud-edged patch, as a loaded brush leaves it. */
function patch(g, x, y, w, h, r, color, edge) {
  const n = 16, off = Array.from({ length: n }, () => 0.62 + r() * 0.55), pts = off.map((k, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * w * k + Math.sin(a) * w * 0.25, y + Math.sin(a) * h * k]; });
  cut(g, pts, r, 3.5); g.fillStyle = color; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = 0.9; g.stroke(); }
}
function drips(g, x, y, w, h, r, color) {
  g.fillStyle = color; g.beginPath(); g.moveTo(x, y); let p = x;
  while (p < x + w) { const d = 3 + r() * 9, l = h * (r() < 0.35 ? 0.5 + r() * 0.5 : 0.1 + r() * 0.2); g.lineTo(p + d * 0.2, y + l); g.lineTo(p + d * 0.6, y + l); g.lineTo(p + d, y + h * 0.1); p += d; }
  g.lineTo(p, y); g.fill();
}
/** One stone: base, a lit patch, a damp one, the dark foot, chips and its own edge. */
function stone(g, pts, r, [base, light, dark, ink], { wet = 0.4, edge = 2 } = {}) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0;
  g.save(); cut(g, pts, r, 2.4); g.fillStyle = mix(base, r() < 0.5 ? light : dark, r() * 0.35); g.fill(); g.strokeStyle = ink; g.lineWidth = edge; g.stroke(); g.clip();
  for (let i = 0; i < 2; i++) patch(g, x0 + w * (0.15 + r() * 0.7), y0 + h * (0.15 + r() * 0.5), w * (0.16 + r() * 0.24), h * (0.16 + r() * 0.2), r, light, mix(light, dark, 0.7));
  if (r() < 0.7) patch(g, x0 + w * r(), y0 + h * (0.5 + r() * 0.5), w * (0.12 + r() * 0.2), h * (0.15 + r() * 0.2), r, dark, mix(dark, ink, 0.6));
  for (let i = 0; i < 5; i++) patch(g, x0 + w * (i / 4), y1, w * 0.18, h * (0.08 + r() * 0.09), r, dark, mix(dark, ink, 0.6));
  if (r() < wet) drips(g, x0 + w * (0.1 + r() * 0.5), y0, w * 0.28, h, r, dark);
  g.strokeStyle = mix(base, ink, 0.6); g.lineWidth = 1;
  for (let i = 0; i < 2; i++) if (r() < 0.6) { g.beginPath(); let x = x0 + w * r(), y = y0 + h * r(); g.moveTo(x, y); for (let j = 0; j < 4; j++) g.lineTo((x += (r() - 0.5) * w * 0.16), (y += r() * h * 0.12)); g.stroke(); }
  g.restore();
}
/** Draws a thing on a tile that repeats: again over every border it crosses. */
const tiled = (g, size, seed, x0, x1, y0, y1, draw) => { for (const dx of [0, -size, size]) for (const dy of [0, -size, size]) if (x1 + dx > -4 && x0 + dx < size + 4 && y1 + dy > -4 && y0 + dy < size + 4) { g.save(); g.translate(dx, dy); draw(mulberry(seed)); g.restore(); } };

/** A stand-in for the hand-painted wall, if the file is not there. */
export function wall(size = 1024) {
  const g = canvas(size), r = mulberry(3), rows = 8, h = size / rows; g.fillStyle = "#0f2932"; g.fillRect(0, 0, size, size);
  for (let j = 0; j < rows; j++) { let x = r() * 80; const start = x; while (x < size + start - 60) { let w = 150 + r() * 210; if (size + start - x - w < 120) w = size + start - x; const a = x + 5, b = x + w - 5, y = j * h + 5; tiled(g, size, j * 50 + Math.round(x), a, b, y, y + h - 10, (q) => stone(g, [[a + 8, y], [b - 8, y + 2], [b, y + 10], [b - 1, y + h - 18], [b - 9, y + h - 10], [a + 7, y + h - 11], [a, y + h - 20], [a + 1, y + 8]], q, ["#6b8483", "#7f9c99", "#335f63", "#10262e"])); x += w; } }
  return texture(g);
}

/** Flagstones, about 0.6 m each over 3.2 m. Alpha is how high the stone stands: 0 in the joints. */
export function cobbles(size = 1024) {
  const g = canvas(size), high = canvas(size), r = mulberry(11), rows = 6, h = size / rows; g.fillStyle = "#0c2029"; g.fillRect(0, 0, size, size); high.fillStyle = "#000"; high.fillRect(0, 0, size, size);
  const bend = (x, y) => [x + Math.sin((y / size) * Math.PI * 4) * 12, y + Math.sin((x / size) * Math.PI * 6) * 13 + Math.sin((x / size) * Math.PI * 2 + 1) * 11];
  for (let j = 0; j < rows; j++) {
    const n = 4 + Math.floor(r() * 3), cuts = Array.from({ length: n }, (_, i) => (i + (r() - 0.5) * 0.45) * (size / n) + (j % 2) * 60);
    for (let i = 0; i < n; i++) {
      const a = cuts[i] + 6, b = (i + 1 < n ? cuts[i + 1] : cuts[0] + size) - 6, t = j * h + 6, u = t + h - 12, k = () => (r() - 0.5) * 16, c = 14 + r() * 16;
      const pts = [[a + c, t + k() / 2], [(a + b) / 2, t + k() / 2], [b - c, t + k() / 2], [b, t + c], [b + k() / 2, u - c], [b - c, u + k() / 2], [(a + b) / 2, u + k() / 2], [a + c, u + k() / 2], [a, u - c], [a + k() / 2, t + c]].map(([x, y]) => bend(x, y)), tone = Math.round(150 + r() * 105);
      tiled(g, size, j * 40 + i, a - 40, b + 40, t - 40, u + 40, (q) => stone(g, pts, q, ["#4f6a6c", "#6d8a88", "#2a4c53", "#0a1c24"], { wet: 0, edge: 3 }));
      tiled(high, size, j * 40 + i, a - 40, b + 40, t - 40, u + 40, (q) => { cut(high, pts, q, 2.4); high.fillStyle = `rgb(${tone},0,0)`; high.fill(); for (let e = 0; e < 5; e++) { high.strokeStyle = `rgba(${tone * 0.4 + 10 * e},0,0,0.35)`; high.lineWidth = 18 - e * 3; high.stroke(); } });
    }
  }
  const out = g.getImageData(0, 0, size, size), up = high.getImageData(0, 0, size, size).data, data = new Uint8Array(out.data.length);
  for (let i = 0; i < data.length; i += 4) { data[i] = out.data[i]; data[i + 1] = out.data[i + 1]; data[i + 2] = out.data[i + 2]; data[i + 3] = up[i]; }
  const t = new THREE.DataTexture(data, size, size); Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true }); return t;
}

/** Slates over 3 m, the lower edge of each row cut by hand. */
export function slates(size = 1024) {
  const g = canvas(size), r = mulberry(21), rows = 9, h = size / rows; g.fillStyle = "#13262f"; g.fillRect(0, 0, size, size);
  for (let j = 0; j < rows; j++) { const n = 9, w = size / n, shift = (j % 2) * w * 0.5; for (let i = 0; i < n; i++) { const a = i * w + shift + 1.5 + r() * 5, b = (i + 1) * w + shift - 1.5 - r() * 5, y = j * h - 2, u = y + h + (r() < 0.12 ? -26 : (r() - 0.5) * 15), gone = r() < 0.035; tiled(g, size, j * 30 + i + 900, a, b, y, u, (q) => gone ? (g.fillStyle = "#0b1822", g.fillRect(a, y, b - a, h)) : stone(g, [[a, y], [b, y], [b, u - 5], [b - 8, u], [a + 8, u + 2], [a, u - 6]], q, ["#4e6470", "#6c8690", "#2b434f", "#0b1a23"], { wet: 0.25 })); } }
  return texture(g);
}

/** One bay of the great wall: 16 m wide, 32 high. A blind arch between two piers, courses, long stains. */
export function rampart(w = 512, h = 1024) {
  const g = canvas(w, h), r = mulberry(31); g.fillStyle = "#4d666b"; g.fillRect(0, 0, w, h);
  const courses = (x0, x1, y0, y1, c) => { for (let y = y0; y < y1; y += 21) for (let x = x0 - (Math.round(y / 21) % 2) * 22; x < x1; x += 44) { g.fillStyle = mix(c, r() < 0.5 ? "#2f4b53" : "#7b9695", r() * 0.28); g.fillRect(Math.max(x0, x), y, Math.min(43, x1 - x), 20); } };
  courses(0, w, 0, h, "#546d71");
  g.save(); g.beginPath(); g.moveTo(96, h); g.lineTo(96, 330); g.bezierCurveTo(100, 130, 412, 130, 416, 330); g.lineTo(416, h); g.closePath(); g.clip(); courses(96, 416, 130, h, "#2b454d"); g.fillStyle = "rgba(9,24,34,0.4)"; g.beginPath(); g.moveTo(96, h); g.lineTo(96, 330); g.bezierCurveTo(100, 130, 412, 130, 416, 330); g.lineTo(380, 360); g.bezierCurveTo(376, 190, 150, 190, 150, 360); g.lineTo(150, h); g.fill(); g.restore();
  g.strokeStyle = "#0f2630"; g.lineWidth = 5; g.beginPath(); g.moveTo(96, h); g.lineTo(96, 330); g.bezierCurveTo(100, 130, 412, 130, 416, 330); g.lineTo(416, h); g.stroke(); g.strokeStyle = "#8fa9a6"; g.lineWidth = 3; g.beginPath(); g.moveTo(88, 340); g.bezierCurveTo(92, 118, 420, 118, 424, 340); g.stroke();
  for (let i = 0; i < 12; i++) drips(g, r() * w, 40 + r() * 60, 30 + r() * 40, 160 + r() * 420, r, "rgba(24,52,62,0.55)");
  g.fillStyle = "#8aa3a0"; g.fillRect(0, 0, w, 14); g.fillStyle = "#1b323b"; g.fillRect(0, 14, w, 12); for (let x = 8; x < w; x += 32) { g.fillStyle = "#1b323b"; g.fillRect(x, 26, 13, 16); }
  return texture(g);
}

/** Vesper along the top of the wall: roofs against the sky and the few windows still warm. Alpha cuts it. */
export function vesper(w = 2048, h = 256) {
  const g = canvas(w, h), r = mulberry(41), lights = [];
  for (const [far, tone, tall] of [[1, "#2a4752", 170], [0, "#1a323d", 112]]) {
    let x = -10; while (x < w) {
      const k = 34 + r() * 62, t = tall * (0.4 + r() * 0.62), tower = r() < 0.1, y = h - (tower ? tall * 1.32 : t), a = tower ? 24 : k; g.fillStyle = mix(tone, "#4d6a70", r() * 0.18); g.fillRect(x, y, a, h);
      g.beginPath(); if (r() < 0.6 || tower) { g.moveTo(x - 4, y + 1); g.lineTo(x + a / 2, y - 16 - r() * 22); g.lineTo(x + a + 4, y + 1); } else { g.moveTo(x - 4, y + 1); g.lineTo(x + 7, y - 15); g.lineTo(x + a - 7, y - 15); g.lineTo(x + a + 4, y + 1); } g.fillStyle = mix(tone, "#0b1622", 0.35); g.fill(); g.strokeStyle = "#86a19f"; g.lineWidth = 1.5; g.stroke(); if (r() < 0.5) g.fillRect(x + a * 0.7, y - 28, 7, 24);
      for (let i = 0; i < a / 13; i++) for (let j = 0; j < (h - y) / 22; j++) if (r() < 0.24) lights.push([x + 5 + i * 13, y + 9 + j * 22, 7, 11]); x += a * (far ? 0.9 : 1.05);
    }
  }
  for (const [x, y, a, b] of lights) { g.fillStyle = r() < 0.4 ? "#ffd58a" : "#ffab3d"; g.fillRect(x, y, a, b); }
  const t = texture(g); t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

/** The painted sky, all the way round and up to the zenith: r how much cloud (in flat steps), g its moonlit edge. */
export function clouds(w = 2048, h = 512) {
  const g = canvas(w, h), r = mulberry(55); g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
  const south = [[-0.035, 0.7, 190], [0.03, 0.645, 230], [0.075, 0.73, 150], [-0.085, 0.63, 210], [0.0, 0.52, 170]]; // over the wall: x runs west to east there
  for (let i = 0; i < 36; i++) {
    const own = south[i], y = h * (own ? own[1] : 0.2 + 0.72 * Math.pow(r(), 0.8)), x = own ? (own[0] * w + w) % w : r() * w, long = own ? own[2] * (w / 2048) : (70 + r() * 230) * (w / 2048) * (0.5 + y / h * 0.7), tall = long * (0.09 + r() * 0.08), seed = Math.round(r() * 1e6);
    const lobes = Array.from({ length: 13 }, () => { const u = r() * 2 - 1; return [u * long, -(1 - u * u) * tall * (0.5 + r() * 1.1), tall * (0.35 + r() * 0.6) * (1.15 - Math.abs(u) * 0.7)]; });
    for (const dx of [0, -w, w]) for (const [grow, dy, color] of [[1, 0, "rgb(125,190,0)"], [1, 2.4, "rgb(150,60,0)"], [0.96, 12, "rgb(205,0,0)"]]) { const q = mulberry(seed); g.fillStyle = color; g.beginPath(); for (const [a, b, s] of lobes) { const m = 12; for (let k = 0; k <= m; k++) { const t = (k / m) * Math.PI * 2, z = s * grow * (0.86 + q() * 0.26), px = x + dx + a + Math.cos(t) * z * 1.9, py = y + b + dy + Math.sin(t) * z * (Math.sin(t) > 0 ? 0.42 : 1); if (k) g.lineTo(px, py); else g.moveTo(px, py); } } g.fill(); }
  }
  const t = texture(g); t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
