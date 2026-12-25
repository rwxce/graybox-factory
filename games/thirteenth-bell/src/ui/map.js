// The map: a hand's plan of the streets that are dry tonight, and only those, as large as the screen lets them be. The Archive marks the homes with embers, the Harbour the Drowned.
import { BLOCKS, EXIT, HOMES, ROPES, SPACES } from "../sim/map.js";
const SEA = "#0d1d29", STREET = "#2f6070", WALL = "#8fb8b2", ROOM = "#17303d", LIGHT = "#ffab3d", PALE = "#f0e7d3", INK = "#14100f", RED = "#c22f45";
const MARGIN = 20, MOST = 12; // fixed: pixels of sea round the streets; and the most pixels a metre is worth, or the first street is a corridor

// ---- the marks, in pixels of the screen: the same size whatever the scale. The words under the map wear the same ones ----
const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); };
const MARKS = {
  /** a: where she looks, in the paper. */
  you(g, x, y, a = -Math.PI / 2, cone = 0) {
    g.save(); g.translate(x, y); g.rotate(a);
    if (cone) { const glow = g.createRadialGradient(0, 0, 8, 0, 0, cone); glow.addColorStop(0, "rgba(240,231,211,.62)"); glow.addColorStop(1, "rgba(240,231,211,0)"); g.fillStyle = glow; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, cone, -0.6, 0.6); g.closePath(); g.fill(); }
    g.beginPath(); g.moveTo(16, 0); g.lineTo(-9, 8); g.lineTo(-5, 0); g.lineTo(-9, -8); g.closePath(); g.lineJoin = "round"; g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.strokeStyle = PALE; g.lineWidth = 3; g.stroke(); g.fillStyle = RED; g.fill(); g.restore();
  },
  /** Steps going up. */
  out(g, x, y) { circle(g, x, y, 11); g.fillStyle = PALE; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(x - 6, y + 5); for (const [i, j] of [[-2.5, 5], [-2.5, 1.5], [1, 1.5], [1, -2], [4.5, -2], [4.5, -5.5]]) g.lineTo(x + i, y + j); g.lineWidth = 2.4; g.stroke(); },
  /** A rope with its knots. */
  rope(g, x, y) { circle(g, x, y, 11); g.fillStyle = PALE; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x, y + 8); for (const k of [-4, 0.5, 5]) { g.moveTo(x - 3.5, y + k + 1.2); g.lineTo(x + 3.5, y + k - 1.2); } g.lineWidth = 2.2; g.stroke(); },
  foe(g, x, y) { circle(g, x, y, 5.5); g.fillStyle = PALE; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); },
  spared(g, x, y) { circle(g, x, y, 5); g.strokeStyle = INK; g.lineWidth = 4.5; g.stroke(); g.strokeStyle = PALE; g.lineWidth = 2; g.stroke(); },
  ember(g, x, y) { g.fillStyle = LIGHT; g.fillRect(x - 8, y - 8, 16, 16); g.strokeStyle = PALE; g.lineWidth = 1.5; g.strokeRect(x - 8, y - 8, 16, 16); circle(g, x, y, 2.8); g.fillStyle = INK; g.fill(); },
  own(g, x, y) { g.fillStyle = LIGHT; g.fillRect(x - 8, y - 8, 16, 16); g.strokeStyle = PALE; g.lineWidth = 1.5; g.strokeRect(x - 8, y - 8, 16, 16); },
};
const paper = (canvas, w, h) => { const sharp = Math.min(3, devicePixelRatio || 1); Object.assign(canvas, { width: Math.round(w * sharp), height: Math.round(h * sharp) }); Object.assign(canvas.style, { width: `${w}px`, height: `${h}px` }); const g = canvas.getContext("2d"); g.scale(sharp, sharp); return g; };
/** One mark alone, for the words that say what it is. */
export function drawMark(canvas, kind) { MARKS[kind](paper(canvas, 28, 28), 14, 14); return canvas; }

/** room: the pixels there are for it, and least, how wide it is at least. Gives back the marks that are on it. */
export function drawMap(canvas, { night, homes, foes, player, archive, harbour, ropewalk, own }, room, words = {}) {
  const dry = (s) => s.night <= night, streets = SPACES.filter(dry), doors = HOMES.filter(dry), all = [...streets, ...doors.map((h) => h.room)], marks = new Set();
  const x0 = Math.min(...all.map((r) => r.x[0])), x1 = Math.max(...all.map((r) => r.x[1])), z0 = Math.min(...all.map((r) => r.z[0])), z1 = Math.max(...all.map((r) => r.z[1]));
  const upright = room.h > room.w; // north is up on an upright phone and to the left on a wide screen, every night the same, so that the city never turns round in the hand
  const [wide, tall] = upright ? [x1 - x0, z1 - z0] : [z1 - z0, x1 - x0], k = Math.min(MOST, (room.w - 2 * MARGIN) / wide, (room.h - 2 * MARGIN) / tall), W = Math.round(Math.min(room.w, Math.max(wide * k + 2 * MARGIN, room.least ?? 250))), H = Math.round(Math.min(room.h, tall * k + 2 * MARGIN)), g = paper(canvas, W, H);
  const left = (W - wide * k) / 2, top = (H - tall * k) / 2, at = (x, z) => (upright ? [left + (x - x0) * k, top + (z - z0) * k] : [left + (z - z0) * k, top + (x1 - x) * k]);
  g.fillStyle = SEA; g.fillRect(0, 0, W, H); g.strokeStyle = "rgba(127,168,163,.13)"; g.lineWidth = 1.2;
  for (let i = 0; i * 15 < H + 10; i++) { g.beginPath(); for (let x = 0; x <= W; x += 10) g.lineTo(x, 6 + i * 15 + Math.sin(x * 0.035 + i * 1.7) * 3); g.stroke(); }
  const box = (r, fill, line, thick = 1.5) => { const [ax, ay] = at(r.x[0], r.z[0]), [bx, by] = at(r.x[1], r.z[1]), q = [Math.min(ax, bx), Math.min(ay, by), Math.abs(ax - bx), Math.abs(ay - by)]; if (fill) { g.fillStyle = fill; g.fillRect(...q); } if (line) { g.strokeStyle = line; g.lineWidth = thick; g.strokeRect(...q); } return q; };
  const put = (kind, x, z, ...more) => { marks.add(kind); MARKS[kind](g, ...at(x, z), ...more); };
  for (const s of streets) box(s, null, WALL, 4); for (const h of doors) box(h.sill, STREET);
  for (const h of doors) {
    const left = own ? 0 : archive ? homes[h.id].left : 0, mine = own && h.id === "own", [x, y, w, d] = box(h.room, left || mine ? LIGHT : ROOM, left || mine ? PALE : "rgba(143,184,178,.55)"); // a home with embers is a lit window: seen before it is read
    if (mine) marks.add("own"); if (left) { marks.add("ember"); const r = Math.min(3.4, w / 8); for (let i = 0; i < left; i++) { circle(g, x + w / 2 + (i - (left - 1) / 2) * r * 2.5, y + d / 2, r); g.fillStyle = INK; g.fill(); } }
  }
  for (const s of streets) box(s, STREET); for (const h of doors) box(h.sill, STREET);
  for (const b of BLOCKS) if (streets.some((s) => b.x[0] >= s.x[0] - 1 && b.x[1] <= s.x[1] + 1 && b.z[0] >= s.z[0] - 1 && b.z[1] <= s.z[1] + 1)) box(b, b.kind === "canal" ? SEA : "#214654");
  const posts = harbour ? foes.filter((f) => !["gone", "ending"].includes(f.state)) : [], calm = (f) => ["idle", "walk", "search", "wait"].includes(f.state);
  for (const f of posts) if (!f.spared && calm(f) && f.at?.length > 1) { g.strokeStyle = "rgba(240,231,211,.6)"; g.lineWidth = 1.6; g.setLineDash([4, 4]); g.beginPath(); for (const [x, z] of f.at) g.lineTo(...at(x, z)); g.stroke(); g.setLineDash([]); }
  for (const f of posts) put(f.spared ? "spared" : "foe", f.x, f.z); // where he is now, not where he was put: one who has left his post for her is beside her
  if (!own) { put("out", 0, EXIT.z); if (ropewalk && ROPES[night]) put("rope", ROPES[night].x, ROPES[night].z); }
  if (player) { const s = Math.sin(player.yaw), c = Math.cos(player.yaw); put("you", player.x, player.z, upright ? Math.atan2(-c, -s) : Math.atan2(s, -c), 62); }
  if (!own && words.out) { // the way out says so itself
    g.font = `600 14px ${getComputedStyle(document.body).fontFamily}`; g.textBaseline = "middle"; const [x, y] = at(0, EXIT.z), long = g.measureText(words.out).width, from = Math.min(W - long - 6, x - long / 2), to = upright ? [x + 18 + long < W ? x + 18 : x - 18 - long, y] : [from, y + (from < at(0, -8)[0] ? 9.7 * k + 13 : 3 * k + 17)]; // below the last homes when it reaches as far as them
    g.lineWidth = 4; g.lineJoin = "round"; g.strokeStyle = SEA; g.strokeText(words.out, ...to); g.fillStyle = PALE; g.fillText(words.out, ...to); }
  return ["you", "out", "rope", "own", "ember", "foe", "spared"].filter((m) => marks.has(m));
}
